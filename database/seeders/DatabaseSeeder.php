<?php

namespace Database\Seeders;

use App\Models\AidApplication;
use App\Models\Batch;
use App\Models\BloodRequest;
use App\Models\Club;
use App\Models\Donation;
use App\Models\DonorProfile;
use App\Models\Event;
use App\Models\Expense;
use App\Models\Fund;
use App\Models\JobPost;
use App\Models\MentorOffer;
use App\Models\MentorRequest;
use App\Models\Payment;
use App\Models\Post;
use App\Models\Profile;
use App\Models\Question;
use App\Models\Registration;
use App\Models\RoleAssignment;
use App\Models\Setting;
use App\Models\User;
use App\Services\TicketService;
use App\Site\SiteContent;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * Made-up people and content for trying every part of the platform on a developer's machine.
 * The logins are public (they stand in the README), so this refuses to run anywhere else.
 */
class DatabaseSeeder extends Seeder
{
    private const PASSWORD = '12345678';

    /** @var array<string, User> */
    private array $people = [];

    public function run(SiteContent $site, TicketService $tickets): void
    {
        abort_unless(app()->environment('local', 'testing'), 1, 'The demo logins are public, so they only belong on a developer\'s machine (APP_ENV=local).');

        $this->people();
        $this->openEverything($site);
        $this->reunion($tickets);
        $this->events();
        $this->clubs();
        $this->funds();
        $this->helpingEachOther();
        $this->souvenir();
    }

    private function people(): void
    {
        $people = [
            // key, number, username, Bangla name, English name, batch, profession, city, roles
            ['admin', '01700000001', 'Super Admin', 'সুপার অ্যাডমিন', 'Super Admin', 1998, 'সংগঠক', 'টঙ্গী', ['super_admin', 'treasurer']],
            ['mushfiq', '01700000002', 'Mushfiq', 'মুশফিক', 'Mushfiq', 2016, null, 'টঙ্গী', []],
            ['mahbub', '01700000003', 'Mahbub', 'মাহবুব আলম', 'Mahbub Alam', 2005, 'শিক্ষক', 'টঙ্গী', ['batch_representative']],
            ['tanvir', '01700000004', 'Tanvir', 'তানভীর হাসান', 'Tanvir Hasan', 2019, 'শিক্ষার্থী', 'গাজীপুর', ['gate_volunteer']],
            ['nasrin', '01700000005', 'Nasrin', 'নাসরিন সুলতানা', 'Nasrin Sultana', 1998, 'ব্যাংকার', 'ঢাকা', ['treasurer']],
            ['farhana', '01700000006', null, 'ফারহানা ইয়াসমিন', 'Farhana Yasmin', 2016, 'সফটওয়্যার প্রকৌশলী', 'ঢাকা', []],
            ['kamrul', '01700000007', null, 'কামরুল ইসলাম', 'Kamrul Islam', 1991, 'আইনজীবী', 'ঢাকা', []],
            ['rumana', '01700000008', null, 'রুমানা পারভীন', 'Rumana Parveen', 2001, 'শিক্ষক', 'সিলেট', []],
        ];

        foreach ($people as [$key, $phone, $username, $nameBn, $nameEn, $year, $profession, $city, $roles]) {
            $this->people[$key] = $this->person($phone, $username, $nameBn, $nameEn, $year, $profession, $city);

            foreach ($roles as $role) {
                RoleAssignment::create([
                    'user_id' => $this->people[$key]->id,
                    'role' => $role,
                    'batch_id' => $role === 'batch_representative' ? $this->people[$key]->profile->batch_id : null,
                ]);
            }
        }

        // Waiting, so that approval can be tried.
        $this->person('01700000009', null, 'রহিম উদ্দিন', 'Rahim Uddin', 2005, 'ব্যবসায়ী', 'ঢাকা', 'pending');
        $this->person('01700000010', null, 'সুমাইয়া খান', 'Sumaiya Khan', 2016, 'শিক্ষার্থী', 'ঢাকা', 'pending');
    }

    private function person(string $phone, ?string $username, string $nameBn, string $nameEn, int $year, ?string $profession, string $city, string $approval = 'approved'): User
    {
        $user = new User;
        $user->forceFill(['phone' => "+88{$phone}", 'phone_verified_at' => now(), 'username' => $username, 'password' => self::PASSWORD])->save();
        $batch = Batch::firstOrCreate(['exam' => 'SSC', 'year' => $year]);
        $profile = new Profile(['name_bn' => $nameBn, 'name_en' => $nameEn, 'batch_id' => $batch->id, 'city' => $city, 'profession' => $profession]);
        $profile->forceFill(['user_id' => $user->id, 'approval' => $approval])->save();

        return $user->load('profile');
    }

