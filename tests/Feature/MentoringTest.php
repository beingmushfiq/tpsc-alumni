<?php

namespace Tests\Feature;

use App\Models\Answer;
use App\Models\MentorOffer;
use App\Models\MentorRequest;
use App\Models\Question;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\OpensModules;
use Tests\TestCase;

class MentoringTest extends TestCase
{
    use OpensModules, RefreshDatabase;

    public function test_it_stays_closed_until_a_super_admin_opens_it(): void
    {
        $user = User::factory()->member()->create();
        $this->actingAs($user)->get('/mentors')->assertNotFound();
        $this->open('mentoring');
        $this->actingAs($user)->get('/mentors')->assertOk();
        $this->get('/questions')->assertOk();
        $this->actingAs(User::factory()->member(2005, 'pending')->create())->get('/mentors')->assertRedirect();
    }

    public function test_numbers_are_shared_only_after_the_mentor_says_yes(): void
    {
        $this->open('mentoring');
        [$senior, $junior] = [User::factory()->member(1985)->create(), User::factory()->member(2021)->create()];
        $this->actingAs($senior)->post('/mentors', ['topic' => 'আইন পেশা', 'is_open' => true])->assertSessionHasNoErrors();
        $offer = MentorOffer::firstOrFail();
        $this->post("/mentors/{$offer->id}/ask", ['note' => 'নিজেকে'])->assertNotFound();

        $this->actingAs($junior)->get('/mentors?q=আইন')->assertInertia(fn (AssertableInertia $page) => $page->component('mentors', false)->has('offers', 1)->where('offers.0.phone', null));
        $this->post("/mentors/{$offer->id}/ask", ['note' => 'কীভাবে শুরু করব?'])->assertSessionHasNoErrors();
        $this->post("/mentors/{$offer->id}/ask", ['note' => 'আবার'])->assertSessionHasErrors('note');
        $this->assertStringStartsWith($senior->phone, $this->sent[0]);
        $request = MentorRequest::firstOrFail();
        $this->post("/mentors/requests/{$request->id}", ['status' => 'accepted'])->assertNotFound();

        $this->actingAs($senior)->get('/mentors')->assertInertia(fn (AssertableInertia $page) => $page->component('mentors', false)->where('own.0.requests.0.phone', null)->where('me.counts./mentors', 1));
        $this->post("/mentors/requests/{$request->id}", ['status' => 'accepted'])->assertSessionHasNoErrors();
        $this->assertStringContainsString($senior->phone, $this->sent[1]);
        $this->actingAs($junior)->get('/mentors')->assertInertia(fn (AssertableInertia $page) => $page->component('mentors', false)->where('asked.0.phone', $senior->phone));
        $this->actingAs(User::factory()->member()->create())->post("/mentors/requests/{$request->id}", ['status' => 'finished'])->assertNotFound();
    }

    public function test_a_member_cannot_write_to_everyone(): void
    {
        $this->open('mentoring');
        $offers = collect(range(1, 6))->map(fn () => MentorOffer::create(['user_id' => User::factory()->member()->create()->id, 'topic' => 'বিষয়']));
        $this->actingAs(User::factory()->member()->create());
        $offers->take(5)->each(fn (MentorOffer $offer) => $this->post("/mentors/{$offer->id}/ask", ['note' => 'কথা বলতে চাই'])->assertSessionHasNoErrors());
        $this->post("/mentors/{$offers->last()->id}/ask", ['note' => 'কথা বলতে চাই'])->assertSessionHasErrors('note');
    }

    public function test_questions_are_answered_reported_and_hidden(): void
    {
        $this->open('mentoring');
        [$asker, $reader] = [User::factory()->member()->create(), User::factory()->member()->create()];
        $this->actingAs($asker)->post('/questions', ['title' => 'কোন বিষয়ে পড়ব?'])->assertSessionHasNoErrors();
        $question = Question::firstOrFail();
        $this->actingAs($reader)->get('/questions?show=waiting')->assertInertia(fn (AssertableInertia $page) => $page->component('questions/index', false)->has('questions', 1));
        $this->post("/questions/{$question->id}/answers", ['body' => 'যেটি ভালো লাগে।'])->assertSessionHasNoErrors();
        $answer = Answer::firstOrFail();
        $this->get('/questions?show=waiting')->assertInertia(fn (AssertableInertia $page) => $page->component('questions/index', false)->has('questions', 0));
        $this->post("/board/answer/{$answer->id}/report", ['reason' => 'নিজের'])->assertNotFound();
        $this->delete("/board/question/{$question->id}")->assertNotFound();

        $this->actingAs($asker)->post("/board/answer/{$answer->id}/report", ['reason' => 'বিজ্ঞাপন'])->assertSessionHasNoErrors();
        $this->post("/board/answer/{$answer->id}/review", ['decision' => 'remove'])->assertForbidden();
        $this->actingAs($this->admin)->get('/questions?show=reported')->assertInertia(fn (AssertableInertia $page) => $page->component('questions/index', false)->has('questions', 1)->where('reported', 1));
        $this->post("/board/answer/{$answer->id}/review", ['decision' => 'remove'])->assertSessionHasNoErrors();
        $this->actingAs($asker)->get("/questions/{$question->id}")->assertInertia(fn (AssertableInertia $page) => $page->component('questions/show', false)->has('answers', 0));
        $this->delete("/board/question/{$question->id}")->assertRedirect('/questions');
        $this->assertDatabaseEmpty('answers');
    }

    public function test_deleting_an_account_keeps_the_answer_without_a_name(): void
    {
        $this->open('mentoring');
        $question = Question::create(['user_id' => User::factory()->member()->create()->id, 'title' => 'প্রশ্ন']);
        $this->actingAs(User::factory()->member()->create())->post("/questions/{$question->id}/answers", ['body' => 'উত্তর']);
        $this->delete('/me', ['password' => 'password'])->assertRedirect('/');
        $this->assertNull(Answer::firstOrFail()->user_id);
    }
}
