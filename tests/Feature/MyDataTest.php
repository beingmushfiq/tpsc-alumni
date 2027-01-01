<?php

namespace Tests\Feature;

use App\Models\ContactRequest;
use App\Models\Event;
use App\Models\Payment;
use App\Models\Profile;
use App\Models\Registration;
use App\Models\User;
use App\Services\Sms\SmsSender;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class MyDataTest extends TestCase
{
    use RefreshDatabase;

    /** @var list<string> */
    private array $sent = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        Storage::fake('local');
        $this->mock(SmsSender::class)->shouldReceive('send')->andReturnUsing(function (string $phone, string $text) {
            $this->sent[] = "{$phone} {$text}";
        });
    }

    public function test_a_photo_is_redrawn_and_only_the_right_people_see_it(): void
    {
        $member = User::factory()->member(2005)->create();
        $this->actingAs($member)->post('/me/photo', ['photo' => UploadedFile::fake()->image('me.png', 900, 1200)])->assertSessionHasNoErrors();
        $first = Profile::find($member->id)->photo_path;
        $this->assertSame([640, 640, IMAGETYPE_JPEG], array_slice(getimagesizefromstring(Storage::disk('local')->get($first)), 0, 3));

        $this->get("/photos/{$member->id}")->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        $this->actingAs(User::factory()->member(1998)->create())->get("/photos/{$member->id}")->assertOk();
        $this->actingAs(User::factory()->member(2005, 'pending')->create())->get("/photos/{$member->id}")->assertNotFound();
        $this->app['auth']->forgetGuards();
        $this->get("/photos/{$member->id}")->assertRedirect('/login');

        $this->actingAs($member)->post('/me/photo', ['photo' => UploadedFile::fake()->image('new.jpg', 300, 300)]);
        Storage::disk('local')->assertMissing($first);
        $this->delete('/me/photo');
        $this->assertSame([], Storage::disk('local')->files('photos'));
    }

    public function test_a_pending_photo_is_for_the_own_representative_only(): void
    {
        $new = User::factory()->member(2005, 'pending')->create();
        $this->actingAs($new)->post('/me/photo', ['photo' => UploadedFile::fake()->image('me.jpg', 300, 300)]);

        $this->actingAs(User::factory()->member(2005)->role('batch_representative', 2005)->create())->get("/photos/{$new->id}")->assertOk();
        $this->actingAs(User::factory()->member(1998)->role('batch_representative', 1998)->create())->get("/photos/{$new->id}")->assertNotFound();
        $this->actingAs($new)->post('/me/photo', ['photo' => UploadedFile::fake()->createWithContent('x.jpg', '<?php')])->assertSessionHasErrors('photo');
    }

    public function test_representatives_hear_about_new_members_without_being_flooded(): void
    {
        $rep = User::factory()->member(2005)->role('batch_representative', 2005)->create();
        $admin = User::factory()->member(1990)->role('super_admin')->create();
        $this->artisan('members:remind');
        $this->assertSame([], $this->sent);

        User::factory()->count(2)->member(2005, 'pending')->create();
        User::factory()->member(1970, 'pending')->create();
        $this->artisan('members:remind');
        $this->assertCount(2, $this->sent);
        $this->assertStringContainsString('2', collect($this->sent)->first(fn ($line) => str_starts_with($line, $rep->phone)));
        $this->assertNotNull(collect($this->sent)->first(fn ($line) => str_starts_with($line, $admin->phone)));

        $this->travel(1)->days();
        $this->artisan('members:remind');
        $this->assertCount(2, $this->sent);
        User::factory()->member(2005, 'pending')->create();
        $this->artisan('members:remind');
        $this->assertCount(3, $this->sent);

        $this->travel(3)->days();
        $this->artisan('members:remind');
        $this->assertCount(5, $this->sent);
        $this->actingAs($rep)->get('/me')->assertInertia(fn (AssertableInertia $page) => $page->component('me', false)->where('me.counts./approvals', 3));
    }

    public function test_the_reunion_page_knows_the_seats_left(): void
    {
        $event = Event::reunion();
        $this->get('/reunion')->assertInertia(fn (AssertableInertia $page) => $page->component('page', false)->where('live.seats', null));
        $event->update(['seat_limit' => 10, 'status' => 'published']);
        $this->paid(User::factory()->member()->create());
        $this->get('/reunion')->assertInertia(fn (AssertableInertia $page) => $page->component('page', false)->where('live.seats', 9));
    }

    public function test_a_member_downloads_their_own_information(): void
    {
        $member = User::factory()->member(2005)->create();
        $this->paid($member);
        $stranger = User::factory()->member(2005)->create();

        $this->actingAs($member)->get('/me/data/download')->assertOk()
            ->assertSee($member->phone)->assertSee('AB12CD34')->assertSee('রহিম')->assertDontSee($stranger->phone);
    }

    public function test_deleting_the_account_removes_the_person_but_keeps_the_accounts(): void
    {
        $member = User::factory()->member(2005)->role('batch_representative', 2005)->create();
        $phone = $member->phone;
        $registration = $this->paid($member);
        $friend = User::factory()->member(2005)->create();
        ContactRequest::create(['from_user_id' => $friend->id, 'to_user_id' => $member->id]);
        $this->actingAs($member)->post('/me/photo', ['photo' => UploadedFile::fake()->image('me.jpg', 300, 300)]);

        $this->delete('/me', ['password' => 'wrong'])->assertSessionHasErrors('password');
        $this->delete('/me', ['password' => 'password'])->assertSessionHasErrors('delete');
        $registration->update(['status' => 'cancelled']);
        $this->delete('/me', ['password' => 'password'])->assertRedirect('/');
        $this->assertGuest();

        $gone = User::withTrashed()->with('profile')->find($member->id);
        $this->assertSame(["deleted-{$member->id}", null, 'Deleted member', null], [$gone->phone, $gone->password, $gone->profile->name_en, $gone->profile->photo_path]);
        $this->assertSame([], Storage::disk('local')->files('photos'));
        $this->assertDatabaseEmpty('contact_requests');
        $this->assertDatabaseMissing('attendees', ['name' => 'রহিম']);
        $this->assertDatabaseHas('payments', ['transaction_id' => 'AB12CD34', 'sender_phone' => null]);

        $treasurer = User::factory()->member()->role('treasurer')->create();
        $this->actingAs($treasurer)->get('/money/export')->assertOk();
        $this->get('/members')->assertInertia(fn (AssertableInertia $page) => $page->component('members', false)->has('people', 2));
        $this->assertNotNull(User::factory()->member()->create(['phone' => $phone]));
    }

    public function test_the_only_super_admin_and_money_owed_block_deletion(): void
    {
        $admin = User::factory()->member()->role('super_admin')->create();
        $this->actingAs($admin)->delete('/me', ['password' => 'password'])->assertSessionHasErrors('delete');

        $member = User::factory()->member()->create();
        $registration = $this->paid($member);
        Event::reunion()->update(['starts_at' => now()->subDays(3)]);
        $registration->update(['status' => 'cancelling']);
        $this->actingAs($member)->delete('/me', ['password' => 'password'])->assertSessionHasErrors('delete');
        $registration->update(['status' => 'confirmed']);
        $this->delete('/me', ['password' => 'password'])->assertSessionHasNoErrors();
    }

    private function paid(User $user): Registration
    {
        $registration = Registration::create(['event_id' => Event::reunion()->id, 'user_id' => $user->id, 'reference' => 'R'.str_pad($user->id, 9, '0', STR_PAD_LEFT), 'status' => 'confirmed', 'total_amount' => 1000]);
        $registration->attendees()->create(['type' => 'alumnus', 'name' => 'রহিম', 'price' => 1000]);
        Payment::create(['user_id' => $user->id, 'registration_id' => $registration->id, 'method' => 'bkash', 'transaction_id' => 'AB12CD34', 'sender_phone' => $user->phone, 'amount' => 1000, 'status' => 'confirmed']);

        return $registration;
    }
}
