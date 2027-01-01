<?php

namespace Tests\Feature;

use App\Models\Attendee;
use App\Models\Event;
use App\Models\Payment;
use App\Models\Registration;
use App\Models\Setting;
use App\Models\Ticket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;
use Tests\OpensModules;
use Tests\TestCase;

/** Events other than the reunion. */
class EventTest extends TestCase
{
    use OpensModules, RefreshDatabase;

    /** @param array<string, mixed> $part */
    private function event(array $part = []): Event
    {
        $this->actingAs($this->admin)->post('/events', [
            'title_bn' => 'পিঠা উৎসব', 'starts' => now('Asia/Dhaka')->addDays(10)->format('Y-m-d\TH:i'), 'venue' => 'স্কুলের মাঠ', 'price' => 0, 'status' => 'published', ...$part,
        ])->assertSessionHasNoErrors();

        return Event::latest('id')->firstOrFail();
    }

    public function test_a_free_event_gives_tickets_at_once_and_takes_them_back(): void
    {
        $this->open('events');
        $event = $this->event(['guest' => 0, 'seat_limit' => 3]);
        $member = User::factory()->member(2005)->create();
        $this->actingAs($member)->post("/events/{$event->id}/register", ['guests' => ['ভাই'], 'total' => 0])->assertSessionHasNoErrors();
        $this->assertSame(2, Ticket::count());
        $this->get('/tickets')->assertInertia(fn (AssertableInertia $page) => $page->component('tickets', false)->has('tickets', 2)->where('tickets.0.event.title.bn', 'পিঠা উৎসব'));
        $this->post("/events/{$event->id}/register", ['guests' => [], 'total' => 0])->assertSessionHasErrors('guests');

        $late = User::factory()->member()->create();
        $this->actingAs($late)->post("/events/{$event->id}/register", ['guests' => ['বোন'], 'total' => 0])->assertSessionHasErrors('guests');
        $this->actingAs($member)->post("/events/{$event->id}/cancel")->assertSessionHasNoErrors();
        $this->assertSame(0, Registration::count());
        $this->actingAs($late)->post("/events/{$event->id}/register", ['guests' => ['বোন'], 'total' => 0])->assertSessionHasNoErrors();
    }

    public function test_someone_who_had_a_free_ticket_can_delete_their_account_afterwards(): void
    {
        $this->open('events');
        $event = $this->event(['guest' => 0]);
        $member = User::factory()->member()->create();
        $member->forceFill(['username' => 'someone'])->save();
        $this->actingAs($member)->post("/events/{$event->id}/register", ['guests' => ['ভাই'], 'total' => 0])->assertSessionHasNoErrors();
        $event->update(['status' => 'finished']);

        $this->delete('/me', ['password' => 'password'])->assertSessionHasNoErrors()->assertRedirect('/');
        $this->assertSame(['—', '—'], Attendee::pluck('name')->all());
        $this->assertDatabaseMissing('users', ['username' => 'someone']);
    }

    public function test_a_paid_event_waits_for_the_treasurer_and_only_its_own_gate_opens(): void
    {
        $this->open('events');
        Setting::put('bkash_number', '+8801700000000');
        $event = $this->event(['price' => 500]);
        $member = User::factory()->member()->create();
        $this->actingAs($member)->post("/events/{$event->id}/register", ['guests' => ['ভাই'], 'total' => 500, ...$this->money('EVENT001')])->assertSessionHasErrors('guests');
        $this->post("/events/{$event->id}/register", ['guests' => [], 'total' => 400, ...$this->money('EVENT001')])->assertSessionHasErrors('total');
        $this->post("/events/{$event->id}/register", ['guests' => [], 'total' => 500, ...$this->money('EVENT001')])->assertSessionHasNoErrors();
        $this->assertSame(0, Ticket::count());

        $treasurer = User::factory()->member()->role('treasurer')->create();
        $payment = Payment::firstOrFail();
        $this->actingAs($treasurer)->get('/money')->assertInertia(fn (AssertableInertia $page) => $page->component('money', false)->where('payments.0.for.bn', 'পিঠা উৎসব'));
        $this->post("/money/{$payment->id}", ['decision' => 'confirmed'])->assertSessionHasNoErrors();
        $code = Ticket::firstOrFail()->code;

        $scan = fn (array $part = []) => $this->actingAs($this->admin)->postJson('/gate/scan', ['code' => $code, 'gate' => '1', 'scan_key' => (string) Str::uuid(), ...$part]);
        $scan()->assertJson(['result' => 'unknown']);
        $scan(['event' => $event->id])->assertJson(['result' => 'ok']);
        $scan(['event' => $event->id])->assertJson(['result' => 'used']);
        $this->actingAs($member)->post("/events/{$event->id}/cancel")->assertSessionHasErrors('cancel');
    }

    public function test_money_comes_back_when_an_event_is_called_off(): void
    {
        $this->open('events');
        Setting::put('bkash_number', '+8801700000000');
        $event = $this->event(['price' => 500, 'refund_until' => now()->subDay()->format('Y-m-d')]);
        $member = User::factory()->member()->create();
        $treasurer = User::factory()->member()->role('treasurer')->create();
        $this->actingAs($member)->post("/events/{$event->id}/register", ['guests' => [], 'total' => 500, ...$this->money('EVENT002')]);
        $payment = Payment::firstOrFail();
        $this->actingAs($treasurer)->post("/money/{$payment->id}", ['decision' => 'confirmed']);
        $this->actingAs($member)->post("/events/{$event->id}/cancel")->assertSessionHasErrors('cancel');
        $event->update(['status' => 'cancelled']);
        $this->post("/events/{$event->id}/cancel")->assertSessionHasNoErrors();
        $this->actingAs($treasurer)->post("/money/{$payment->id}/refund", ['refund_reference' => 'BACK0001'])->assertSessionHasNoErrors();
        $this->assertSame('void', Ticket::firstOrFail()->status);
    }

    public function test_only_managers_make_events_and_drafts_stay_hidden(): void
    {
        $this->open('events');
        $event = $this->event(['status' => 'draft']);
        $this->actingAs(User::factory()->member()->create())->get("/events/{$event->id}")->assertNotFound();
        $this->get('/events/new')->assertForbidden();
        $this->post('/events', [])->assertForbidden();
        $this->get('/events')->assertInertia(fn (AssertableInertia $page) => $page->component('events/index', false)->has('coming', 0));
        $this->actingAs($this->admin)->get('/events/'.Event::reunion()->id)->assertNotFound();
        $this->get("/events/{$event->id}/edit")->assertOk();
        $this->get("/events/{$event->id}/people")->assertOk();
        auth()->logout();
        $this->get('/events')->assertOk();
    }
}
