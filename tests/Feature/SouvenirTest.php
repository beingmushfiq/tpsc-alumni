<?php

namespace Tests\Feature;

use App\Models\Photo;
use App\Models\Post;
use App\Models\User;
use App\Site\SiteContent;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

class SouvenirTest extends TestCase
{
    use RefreshDatabase;

    private User $member;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        Storage::fake('local');
        $this->member = User::factory()->member(1998)->create();
        $this->admin = User::factory()->member(1990)->role('super_admin')->create();
    }

    public function test_writing_appears_only_after_a_super_admin_approves_it(): void
    {
        $this->actingAs(User::factory()->member(2005, 'pending')->create())->get('/contribute')->assertRedirect();
        $post = $this->write(['year' => 2010]);
        $this->assertSame(1998, $post->batch->year);
        $this->get("/souvenir/{$post->id}")->assertNotFound();
        $this->get('/review')->assertForbidden();
        $this->post("/review/writing/{$post->id}", ['decision' => 'published'])->assertForbidden();

        $this->actingAs($this->admin)->post("/review/writing/{$post->id}", ['decision' => 'published', 'title' => 'সেই মাঠ', 'body' => $post->body, 'version' => $post->updated_at->getTimestamp()])->assertSessionHasNoErrors();
        $this->actingAs($this->member)->get("/souvenir/{$post->id}")->assertInertia(fn (AssertableInertia $page) => $page->component('souvenir/read', false)->where('post.title', 'সেই মাঠ')->where('post.year', 1998));
        $this->get('/souvenir')->assertInertia(fn (AssertableInertia $page) => $page->component('page', false)->has('live.writings', 1));
        $this->get('/souvenir/writings?q=মাঠ&year=1998')->assertInertia(fn (AssertableInertia $page) => $page->component('souvenir/writings', false)->has('posts', 1));
        $this->get('/batches/1998')->assertInertia(fn (AssertableInertia $page) => $page->component('batch', false)->has('writings', 1)->has('people', 1));
    }

    public function test_returned_writing_is_corrected_and_sent_again(): void
    {
        $post = $this->write();
        $version = $post->updated_at->getTimestamp();
        $this->actingAs($this->admin)->post("/review/writing/{$post->id}", ['decision' => 'rejected'])->assertSessionHasErrors('reason');
        $this->post("/review/writing/{$post->id}", ['decision' => 'rejected', 'reason' => 'সালটি দেখুন'])->assertSessionHasNoErrors();

        $this->travel(5)->seconds();
        $this->actingAs(User::factory()->member()->create())->post('/contribute/writing', $this->text(['id' => $post->id]))->assertNotFound();
        $this->actingAs($this->member)->post('/contribute/writing', $this->text(['id' => $post->id, 'title' => 'নতুন']))->assertSessionHasNoErrors();
        $this->assertSame(['submitted', null, 'নতুন'], array_values($post->fresh()->only(['status', 'reason', 'title'])));

        // An admin who still has the old text open cannot publish over the new one.
        $this->actingAs($this->admin)->post("/review/writing/{$post->id}", ['decision' => 'published', 'title' => 'পুরোনো', 'version' => $version]);
        $this->assertSame('submitted', $post->fresh()->status);
    }

    public function test_photos_are_private_until_published_and_leave_no_files_behind(): void
    {
        $this->actingAs($this->member)->post('/contribute/photo', ['photo' => UploadedFile::fake()->image('a.jpg', 2400, 1200), 'caption' => 'মাঠ', 'taken_year' => 1997])->assertCreated();
        $photo = Photo::firstOrFail();
        $this->assertSame([1800, 900], [$photo->width, $photo->height]);
        $other = User::factory()->member()->create();
        $this->get("/pictures/small/{$photo->id}")->assertOk();
        $this->actingAs($other)->get("/pictures/large/{$photo->id}")->assertNotFound();

        $this->actingAs($this->admin)->post("/review/photo/{$photo->id}", ['decision' => 'published', 'caption' => 'স্কুলের মাঠ', 'album' => '১৯৯৭'])->assertSessionHasNoErrors();
        $this->actingAs($other)->get("/pictures/large/{$photo->id}")->assertOk();
        $this->get('/gallery?decade=1990')->assertInertia(fn (AssertableInertia $page) => $page->component('souvenir/gallery', false)->has('photos', 1)->where('albums.0.title', '১৯৯৭')->where('decades', [1990]));
        $this->get('/gallery?decade=2000')->assertInertia(fn (AssertableInertia $page) => $page->component('souvenir/gallery', false)->has('photos', 0));
        $this->delete("/contribute/photo/{$photo->id}")->assertNotFound();

        $this->app['auth']->forgetGuards();
        $this->get("/pictures/small/{$photo->id}")->assertOk();
        $this->openTo('members');
        $this->app['auth']->forgetGuards();
        $this->get("/pictures/small/{$photo->id}")->assertNotFound();
        $this->actingAs($this->member)->delete("/contribute/photo/{$photo->id}")->assertRedirect();
        $this->assertSame([], Storage::disk('local')->allFiles());
    }

    public function test_a_memory_belongs_to_the_batch_of_the_person_remembered(): void
    {
        $post = $this->write(['type' => 'memorial', 'title' => 'করিম', 'year' => 1975, 'photo' => UploadedFile::fake()->image('k.jpg', 400, 600)]);
        $this->actingAs($this->admin)->post("/review/writing/{$post->id}", ['decision' => 'published', 'version' => $post->updated_at->getTimestamp()]);

        $this->get('/batches/1975')->assertInertia(fn (AssertableInertia $page) => $page->component('batch', false)->where('remembered.0.title', 'করিম')->has('writings', 0));
        $this->get("/pictures/cover/{$post->id}")->assertOk();
        $this->get('/souvenir/writings')->assertInertia(fn (AssertableInertia $page) => $page->component('souvenir/writings', false)->has('posts', 0));
        $this->get('/batches/1900')->assertNotFound();
    }

    public function test_visitors_see_the_souvenir_only_when_it_is_opened_to_them(): void
    {
        $post = $this->write();
        $post->update(['status' => 'published', 'published_at' => now()]);
        $this->app['auth']->forgetGuards();
        $this->get("/souvenir/{$post->id}")->assertOk();

        $this->openTo('members');
        $this->app['auth']->forgetGuards();
        $this->get('/souvenir')->assertRedirect('/login');
        $this->get("/souvenir/{$post->id}")->assertRedirect('/login');

        $this->openTo('everyone');
        $this->app['auth']->forgetGuards();
        $this->get("/souvenir/{$post->id}")->assertOk();
        // Names of living members stay with approved members.
        $this->get('/batches/1998')->assertInertia(fn (AssertableInertia $page) => $page->component('batch', false)->where('people', null)->where('count', 1)->has('writings', 1));
    }

    private function openTo(string $who): void
    {
        $site = app(SiteContent::class);
        $modules = $site->get('modules');
        $modules['souvenir']['who'] = $modules['batches']['who'] = $who;
        $site->saveDraft('modules', $modules, $site->drafts()['modules']['revision'], $this->admin->id);
        $site->publish($this->admin->id);
    }

    public function test_sending_stops_after_the_last_day_but_corrections_do_not(): void
    {
        $post = $this->write();
        $this->actingAs($this->admin)->post('/review/settings', ['until' => now('Asia/Dhaka')->subDay()->format('Y-m-d')])->assertSessionHasNoErrors();
        $this->actingAs($this->member)->post('/contribute/writing', $this->text())->assertSessionHasErrors('title');
        $this->postJson('/contribute/photo', ['photo' => UploadedFile::fake()->image('a.jpg', 300, 300)])->assertStatus(422);
        $this->post('/contribute/writing', $this->text(['id' => $post->id]))->assertSessionHasNoErrors();
    }

    public function test_deleting_an_account_takes_its_writing_and_photos_along(): void
    {
        $this->write(['photo' => UploadedFile::fake()->image('k.jpg', 400, 600)]);
        $this->post('/contribute/photo', ['photo' => UploadedFile::fake()->image('a.jpg', 300, 300)])->assertCreated();
        $this->get('/me/data/download')->assertOk()->assertSee('মাঠের গল্প');
        $this->delete('/me', ['password' => 'password'])->assertRedirect('/');

        $this->assertDatabaseEmpty('posts');
        $this->assertDatabaseEmpty('photos');
        $this->assertSame([], Storage::disk('local')->allFiles());
    }

    /** @param array<string, mixed> $part */
    private function text(array $part = []): array
    {
        return ['type' => 'souvenir', 'title' => 'মাঠের গল্প', 'body' => 'টিফিনের সময় মাঠে নামতাম।', 'year' => 1998, ...$part];
    }

    /** @param array<string, mixed> $part */
    private function write(array $part = []): Post
    {
        $this->actingAs($this->member)->post('/contribute/writing', $this->text($part))->assertSessionHasNoErrors();

        return Post::latest('id')->firstOrFail();
    }
}