    /** Most modules start switched off on a new site. Here all of them are on. */
    private function openEverything(SiteContent $site): void
    {
        $modules = array_map(fn (array $module) => [...$module, 'on' => true], $site->get('modules'));
        $site->saveDraft('modules', $modules, $site->drafts()['modules']['revision'], $this->people['admin']->id);
        $site->publish($this->people['admin']->id);

        // Not real numbers. Nobody should send money to them.
        Setting::put('bkash_number', '+8801700000000');
        Setting::put('nagad_number', '+8801700000000');
        Setting::put('membership_annual', 500);
        Setting::put('membership_lifetime', 5000);
    }

    private function reunion(TicketService $tickets): void
    {
        $reunion = Event::where('slug', Event::REUNION)->firstOrFail();
        $reunion->update(['seat_limit' => 1500]);
        $reunion->prices()->createMany([
            ['attendee_type' => 'alumnus', 'batch_year_from' => 1947, 'batch_year_to' => 2019, 'amount' => 1500],
            ['attendee_type' => 'alumnus', 'batch_year_from' => 2020, 'amount' => 1000],
            ['attendee_type' => 'spouse', 'amount' => 1200],
            ['attendee_type' => 'child', 'amount' => 600],
            ['attendee_type' => 'guest', 'amount' => 1500],
        ]);

        $paid = $this->registration($reunion, 'nasrin', 'confirmed', [
            ['type' => 'alumnus', 'name' => 'নাসরিন সুলতানা', 'tshirt_size' => 'M', 'food_choice' => 'regular', 'price' => 1500],
            ['type' => 'child', 'name' => 'আদিবা সুলতানা', 'tshirt_size' => 'S', 'food_choice' => 'regular', 'price' => 600],
        ]);
        $this->payment('nasrin', 2100, 'confirmed', ['registration_id' => $paid->id]);
        $tickets->issueIfReady($paid);

        $waiting = $this->registration($reunion, 'farhana', 'submitted', [
            ['type' => 'alumnus', 'name' => 'ফারহানা ইয়াসমিন', 'tshirt_size' => 'M', 'food_choice' => 'regular', 'price' => 1500],
        ]);
        $this->payment('farhana', 1500, 'submitted', ['registration_id' => $waiting->id]);
    }

    /** @param  list<array<string, mixed>>  $people */
    private function registration(Event $event, string $who, string $status, array $people): Registration
    {
        $registration = Registration::create([
            'event_id' => $event->id,
            'user_id' => $this->people[$who]->id,
            'reference' => 'TP'.Str::upper(Str::random(8)),
            'status' => $status,
            'total_amount' => array_sum(array_column($people, 'price')),
        ]);
        $registration->attendees()->createMany($people);

        return $registration;
    }

    /** @param  array<string, int>  $for */
    private function payment(?string $who, int $amount, string $status, array $for): void
    {
        Payment::create([
            'user_id' => $who ? $this->people[$who]->id : null,
            'method' => 'bkash',
            'transaction_id' => 'SAMPLE'.Str::upper(Str::random(6)),
            'sender_phone' => '+8801700000000',
            'amount' => $amount,
            'status' => $status,
            'reviewed_by' => $status === 'confirmed' ? $this->people['admin']->id : null,
            'reviewed_at' => $status === 'confirmed' ? now() : null,
            ...$for,
        ]);
    }

    /** A whole hour in Bangladesh, some days from now. */
    private function at(int $days, int $hour): Carbon
    {
        return now('Asia/Dhaka')->addDays($days)->setTime($hour, 0)->utc();
    }

    private function events(): void
    {
        $match = Event::create([
            'slug' => 'football-match', 'title_bn' => 'প্রাক্তনদের ফুটবল ম্যাচ', 'title_en' => 'Alumni football match',
            'about' => "জোড় ব্যাচ বনাম বিজোড় ব্যাচ। সকালের নাশতা আর দুপুরের খাবার আছে।\n\nএটি একটি নমুনা অনুষ্ঠান।",
            'venue' => 'স্কুলের মাঠ', 'starts_at' => $this->at(28, 9), 'seat_limit' => 120, 'status' => 'published',
        ]);
        $match->prices()->createMany([['attendee_type' => 'alumnus', 'amount' => 300], ['attendee_type' => 'guest', 'amount' => 200]]);

        $books = Event::create([
            'slug' => 'book-evening', 'title_bn' => 'বই নিয়ে আড্ডা', 'title_en' => 'An evening of books',
            'about' => "যে বইটি বদলে দিয়েছে, সেটি সঙ্গে আনুন।\n\nএটি একটি নমুনা অনুষ্ঠান।",
            'venue' => 'স্কুলের গ্রন্থাগার', 'starts_at' => $this->at(14, 16), 'seat_limit' => 40, 'status' => 'published',
        ]);
        $books->prices()->create(['attendee_type' => 'alumnus', 'amount' => 0]);
    }

