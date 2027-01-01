<?php

namespace Tests\Feature;

use App\Models\Profile;
use App\Models\SiteDocument;
use App\Models\SiteVersion;
use App\Models\User;
use App\Site\SiteContent;
use App\Site\SiteRules;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class CmsTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        $this->admin = User::factory()->member(1990)->role('super_admin')->create();
    }

    /** @param array<string, mixed> $content */
    private function save(string $key, array $content, int $revision = 0)
    {
        return $this->actingAs($this->admin)->putJson('/cms', ['key' => $key, 'revision' => $revision, 'content' => $content]);
    }

    private function publish(): void
    {
        $this->actingAs($this->admin)->post('/cms/publish')->assertSessionHasNoErrors();
        $this->app->forgetScopedInstances();
    }

    private function default(string $key): array
    {
        return config('site_defaults')[$key];
    }

    public function test_only_a_super_admin_opens_the_cms(): void
    {
        foreach (['event_manager', 'treasurer', 'gate_volunteer'] as $role) {
            $this->actingAs(User::factory()->member(1995)->role($role)->create());
            $this->get('/cms')->assertForbidden();
            $this->putJson('/cms', ['key' => 'look', 'revision' => 0, 'content' => $this->default('look')])->assertForbidden();
            $this->postJson('/cms/publish')->assertForbidden();
        }

        $this->actingAs($this->admin)->get('/cms')->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('cms', false)->has('documents')->where('waiting', []));
    }

    public function test_the_starting_content_passes_its_own_rules(): void
    {
        foreach (config('site_defaults') as $key => $content) {
            $this->assertEquals($content, SiteRules::clean($key, $content), $key);
        }
    }

    public function test_a_draft_shows_only_after_publishing_and_can_be_restored(): void
    {
        $page = $this->default('page:about');
        $page['title']['bn'] = 'নতুন নাম';
        $this->save('page:about', $page)->assertOk()->assertJson(['revision' => 1, 'waiting' => ['page:about']]);
        $this->get('/about')->assertInertia(fn (AssertableInertia $show) => $show->where('page.title.bn', 'আমাদের কথা'));

        $this->publish();
        $this->get('/about')->assertInertia(fn (AssertableInertia $show) => $show->where('page.title.bn', 'নতুন নাম'));

        $versions = $this->getJson('/cms/versions?key=page:about')->assertJsonCount(2)->json();
        $this->assertSame('আমাদের কথা', $versions[1]['content']['title']['bn']);
        $this->save('page:about', $versions[1]['content'], 1)->assertOk();
        $this->publish();
        $this->get('/about')->assertInertia(fn (AssertableInertia $show) => $show->where('page.title.bn', 'আমাদের কথা'));
    }

    public function test_two_admins_do_not_overwrite_each_other(): void
    {
        $this->save('look', [...$this->default('look'), 'main' => '#112233'])->assertOk();
        $this->save('look', [...$this->default('look'), 'main' => '#445566'])->assertConflict();
        $this->assertSame('#112233', SiteDocument::find('look')->draft['main']);
    }

    public function test_discarding_goes_back_to_the_live_site(): void
    {
        $this->save('look', [...$this->default('look'), 'main' => '#112233']);
        $this->post('/cms/discard');
        $this->assertSame([], app(SiteContent::class)->waiting());
    }

    public function test_a_hidden_section_is_not_sent_to_visitors(): void
    {
        $page = $this->default('page:home');
        $page['sections'][1]['hidden'] = true;
        $this->save('page:home', $page)->assertOk();
        $this->publish();
        $this->get('/')->assertInertia(fn (AssertableInertia $show) => $show->has('page.sections', 4));
    }

    public function test_pages_are_added_and_removed_but_fixed_ones_stay(): void
    {
        $content = ['title' => ['bn' => 'ইতিহাস', 'en' => ''], 'menu' => true, 'sections' => []];
        $this->actingAs($this->admin);

        foreach (['login', 'home', 'about', 'Bad Slug', '../x', ''] as $slug) {
            $this->postJson('/cms/pages', ['slug' => $slug, 'content' => $content])->assertUnprocessable();
        }

        $this->postJson('/cms/pages', ['slug' => 'history', 'content' => $content])->assertOk();
        $this->get('/history')->assertNotFound();
        $this->publish();
        $this->get('/history')->assertOk()->assertInertia(fn (AssertableInertia $show) => $show->has('site.menu', 6));

        $this->deleteJson('/cms/pages', ['key' => 'page:home', 'revision' => 0])->assertUnprocessable();
        $this->deleteJson('/cms/pages', ['key' => 'page:history', 'revision' => 1])->assertOk();
        $this->publish();
        $this->get('/history')->assertNotFound();
        $this->assertSame(1, SiteVersion::where('doc_key', 'page:history')->count());
    }

    /** @return array<string, array{string, callable}> */
    public static function badContent(): array
    {
        return [
            'script link' => ['page:home', fn (array $page) => tap($page, fn (&$copy) => $copy['sections'][] = ['id' => 'x', 'type' => 'closing', 'fields' => ['href' => 'javascript:alert(1)']])],
            'link to another host' => ['page:home', fn (array $page) => tap($page, fn (&$copy) => $copy['sections'][] = ['id' => 'x', 'type' => 'closing', 'fields' => ['href' => '//evil.example']])],
            'unknown section' => ['page:home', fn (array $page) => tap($page, fn (&$copy) => $copy['sections'][0]['type'] = 'html')],
            'no Bangla title' => ['page:home', fn (array $page) => tap($page, fn (&$copy) => $copy['title']['bn'] = ' ')],
            'broken colour' => ['look', fn (array $look) => [...$look, 'main' => 'red;}']],
            'unknown font' => ['look', fn (array $look) => [...$look, 'font' => 'comic']],
            'built-in question removed' => ['form', fn (array $form) => ['questions' => array_slice($form['questions'], 1)]],
            'code left out of the SMS' => ['messages', fn (array $messages) => [...$messages, 'sms' => ['code' => ['bn' => 'আপনার কোড', 'en' => '']]]],
            'members list opened to all' => ['modules', fn (array $modules) => [...$modules, 'members' => ['on' => true, 'who' => 'everyone', 'year' => null]]],
        ];
    }

    #[DataProvider('badContent')]
    public function test_unsafe_or_broken_content_is_refused(string $key, callable $break): void
    {
        $this->save($key, $break($this->default($key)))->assertUnprocessable();
        $this->assertDatabaseEmpty('site_documents');
    }

    public function test_pictures_from_elsewhere_and_unknown_fields_are_dropped(): void
    {
        $page = $this->default('page:about');
        $page['sections'][0]['fields']['image'] = 'https://evil.example/x.png';
        $page['sections'][0]['fields']['extra'] = 'x';
        $fields = $this->save('page:about', $page)->assertOk()->json('content.sections.0.fields');
        $this->assertSame('', $fields['image']);
        $this->assertArrayNotHasKey('extra', $fields);
    }

    public function test_a_picture_is_uploaded_and_other_files_are_refused(): void
    {
        Storage::fake('public');
        $this->actingAs($this->admin);
        $path = $this->post('/cms/images', ['image' => UploadedFile::fake()->image('../../a.php.jpg')])->assertOk()->json('path');
        $this->assertMatchesRegularExpression('#^/storage/site/[a-z0-9]{24}\.jpg$#', $path);
        Storage::disk('public')->assertExists(substr($path, 9));

        foreach (['x.svg' => 'image/svg+xml', 'x.php' => 'text/php'] as $name => $type) {
            $this->postJson('/cms/images', ['image' => UploadedFile::fake()->create($name, 2, $type)])->assertUnprocessable();
        }
    }

    public function test_modules_open_for_the_chosen_people_only(): void
    {
        $mate = User::factory()->member(2005)->create();
        $other = User::factory()->member(1998)->create();
        $this->save('modules', [
            'reunion' => ['on' => true, 'who' => 'batch', 'year' => 2005],
            'members' => ['on' => false, 'who' => 'members', 'year' => null],
            'news' => ['on' => false, 'who' => 'everyone', 'year' => null],
        ])->assertOk();
        $this->publish();

        $this->actingAs($mate)->get('/reunion/register')->assertOk();
        $this->get('/reunion')->assertOk();
        $this->get('/members')->assertNotFound();
        $this->get('/news')->assertNotFound();
        $this->app->forgetScopedInstances();
        $this->actingAs($other)->get('/reunion/register')->assertNotFound();
        $this->get('/')->assertInertia(fn (AssertableInertia $show) => $show->where('site.modules', [])->has('site.menu', 2));
        auth()->logout();
        $this->get('/reunion')->assertRedirect('/login');
    }

    public function test_own_questions_are_asked_checked_and_kept(): void
    {
        $form = $this->default('form');
        $form['questions'][2]['required'] = true;
        $form['questions'][1]['hidden'] = true;
        $form['questions'][] = ['id' => 'house', 'kind' => 'many', 'name' => ['bn' => 'কোন হাউস?', 'en' => ''], 'required' => true, 'hidden' => false, 'options' => [
            ['id' => 'red', 'name' => ['bn' => 'লাল', 'en' => 'Red']], ['id' => 'blue', 'name' => ['bn' => 'নীল', 'en' => 'Blue']],
        ]];
        $this->save('form', $form)->assertOk();
        $this->publish();

        $member = User::factory()->member(2005)->create();
        $member->profile->update(['profession' => 'শিক্ষক']);
        $base = ['name' => 'রহিম', 'year' => 2005, 'phone_visibility' => 'request'];
        $this->actingAs($member->fresh())->post('/join/profile', [...$base, 'answers' => ['house' => ['green']]])->assertSessionHasErrors(['answers.city', 'answers.house.0']);
        $this->post('/join/profile', [...$base, 'answers' => ['city' => 'টঙ্গী', 'house' => ['red', 'blue']]])->assertSessionHasNoErrors();

        $profile = Profile::find($member->id);
        $this->assertSame(['টঙ্গী', 'শিক্ষক', ['house' => ['red', 'blue']]], [$profile->city, $profile->profession, $profile->answers]);
        $this->assertStringContainsString('কোন হাউস?', $this->actingAs($this->admin)->get('/admin/people/export')->streamedContent());
    }

    public function test_own_wording_reaches_sms_and_notices(): void
    {
        $messages = $this->default('messages');
        $messages['sms']['tickets'] = ['bn' => '{নাম}, টিকিট নিন: {লিংক}', 'en' => ''];
        $messages['screen']['Saved.'] = ['bn' => 'রাখা হলো।', 'en' => 'Kept.'];
        $this->save('messages', $messages)->assertOk();
        $this->publish();

        $source = config('site.sms.tickets.source');
        $this->assertSame('রহিম, টিকিট নিন: https://x.test', __($source, ['name' => 'রহিম', 'url' => 'https://x.test'], 'bn'));
        // Without English wording, an English reader gets the Bangla text.
        $this->assertStringStartsWith('Rahim, টিকিট', __($source, ['name' => 'Rahim', 'url' => 'u'], 'en'));
        $this->assertSame(['রাখা হলো।', 'Kept.'], [__('Saved.', [], 'bn'), __('Saved.', [], 'en')]);
    }
}
