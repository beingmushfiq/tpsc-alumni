<?php

namespace Tests\Feature;

use App\Models\AidApplication;
use App\Models\Donation;
use App\Models\Fund;
use App\Models\Membership;
use App\Models\Payment;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia;
use Tests\OpensModules;
use Tests\TestCase;

/** Funds, gifts, help and paid membership. */
class GivingTest extends TestCase
{
    use OpensModules, RefreshDatabase;

    private User $treasurer;

    private Fund $fund;

    private function start(): void
    {
        $this->open('giving', 'membership');
        Setting::put('bkash_number', '+8801700000000');
        $this->treasurer = User::factory()->member()->role('treasurer')->create();
        $this->actingAs($this->admin)->post('/funds', ['name_bn' => 'বৃত্তি তহবিল', 'type' => 'scholarship', 'target_amount' => 100000, 'status' => 'open'])->assertSessionHasNoErrors();
        $this->fund = Fund::firstOrFail();
    }

    /** @param array<string, mixed> $part */
    private function gift(string $transaction, array $part = []): void
    {
        $this->post("/giving/{$this->fund->id}", ['amount' => 5000, 'is_anonymous' => false, ...$this->money($transaction), ...$part])->assertSessionHasNoErrors();
        $user = auth()->user();
        $this->actingAs($this->treasurer)->post('/money/'.Payment::latest('id')->firstOrFail()->id, ['decision' => 'confirmed'])->assertSessionHasNoErrors();
        $user ? $this->actingAs($user) : auth()->logout();
    }

    public function test_visitors_give_and_only_matched_money_counts(): void
    {
        $this->start();
        auth()->logout();
        $this->post("/giving/{$this->fund->id}", ['amount' => 5000, 'is_anonymous' => false, ...$this->money('GIFT0001')])->assertSessionHasErrors('donor_name');
        $this->post("/giving/{$this->fund->id}", ['amount' => 5000, 'is_anonymous' => false, 'donor_name' => 'একজন শুভাকাঙ্ক্ষী', ...$this->money('GIFT0001')])->assertSessionHasNoErrors();
        $this->get('/giving')->assertInertia(fn (AssertableInertia $page) => $page->component('giving/index', false)->where('funds.0.raised', 0));
        $this->actingAs($this->treasurer)->get('/money')->assertInertia(fn (AssertableInertia $page) => $page->component('money', false)->where('payments.0.name', 'একজন শুভাকাঙ্ক্ষী')->where('payments.0.year', null));
        $this->post('/money/'.Payment::firstOrFail()->id, ['decision' => 'confirmed'])->assertSessionHasNoErrors();
        $this->get('/money/export')->assertOk();
        auth()->logout();
        $this->get("/giving/{$this->fund->id}")->assertInertia(fn (AssertableInertia $page) => $page->component('giving/show', false)->where('fund.raised', 5000)->where('gifts.0.name', 'একজন শুভাকাঙ্ক্ষী'));
    }

    public function test_an_unnamed_gift_never_shows_the_name(): void
    {
        $this->start();
        $this->actingAs(User::factory()->member(1998)->create());
        $this->gift('GIFT0002', ['is_anonymous' => true]);
        $this->get("/giving/{$this->fund->id}")->assertInertia(fn (AssertableInertia $page) => $page->component('giving/show', false)->where('gifts.0.name', null)->where('gifts.0.year', null));
    }

    public function test_help_is_private_decided_by_an_admin_and_paid_from_the_fund(): void
    {
        $this->start();
        $member = User::factory()->member()->create();
        $this->actingAs($member);
        $this->gift('GIFT0003');
        $this->post('/giving/help', ['fund_id' => $this->fund->id, 'applicant_name' => 'গোপন নাম', 'details' => 'গোপন কথা', 'amount_requested' => 4000])->assertSessionHasNoErrors();
        $this->assertStringNotContainsString('গোপন', DB::table('aid_applications')->value('details'));
        $this->get('/funds')->assertForbidden();
        $help = AidApplication::firstOrFail();
        $this->actingAs($this->treasurer)->post("/funds/help/{$help->id}", ['status' => 'approved', 'amount_approved' => 4000])->assertForbidden();
        $this->post("/funds/help/{$help->id}", ['status' => 'paid'])->assertNotFound();
        $this->actingAs($this->admin)->post("/funds/help/{$help->id}", ['status' => 'approved', 'amount_approved' => 4000])->assertSessionHasNoErrors();
        $this->post("/funds/help/{$help->id}", ['status' => 'paid'])->assertForbidden();
        $this->actingAs($this->treasurer)->post("/funds/help/{$help->id}", ['status' => 'paid'])->assertSessionHasNoErrors();
        $this->post('/funds/expenses', ['fund_id' => $this->fund->id, 'title' => 'খাতা', 'amount' => 1001, 'spent_on' => now('Asia/Dhaka')->format('Y-m-d')])->assertSessionHasErrors('amount');
        $this->get("/giving/{$this->fund->id}")->assertDontSee('গোপন')->assertInertia(fn (AssertableInertia $page) => $page->component('giving/show', false)->where('fund.spent', 4000)->has('expenses', 1));
    }

    public function test_membership_runs_from_the_day_it_is_matched_and_early_renewal_adds_a_year(): void
    {
        $this->start();
        $member = User::factory()->member()->create();
        $buy = fn (string $plan, int $amount, string $id) => $this->actingAs($member)->post('/membership', ['plan' => $plan, 'amount' => $amount, ...$this->money($id)]);
        $match = fn () => $this->actingAs($this->treasurer)->post('/money/'.Payment::latest('id')->firstOrFail()->id, ['decision' => 'confirmed']);
        $buy('annual', 500, 'MEMBER01')->assertSessionHasErrors('plan');
        $this->actingAs($this->admin)->post('/membership/fees', ['annual' => 500, 'lifetime' => 5000])->assertSessionHasNoErrors();
        $buy('annual', 500, 'MEMBER01')->assertSessionHasNoErrors();
        $buy('annual', 500, 'MEMBER02')->assertSessionHasErrors('plan');
        $match();
        $end = now('Asia/Dhaka')->startOfDay()->addYear()->subDay();
        $this->assertSame($end->format('Y-m-d'), Membership::current($member)->ends_on->format('Y-m-d'));
        $buy('annual', 500, 'MEMBER02')->assertSessionHasNoErrors();
        $match();
        $this->assertSame($end->copy()->addDay()->addYear()->subDay()->format('Y-m-d'), Membership::latest('id')->firstOrFail()->ends_on->format('Y-m-d'));
        $buy('lifetime', 5000, 'MEMBER03')->assertSessionHasNoErrors();
        $match();
        $this->assertSame('lifetime', Membership::current($member)->plan);
        $buy('annual', 500, 'MEMBER04')->assertSessionHasErrors('plan');
    }

    public function test_deleting_an_account_unnames_gifts_and_clears_open_requests(): void
    {
        $this->start();
        $this->actingAs(User::factory()->member()->create());
        $this->gift('GIFT0004');
        $this->post('/giving/help', ['fund_id' => $this->fund->id, 'applicant_name' => 'নাম', 'details' => 'কথা'])->assertSessionHasNoErrors();
        $this->delete('/me', ['password' => 'password'])->assertRedirect('/');
        $this->assertTrue(Donation::firstOrFail()->is_anonymous);
        $this->assertDatabaseEmpty('aid_applications');
    }
}