    private function clubs(): void
    {
        $club = fn (string $slug, string $bn, string $en, string $category, string $about, string $rule = 'open') => Club::create([
            'slug' => $slug, 'name_bn' => $bn, 'name_en' => $en, 'category' => $category, 'about' => $about, 'join_rule' => $rule,
        ]);
        $english = $club('english-circle', 'ইংরেজি আড্ডা', 'English Circle', 'language', 'প্রতি শুক্রবার সবাই মিলে ইংরেজিতে কথা বলি। ভুল হলে কেউ হাসে না।');
        $books = $club('literature-club', 'সাহিত্য ক্লাব', 'Literature Club', 'literature', 'মাসে একটি বই, মাসে একটি আসর।');
        $skills = $club('skill-lab', 'দক্ষতা কর্মশালা', 'Skill Lab', 'skill', 'স্প্রেডশিট, সিভি, উপস্থাপনা। যা কাজে লাগে, হাতে কলমে।', 'request');

        foreach ([[$english, 'rumana', 'president'], [$english, 'farhana', 'member'], [$books, 'kamrul', 'president'], [$skills, 'farhana', 'president']] as [$of, $who, $role]) {
            $of->members()->create(['user_id' => $this->people[$who]->id, 'role' => $role]);
        }

        $talk = $english->courses()->create([
            'title' => 'তিন মাসের কথোপকথন কোর্স', 'about' => 'একেবারে শুরু থেকে। সপ্তাহে দুই দিন, অনলাইনে।',
            'trainer_name' => 'রুমানা পারভীন', 'fee' => 600, 'seat_limit' => 25, 'min_attendance_percent' => 75, 'status' => 'open',
        ]);
        $skills->courses()->create([
            'title' => 'এক্সেলের প্রথম পাঠ', 'about' => 'হিসাব রাখা, তালিকা করা, ছাপানো।',
            'trainer_name' => 'ফারহানা ইয়াসমিন', 'fee' => 0, 'seat_limit' => 30, 'min_attendance_percent' => 80, 'status' => 'open',
        ]);
        $english->sessions()->create(['title' => 'শুক্রবারের আড্ডা', 'place' => 'স্কুলের গ্রন্থাগার', 'starts_at' => $this->at(7, 17), 'ends_at' => $this->at(7, 18)]);
        $english->sessions()->create(['course_id' => $talk->id, 'title' => 'প্রথম ক্লাস', 'online_url' => 'https://example.com', 'starts_at' => $this->at(10, 20), 'ends_at' => $this->at(10, 21)]);
        $english->materials()->create(['title' => 'প্রতিদিনের ৫০টি বাক্য', 'url' => 'https://example.com', 'added_by' => $this->people['rumana']->id]);
    }

    private function funds(): void
    {
        $scholarship = Fund::create([
            'name_bn' => 'শিক্ষাবৃত্তি তহবিল', 'name_en' => 'Scholarship fund', 'type' => 'scholarship', 'target_amount' => 100000,
            'about' => "স্কুলের যেসব ছাত্রছাত্রীর ফরম পূরণ বা বই কেনা আটকে যায়, তাদের জন্য।\n\nসব অঙ্ক নমুনা।",
        ]);
        Fund::create(['name_bn' => 'জরুরি সহায়তা তহবিল', 'name_en' => 'Emergency fund', 'type' => 'emergency', 'about' => "চিকিৎসা বা দুর্ঘটনায় প্রাক্তনদের পাশে থাকতে।\n\nসব অঙ্ক নমুনা।"]);

        foreach ([['kamrul', 20000, 'confirmed'], ['nasrin', 15000, 'confirmed'], ['rumana', 3000, 'submitted']] as [$who, $amount, $status]) {
            $gift = Donation::create(['fund_id' => $scholarship->id, 'user_id' => $this->people[$who]->id, 'amount' => $amount]);
            $this->payment($who, $amount, $status, ['donation_id' => $gift->id]);
        }

        Expense::create(['fund_id' => $scholarship->id, 'title' => 'একটি শিক্ষাবৃত্তি', 'amount' => 6000, 'spent_on' => now()->subDays(5), 'recorded_by' => $this->people['admin']->id]);
        AidApplication::create([
            'fund_id' => $scholarship->id, 'submitted_by' => $this->people['mahbub']->id, 'applicant_name' => 'দশম শ্রেণির একজন ছাত্রী',
            'details' => 'এসএসসির ফরম পূরণের টাকা দরকার। এটি একটি নমুনা আবেদন।', 'amount_requested' => 2500,
        ]);
    }

