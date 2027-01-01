<?php

namespace Tests\Feature;

use App\Models\Profile;
use App\Models\User;
use App\Services\Sms\SmsSender;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Inertia\Testing\AssertableInertia;
use Tests\FakeSms;
use Tests\TestCase;

class JoinTest extends TestCase
{
    use RefreshDatabase;

    private FakeSms $sms;

    protected function setUp(): void
    {
        parent::setUp();
        $this->sms = new FakeSms;
        $this->app->instance(SmsSender::class, $this->sms);
        $this->withoutVite();
    }

    public function test_a_new_member_joins_with_bangla_digits_and_fills_in_a_profile(): void
    {
        $this->post('/join', ['phone' => '০১৭১২-৩৪৫৬৭৮'])->assertRedirect('/join/code');
        $this->assertSame('+8801712345678', $this->sms->sent[0][0]);

        $code = strtr($this->sms->lastCode(), array_combine(range('0', '9'), mb_str_split('০১২৩৪৫৬৭৮৯')));
        $this->post('/join/code', ['code' => $code])->assertRedirect('/join/profile');
        $this->get('/me')->assertRedirect('/join/profile');

        $this->post('/join/profile', ['name' => 'রহিম উদ্দিন', 'year' => 2005, 'phone_visibility' => 'request', 'password' => 'long-enough'])
            ->assertSessionHasNoErrors()->assertRedirect('/reunion/register');

        $this->app['auth']->forgetGuards();
        $profile = Profile::first();
        $this->assertSame(['রহিম উদ্দিন', 'pending', 2005], [$profile->name_bn, $profile->fresh()->approval, $profile->batch->year]);
        $this->get('/members')->assertRedirect('/me');
    }

    public function test_a_code_stops_working_after_five_wrong_tries(): void
    {
        $this->post('/join', ['phone' => '01712345678']);
        $right = $this->sms->lastCode();
        $wrong = $right === '111111' ? '222222' : '111111';
        $this->withoutMiddleware(ThrottleRequests::class);

        foreach (range(1, 5) as $ignored) {
            $this->post('/join/code', ['code' => $wrong])->assertSessionHasErrors('code');
        }

        $this->post('/join/code', ['code' => $right])->assertSessionHasErrors('code');
        $this->assertGuest();
    }

    public function test_an_expired_code_is_refused(): void
    {
        $this->post('/join', ['phone' => '01712345678']);
        $this->travel(6)->minutes();
        $this->post('/join/code', ['code' => $this->sms->lastCode()])->assertSessionHasErrors('code');
    }

    public function test_codes_cannot_be_requested_in_a_burst(): void
    {
        $this->post('/join', ['phone' => '01712345678'])->assertRedirect();
        $this->post('/join', ['phone' => '+8801712345678'])->assertStatus(429);
    }

    public function test_password_sign_in_and_suspension(): void
    {
        $user = User::factory()->member()->create();
        $this->post('/login', ['phone' => $user->phone, 'password' => 'wrong'])->assertSessionHasErrors('password');
        $this->post('/login', ['phone' => $user->phone, 'password' => 'password'])->assertRedirect('/me');

        $user->forceFill(['status' => 'suspended'])->save();
        $this->app['auth']->forgetGuards();
        $this->get('/me')->assertRedirect('/login');
    }

    public function test_the_batch_is_fixed_after_approval(): void
    {
        $user = User::factory()->member(2005)->create();
        $this->actingAs($user)->post('/join/profile', ['name' => 'Rahim', 'year' => 2021, 'phone_visibility' => 'request'])
            ->assertSessionHasErrors('year');
    }

    public function test_the_home_page_shows_counts_but_no_names(): void
    {
        User::factory()->member(2005)->create();
        User::factory()->member(2005, 'pending')->create();

        $response = $this->get('/')->assertInertia(fn (AssertableInertia $page) => $page->component('page', false)->where('live.counts.2005', 1)->has('page.sections', 5));
        $response->assertDontSee('সদস্য ২০০৫');
        $this->get('/home')->assertNotFound();
    }
}
