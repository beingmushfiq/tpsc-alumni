<?php

namespace Tests\Feature;

use App\Models\Club;
use App\Models\ClubCourse;
use App\Models\ClubEnrolment;
use App\Models\ClubMember;
use App\Models\ClubSession;
use App\Models\Payment;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\OpensModules;
use Tests\TestCase;

class ClubTest extends TestCase
{
    use OpensModules, RefreshDatabase;

    private Club $club;

    private User $head;

    /** @param array<string, mixed> $part */
    private function start(array $part = []): void
    {
        $this->open('clubs');
        $this->actingAs($this->admin)->post('/clubs', [
            'name_bn' => 'ভাষা ক্লাব', 'name_en' => 'Language Club', 'slug' => 'language', 'category' => 'language', 'join_rule' => 'request', 'status' => 'active', ...$part,
        ])->assertRedirect('/clubs/language');
        $this->club = Club::firstOrFail();
        $this->head = User::factory()->member(2005)->create();
        ClubMember::create(['club_id' => $this->club->id, 'user_id' => $this->head->id, 'role' => 'president']);
    }

    /** @param array<string, mixed> $part */
    private function course(array $part = []): ClubCourse
    {
        $this->actingAs($this->head)->post("/clubs/{$this->club->id}/desk/courses", ['title' => 'ইংরেজি বলা', 'fee' => 0, 'min_attendance_percent' => 50, 'status' => 'open', ...$part])->assertSessionHasNoErrors();

        return ClubCourse::latest('id')->firstOrFail();
    }

    private function meeting(?int $course = null): ClubSession
    {
        $this->actingAs($this->head)->post("/clubs/{$this->club->id}/desk/sessions", ['title' => 'ক্লাস', 'course_id' => $course, 'starts' => now('Asia/Dhaka')->addDay()->format('Y-m-d\TH:i'), 'minutes' => 60, 'online_url' => 'https://example.com/room'])->assertSessionHasNoErrors();

        return ClubSession::latest('id')->firstOrFail();
    }

    public function test_people_ask_to_join_and_the_club_decides(): void
    {
        $this->start();
        $this->meeting();
        $member = User::factory()->member()->create();
        $this->actingAs($member)->post("/clubs/{$this->club->id}/join")->assertSessionHasNoErrors();
        $this->get('/clubs/language')->assertInertia(fn (AssertableInertia $page) => $page->component('clubs/show', false)->where('mine', 'pending')->where('sessions.0.url', null)->where('materials', null));
        $this->get("/clubs/{$this->club->id}/desk")->assertForbidden();
        $row = ClubMember::where('user_id', $member->id)->firstOrFail();
        $this->post("/clubs/{$this->club->id}/desk/members/{$row->id}", ['status' => 'active'])->assertForbidden();

        $this->actingAs($this->head)->get('/clubs')->assertInertia(fn (AssertableInertia $page) => $page->component('clubs/index', false)->where('me.counts./clubs', 1));
        $this->post("/clubs/{$this->club->id}/desk/members/{$row->id}", ['status' => 'active'])->assertSessionHasNoErrors();
        $this->assertStringStartsWith($member->phone, $this->sent[0]);
        $this->actingAs($member)->get('/clubs/language')->assertInertia(fn (AssertableInertia $page) => $page->component('clubs/show', false)->where('sessions.0.url', 'https://example.com/room'));
    }

    public function test_only_the_head_chooses_officers_and_the_sent_away_stay_out(): void
    {
        $this->start(['join_rule' => 'open']);
        $helper = User::factory()->member()->create();
        $row = ClubMember::create(['club_id' => $this->club->id, 'user_id' => $helper->id]);
        $head = ClubMember::where('user_id', $this->head->id)->firstOrFail();
        $this->actingAs($this->head)->post("/clubs/{$this->club->id}/desk/members/{$row->id}", ['role' => 'moderator'])->assertSessionHasNoErrors();
        $this->actingAs($helper)->get("/clubs/{$this->club->id}/desk")->assertOk();
        $this->post("/clubs/{$this->club->id}/desk/members/{$row->id}", ['role' => 'president'])->assertForbidden();
        $this->post("/clubs/{$this->club->id}/desk/members/{$head->id}", ['status' => 'removed'])->assertForbidden();
        $this->actingAs($this->head)->post("/clubs/{$this->club->id}/desk/members/{$row->id}", ['status' => 'removed'])->assertSessionHasNoErrors();
        $this->actingAs($helper)->get("/clubs/{$this->club->id}/desk")->assertForbidden();
        $this->post("/clubs/{$this->club->id}/join")->assertSessionHasErrors('join');
    }

