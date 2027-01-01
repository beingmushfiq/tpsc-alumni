import { router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { ask, current, db, onSms, reset } from './server.js';

const MEMBER = import.meta.env.VITE_PROTOTYPE_MEMBER || 'Member';
const YEAR = import.meta.env.VITE_PROTOTYPE_BATCH || '1998';
const BATCH = YEAR.replace(/\d/g, (digit) => '০১২৩৪৫৬৭৮৯'[digit]);
const say = (bn, en) => (db.locale === 'en' ? en : bn);
const PASSWORD = import.meta.env.VITE_PROTOTYPE_PASSWORD || 'prototype';
const people = () => [
    { who: null, name: say('ভিজিটর', 'Visitor'), what: say('লগ ইন ছাড়া সাইট যেমন দেখায়', 'The site without logging in'), to: '/' },
    {
        who: 5,
        name: say('অ্যালামনাই মেম্বার', 'Alumni member'),
        what: say(
            `${MEMBER}, ব্যাচ ${BATCH}। টিকিট, ক্লাব, অনুষ্ঠান, পরামর্শ, রক্ত, চাকরি`,
            `${MEMBER}, batch of ${YEAR}. Tickets, clubs, events, mentoring, blood, jobs`,
        ),
        to: '/me',
    },
    {
        who: 1,
        name: say('সুপার অ্যাডমিন', 'Super admin'),
        what: say('অ্যাডমিন, কোষাধ্যক্ষ, তহবিল, ক্লাব, অনুমোদন আর CMS', 'Admin, treasurer, funds, clubs, approvals and CMS'),
        to: '/admin',
    },
    {
        who: 2,
        name: say('ব্যাচ প্রতিনিধি', 'Batch representative'),
        what: say('মাহবুব আলম, ব্যাচ ২০০৫। সহপাঠীদের অনুমোদন দেন', 'Mahbub Alam, batch of 2005. Approves classmates'),
        to: '/approvals',
    },
    {
        who: 3,
        name: say('গেট স্বেচ্ছাসেবক', 'Gate volunteer'),
        what: say('তানভীর হাসান। টিকিট স্ক্যান করেন', 'Tanvir Hasan. Scans tickets'),
        to: '/gate',
    },
];
const logins = () => [
    {
        title: say('অ্যালামনাই মেম্বার', 'Alumni member'),
        to: '/login',
        lines: [
            ['Username', MEMBER],
            ['Password', PASSWORD],
        ],
    },
    {
        title: say('সুপার অ্যাডমিন', 'Super admin'),
        to: '/superadmin-login',
        lines: [
            ['Username', 'Super Admin'],
            ['Password', PASSWORD],
        ],
    },
];

export function Bar() {
    const [address, setAddress] = useState('/');
    // Kept only so that the strip is drawn again when the language changes.
    const [, setLocale] = useState(db.locale);
    const [open, setOpen] = useState(false);
    const [messages, setMessages] = useState([]);
    const [table, setTable] = useState(null);

    useEffect(() => {
        const moved = (event) => {
            setAddress(event.detail);
            setLocale(db.locale);
        };
        const show = (event) => setTable(event.detail);
        addEventListener('prototype:moved', moved);
        addEventListener('prototype:table', show);
        // Shared pages may not start downloads, so the button says what the real site does.
        HTMLAnchorElement.prototype.click = function () {
            if (this.download) {
                setTable([[say('আসল সাইটে এই ফাইলটি আপনার ফোনে নামবে।', 'On the real site this file downloads to your phone.')], [this.download]]);
            }
        };
        onSms((to, text) => {
            const key = crypto.randomUUID();
            setMessages((all) => [...all.slice(-1), { key, to, text }]);
            setTimeout(() => setMessages((all) => all.filter((one) => one.key !== key)), 9000);
        });

        return () => {
            removeEventListener('prototype:moved', moved);
            removeEventListener('prototype:table', show);
        };
    }, []);
    const visit = (to) => {
        setOpen(false);
        router.visit(to);
    };
    const login = async (to) => {
        await ask('POST', '/logout');
        visit(to);
    };
    const become = (person) => {
        db.session = person.who;
        visit(person.to);
    };
    const everyone = people();
    const me = everyone.find((person) => person.who === (db.session ?? null));

    return (
        <>
            <div className="pb">
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        const to = address.trim();
                        visit(to.startsWith('/') ? to : `/${to}`);
                    }}
                >
                    <label htmlFor="pb-address">{say('নমুনা', 'Sample')}</label>
                    <input
                        id="pb-address"
                        value={address}
                        spellCheck="false"
                        autoCapitalize="none"
                        autoComplete="off"
                        onChange={(event) => setAddress(event.target.value)}
                    />
                    <button type="submit">{say('যান', 'Go')}</button>
                </form>
                <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
                    {me?.name ?? current()?.profile?.[say('name_bn', 'name_en')] ?? say('মেম্বার', 'Member')} ▾
                </button>
            </div>
            {open && (
                <div className="pb-panel">
                    <h2>{say('লগ ইন করে দেখুন', 'Log in to explore')}</h2>
                    {logins().map((one) => (
                        <div key={one.to} className="pb-login">
                            <div>
                                <strong>{one.title}</strong>
                                {one.lines.map(([name, value]) => (
                                    <p key={name}>
                                        {name}: <code>{value}</code>
                                    </p>
                                ))}
                            </div>
                            <button type="button" onClick={() => void login(one.to)}>
                                {one.to}
                            </button>
                        </div>
                    ))}
                    <h2>{say('অথবা এক চাপে দেখুন', 'Or switch with one tap')}</h2>
                    {everyone.map((person) => (
                        <button type="button" key={person.name} className="pb-who" aria-pressed={person === me} onClick={() => become(person)}>
                            <strong>{person.name}</strong>
                            <span>{person.what}</span>
                        </button>
                    ))}
                    <p>
                        {say(
                            'সব মানুষ, লেখা, নম্বর আর টাকার অঙ্ক নমুনা। যা বদলাবেন তা শুধু এই ব্রাউজারে থাকে। এসএমএস আসলে যায় না, পর্দায় দেখানো হয়।',
                            'All people, writing, numbers and amounts are samples. What you change stays in this browser. SMS are not sent, only shown on the screen.',
                        )}
                    </p>
                    <button
                        type="button"
                        className="pb-reset"
                        onClick={() => {
                            reset();
                            visit('/');
                        }}
                    >
                        {say('শুরু থেকে আবার', 'Start over')}
                    </button>
                </div>
            )}
            <div className="pb-sms" role="status">
                {messages.map((one) => (
                    <p key={one.key}>
                        <strong>
                            {say('এসএমএস', 'SMS')}, {one.to}
                        </strong>
                        {one.text}
                    </p>
                ))}
            </div>
            {table && (
                <div className="pb-table" role="dialog" aria-label={say('তালিকা', 'List')}>
                    <button type="button" onClick={() => setTable(null)}>
                        {say('বন্ধ করুন', 'Close')}
                    </button>
                    <p>{say('আসল সাইটে তালিকাগুলো Excel ফাইল হিসেবে নামে।', 'On the real site these lists download as Excel files.')}</p>
                    <div>
                        <table>
                            <tbody>
                                {table.map((cells, at) => (
                                    <tr key={at}>
                                        {cells.map((cell, place) => (
                                            <td key={place}>{String(cell ?? '')}</td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </>
    );
}
