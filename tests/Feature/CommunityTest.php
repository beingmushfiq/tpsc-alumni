<?php

namespace Tests\Feature;

use App\Models\ContactRequest;
use App\Models\Profile;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class CommunityTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
    }

    public function test_a_representative_approves_only_their_own_batch(): void
    {
        $rep = User::factory()->member(2005)->role('batch_representative', 2005)->create();
        $mate = User::factory()->member(2005, 'pending')->create();
        $other = User::factory()->member(1998, 'pending')->create();

        $this->actingAs($rep)->post("/approvals/{$other->id}", ['decision' => 'approved'])->assertNotFound();
        $this->post("/approvals/{$mate->id}", ['decision' => 'approved'])->assertRedirect();

        $this->assertSame('approved', Profile::find($mate->id)->approval);
        $this->assertSame('pending', Profile::find($other->id)->approval);
        $this->assertDatabaseHas('activity_log', ['action' => 'member.approved', 'user_id' => $rep->id]);
    }

    public function test_nobody_approves_themselves_and_an_admin_can_overturn_a_refusal(): void
    {
        $rep = User::factory()->member(2005, 'pending')->role('batch_representative', 2005)->create();
        $admin = User::factory()->member(1990)->role('super_admin')->create();
        $mate = User::factory()->member(2005, 'pending')->create();

        $this->actingAs($rep)->post("/approvals/{$rep->id}", ['decision' => 'approved'])->assertNotFound();
        $this->post("/approvals/{$mate->id}", ['decision' => 'rejected']);
        $this->post("/approvals/{$mate->id}", ['decision' => 'approved'])->assertNotFound();
        $this->actingAs($admin)->post("/approvals/{$mate->id}", ['decision' => 'approved'])->assertRedirect();
        $this->assertSame('approved', Profile::find($mate->id)->approval);
    }

    public function test_a_question_is_asked_and_answered(): void
    {
        $rep = User::factory()->member(2005)->role('batch_representative', 2005)->create();
        $mate = User::factory()->member(2005, 'pending')->create();

        $this->actingAs($rep)->post("/approvals/{$mate->id}/question", ['question' => 'ক্লাস টিচার কে ছিলেন?']);
        $question = $mate->unreadNotifications()->first();
        $this->actingAs($mate)->get('/me')->assertInertia(fn (AssertableInertia $page) => $page->component('me', false)->where('questions.0.text', 'ক্লাস টিচার কে ছিলেন?'));
        $this->post("/me/questions/{$question->id}", ['answer' => 'করিম স্যার'])->assertSessionHasNoErrors();
        $this->actingAs($rep)->get('/approvals')->assertInertia(fn (AssertableInertia $page) => $page->component('approvals', false)->where('people.0.questions.0.answer', 'করিম স্যার'));
    }

    public function test_phone_numbers_stay_hidden_until_shared(): void
    {
        $viewer = User::factory()->member(1998)->create();
        $target = User::factory()->member(2005)->create();
        $phones = fn () => collect($this->get('/members?year=2005')->viewData('page')['props']['people'])->pluck('phone')->all();

        $this->actingAs($viewer);
        $this->assertSame([null], $phones());

        Profile::where('user_id', $target->id)->update(['phone_visibility' => 'batch']);
        $this->assertSame([null], $phones());

        Profile::where('user_id', $target->id)->update(['phone_visibility' => 'members']);
        $this->assertSame([$target->phone], $phones());
    }

    public function test_a_number_is_shared_when_the_owner_accepts(): void
    {
        $viewer = User::factory()->member(1998)->create();
        $target = User::factory()->member(2005)->create();
        $stranger = User::factory()->member(1990)->create();

        $this->actingAs($viewer)->post("/members/{$target->id}/contact")->assertRedirect();
        $id = ContactRequest::first()->id;
        $this->actingAs($stranger)->post("/contact-requests/{$id}", ['status' => 'accepted'])->assertNotFound();
        $this->actingAs($target)->post("/contact-requests/{$id}", ['status' => 'accepted'])->assertSessionHasNoErrors();

        $this->actingAs($viewer)->get('/members?year=2005')
            ->assertInertia(fn (AssertableInertia $page) => $page->component('members', false)->where('people.0.phone', $target->phone));
        $this->actingAs($stranger)->get('/members?year=2005')
            ->assertInertia(fn (AssertableInertia $page) => $page->component('members', false)->where('people.0.phone', null));
    }

    public function test_each_staff_page_opens_only_for_its_role(): void
    {
        $pages = [
            '/approvals' => ['batch_representative', 'super_admin'],
            '/money' => ['treasurer'],
            '/gate' => ['gate_volunteer', 'event_manager', 'super_admin'],
            '/admin' => ['event_manager', 'super_admin'],
        ];

        foreach (['batch_representative', 'treasurer', 'gate_volunteer', 'event_manager', 'super_admin', null] as $role) {
            $factory = User::factory()->member();
            $this->actingAs(($role ? $factory->role($role, $role === 'batch_representative' ? 2005 : null) : $factory)->create());

            foreach ($pages as $page => $allowed) {
                $this->assertSame(in_array($role, $allowed, true) ? 200 : 403, $this->get($page)->status(), "{$role} on {$page}");
            }
        }
    }

    public function test_only_a_super_admin_changes_roles_and_payment_numbers(): void
    {
        $manager = User::factory()->member()->role('event_manager')->create();
        $admin = User::factory()->member()->role('super_admin')->create();

        $this->actingAs($manager)->post('/admin/roles', ['phone' => $manager->phone, 'role' => 'super_admin'])->assertForbidden();
        $this->post('/admin/numbers', ['bkash_number' => '01712345678'])->assertForbidden();

        $this->actingAs($admin)->post('/admin/roles', ['phone' => $manager->phone, 'role' => 'treasurer'])->assertSessionHasNoErrors();
        $this->assertTrue($manager->fresh()->hasRole('treasurer'));
        $this->delete('/admin/roles/'.$admin->roles()->first()->id)->assertSessionHasErrors('role');
    }
}
