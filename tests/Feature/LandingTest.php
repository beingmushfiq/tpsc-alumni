<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\TestCase;

class LandingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        Storage::fake('local');
    }

    public function test_a_shared_link_opens_at_its_batch_and_has_its_own_picture(): void
    {
        $response = $this->get('/?batch=1998')->assertInertia(fn (AssertableInertia $page) => $page->where('start', 1998));
        $response->assertSee('১৯৯৮ ব্যাচ, যোগ দিন')->assertSee('/share/1998.jpg?v=', false);
        $this->get('/?batch=1800')->assertInertia(fn (AssertableInertia $page) => $page->where('start', null));
        $this->get('/?batch[]=1')->assertOk();

        $picture = $this->get('/share/1998.jpg')->assertOk()->assertHeader('Content-Type', 'image/jpeg')->getContent();
        $this->assertSame([1200, 630], array_slice(getimagesizefromstring($picture), 0, 2));
        $this->get('/share/1800.jpg')->assertNotFound();
        $this->get('/share/1998.jpg');
        $this->assertCount(1, Storage::disk('local')->files('cards'));
    }

    public function test_members_find_the_page_at_their_own_batch(): void
    {
        $this->actingAs(User::factory()->member(2005)->create())->get('/')->assertInertia(fn (AssertableInertia $page) => $page->where('start', 2005));
        $this->get('/?batch=1975')->assertInertia(fn (AssertableInertia $page) => $page->where('start', 1975));
    }

    public function test_only_super_admins_sign_in_at_their_own_page(): void
    {
        $member = User::factory()->member()->create();
        $member->forceFill(['username' => 'member', 'password' => 'a long password'])->save();
        $admin = User::factory()->member()->role('super_admin')->create();
        $this->artisan('tpsc:admin', ['phone' => $admin->phone, '--username' => 'The Admin'])->expectsQuestion('Password for this account, at least 12 characters', 'a long password')->assertSuccessful();

        $this->get('/superadmin-login')->assertOk();
        $this->post('/superadmin-login', ['username' => 'member', 'password' => 'a long password'])->assertSessionHasErrors('password');
        $this->post('/superadmin-login', ['username' => 'The Admin', 'password' => 'wrong'])->assertSessionHasErrors('password');
        $this->assertGuest();
        $this->post('/superadmin-login', ['username' => 'The Admin', 'password' => 'a long password'])->assertRedirect('/admin');
        $this->assertAuthenticatedAs($admin);
    }

    public function test_the_demo_logins_work_on_a_developers_machine_only(): void
    {
        $this->seed();
        $login = ['phone' => 'Mushfiq', 'password' => '12345678'];
        $this->post('/login', $login)->assertSessionHasErrors('phone');

        $this->withoutMiddleware(ValidateCsrfToken::class);
        $this->app['env'] = 'local';
        $this->post('/login', $login)->assertRedirect('/me');
        $this->post('/logout');
        $this->post('/locale', ['locale' => 'en']);
        $this->post('/superadmin-login', ['username' => 'Super Admin', 'password' => '12345678'])->assertRedirect('/admin');
        $this->assertSame('en', User::where('username', 'Super Admin')->value('locale'));

        $this->app['env'] = 'production';
        $this->expectException(HttpException::class);
        $this->app->call([new DatabaseSeeder, 'run']);
    }
}
