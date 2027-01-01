<?php

/*
 * The content the site starts with. A super admin's published version in the database replaces it.
 * Facts come from the reunion poster and the approved design; nothing here is a price or a phone number.
 */

$t = fn (string $bn, string $en = '') => ['bn' => $bn, 'en' => $en];
$section = fn (string $id, string $type, array $fields) => ['id' => $id, 'type' => $type, 'hidden' => false, 'fields' => $fields];
$campus = '/images/campus.jpg';

return [
    'site' => [
        'name' => $t('টঙ্গী পাইলট অ্যালামনাই', 'Tongi Pilot Alumni'),
        'association' => $t('টঙ্গী পাইলট স্কুল অ্যান্ড গার্লস কলেজ অ্যালামনাই অ্যাসোসিয়েশন', 'Tongi Pilot School and Girls’ College Alumni Association'),
        'address' => $t('টঙ্গী, গাজীপুর', 'Tongi, Gazipur'),
        'phone' => '',
        'email' => '',
        'facebook' => '',
    ],
    'look' => [
        'logo' => '/images/logo.png',
        'main' => '#d8301f',
        'gold' => '#e2a526',
        'black' => '#0f0c0a',
        'font' => 'anek',
    ],
    'form' => ['questions' => [
        ['id' => 'study_group', 'kind' => 'one', 'name' => $t('বিভাগ', 'Group'), 'required' => false, 'hidden' => false, 'options' => []],
        ['id' => 'profession', 'kind' => 'text', 'name' => $t('পেশা', 'Profession'), 'required' => false, 'hidden' => false, 'options' => []],
        ['id' => 'city', 'kind' => 'text', 'name' => $t('বর্তমান শহর', 'Current city'), 'required' => false, 'hidden' => false, 'options' => []],
    ]],
    'messages' => [
        'sms' => [],
        'screen' => [],
        'ticket' => [
            'top' => $t('পুনর্মিলনী, মার্চ ২০২৭', 'Reunion, March 2027'),
            'bottom' => $t('একটি কোড একবারই স্ক্যান হবে', 'Each code scans once only'),
        ],
    ],
    'modules' => [
        'reunion' => ['on' => true, 'who' => 'everyone', 'year' => null],
        'members' => ['on' => true, 'who' => 'members', 'year' => null],
        'news' => ['on' => true, 'who' => 'everyone', 'year' => null],
        'souvenir' => ['on' => true, 'who' => 'members', 'year' => null],
        'batches' => ['on' => true, 'who' => 'members', 'year' => null],
    ],
    'page:home' => ['title' => $t('হোম', 'Home'), 'menu' => false, 'sections' => [
        $section('wall', 'wall', ['title' => $t('আপনার বছরে থামুন।', 'Stop at your year.'), 'button' => $t('{বছর} ব্যাচে যোগ দিন', 'Join the batch of {year}'), 'image' => $campus]),
        $section('ledger', 'ledger', [
            'title' => $t('ব্যাচের খাতা', 'batch ledger'),
            'text' => $t('নিজের নাম লিখুন, তারপর ব্যাচের বন্ধুদের ডাকুন।', 'Write your name, then call your batchmates.'),
            'button' => $t('রেজিস্ট্রেশন শুরু করুন', 'Start registration'),
        ]),
        $section('months', 'months', [
            'title' => $t('আশি বছর পূর্তির পুনর্মিলনী, তিন মাসের আয়োজন', 'The 80 year reunion, three months in the making'),
            'items' => [
                ['title' => $t('জানুয়ারি', 'January'), 'text' => $t('রেজিস্ট্রেশন। নিজের নাম, পরিবারের নাম, ব্যাচের সবার নাম।', 'Registration. Your name, your family, your whole batch.')],
                ['title' => $t('ফেব্রুয়ারি', 'February'), 'text' => $t('স্মরণিকা সম্পাদনা ও প্রকাশ। স্কুলের দিনের লেখা আর ছবি পাঠান।', 'The souvenir is edited and published. Send writing and photos from your school days.')],
                ['title' => $t('মার্চ', 'March'), 'text' => $t('ঈদুল ফিতরের পর উৎসব, আমাদের নিজেদের ক্যাম্পাসে।', 'The celebration after Eid-ul-Fitr, on our own campus.')],
            ],
            'text' => $t('তার আগে প্রতি শুক্রবার বিকেল ৪টায় স্কুল মাঠ ও হলরুমে প্রস্তুতি সভা। চলে আসুন।', 'Until then, there is a preparation meeting every Friday at 4 PM in the school field and hall. Come along.'),
        ]),
        $section('ticket', 'ticket', [
            'title' => $t('একবার স্ক্যান, তারপর ভেতরে', 'One scan and you are in'),
            'text' => $t('পরিবারের প্রত্যেকের আলাদা টিকিট। গেটে স্ক্যান হলেই টি-শার্ট, খাবারের কুপন আর রিস্টব্যান্ড হাতে পাবেন। বাইরে গিয়ে ফিরতে রিস্টব্যান্ডই যথেষ্ট।', 'Everyone in the family has their own ticket. After the scan you get your T-shirt, food coupons and wristband. The wristband is enough to come back in.'),
        ]),
        $section('asks', 'asks', ['title' => $t('পুনর্মিলনীর পরে একে একে আসছে। আপনার কী দরকার?', 'Coming one by one after the reunion. What do you need?'), 'items' => [
            ['title' => $t('রক্ত লাগবে?', 'Need blood?'), 'text' => $t('রক্তের গ্রুপ আর হাসপাতাল লিখুন। কাছের দাতারা খবর পাবেন, কেউ রাজি হলে তবেই নম্বর দেখা যাবে।', 'Write the blood group and hospital. Donors nearby are told, and a number is shown only when one agrees.')],
            ['title' => $t('চাকরি খুঁজছেন?', 'Looking for work?'), 'text' => $t('সদস্যরা নিজেদের জানা খালি পদের খবর দেন। আপনার জানা থাকলে আপনিও দিন।', 'Members share openings they know of. If you know of one, share it too.')],
            ['title' => $t('পরামর্শ চাই?', 'Want advice?'), 'text' => $t('ভর্তি, পেশা, বিদেশে পড়া বা ব্যবসা নিয়ে সিনিয়রদের জিজ্ঞেস করুন। জুনিয়রদের উত্তরও দিন।', 'Ask seniors about admission, careers, studying abroad or business. Answer juniors as well.')],
            ['title' => $t('কিছু শিখবেন?', 'Learn something?'), 'text' => $t('ভাষা, সাহিত্য, বিতর্ক বা নতুন কোনো দক্ষতা। ক্লাবে যোগ দিন, নয়তো নিজেই একটি ক্লাস নিন।', 'Languages, literature, debate or a new skill. Join a club, or teach a class yourself.')],
            ['title' => $t('বন্ধুকে খুঁজছেন?', 'Looking for a friend?'), 'text' => $t('নাম, ব্যাচ, পেশা বা শহর দিয়ে খুঁজুন। কার নম্বর কে দেখবে, সেটা যার যার নিজের সিদ্ধান্ত।', 'Search by name, batch, profession or city. Each person decides who sees their number.')],
        ]]),
        $section('closing', 'closing', ['title' => $t('শিকড় এক, বন্ধন চিরদিনের', 'One root, a bond for life'), 'button' => $t('রেজিস্ট্রেশন করুন', 'Register'), 'href' => '/reunion', 'image' => $campus]),
    ]],
    'page:reunion' => ['title' => $t('পুনর্মিলনী', 'Reunion'), 'menu' => true, 'sections' => [
        $section('register', 'register', [
            'title' => $t('আশি বছর, এক মাঠে', 'Eighty years, one field'),
            'text' => $t('১৯৪৭ থেকে ২০২৭, সব ব্যাচ একসঙ্গে। পরিবার নিয়ে আসুন।', 'Every batch from 1947 to 2027, together. Bring your family.'),
            'button' => $t('রেজিস্ট্রেশন করুন', 'Register'),
            'count' => 'show',
        ]),
        $section('steps', 'months', [
            'title' => $t('যেভাবে যোগ দেবেন', 'How to join'),
            'items' => [
                ['title' => $t('নাম লেখান', 'Sign up'), 'text' => $t('মোবাইল নম্বর দিন, ব্যাচ বেছে নিন, কে কে আসছেন লিখুন।', 'Give your mobile number, pick your batch and list who is coming.')],
                ['title' => $t('টাকা পাঠান', 'Pay'), 'text' => $t('বিকাশ বা নগদে পাঠিয়ে ট্রানজেকশন আইডি লিখুন। কোষাধ্যক্ষ মিলিয়ে নেবেন।', 'Send it by bKash or Nagad and enter the transaction ID. The treasurer checks it.')],
                ['title' => $t('টিকিট নিন', 'Get tickets'), 'text' => $t('পেমেন্ট মিললে আর ব্যাচ অনুমোদন দিলে প্রত্যেকের টিকিট তৈরি হয়।', 'When the payment matches and your batch approves you, everyone gets a ticket.')],
            ],
            'text' => $t(''),
        ]),
        $section('ticket', 'ticket', [
            'title' => $t('একবার স্ক্যান, তারপর ভেতরে', 'One scan and you are in'),
            'text' => $t('প্রতিটি কোড একবারই চলে। টিকিট হারালে নিজের অ্যাকাউন্ট থেকে নতুন কোড নিন, আগেরটি সঙ্গে সঙ্গে বাতিল হবে।', 'Each code works once. If you lose a ticket, get a new code from your account and the old one stops working.'),
        ]),
    ]],
    'page:souvenir' => ['title' => $t('স্মরণিকা', 'Souvenir'), 'menu' => true, 'sections' => [
        $section('writings', 'writings', [
            'title' => $t('আশি বছরের লেখা', 'Eighty years in writing'),
            'text' => $t('স্কুলের দিনের গল্প, কবিতা আর স্মৃতি। লিখেছেন আমাদেরই মানুষ।', 'Stories, poems and memories from our school days, written by our own people.'),
            'button' => $t('লেখা বা ছবি পাঠান', 'Send writing or photos'),
        ]),
        $section('gallery', 'gallery', [
            'title' => $t('পুরোনো দিনের ছবি', 'Photos from those days'),
            'text' => $t('অ্যালবামের কোণে পড়ে থাকা ছবিটি খুঁজে পাঠান।', 'Find the photo lying in the corner of an album, and send it.'),
            'button' => $t('সব ছবি দেখুন', 'See every photo'),
        ]),
    ]],
    'page:about' => ['title' => $t('আমাদের কথা', 'About us'), 'menu' => true, 'sections' => [
        $section('story', 'photo', [
            'image' => $campus,
            'alt' => $t('স্কুলের মাঠ ও চারপাশের খিলান-ঘেরা ভবন', 'The school field and the arched building around it'),
            'title' => $t('একটি মাঠ, অনেক প্রজন্ম', 'One field, many generations'),
            'text' => $t('১৯৪৬ সালের ৩ মার্চ স্কুলের প্রতিষ্ঠা, পরের বছর নিয়মিত ক্লাস শুরু। ১৯৯১ সালে মেয়েদের কলেজ শাখা চালু হয়।', 'The school was founded on 3 March 1946, and regular classes began the next year. The girls’ college section opened in 1991.'),
            'ground' => 'white',
        ]),
        $section('years', 'numbers', ['title' => $t('যে বছরগুলো মনে রাখি', 'Years we remember'), 'items' => [
            ['title' => $t('১৯৪৬', '1946'), 'text' => $t('স্কুলের প্রতিষ্ঠা', 'The school is founded')],
            ['title' => $t('১৯৪৭', '1947'), 'text' => $t('নিয়মিত ক্লাস শুরু', 'Regular classes begin')],
            ['title' => $t('১৯৯১', '1991'), 'text' => $t('মেয়েদের কলেজ শাখা', 'The girls’ college section opens')],
            ['title' => $t('২০২৭', '2027'), 'text' => $t('আশি বছর পূর্তি', 'Eighty years')],
        ]]),
    ]],
    'page:committee' => ['title' => $t('কমিটি', 'Committee'), 'menu' => true, 'sections' => [
        $section('people', 'people', [
            'title' => $t('যাঁরা আয়োজন করছেন', 'The people behind it'),
            'text' => $t('সদস্যদের নাম শিগগিরই এখানে উঠবে।', 'The members’ names will be here soon.'),
            'items' => [],
        ]),
    ]],
    'page:news' => ['title' => $t('খবর ও নোটিশ', 'News and notices'), 'menu' => true, 'sections' => [
        $section('notices', 'notices', ['title' => $t('খবর ও নোটিশ', 'News and notices'), 'items' => [
            ['date' => $t('প্রতি শুক্রবার, বিকেল ৪টা', 'Every Friday, 4 PM'), 'title' => $t('পুনর্মিলনীর প্রস্তুতি সভা', 'Reunion preparation meeting'), 'text' => $t('স্কুল মাঠ ও হলরুমে। সব ব্যাচের সবাইকে স্বাগত।', 'In the school field and hall. Everyone from every batch is welcome.')],
        ]]),
        $section('contact', 'contact', ['title' => $t('যোগাযোগ', 'Contact'), 'text' => $t('প্রশ্ন থাকলে জানান।', 'Write or call with any question.')]),
    ]],
];
