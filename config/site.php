<?php

/*
 * What a super admin can choose in the CMS. The words, pictures and order live in the database;
 * the starting content is in config/site_defaults.php.
 *
 * Field kinds: text and long hold Bangla and English, image and link hold one address,
 * choice holds one of its options, list holds rows of smaller fields.
 */

$text = fn (string $bn, string $en) => ['kind' => 'text', 'name' => ['bn' => $bn, 'en' => $en]];
$long = fn (string $bn, string $en) => ['kind' => 'long', 'name' => ['bn' => $bn, 'en' => $en]];
$image = fn (string $bn, string $en) => ['kind' => 'image', 'name' => ['bn' => $bn, 'en' => $en]];
$link = fn (string $bn, string $en) => ['kind' => 'link', 'name' => ['bn' => $bn, 'en' => $en]];
$list = fn (string $bn, string $en, array $fields) => ['kind' => 'list', 'name' => ['bn' => $bn, 'en' => $en], 'fields' => $fields];

$title = $text('শিরোনাম', 'Heading');
$body = $long('লেখা', 'Text');
$button = $text('বোতামের লেখা', 'Button text');
$href = $link('বোতাম কোথায় নেবে', 'Where the button goes');
$ground = ['kind' => 'choice', 'name' => ['bn' => 'পেছনের রং', 'en' => 'Background'], 'options' => [
    'white' => ['bn' => 'সাদা', 'en' => 'White'],
    'black' => ['bn' => 'কালো', 'en' => 'Black'],
    'gold' => ['bn' => 'সোনালি', 'en' => 'Gold'],
]];
$count = ['kind' => 'choice', 'name' => ['bn' => 'বাকি দিন ও আসন', 'en' => 'Days and seats left'], 'options' => [
    'show' => ['bn' => 'দেখান', 'en' => 'Show'],
    'hide' => ['bn' => 'লুকান', 'en' => 'Hide'],
]];

