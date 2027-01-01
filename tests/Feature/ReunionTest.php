<?php

namespace Tests\Feature;

use App\Models\Attendee;
use App\Models\CheckIn;
use App\Models\Event;
use App\Models\Payment;
use App\Models\Registration;
use App\Models\Setting;
use App\Models\Ticket;
use App\Models\User;
use App\Services\Sms\SmsSender;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia;
use Tests\FakeSms;
use Tests\TestCase;

class ReunionTest extends TestCase
{
    use RefreshDatabase;

    private FakeSms $sms;

    private User $treasurer;

    private User $volunteer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        $this->sms = new FakeSms;
        $this->app->instance(SmsSender::class, $this->sms);
        $this->treasurer = User::factory()->member()->role('treasurer')->create();
        $this->volunteer = User::factory()->member()->role('gate_volunteer')->create();
    }

    private function setPrices(array $changes = []): void
    {
        $admin = User::factory()->member()->role('super_admin')->create();
        $this->actingAs($admin)->post('/admin/reunion', [
            'status' => 'published', 'recent_from' => 2020, 'alumnus' => 1500, 'alumnus_recent' => 800,
            'spouse' => 1000, 'child' => 500, 'guest' => 1200, ...$changes,
        ])->assertSessionHasNoErrors();
        Setting::put('bkash_number', '+8801700000000');
    }

    private function people(string ...$types): array
    {
        return array_map(fn (string $type) => ['type' => $type, 'name' => ucfirst($type), 'tshirt_size' => 'M', 'food_choice' => 'regular'], $types);
    }

    private function pay(User $user, int $total, string $transaction = 'AB12CD34')
    {
        return $this->actingAs($user)->post('/reunion/payment', [
            'method' => 'bkash', 'transaction_id' => $transaction, 'sender_phone' => '01712345678', 'total' => $total,
        ]);
    }

    /** A member whose payment is confirmed, with tickets if the batch has approved them. */
    private function registered(string $approval = 'approved', string $transaction = 'AB12CD34'): User
    {
        $user = User::factory()->member(2005, $approval)->create();
        $this->actingAs($user)->post('/reunion/register', ['people' => $this->people('alumnus', 'spouse')])->assertRedirect('/reunion/payment');
        $this->pay($user, 2500, $transaction)->assertSessionHasNoErrors();
        $this->actingAs($this->treasurer)->post('/money/'.Payment::latest('id')->first()->id, ['decision' => 'confirmed'])->assertSessionHasNoErrors();

        return $user;
    }

    private function scan(string $code, string $gate = '1', ?string $key = null)
    {
        return $this->actingAs($this->volunteer)->postJson('/gate/scan', ['code' => $code, 'gate' => $gate, 'scan_key' => $key ?? (string) Str::uuid()]);
    }

    public function test_without_prices_registration_stops_at_the_payment_step(): void
    {
        $user = User::factory()->member()->create();
        $this->actingAs($user)->post('/reunion/register', ['people' => $this->people('alumnus')])->assertRedirect('/reunion/payment');
        $this->get('/reunion/payment')->assertInertia(fn (AssertableInertia $page) => $page->component('reunion/payment', false)->where('ready', false)->where('total', null));
        Setting::put('bkash_number', '+8801700000000');
        $this->pay($user, 0)->assertSessionHasErrors('total');
        $this->assertSame(0, Payment::count());
    }

    public function test_recent_batches_pay_the_lower_price(): void
    {
        $this->setPrices();

        foreach ([2019 => 1500, 2020 => 800, 2026 => 800, 1947 => 1500] as $year => $price) {
            $user = User::factory()->member($year)->create();
            $this->actingAs($user)->post('/reunion/register', ['people' => $this->people('alumnus')]);
            $this->get('/reunion/payment')->assertInertia(fn (AssertableInertia $page) => $page->component('reunion/payment', false)->where('total', $price));
        }
    }

    public function test_the_number_of_people_is_limited(): void
    {
        $this->actingAs(User::factory()->member()->create());
        $try = fn (string ...$types) => $this->post('/reunion/register', ['people' => $this->people(...$types)]);

        $try('spouse')->assertSessionHasErrors('people');
        $try('alumnus', 'alumnus')->assertSessionHasErrors('people');
        $try('alumnus', 'spouse', 'spouse')->assertSessionHasErrors('people');
        $try('alumnus', 'guest', 'guest', 'guest')->assertSessionHasErrors('people');
        $try('alumnus', ...array_fill(0, 7, 'child'))->assertSessionHasErrors('people');
        $try('alumnus', 'spouse', 'guest', 'guest', ...array_fill(0, 6, 'child'))->assertSessionHasNoErrors()->assertRedirect('/reunion/payment');
        $this->assertSame(10, Attendee::count());
    }

    public function test_a_changed_price_or_reused_transaction_is_refused(): void
    {
        $this->setPrices();
        $this->registered();
        $second = User::factory()->member(2005)->create();
        $this->actingAs($second)->post('/reunion/register', ['people' => $this->people('alumnus')]);

        $this->pay($second, 1)->assertSessionHasErrors('total');
        $this->pay($second, 1500, 'ab12cd34')->assertSessionHasErrors('transaction_id');
        $this->assertSame('draft', Registration::where('user_id', $second->id)->value('status'));
        $this->pay($second, 1500, 'ZZ99ZZ99')->assertSessionHasNoErrors();
        $this->post('/reunion/register', ['people' => $this->people('alumnus')])->assertSessionHasErrors('people');
    }

    public function test_seats_run_out(): void
    {
        $this->setPrices(['seat_limit' => 2]);
        $this->registered();
        $late = User::factory()->member(2005)->create();
        $this->actingAs($late)->post('/reunion/register', ['people' => $this->people('alumnus')]);
        $this->pay($late, 1500, 'ZZ99ZZ99')->assertSessionHasErrors('total');
    }

    public function test_a_rejected_payment_reopens_the_registration(): void
    {
        $this->setPrices();
        $user = User::factory()->member(2005)->create();
        $this->actingAs($user)->post('/reunion/register', ['people' => $this->people('alumnus')]);
        $this->pay($user, 1500);
        $payment = Payment::first();

        $this->actingAs($this->treasurer)->post("/money/{$payment->id}", ['decision' => 'rejected'])->assertSessionHasErrors('reason');
        $this->post("/money/{$payment->id}", ['decision' => 'rejected', 'reason' => 'আইডি মেলেনি'])->assertSessionHasNoErrors();
        $this->post("/money/{$payment->id}", ['decision' => 'confirmed'])->assertNotFound();
        $this->assertStringContainsString('আইডি মেলেনি', end($this->sms->sent)[1]);
        $this->assertSame(0, Ticket::count());

        $this->pay($user, 1500)->assertSessionHasNoErrors();
        $this->assertSame('submitted', Registration::first()->status);
    }

    public function test_tickets_wait_for_both_payment_and_approval(): void
    {
        $this->setPrices();
        $user = $this->registered('pending');
        $this->assertSame(0, Ticket::count());

        $admin = User::factory()->member()->role('super_admin')->create();
        $this->actingAs($admin)->post("/approvals/{$user->id}", ['decision' => 'approved']);
        $this->assertSame(2, Ticket::count());
        $this->assertSame($user->phone, end($this->sms->sent)[0]);
    }

    public function test_a_ticket_enters_once_at_any_gate(): void
    {
        $this->setPrices();
        $this->registered();
        [$first, $second] = Ticket::pluck('code')->all();
        $key = (string) Str::uuid();

        $this->scan($first, '1', $key)->assertJson(['result' => 'ok', 'attendee' => ['tshirt' => 'M', 'batch' => 2005]]);
        $this->scan($first, '1', $key)->assertJson(['result' => 'ok']); // The same scan sent again after a lost reply.
        $this->scan($first, '1')->assertJson(['result' => 'used', 'check_in' => ['gate' => '1']]);
        $this->scan($first, '2')->assertJson(['result' => 'used']);
        $this->scan($second)->assertJson(['result' => 'ok']);
        $this->scan('nonsense')->assertExactJson(['result' => 'unknown']);
        $this->scan(strtoupper($first) === $first ? strtolower($first) : strtoupper($first))->assertExactJson(['result' => 'unknown']);
        $this->assertSame(2, CheckIn::count());
    }

    public function test_a_reissued_ticket_cancels_the_old_code_and_never_gives_a_second_entry(): void
    {
        $this->setPrices();
        $user = $this->registered();
        $old = Ticket::first();

        $this->actingAs($this->volunteer)->post("/tickets/{$old->id}/reissue")->assertNotFound();
        $this->actingAs($user)->post("/tickets/{$old->id}/reissue")->assertRedirect();
        $new = Ticket::where('attendee_id', $old->attendee_id)->where('status', 'valid')->first();

        $this->scan($old->code)->assertJson(['result' => 'void']);
        $this->scan($new->code)->assertJson(['result' => 'ok']);
        $this->scan($old->code)->assertJson(['result' => 'used']);
        $this->actingAs($user)->post("/tickets/{$new->id}/reissue");
        $this->assertSame('valid', $new->fresh()->status);
    }

    public function test_the_name_list_finds_people_and_handouts_are_saved(): void
    {
        $this->setPrices();
        $user = $this->registered();

        $found = $this->actingAs($this->volunteer)->postJson('/gate/search', ['q' => $user->phone])->assertJsonCount(2)->json();
        $scan = $this->scan($found[0]['code'])->json();
        $this->postJson("/gate/check-ins/{$scan['check_in']['id']}", ['tshirt_given' => true, 'coupons_given' => false])->assertOk();
        $this->assertTrue(CheckIn::first()->tshirt_given);
        $this->assertFalse(CheckIn::first()->coupons_given);
        $this->postJson('/gate/search', ['q' => 'Spouse'])->assertJsonCount(1);
        $this->postJson('/gate/search', ['q' => '%%%'])->assertJsonCount(0);
    }

    public function test_exports_open_safely_in_excel(): void
    {
        $this->setPrices();
        $this->registered();
        Attendee::first()->update(['name' => '=HYPERLINK("x")']);
        $admin = User::factory()->member()->role('event_manager')->create();

        $csv = $this->actingAs($admin)->get('/admin/people/export')->assertOk()->streamedContent();
        $this->assertStringStartsWith("\xEF\xBB\xBF", $csv);
        $this->assertStringContainsString("'=HYPERLINK", $csv);
        $this->assertStringContainsString('AB12CD34', $this->actingAs($this->treasurer)->get('/money/export')->streamedContent());
        $this->get('/admin/people/export')->assertForbidden();
    }

    public function test_money_is_returned_until_the_cut_off_and_the_tickets_stop(): void
    {
        $this->setPrices();
        $user = $this->registered();
        $ticket = Ticket::first();
        Event::reunion()->update(['refund_until' => now('Asia/Dhaka')->subDay()->format('Y-m-d')]);
        $this->actingAs($user)->post('/reunion/cancel')->assertSessionHasErrors('cancel');

        Event::reunion()->update(['refund_until' => now('Asia/Dhaka')->format('Y-m-d')]);
        $this->post('/reunion/cancel')->assertSessionHasNoErrors();
        $this->assertSame('void', $this->scan($ticket->code)->json('result'));

        // The member may change their mind until the money is sent.
        $this->actingAs($user)->post('/reunion/keep')->assertSessionHasNoErrors();
        $this->assertSame('confirmed', Registration::first()->status);
        $this->post('/reunion/cancel');

        $treasurer = User::factory()->member(1990)->role('treasurer')->create();
        $payment = Payment::first();
        $this->actingAs($treasurer)->get('/money')->assertInertia(fn (AssertableInertia $page) => $page->component('money', false)->has('refunds', 1));
        $this->post("/money/{$payment->id}/refund", ['refund_reference' => 'rf123456'])->assertSessionHasNoErrors();

        $this->assertSame(['refunded', 'RF123456'], [$payment->fresh()->status, $payment->fresh()->refund_reference]);
        $this->assertSame('cancelled', Registration::first()->status);
        $this->assertSame('void', $ticket->fresh()->status);
        $this->assertSame(0, Event::reunion()->seatsTaken());
        $this->assertStringContainsString((string) $payment->amount, end($this->sms->sent)[1]);
        $this->actingAs($user)->post('/reunion/keep')->assertSessionHasErrors('cancel');
    }

    public function test_no_refund_after_someone_has_entered(): void
    {
        $this->setPrices();
        $user = $this->registered();
        $this->assertSame('ok', $this->scan(Ticket::first()->code)->json('result'));
        $this->actingAs($user)->post('/reunion/cancel')->assertSessionHasErrors('cancel');
        $this->assertSame('confirmed', Registration::first()->status);
    }

    public function test_registration_closes(): void
    {
        Event::reunion()->update(['registration_closes_at' => now()->subMinute()]);
        $this->actingAs(User::factory()->member()->create())->post('/reunion/register', ['people' => $this->people('alumnus')])->assertSessionHasErrors('people');
    }
}