    /** Blood, jobs, mentors and questions. */
    private function helpingEachOther(): void
    {
        foreach ([['mahbub', 'O+', 'gazipur'], ['farhana', 'A+', 'dhaka'], ['kamrul', 'B+', 'dhaka'], ['tanvir', 'O+', 'gazipur']] as [$who, $group, $district]) {
            DonorProfile::create(['user_id' => $this->people[$who]->id, 'blood_group' => $group, 'district' => $district]);
        }

        BloodRequest::create([
            'user_id' => $this->people['nasrin']->id, 'blood_group' => 'O+', 'bags' => 2, 'hospital' => 'নমুনা হাসপাতাল, ঢাকা', 'district' => 'dhaka',
            'area' => 'উত্তরা', 'contact_phone' => $this->people['nasrin']->phone, 'needed_by' => $this->at(2, 9), 'note' => 'অস্ত্রোপচার সকালে।',
        ]);

        foreach ([
            ['farhana', 'জুনিয়র ওয়েব ডেভেলপার', 'নমুনা সফটওয়্যার', 'dhaka', 'it', 'full_time', 'নতুনরাও আবেদন করতে পারেন। কাজ শেখানো হবে।'],
            ['kamrul', 'চেম্বার সহকারী', 'নমুনা ল চেম্বার', 'dhaka', 'law', 'part_time', 'বিকেলে তিন ঘণ্টা কাজ।'],
        ] as [$who, $title, $company, $city, $field, $type, $text]) {
            JobPost::create([
                'user_id' => $this->people[$who]->id, 'title' => $title, 'company' => $company, 'city' => $city, 'field' => $field, 'type' => $type,
                'description' => "{$text}\n\nএটি একটি নমুনা।", 'how_to_apply' => 'jobs@example.com', 'deadline' => now()->addDays(20),
            ]);
        }

        $coding = MentorOffer::create(['user_id' => $this->people['farhana']->id, 'topic' => 'প্রোগ্রামিং শেখা শুরু করা', 'details' => 'কোথা থেকে শুরু করবেন, প্রথম চাকরি কীভাবে খুঁজবেন। সপ্তাহে একদিন অনলাইনে।']);
        MentorOffer::create(['user_id' => $this->people['nasrin']->id, 'topic' => 'ব্যাংকের চাকরির প্রস্তুতি', 'details' => 'লিখিত ও ভাইভা দুটোই। শুক্রবার বিকেলে ফোনে কথা বলতে পারি।']);
        MentorRequest::create(['mentor_offer_id' => $coding->id, 'user_id' => $this->people['tanvir']->id, 'note' => 'ওয়েব শিখছি, কোন দিকে এগোব বুঝতে পারছি না।']);

        $question = Question::create(['user_id' => $this->people['tanvir']->id, 'title' => 'পুরোনো মার্কশিট হারালে কীভাবে তুলব?', 'body' => '২০১৯ সালের এসএসসি।']);
        $question->answers()->create(['user_id' => $this->people['mahbub']->id, 'body' => 'স্কুলের অফিস থেকে প্রত্যয়ন নিয়ে বোর্ডে আবেদন করতে হয়।']);
    }

    private function souvenir(): void
    {
        foreach ([
            ['rumana', 'কাঠের বেঞ্চের দিনগুলো', 'টিনের চালে বৃষ্টি নামলে স্যারের গলা আর শোনা যেত না। আমরা তখন জানালার ধারে বসে মাঠ দেখতাম।', 'published'],
            ['kamrul', 'শেষ ঘণ্টার পর', 'শেষ ঘণ্টা পড়লেই মাঠের দিকে দৌড়। কে আগে গোলপোস্ট ধরবে, তাই নিয়ে রোজ ঝগড়া।', 'published'],
            ['mahbub', 'দেয়াল পত্রিকা', 'হাতে লেখা আমাদের প্রথম পত্রিকা। বানান ভুল ছিল সাতটি, পাঠক ছিল পুরো স্কুল।', 'submitted'],
        ] as [$who, $title, $text, $status]) {
            Post::create([
                'type' => 'souvenir', 'user_id' => $this->people[$who]->id, 'batch_id' => $this->people[$who]->profile->batch_id, 'title' => $title,
                'body' => "{$text}\n\nএটি একটি নমুনা লেখা।", 'status' => $status, 'published_at' => $status === 'published' ? now() : null,
            ]);
        }
    }
}