return [
    'sections' => [
        'wall' => ['name' => ['bn' => 'বছরের দেয়াল', 'en' => 'Wall of years'], 'fields' => ['title' => $title, 'button' => $text('বোতামের লেখা, {বছর} বসবে', 'Button text, {year} is filled in'), 'image' => $image('ছবি', 'Photo'), 'items' => $list('বছরের কথা ও পুরোনো ছবি', 'Facts and old photos', ['title' => $text('বছর, যেমন ১৯৯০', 'Year, such as 1990'), 'text' => $text('স্কুলে কী হয়েছিল, শুধু ওই বছরে দেখা যাবে', 'What happened at school, shown on that year only'), 'image' => $image('পুরোনো ছবি, ওই বছর থেকে পরের ছবি পর্যন্ত', 'Old photo, from that year until the next photo')])]],
        'strip' => ['name' => ['bn' => 'পুনর্মিলনীর ফিতা', 'en' => 'Reunion strip'], 'fields' => ['title' => $title, 'button' => $button, 'count' => $count]],
        'ledger' => ['name' => ['bn' => 'ব্যাচের খাতা', 'en' => 'Batch ledger'], 'fields' => ['title' => $title, 'text' => $body, 'button' => $button]],
        'months' => ['name' => ['bn' => 'বড় ধাপের তালিকা', 'en' => 'Large steps'], 'fields' => ['title' => $title, 'items' => $list('ধাপ', 'Steps', ['title' => $text('বড় লেখা', 'Large words'), 'text' => $body]), 'text' => $long('নিচের লেখা', 'Text below')]],
        'ticket' => ['name' => ['bn' => 'টিকিটের নিয়ম', 'en' => 'How the ticket works'], 'fields' => ['title' => $title, 'text' => $body]],
        'register' => ['name' => ['bn' => 'পুনর্মিলনীর রেজিস্ট্রেশন', 'en' => 'Reunion registration'], 'fields' => ['title' => $title, 'text' => $body, 'button' => $button, 'count' => $count]],
        'asks' => ['name' => ['bn' => 'প্রশ্ন ও উত্তর', 'en' => 'Questions and answers'], 'fields' => ['title' => $title, 'items' => $list('প্রশ্ন', 'Questions', ['title' => $text('প্রশ্ন', 'Question'), 'text' => $long('উত্তর', 'Answer')])]],
        'text' => ['name' => ['bn' => 'লেখা', 'en' => 'Text'], 'fields' => ['title' => $title, 'text' => $body, 'button' => $button, 'href' => $href, 'ground' => $ground]],
        'photo' => ['name' => ['bn' => 'ছবি ও লেখা', 'en' => 'Photo and text'], 'fields' => ['image' => $image('ছবি', 'Photo'), 'alt' => $text('ছবিতে কী আছে', 'What the photo shows'), 'title' => $title, 'text' => $body, 'ground' => $ground]],
        'numbers' => ['name' => ['bn' => 'বড় সংখ্যা', 'en' => 'Large numbers'], 'fields' => ['title' => $title, 'items' => $list('সংখ্যা', 'Numbers', ['title' => $text('সংখ্যা', 'Number'), 'text' => $body])]],
        'people' => ['name' => ['bn' => 'কমিটির সদস্য', 'en' => 'Committee members'], 'fields' => ['title' => $title, 'text' => $body, 'items' => $list('সদস্য', 'Members', ['title' => $text('নাম', 'Name'), 'text' => $text('পদ', 'Position'), 'image' => $image('ছবি', 'Photo')])]],
        'notices' => ['name' => ['bn' => 'নোটিশ', 'en' => 'Notices'], 'fields' => ['title' => $title, 'items' => $list('নোটিশ, নতুনটি উপরে', 'Notices, newest first', ['date' => $text('তারিখ', 'Date'), 'title' => $title, 'text' => $body])]],
        'writings' => ['name' => ['bn' => 'স্মরণিকার লেখা', 'en' => 'Souvenir writing'], 'fields' => ['title' => $title, 'text' => $body, 'button' => $button]],
        'gallery' => ['name' => ['bn' => 'ছবির গ্যালারি', 'en' => 'Photo gallery'], 'fields' => ['title' => $title, 'text' => $body, 'button' => $button]],
        'contact' => ['name' => ['bn' => 'যোগাযোগ', 'en' => 'Contact'], 'fields' => ['title' => $title, 'text' => $body]],
        'closing' => ['name' => ['bn' => 'শেষের বড় লেখা', 'en' => 'Large closing words'], 'fields' => ['title' => $title, 'button' => $button, 'href' => $href, 'image' => $image('ছবি', 'Photo')]],
    ],

    // Tested with the Bangla conjuncts and numerals the site uses.
    'fonts' => [
        'anek' => 'আনেক বাংলা',
        'noto-sans' => 'নোটো সান্স বাংলা',
        'hind' => 'হিন্দ শিলিগুড়ি',
        'noto-serif' => 'নোটো সেরিফ বাংলা',
    ],

    // Pages the platform needs. They can be hidden but not deleted.
    'fixed_pages' => ['home', 'reunion', 'about', 'committee', 'news', 'souvenir'],

    // Page addresses that belong to the platform itself.
    'reserved' => ['admin', 'approvals', 'batches', 'blood', 'build', 'certificates', 'clubs', 'cms', 'contact-requests', 'contribute', 'board', 'events', 'funds', 'gallery', 'gate', 'giving', 'images', 'jobs', 'join', 'locale', 'login', 'logout', 'me', 'members', 'membership', 'mentors', 'money', 'photos', 'pictures', 'questions', 'representatives', 'review', 'share', 'storage', 'superadmin-login', 'tickets', 'up'],

    // SMS texts. "source" is the text used until a super admin writes another one.
    'sms' => [
        'tickets' => ['name' => ['bn' => 'টিকিট তৈরি', 'en' => 'Tickets are ready'], 'source' => 'Your tickets are ready: :url', 'tokens' => ['name', 'url'], 'needs' => ['url']],
        'code' => ['name' => ['bn' => 'যোগ দেওয়ার কোড', 'en' => 'Joining code'], 'source' => 'Your Tongi Pilot Alumni code is :code. Do not share it.', 'tokens' => ['code'], 'needs' => ['code']],
        'payment' => ['name' => ['bn' => 'পেমেন্ট মেলেনি', 'en' => 'Payment did not match'], 'source' => 'Your payment did not match: :reason. Please correct it at :url', 'tokens' => ['name', 'reason', 'url'], 'needs' => ['url']],
        'approved' => ['name' => ['bn' => 'ব্যাচ অনুমোদন দিয়েছে', 'en' => 'The batch approved'], 'source' => 'Your batch has approved you. Welcome: :url', 'tokens' => ['name', 'url'], 'needs' => []],
        'refunded' => ['name' => ['bn' => 'টাকা ফেরত', 'en' => 'Money returned'], 'source' => 'Your money, :amount taka, has been returned and the tickets are cancelled.', 'tokens' => ['name', 'amount'], 'needs' => []],
        'waiting' => ['name' => ['bn' => 'অনুমোদনের অপেক্ষায় সহপাঠী', 'en' => 'Classmates waiting for approval'], 'source' => ':count members are waiting for your approval: :url', 'tokens' => ['name', 'count', 'url'], 'needs' => ['url']],
        'blood' => ['name' => ['bn' => 'রক্ত লাগবে, দাতাকে', 'en' => 'Blood needed, to a donor'], 'source' => ':group blood is needed at :hospital. If you can give, answer here: :url', 'tokens' => ['name', 'group', 'hospital', 'url'], 'needs' => ['group', 'url']],
        'mentor' => ['name' => ['bn' => 'কেউ পরামর্শ চান', 'en' => 'Someone asks for advice'], 'source' => ':person would like your advice. Answer here: :url', 'tokens' => ['name', 'person', 'url'], 'needs' => ['url']],
        'mentored' => ['name' => ['bn' => 'পরামর্শ দিতে রাজি', 'en' => 'A mentor said yes'], 'source' => ':person will advise you. Call :phone', 'tokens' => ['name', 'person', 'phone'], 'needs' => ['phone']],
        'club' => ['name' => ['bn' => 'ক্লাব আপনাকে নিয়েছে', 'en' => 'A club said yes'], 'source' => 'Welcome to :club: :url', 'tokens' => ['name', 'club', 'url'], 'needs' => []],
        'donor' => ['name' => ['bn' => 'দাতা রাজি, অনুরোধকারীকে', 'en' => 'A donor agreed, to the requester'], 'source' => ':donor can give blood. Call :phone', 'tokens' => ['name', 'donor', 'phone'], 'needs' => ['phone']],
    ],

    // How each filled-in value is written in the CMS.
    'tokens' => [
        'name' => ['bn' => '{নাম}', 'en' => '{name}'],
        'url' => ['bn' => '{লিংক}', 'en' => '{link}'],
        'code' => ['bn' => '{কোড}', 'en' => '{code}'],
        'group' => ['bn' => '{গ্রুপ}', 'en' => '{group}'],
        'hospital' => ['bn' => '{হাসপাতাল}', 'en' => '{hospital}'],
        'donor' => ['bn' => '{দাতা}', 'en' => '{donor}'],
        'person' => ['bn' => '{সদস্য}', 'en' => '{member}'],
        'club' => ['bn' => '{ক্লাব}', 'en' => '{club}'],
        'phone' => ['bn' => '{নম্বর}', 'en' => '{phone}'],
        'count' => ['bn' => '{সংখ্যা}', 'en' => '{count}'],
        'reason' => ['bn' => '{কারণ}', 'en' => '{reason}'],
        'amount' => ['bn' => '{টাকা}', 'en' => '{amount}'],
    ],

    // "widest" is the largest audience a module may be opened to.
    'modules' => [
        'reunion' => ['name' => ['bn' => 'পুনর্মিলনী', 'en' => 'Reunion'], 'about' => ['bn' => 'রেজিস্ট্রেশন, পেমেন্ট, টিকিট', 'en' => 'Registration, payment, tickets'], 'ready' => true, 'widest' => 'everyone'],
        'members' => ['name' => ['bn' => 'সদস্য তালিকা', 'en' => 'Member list'], 'about' => ['bn' => 'নাম, ব্যাচ, পেশা, শহর', 'en' => 'Name, batch, profession, city'], 'ready' => true, 'widest' => 'members'],
        'news' => ['name' => ['bn' => 'খবর ও নোটিশ', 'en' => 'News and notices'], 'about' => ['bn' => 'কমিটির ঘোষণা', 'en' => 'Announcements from the committee'], 'ready' => true, 'widest' => 'everyone'],
        'souvenir' => ['name' => ['bn' => 'স্মরণিকা ও গ্যালারি', 'en' => 'Souvenir and gallery'], 'about' => ['bn' => 'সদস্যদের লেখা আর ছবি', 'en' => 'Writing and photos from members'], 'ready' => true, 'widest' => 'everyone'],
        'batches' => ['name' => ['bn' => 'ব্যাচের পাতা', 'en' => 'Batch pages'], 'about' => ['bn' => 'প্রতি ব্যাচের লেখা, ছবি ও স্মরণ', 'en' => 'Writing, photos and remembrance for each batch'], 'ready' => true, 'widest' => 'everyone'],
        'blood' => ['name' => ['bn' => 'রক্তদান', 'en' => 'Blood bank'], 'about' => ['bn' => 'রক্তের অনুরোধ ও দাতাদের খবর দেওয়া', 'en' => 'Blood requests and alerts to donors'], 'ready' => true, 'widest' => 'members'],
        'jobs' => ['name' => ['bn' => 'চাকরির খবর', 'en' => 'Jobs'], 'about' => ['bn' => 'সদস্যদের জানা খালি পদের খবর', 'en' => 'Openings that members know of'], 'ready' => true, 'widest' => 'members'],
        'events' => ['name' => ['bn' => 'অনুষ্ঠান', 'en' => 'Events'], 'about' => ['bn' => 'পুনর্মিলনী ছাড়া অন্য অনুষ্ঠান, নিবন্ধন ও টিকিট', 'en' => 'Events other than the reunion, with places and tickets'], 'ready' => true, 'widest' => 'everyone'],
        'mentoring' => ['name' => ['bn' => 'পরামর্শ ও প্রশ্ন', 'en' => 'Mentoring and questions'], 'about' => ['bn' => 'বড়দের পরামর্শ আর সবার প্রশ্নের বোর্ড', 'en' => 'Advice from seniors and a question board for everyone'], 'ready' => true, 'widest' => 'members'],
        'clubs' => ['name' => ['bn' => 'ক্লাব', 'en' => 'Clubs'], 'about' => ['bn' => 'ক্লাব, কোর্স, হাজিরা ও সনদ', 'en' => 'Clubs, courses, attendance and certificates'], 'ready' => true, 'widest' => 'members'],
        'giving' => ['name' => ['bn' => 'অনুদান ও তহবিল', 'en' => 'Giving and funds'], 'about' => ['bn' => 'অনুদান, বৃত্তি, জরুরি সহায়তা ও খোলা হিসাব', 'en' => 'Gifts, scholarships, emergency help and open accounts'], 'ready' => true, 'widest' => 'everyone'],
        'membership' => ['name' => ['bn' => 'সদস্য ফি', 'en' => 'Paid membership'], 'about' => ['bn' => 'বার্ষিক ও আজীবন সদস্য ফি, ইচ্ছা হলে', 'en' => 'Annual and lifetime membership, by choice'], 'ready' => true, 'widest' => 'members'],
    ],
];
