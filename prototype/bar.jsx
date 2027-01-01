import { router } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { ask, current, db, onSms, reset } from './server.js';

const MEMBER = import.meta.env.VITE_PROTOTYPE_MEMBER || 'Member';
const BATCH = (import.meta.env.VITE_PROTOTYPE_BATCH || '1998').replace(/\d/g, (digit) => '০১২৩৪৫৬৭৮৯'[digit]);
const PASSWORD = import.meta.env.VITE_PROTOTYPE_PASSWORD || 'prototype';
const PEOPLE = [
    { who: null, name: 'ভিজিটর', what: 'লগ ইন ছাড়া সাইট যেমন দেখায়', to: '/' },
    { who: 5, name: 'অ্যালামনাই মেম্বার', what: `${MEMBER}, ব্যাচ ${BATCH}। টিকিট, ক্লাব, অনুষ্ঠান, পরামর্শ, রক্ত, চাকরি`, to: '/me' },
    { who: 1, name: 'সুপার অ্যাডমিন', what: 'অ্যাডমিন, কোষাধ্যক্ষ, তহবিল, ক্লাব, অনুমোদন আর CMS', to: '/admin' },
    { who: 2, name: 'ব্যাচ প্রতিনিধি', what: 'মাহবুব আলম, ব্যাচ ২০০৫। সহপাঠীদের অনুমোদন দেন', to: '/approvals' },
    { who: 3, name: 'গেট স্বেচ্ছাসেবক', what: 'তানভীর হাসান। টিকিট স্ক্যান করেন', to: '/gate' },
];
const LOGINS = [
    {
        title: 'অ্যালামনাই মেম্বার',
        to: '/login',
        lines: [
            ['Username', MEMBER],
            ['Password', PASSWORD],
        ],
    },
    {
        title: 'সুপার অ্যাডমিন',
        to: '/superadmin-login',
        lines: [
            ['Username', 'Super Admin'],
            ['Password', PASSWORD],
        ],
    },
];

export function Bar() {
    const [address, setAddress] = useState('/');
    const [open, setOpen] = useState(false);
    const [messages, setMessages] = useState([]);
    const [table, setTable] = useState(null);

    useEffect(() => {
        const moved = (event) => setAddress(event.detail);
        const show = (event) => setTable(event.detail);
        addEventListener('prototype:moved', moved);
        addEventListener('prototype:table', show);
        // Shared pages may not start downloads, so the button says what the real site does.
        HTMLAnchorElement.prototype.click = function () {
            if (this.download) {
                setTable([['আসল সাইটে এই ফাইলটি আপনার ফোনে নামবে।'], [this.download]]);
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
    const me = PEOPLE.find((person) => person.who === (db.session ?? null));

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
                    <label htmlFor="pb-address">নমুনা</label>
                    <input
                        id="pb-address"
                        value={address}
                        spellCheck="false"
                        autoCapitalize="none"
                        autoComplete="off"
                        onChange={(event) => setAddress(event.target.value)}
                    />
                    <button type="submit">যান</button>
                </form>
                <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
                    {me?.name ?? current()?.profile?.name_bn ?? 'মেম্বার'} ▾
                </button>
            </div>
            {open && (
                <div className="pb-panel">
                    <h2>লগ ইন করে দেখুন</h2>
                    {LOGINS.map((one) => (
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
                    <h2>অথবা এক চাপে দেখুন</h2>
                    {PEOPLE.map((person) => (
                        <button type="button" key={person.name} className="pb-who" aria-pressed={person === me} onClick={() => become(person)}>
                            <strong>{person.name}</strong>
                            <span>{person.what}</span>
                        </button>
                    ))}
                    <p>সব মানুষ, লেখা, নম্বর আর টাকার অঙ্ক নমুনা। যা বদলাবেন তা শুধু এই ব্রাউজারে থাকে। এসএমএস আসলে যায় না, পর্দায় দেখানো হয়।</p>
                    <button
                        type="button"
                        className="pb-reset"
                        onClick={() => {
                            reset();
                            visit('/');
                        }}
                    >
                        শুরু থেকে আবার
                    </button>
                </div>
            )}
            <div className="pb-sms" role="status">
                {messages.map((one) => (
                    <p key={one.key}>
                        <strong>এসএমএস, {one.to}</strong>
                        {one.text}
                    </p>
                ))}
            </div>
            {table && (
                <div className="pb-table" role="dialog" aria-label="তালিকা">
                    <button type="button" onClick={() => setTable(null)}>
                        বন্ধ করুন
                    </button>
                    <p>আসল সাইটে তালিকাগুলো Excel ফাইল হিসেবে নামে।</p>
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