    public function test_attendance_decides_who_gets_a_certificate_that_anyone_can_check(): void
    {
        $this->start(['join_rule' => 'open']);
        $course = $this->course(['seat_limit' => 2]);
        [$good, $absent, $late] = User::factory()->count(3)->member()->create();

        foreach ([$good, $absent] as $user) {
            $this->actingAs($user)->post("/clubs/courses/{$course->id}/enrol", ['fee' => 0])->assertSessionHasNoErrors();
        }

        $this->actingAs($late)->post("/clubs/courses/{$course->id}/enrol", ['fee' => 0])->assertSessionHasErrors('enrol');
        $session = $this->meeting($course->id);
        $url = "/clubs/{$this->club->id}/desk";
        $marks = ['marks' => [$good->id => 'late', $absent->id => 'absent', $late->id => 'present']];
        $this->post("{$url}/sessions/{$session->id}/attendance", $marks)->assertNotFound();
        $this->travel(2)->days();
        $this->post("{$url}/sessions/{$session->id}/attendance", $marks)->assertSessionHasNoErrors();
        $this->assertDatabaseCount('club_attendance', 2);
        $this->post("{$url}/courses/{$course->id}/certificates")->assertNotFound();
        $course->update(['status' => 'finished']);
        $this->post("{$url}/courses/{$course->id}/certificates")->assertSessionHasNoErrors();
        $code = ClubEnrolment::where('user_id', $good->id)->value('certificate_code');
        $this->assertNotNull($code);
        $this->assertNull(ClubEnrolment::where('user_id', $absent->id)->value('certificate_code'));

        auth()->logout();
        $this->get("/certificates/{$code}")->assertInertia(fn (AssertableInertia $page) => $page->component('clubs/certificate', false)->where('course', 'ইংরেজি বলা'));
        $this->get('/certificates/'.strrev($code))->assertNotFound();
    }

    public function test_a_paid_course_opens_once_the_treasurer_has_matched_the_money(): void
    {
        $this->start();
        Setting::put('bkash_number', '+8801700000000');
        $course = $this->course(['fee' => 300]);
        $member = User::factory()->member()->create();
        $treasurer = User::factory()->member()->role('treasurer')->create();
        $url = "/clubs/courses/{$course->id}/enrol";
        $this->actingAs($member)->post($url, ['fee' => 0])->assertSessionHasErrors('enrol');
        $this->post($url, ['fee' => 300, ...$this->money('COURSE01')])->assertSessionHasNoErrors();
        $this->post($url, ['fee' => 300, ...$this->money('COURSE02')])->assertSessionHasErrors('enrol');
        $this->actingAs($treasurer)->post('/money/'.Payment::firstOrFail()->id, ['decision' => 'rejected', 'reason' => 'মেলেনি'])->assertSessionHasNoErrors();
        $this->assertStringContainsString('/clubs/language', $this->sent[0]);
        $this->actingAs($member)->post($url, ['fee' => 300, ...$this->money('COURSE02')])->assertSessionHasNoErrors();
        $this->actingAs($treasurer)->post('/money/'.Payment::latest('id')->firstOrFail()->id, ['decision' => 'confirmed'])->assertSessionHasNoErrors();
        $this->assertSame('enrolled', ClubEnrolment::firstOrFail()->status);
        $this->actingAs($this->head)->post("/clubs/{$this->club->id}/desk/courses", ['id' => $course->id, 'title' => 'ক', 'fee' => 100, 'min_attendance_percent' => 50, 'status' => 'open'])->assertSessionHasErrors('fee');
    }
}
