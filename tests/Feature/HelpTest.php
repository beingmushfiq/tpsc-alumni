<?php

namespace Tests\Feature;

use App\Models\BloodRequest;
use App\Models\BloodResponse;
use App\Models\DonorProfile;
use App\Models\JobPost;
use App\Models\User;
use App\Services\Sms\SmsSender;
use App\Site\SiteContent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

/** The blood bank and the jobs. */
class HelpTest extends TestCase
{
    use RefreshDatabase;

    /** @var list<string> */
    private array $sent = [];

    private User $asker;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        $this->mock(SmsSender::class)->shouldReceive('send')->andReturnUsing(function (string $phone, string $text) {
            $this->sent[] = "{$phone} {$text}";
        });
        $this->asker = User::factory()->member(1998)->create();
        $this->admin = User::factory()->member(1990)->role('super_admin')->create();
    }

    public function test_both_stay_closed_until_a_super_admin_opens_them(): void
    {
        $this->actingAs($this->asker)->get('/blood')->assertNotFound();
        $this->get('/jobs')->assertNotFound();
        $this->open();
        $this->get('/blood')->assertOk();
        $this->get('/jobs')->assertOk();
        $this->actingAs(User::factory()->member(2005, 'pending')->create())->get('/blood')->assertRedirect();
    }

    public function test_only_fitting_rested_donors_are_told_and_stay_unknown_until_they_agree(): void
    {
        $this->open();
        $near = $this->donor();
        $this->donor(['blood_group' => 'O+']);
        $this->donor(['district' => 'sylhet']);
        $this->donor(['is_available' => false]);
        $this->donor(['last_donated_on' => now()->subDays(30)]);
        $blood = $this->ask();

        $this->assertSame([$near->id], BloodResponse::pluck('donor_id')->all());
        $this->assertCount(1, $this->sent);
        $this->assertStringStartsWith($near->phone, $this->sent[0]);
        $this->assertStringContainsString('B+', $this->sent[0]);
        $this->get('/blood')->assertInertia(fn (AssertableInertia $page) => $page->component('blood/index', false)->where('own.0.told', 1)->where('own.0.donors', []));

        $this->actingAs($near)->get('/blood')->assertInertia(fn (AssertableInertia $page) => $page->component('blood/index', false)->where('requests.0.phone', null)->where('me.counts./blood', 1));
        $this->post("/blood/requests/{$blood->id}/answer", ['answer' => 'accepted'])->assertSessionHasNoErrors();
        $this->assertStringContainsString($near->phone, $this->sent[1]);
        $this->get('/blood')->assertInertia(fn (AssertableInertia $page) => $page->component('blood/index', false)->where('requests.0.phone', '+8801712345678'));
        $this->actingAs($this->asker)->get('/blood')->assertInertia(fn (AssertableInertia $page) => $page->component('blood/index', false)->where('own.0.donors.0.phone', $near->phone));

        $this->actingAs($near)->post("/blood/requests/{$blood->id}/answer", ['answer' => 'donated'])->assertSessionHasNoErrors();
        $this->assertNotNull(DonorProfile::find($near->id)->restsUntil());
    }

    public function test_no_more_donors_than_needed_and_a_withdrawal_frees_the_place(): void
    {
        $this->open();
        $blood = $this->ask();
        [$first, $second] = [$this->donor(), $this->donor()];
        $url = "/blood/requests/{$blood->id}/answer";

        $this->actingAs($first)->post($url, ['answer' => 'accepted'])->assertSessionHasNoErrors();
        $this->actingAs($second)->post($url, ['answer' => 'accepted'])->assertSessionHasErrors('answer');
        $this->actingAs($first)->post($url, ['answer' => 'declined'])->assertSessionHasNoErrors();
        $this->actingAs($second)->post($url, ['answer' => 'accepted'])->assertSessionHasNoErrors();
        $this->post("/blood/requests/{$blood->id}/close", ['status' => 'fulfilled'])->assertNotFound();
        $this->actingAs($this->asker)->post($url, ['answer' => 'accepted'])->assertNotFound();
        $this->post("/blood/requests/{$blood->id}/close", ['status' => 'fulfilled'])->assertSessionHasNoErrors();
        $this->actingAs($first)->post($url, ['answer' => 'accepted'])->assertSessionHasErrors('answer');
    }

    public function test_requests_are_limited_and_need_a_time_ahead(): void
    {
        $this->open();
        $this->actingAs($this->asker)->post('/blood/request', $this->need(['needed_by' => now('Asia/Dhaka')->subHour()->format('Y-m-d\TH:i')]))->assertSessionHasErrors('needed_by');

        foreach (range(1, 3) as $ignored) {
            $this->post('/blood/request', $this->need())->assertSessionHasNoErrors();
        }

        $this->post('/blood/request', $this->need())->assertSessionHasErrors('blood_group');
        $this->assertSame(3, BloodRequest::count());
    }

    public function test_a_job_is_posted_found_saved_and_closes_on_its_deadline(): void
    {
        $this->open();
        $job = $this->job();
        $reader = User::factory()->member()->create();
        $this->actingAs($reader)->get('/jobs?q=হিসাব&city=dhaka')->assertInertia(fn (AssertableInertia $page) => $page->component('jobs/index', false)->has('jobs', 1));
        $this->get('/jobs?city=sylhet')->assertInertia(fn (AssertableInertia $page) => $page->component('jobs/index', false)->has('jobs', 0));
        $this->post("/jobs/{$job->id}/keep", ['keep' => true]);
        $this->get("/jobs/{$job->id}/edit")->assertNotFound();
        $this->post("/jobs/{$job->id}/close")->assertNotFound();

        $this->travel(11)->days();
        $this->get('/jobs')->assertInertia(fn (AssertableInertia $page) => $page->component('jobs/index', false)->has('jobs', 0));
        $this->get('/jobs?show=saved')->assertInertia(fn (AssertableInertia $page) => $page->component('jobs/index', false)->where('jobs.0.state', 'closed'));
    }

    public function test_an_alert_counts_only_new_matching_jobs(): void
    {
        $this->open();
        $reader = User::factory()->member()->create();
        $this->actingAs($reader)->post('/jobs/alert', ['on' => true, 'field' => 'accounts'])->assertSessionHasNoErrors();
        $this->travel(5)->seconds();
        $this->job();
        $this->job(['field' => 'it']);
        $this->actingAs($reader)->get('/me')->assertInertia(fn (AssertableInertia $page) => $page->component('me', false)->where('me.counts./jobs', 1));
        $this->travel(5)->seconds();
        $this->get('/jobs');
        $this->get('/me')->assertInertia(fn (AssertableInertia $page) => $page->component('me', false)->missing('me.counts./jobs'));
    }

    public function test_reported_jobs_reach_an_admin_who_can_remove_them(): void
    {
        $this->open();
        $job = $this->job();
        $reader = User::factory()->member()->create();
        $this->actingAs($reader)->post("/jobs/{$job->id}/report", ['reason' => 'টাকা চেয়েছে'])->assertSessionHasNoErrors();
        $this->post("/jobs/{$job->id}/review", ['decision' => 'remove'])->assertForbidden();
        $this->get('/jobs?show=reported')->assertSessionHasErrors('show');

        $this->actingAs($this->admin)->get('/jobs?show=reported')->assertInertia(fn (AssertableInertia $page) => $page->component('jobs/index', false)->has('jobs', 1)->where('reported', 1));
        $this->post("/jobs/{$job->id}/review", ['decision' => 'remove'])->assertRedirect('/jobs');
        $this->actingAs($reader)->get("/jobs/{$job->id}")->assertNotFound();
        $this->actingAs($this->asker)->post('/jobs', [...$this->opening(), 'id' => $job->id])->assertNotFound();
    }

    public function test_deleting_an_account_clears_requests_jobs_and_donor_details(): void
    {
        $this->open();
        $this->ask();
        $this->job();
        $this->post('/blood/donor', ['blood_group' => 'A+', 'district' => 'gazipur', 'is_available' => true])->assertSessionHasNoErrors();
        $this->get('/me/data/download')->assertOk()->assertSee('হিসাবরক্ষক')->assertSee('A+');
        $this->delete('/me', ['password' => 'password'])->assertRedirect('/');

        foreach (['blood_requests', 'job_posts', 'donor_profiles'] as $table) {
            $this->assertDatabaseEmpty($table);
        }
    }

    private function open(): void
    {
        $site = app(SiteContent::class);
        $modules = $site->get('modules');
        $modules['blood']['on'] = $modules['jobs']['on'] = true;
        $site->saveDraft('modules', $modules, $site->drafts()['modules']['revision'], $this->admin->id);
        $site->publish($this->admin->id);
    }

    /** @param array<string, mixed> $part */
    private function donor(array $part = []): User
    {
        $user = User::factory()->member()->create();
        DonorProfile::create(['user_id' => $user->id, 'blood_group' => 'B+', 'district' => 'gazipur', ...$part]);

        return $user;
    }

    /** @param array<string, mixed> $part */
    private function need(array $part = []): array
    {
        return ['blood_group' => 'B+', 'bags' => 1, 'hospital' => 'টঙ্গী হাসপাতাল', 'district' => 'gazipur', 'contact_phone' => '০১৭১২৩৪৫৬৭৮', 'needed_by' => now('Asia/Dhaka')->addDay()->format('Y-m-d\TH:i'), ...$part];
    }

    private function ask(): BloodRequest
    {
        $this->actingAs($this->asker)->post('/blood/request', $this->need())->assertSessionHasNoErrors();

        return BloodRequest::latest('id')->firstOrFail();
    }

    /** @return array<string, mixed> */
    private function opening(): array
    {
        return ['title' => 'হিসাবরক্ষক', 'company' => 'নমুনা প্রতিষ্ঠান', 'city' => 'dhaka', 'field' => 'accounts', 'type' => 'full_time', 'description' => 'মাসের হিসাব রাখা।', 'how_to_apply' => 'jobs@example.com', 'deadline' => now('Asia/Dhaka')->addDays(10)->format('Y-m-d')];
    }

    /** @param array<string, mixed> $part */
    private function job(array $part = []): JobPost
    {
        $this->actingAs($this->asker)->post('/jobs', [...$this->opening(), ...$part])->assertSessionHasNoErrors();

        return JobPost::latest('id')->firstOrFail();
    }
}
