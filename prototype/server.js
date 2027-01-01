/*
 * A stand-in for the Laravel server that runs inside the browser, for showing the platform without
 * hosting. It answers the same addresses with the same shapes as app/Http/Controllers, from made-up
 * people kept in this browser only. It checks far less than the real server and protects nothing.
 */
import data from './data.json';
import { bangla, inEnglish } from './english.js';
import { sample } from './sample.js';

const KEY = 'tpsc.prototype.5';
const FIRST = 1947;
export const LAST = 2027;
const TYPES = ['alumnus', 'spouse', 'child', 'guest'];
const HOLDING = ['submitted', 'confirmed', 'cancelling'];
const PASSWORD = import.meta.env.VITE_PROTOTYPE_PASSWORD || 'prototype';
const DAY = 86400000;

export let db = load();
const listeners = { sms: () => {} };
export const onSms = (listener) => (listeners.sms = listener);

function load() {
    try {
        return JSON.parse(localStorage.getItem(KEY)) ?? sample();
    } catch {
        return sample();
    }
}
function store() {
    try {
        localStorage.setItem(KEY, JSON.stringify(db));
    } catch {
        // Too many photos, or storage is refused: everything still works until the page is closed.
    }
}
export function reset() {
    db = sample();
    store();
}

/* ---------- small helpers ---------- */

class Problem {
    constructor(errors) {
        this.errors = errors;
    }
}
const id = () => ++db.next;
const now = () => new Date().toISOString();
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
const english = (text) => String(text ?? '').replace(/[০-৯]/g, (digit) => '০১২৩৪৫৬৭৮৯'.indexOf(digit));
export const tr = (text, values = {}) =>
    Object.entries(values).reduce((all, [key, value]) => all.replaceAll(`:${key}`, value), (db.locale === 'bn' && data.bn[text]) || text);
const fail = (field, text, values) => {
    throw new Problem({ [field]: tr(text, values) });
};
const need = (input, ...fields) => {
    const errors = {};
    fields.forEach((field) => {
        if (input[field] === undefined || input[field] === null || String(input[field]).trim() === '') {
            errors[field] = db.locale === 'bn' ? 'এই ঘরটি পূরণ করুন।' : 'Please fill this in.';
        }
    });

    if (Object.keys(errors).length) {
        throw new Problem(errors);
    }
};
const phoneOf = (value) => {
    const digits = english(value).replace(/[\s\-()]/g, '');

    if (/^(\+?880|0)1[3-9]\d{8}$|^(\+?880|0)17\d{8}$/.test(digits)) {
        return `+880${digits.replace(/^(\+?880|0)/, '')}`;
    }

    return /^\+\d{8,15}$/.test(digits) ? digits : null;
};
const yes = (value) => value === true || value === 1 || value === '1' || value === 'true';
const user = (key) => db.users.find((one) => one.id === Number(key));
export const current = () => (db.session ? user(db.session) : null);
const nameOf = (one) => {
    const { name_bn: bn, name_en: en } = one?.profile ?? {};

    return (db.locale === 'en' ? en || bn : bn || en) || '';
};
const has = (one, ...roles) => db.roles.some((role) => role.user === one?.id && roles.includes(role.role));
const approved = (one) => one?.profile?.approval === 'approved';
const live = (key) => db.docs[key]?.live ?? null;
const sms = (to, kind, values) => {
    const own = live('messages').sms[kind];
    let text = own?.bn || tr(data.catalogue.sms[kind].source);
    Object.entries(data.catalogue.tokens).forEach(
        ([token, signs]) => (text = text.replaceAll(signs.bn, `:${token}`).replaceAll(signs.en, `:${token}`)),
    );
    Object.entries(values).forEach(([token, value]) => (text = text.replaceAll(`:${token}`, value)));
    listeners.sms(to, text);
};
const pick = (item, ...keys) => Object.fromEntries(keys.map((key) => [key, item[key] ?? null]));
const counted = (items) => items.reduce((all, item) => ({ ...all, [item]: (all[item] ?? 0) + 1 }), {});
const words = (text) => (text ?? '').toLowerCase();

/* ---------- modules, menu and the shared part of every page ---------- */

const PAGE_MODULES = { reunion: 'reunion', news: 'news', souvenir: 'souvenir' };
function allows(module, one) {
    const setting = live('modules')[module];

    if (!setting?.on) {
        return false;
    }

    return (
        setting.who === 'everyone' ||
        has(one, 'super_admin') ||
        (setting.who === 'members' && approved(one)) ||
        (setting.who === 'batch' && approved(one) && one.profile.year === setting.year) ||
        has(one, 'event_manager')
    );
}
const mayApprove = (one) =>
    db.users.filter((other) => {
        if (other.id === one.id || !other.profile) {
            return false;
        }

        const waiting = other.profile.approval === 'pending';

        return has(one, 'super_admin')
            ? waiting || (other.profile.approval === 'rejected' && !has(user(other.profile.refusedBy), 'super_admin'))
            : waiting && db.roles.some((role) => role.user === one.id && role.role === 'batch_representative' && role.year === other.profile.year);
    });
const openJobs = () => db.jobs.filter((job) => job.status === 'open' && job.deadline >= today());
const openReports = () => db.jobs.filter((job) => job.reports.some((report) => report.status === 'open'));
const newJobs = (one) => {
    const alert = db.alerts[one.id];

    return alert
        ? openJobs().filter(
              (job) =>
                  job.user !== one.id &&
                  job.at > alert.seen &&
                  (!alert.field || alert.field === job.field) &&
                  (!alert.city || alert.city === job.city),
          )
        : [];
};
const openBloods = () => db.bloods.filter((item) => item.status === 'open' && item.by > now());
export const counters = [];
function counts(one) {
    const admin = has(one, 'super_admin');
    const all = {
        '/approvals': has(one, 'super_admin', 'batch_representative')
            ? mayApprove(one).filter((other) => other.profile.approval === 'pending').length
            : 0,
    };

    if (admin) {
        all['/review'] = [...db.posts, ...db.photos].filter((item) => item.status === 'submitted').length;
    }

    if (approved(one) && allows('blood', one)) {
        all['/blood'] = openBloods().filter((item) =>
            item.responses.some((response) => response.user === one.id && response.status === 'alerted'),
        ).length;
    }

    if (approved(one) && allows('jobs', one)) {
        all['/jobs'] = newJobs(one).length + (admin ? openReports().length : 0);
    }

    counters.forEach((count) => Object.assign(all, count(one, allows)));

    return Object.fromEntries(Object.entries(all).filter(([, count]) => count > 0));
}
function shared(notice, errors) {
    const one = current();
    const modules = Object.keys(live('modules')).filter((module) => allows(module, one));

    return {
        locale: db.locale,
        site: {
            ...live('site'),
            look: live('look'),
            words: live('messages').screen,
            menu: Object.entries(db.docs)
                .filter(
                    ([key, doc]) =>
                        key.startsWith('page:') &&
                        key !== 'page:home' &&
                        doc.live?.menu &&
                        (!PAGE_MODULES[key.slice(5)] || modules.includes(PAGE_MODULES[key.slice(5)])),
                )
                .map(([key, doc]) => ({ slug: key.slice(5), title: doc.live.title })),
            modules,
        },
        lastYear: LAST,
        notice: notice ?? null,
        me: one
            ? {
                  name: nameOf(one) || null,
                  approved: approved(one),
                  roles: [...new Set(db.roles.filter((role) => role.user === one.id).map((role) => role.role))],
                  counts: counts(one),
              }
            : null,
        errors: errors ?? {},
    };
}

/* ---------- shapes ---------- */

const writer = (post) => post.byline || nameOf(user(post.user));
const line = (post) => {
    const text = post.body.replace(/\s+/g, ' ');

    return { id: post.id, title: post.title, writer: writer(post), year: post.year, start: text.length > 140 ? `${text.slice(0, 140)}...` : text };
};
const shape = (photo) => pick(photo, 'id', 'width', 'height', 'caption', 'taken', 'year');
const shown = (type) => db.posts.filter((post) => post.type === type && post.status === 'published');
const shownPhotos = () => db.photos.filter((photo) => photo.status === 'published').sort((a, b) => b.id - a.id);
const price = (type, year) => (type === 'alumnus' && year >= db.event.recent_from ? db.event.alumnus_recent : db.event[type]);
const ready = (year) => TYPES.every((type) => price(type, year) !== null && price(type, year) !== undefined && price(type, year) !== '');
const isOpen = () => db.event.status === 'published' && (!db.event.closes || db.event.closes >= today());
const refundsOpen = () =>
    db.event.status === 'published' && (!db.event.refund_until || today() <= db.event.refund_until) && (!db.event.date || db.event.date > today());
const taken = () => db.registrations.filter((item) => !item.event && HOLDING.includes(item.status)).flatMap((item) => item.people).length;
/** The reunion registration. Those of other events carry the event's id. */
const mine = (one) => db.registrations.find((item) => item.user === one.id && !item.event);
const facts = (one) => ({
    counts: counted(db.users.filter(approved).map((other) => other.profile.year)),
    open: isOpen(),
    date: db.event.date || null,
    closes: db.event.closes || null,
    seats: db.event.seat_limit ? Math.max(0, db.event.seat_limit - taken()) : null,
    writings: allows('souvenir', one) ? shown('souvenir').reverse().slice(0, 8).map(line) : [],
    photos: allows('souvenir', one) ? shownPhotos().slice(0, 10).map(shape) : [],
    limits: data.limits,
});
const pages = (items, query, size) => {
    const at = Math.max(1, Number(query.page) || 1);
    const link = (page) => `?${new URLSearchParams({ ...query, page })}`;

    return {
        items: items.slice((at - 1) * size, at * size),
        prev: at > 1 ? link(at - 1) : null,
        next: items.length > at * size ? link(at + 1) : null,
    };
};
export function issue(registration) {
    const owner = user(registration.user);

    if (registration.status !== 'confirmed' || !approved(owner) || registration.people.every((person) => person.tickets.length)) {
        return false;
    }

    registration.people.forEach(
        (person) => person.tickets.length || person.tickets.push({ id: id(), code: crypto.randomUUID().replaceAll('-', ''), status: 'valid' }),
    );
    sms(owner.phone, 'tickets', { name: nameOf(owner), url: '/tickets' });

    return true;
}
const validTicket = (person) => person.tickets.find((ticket) => ticket.status === 'valid');

/* ---------- addresses ---------- */

const routes = [];
/** Guards: guest, auth, profile, approved, module:x, role:x,y */
export const route = (method, path, guards, run) =>
    routes.push({ method, test: new RegExp(`^${path.replace(/\{\w+\}/g, '([^/]+)')}$`), guards: guards.split(' ').filter(Boolean), run });
export const page = (component, props) => ({ component, props });
export const go = (to, notice) => ({ to, notice: notice && tr(notice) });
export const back = (notice) => ({ back: true, notice: notice && tr(notice) });
export const json = (body, status = 200) => ({ json: body, status });
export const tools = {
    tr,
    id,
    now,
    today,
    fail,
    need,
    phoneOf,
    yes,
    user,
    nameOf,
    has,
    approved,
    allows,
    live,
    sms,
    pick,
    pages,
    words,
    english,
    DAY,
};
const missing = () => ({
    to: '/',
    notice: db.locale === 'bn' ? 'এই পাতাটি নেই, বা আপনার জন্য খোলা নয়।' : 'This page does not exist, or is not open to you.',
});

function guard(rule, one) {
    const [name, value] = rule.split(':');

    if (name === 'guest') {
        return one ? go('/me') : null;
    }

    if (name === 'module') {
        return allows(value, one) ? null : !one && live('modules')[value]?.on ? go('/login') : missing();
    }

    if (!one) {
        return go('/login');
    }

    if (name === 'role') {
        return has(one, ...value.split(',')) ? null : missing();
    }

    if (name !== 'auth' && !one.profile) {
        return go('/join/profile');
    }

    return name === 'approved' && !approved(one) ? go('/me', 'This opens once your batch approves you.') : null;
}
function site(slug, query) {
    const one = current();
    const content = live(`page:${slug}`);
    const module = PAGE_MODULES[slug];

    if (!content) {
        return missing();
    }

    if (module && !allows(module, one)) {
        return !one && live('modules')[module]?.on ? go('/login') : missing();
    }

    const year = Number(english(query.batch));

    return page('page', {
        slug,
        page: { ...content, sections: content.sections.filter((section) => !section.hidden) },
        live: facts(one),
        start: slug === 'home' ? (year >= FIRST && year <= LAST ? year : (one?.profile?.year ?? null)) : null,
    });
}

/* Joining and signing in */
const enter = (one, to = '/me') => {
    db.session = one.id;

    return go(one.profile ? to : '/join/profile');
};
route('POST', '/locale', '', ({ input }) => {
    db.locale = input.locale === 'en' ? 'en' : 'bn';

    return back();
});
route('GET', '/join', 'guest', () => page('join/phone', {}));
route('POST', '/join', 'guest', ({ input }) => {
    const phone =
        phoneOf(input.phone) ?? fail('phone', 'Enter a correct mobile number. Numbers outside Bangladesh start with + and the country code.');
    db.joinPhone = phone;
    db.code = String(Math.floor(100000 + Math.random() * 900000));
    sms(phone, 'code', { code: db.code });

    return go('/join/code');
});
route('GET', '/join/code', 'guest', () => (db.joinPhone ? page('join/code', { phone: db.joinPhone }) : go('/join')));
route('POST', '/join/code', 'guest', ({ input }) => {
    if (english(input.code) !== db.code) {
        fail('code', 'That code is wrong or has expired. Ask for a new one if needed.');
    }

    let one = db.users.find((other) => other.phone === db.joinPhone);

    if (!one) {
        one = { id: id(), phone: db.joinPhone, username: null, password: null, isNew: true, profile: null, notifications: [] };
        db.users.push(one);
    }

    db.joinPhone = db.code = null;

    return enter(one);
});
route('GET', '/login', 'guest', () => page('login', { byName: true }));
route('POST', '/login', 'guest', ({ input }) => {
    need(input, 'phone', 'password');
    const typed = words(input.phone).trim();
    const one = db.users.find(
        (other) => !has(other, 'super_admin') && ((other.username && words(other.username) === typed) || other.phone === phoneOf(input.phone)),
    );

    return one && input.password === (one.password ?? PASSWORD) ? enter(one) : fail('password', 'The username or password does not match.');
});
route('GET', '/superadmin-login', 'guest', () => page('superadmin', {}));
route('POST', '/superadmin-login', 'guest', ({ input }) => {
    need(input, 'username', 'password');
    const one = db.users.find((other) => other.username && words(other.username) === words(input.username).trim());

    return one && has(one, 'super_admin') && input.password === (one.password ?? PASSWORD)
        ? enter(one, '/admin')
        : fail('password', 'The username or password does not match.');
});
route('POST', '/logout', 'auth', () => {
    db.session = null;

    return go('/');
});

/* The member's own pages */
const questions = () => live('form').questions.filter((question) => !question.hidden);
const locked = (one) => approved(one) || HOLDING.includes(mine(one)?.status);
route('GET', '/join/profile', 'auth', ({ me }) =>
    page('join/profile', {
        profile: me.profile ? pick(me.profile, 'name_bn', 'name_en', 'phone_visibility', 'year') : null,
        answers: me.profile?.answers ?? {},
        questions: questions(),
        batchLocked: locked(me),
        hasPassword: !me.isNew || !!me.password,
    }),
);
route('POST', '/join/profile', 'auth', ({ me, input }) => {
    need(input, 'name', 'year', ...(me.isNew && !me.password ? ['password'] : []));
    questions().forEach((question) => {
        const answer = input.answers?.[question.id];

        if (question.required && (answer === undefined || answer === null || answer.length === 0)) {
            throw new Problem({ [`answers.${question.id}`]: db.locale === 'bn' ? 'এই ঘরটি পূরণ করুন।' : 'Please fill this in.' });
        }
    });

    if (input.password && input.password.length < 8) {
        throw new Problem({ password: db.locale === 'bn' ? 'কমপক্ষে ৮ অক্ষর লিখুন।' : 'Use at least 8 characters.' });
    }

    const first = !me.profile;
    const profile = (me.profile ??= { name_bn: null, name_en: null, approval: 'pending', photo: null, answers: {}, refusedBy: null });
    profile[/[\u0980-\u09ff]/.test(input.name) ? 'name_bn' : 'name_en'] = input.name;
    profile.phone_visibility = input.phone_visibility;
    profile.answers = { ...profile.answers, ...input.answers };

    if (!locked(me)) {
        profile.year = Number(input.year);
    }

    if (profile.approval === 'rejected') {
        profile.approval = 'pending';
    }

    if (input.password) {
        me.password = input.password;
    }

    return first ? go(allows('reunion', me) ? '/reunion/register' : '/me') : go('/me', 'Saved.');
});
const representatives = (year) => db.roles.filter((role) => role.role === 'batch_representative' && role.year === year);
route('GET', '/me', 'profile', ({ me }) => {
    const registration = mine(me);
    const payment = registration && db.payments.filter((item) => item.registration === registration.id).at(-1);
    const offer = db.offers.find((item) => item.user === me.id && item.year === me.profile.year);

    return page('me', {
        profile: {
            ...pick(me.profile, 'approval', 'phone_visibility', 'year', 'photo'),
            ...pick(me.profile.answers, 'profession', 'city'),
            name: nameOf(me),
            phone: me.phone,
        },
        registration: registration
            ? {
                  status: registration.status,
                  people: registration.people.length,
                  refundsOpen: refundsOpen(),
                  refundUntil: db.event.refund_until || null,
                  rejectedReason: payment?.status === 'rejected' ? payment.reason : null,
              }
            : null,
        representative: representatives(me.profile.year).some((role) => role.user === me.id)
            ? 'yes'
            : !approved(me)
              ? null
              : (offer?.status ?? (representatives(me.profile.year).length >= 2 ? null : 'open')),
        questions: me.notifications.filter((item) => !item.answer).map((item) => pick(item, 'id', 'text', 'from')),
        requests: db.contacts
            .filter((item) => item.to === me.id && item.status === 'pending')
            .map((item) => ({ id: item.id, name: nameOf(user(item.from)), year: user(item.from).profile.year })),
    });
});
route('POST', '/me/questions/{id}', 'profile', ({ me, input, args }) => {
    need(input, 'answer');
    me.notifications.find((item) => String(item.id) === args[0]).answer = input.answer;

    return back('Your answer has been sent.');
});
route('POST', '/me/photo', 'profile', async ({ me, input }) => {
    me.profile.photo = (await picture(input.photo, 480)).src;

    return back('Saved.');
});
route('DELETE', '/me/photo', 'profile', ({ me }) => {
    me.profile.photo = null;

    return back('Saved.');
});
route('GET', '/me/data', 'profile', ({ me }) =>
    page('data', { obstacle: HOLDING.includes(mine(me)?.status) ? 'registration' : has(me, 'super_admin') ? 'admin' : null, hasPassword: true }),
);
route('DELETE', '/me', 'profile', ({ me, input }) => {
    if (input.password !== (me.password ?? PASSWORD)) {
        fail('password', 'The password is not right.');
    }

    ['posts', 'photos', 'bloods', 'jobs', 'donors', 'roles', 'offers', 'registrations'].forEach(
        (list) => (db[list] = db[list].filter((item) => item.user !== me.id)),
    );
    db.contacts = db.contacts.filter((item) => item.from !== me.id && item.to !== me.id);
    db.users = db.users.filter((one) => one !== me);
    db.session = null;

    return go('/', 'Your account and information are deleted.');
});
route('POST', '/contact-requests/{id}', 'profile', ({ input, args }) => {
    db.contacts.find((item) => String(item.id) === args[0]).status = input.status;

    return back();
});
route('POST', '/representatives', 'approved', ({ me }) => {
    if (representatives(me.profile.year).length >= 2) {
        fail('offer', 'Your batch already has two representatives.');
    }

    db.offers.push({ id: id(), user: me.id, year: me.profile.year, status: 'pending' });

    return back('Thank you. An admin will confirm it.');
});

/* Members and batches */
route('GET', '/members', 'approved module:members', ({ me, query }) => {
    const all = db.users.filter(approved).sort((a, b) => a.profile.year - b.profile.year || nameOf(a).localeCompare(nameOf(b), 'bn'));
    const list = (key) => [...new Set(all.map((one) => one.profile.answers[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'bn'));
    const found = pages(
        all.filter(
            (one) =>
                (!query.q || words(`${one.profile.name_bn} ${one.profile.name_en}`).includes(words(query.q))) &&
                (!query.year || one.profile.year === Number(query.year)) &&
                (!query.city || one.profile.answers.city === bangla(query.city)) &&
                (!query.profession || one.profile.answers.profession === bangla(query.profession)),
        ),
        query,
        40,
    );

    return page('members', {
        filters: query,
        years: [...new Set(all.map((one) => one.profile.year))],
        cities: list('city'),
        professions: list('profession'),
        people: found.items.map((one) => {
            const request = db.contacts.find((item) => item.from === me.id && item.to === one.id)?.status ?? null;
            const open =
                one === me ||
                one.profile.phone_visibility === 'members' ||
                (one.profile.phone_visibility === 'batch' && one.profile.year === me.profile.year) ||
                request === 'accepted';

            return {
                id: one.id,
                name: nameOf(one),
                ...pick(one.profile, 'year', 'photo'),
                ...pick(one.profile.answers, 'profession', 'city'),
                phone: open ? one.phone : null,
                request,
                self: one === me,
            };
        }),
        prev: found.prev,
        next: found.next,
    });
});
route('POST', '/members/{id}/contact', 'approved module:members', ({ me, args }) => {
    db.contacts.push({ id: id(), from: me.id, to: Number(args[0]), status: 'pending' });

    return back();
});
route('GET', '/batches/{year}', 'module:batches', ({ me, args }) => {
    const year = Number(args[0]);

    if (!(year >= FIRST && year <= LAST)) {
        return missing();
    }

    const people = db.users.filter((one) => approved(one) && one.profile.year === year);
    const souvenir = allows('souvenir', me);
    const names = allows('members', me);

    return page('batch', {
        year,
        count: people.length,
        people: names ? people.map((one) => ({ id: one.id, name: nameOf(one), photo: one.profile.photo })) : null,
        representatives: names ? representatives(year).map((role) => nameOf(user(role.user))) : [],
        writings: souvenir
            ? shown('souvenir')
                  .filter((post) => post.year === year)
                  .map(line)
            : [],
        photos: souvenir
            ? shownPhotos()
                  .filter((photo) => photo.year === year)
                  .map(shape)
            : [],
        remembered: shown('memorial')
            .filter((post) => post.year === year)
            .map((post) => ({ ...pick(post, 'id', 'title', 'body', 'cover'), writer: writer(post) })),
        mayJoin: !me,
        maySend: souvenir && approved(me),
    });
});

/* The reunion */
route('GET', '/reunion/register', 'profile module:reunion', ({ me }) => {
    const registration = mine(me);

    if (registration && registration.status !== 'draft') {
        return go('/me');
    }

    const { year } = me.profile;

    return page('reunion/family', {
        open: isOpen(),
        people: registration?.people.map((person) => pick(person, 'type', 'name', 'tshirt_size', 'food_choice')) ?? [
            { type: 'alumnus', name: nameOf(me), tshirt_size: 'M', food_choice: 'regular' },
        ],
        prices: ready(year) ? Object.fromEntries(TYPES.map((type) => [type, Number(price(type, year))])) : null,
        limits: data.limits,
        sizes: ['S', 'M', 'L', 'XL', 'XXL'],
        foods: ['regular', 'no_beef', 'vegetarian'],
    });
});
route('POST', '/reunion/register', 'profile module:reunion', ({ me, input }) => {
    isOpen() || fail('people', 'Registration is closed.');
    input.people.forEach((person, at) => person.name?.trim() || fail(`people.${at}.name`, db.locale === 'bn' ? 'নাম লিখুন।' : 'Write the name.'));
    let registration = mine(me);

    if (!registration) {
        registration = { id: id(), user: me.id, reference: `TP${crypto.randomUUID().slice(0, 8).toUpperCase()}` };
        db.registrations.push(registration);
    }

    Object.assign(registration, {
        status: 'draft',
        total: 0,
        people: input.people.map((person) => ({
            ...pick(person, 'type', 'name', 'tshirt_size', 'food_choice'),
            id: id(),
            price: 0,
            tickets: [],
            entered: null,
        })),
    });

    return go('/reunion/payment');
});
const total = (registration, year) => registration.people.reduce((sum, person) => sum + Number(price(person.type, year)), 0);
export const numbers = () =>
    Object.fromEntries(
        [
            ['bkash', db.numbers.bkash_number],
            ['nagad', db.numbers.nagad_number],
        ].filter(([, number]) => number),
    );
route('GET', '/reunion/payment', 'profile module:reunion', ({ me }) => {
    const registration = mine(me);

    if (!registration) {
        return go('/reunion/register');
    }

    if (registration.status !== 'draft') {
        return go('/me');
    }

    const open = ready(me.profile.year) && Object.keys(numbers()).length > 0;

    return page('reunion/payment', {
        open: isOpen(),
        ready: open,
        total: open ? total(registration, me.profile.year) : null,
        numbers: numbers(),
        people: registration.people.length,
        reference: registration.reference,
    });
});
/** Notes money that someone says they sent. `subject` saves what it is for and gives the amount. */
export function collect(me, input, subject) {
    need(input, 'transaction_id', 'sender_phone');
    const transaction = String(input.transaction_id).trim().toUpperCase();
    /^[A-Z0-9]{6,20}$/.test(transaction) ||
        fail('transaction_id', db.locale === 'bn' ? 'লেখাটি সঠিক নয়। আবার দেখে নিন।' : 'This does not look right. Please check it.');
    const sender = phoneOf(input.sender_phone) ?? fail('sender_phone', 'Enter a correct mobile number.');
    db.payments.some((item) => item.transaction_id === transaction) &&
        fail('transaction_id', 'This transaction ID has already been used. Please check it again.');
    db.payments.push({
        ...subject(),
        id: id(),
        user: me?.id ?? null,
        method: input.method,
        transaction_id: transaction,
        sender_phone: sender,
        status: 'submitted',
        at: now(),
    });
}
route('POST', '/reunion/payment', 'profile module:reunion', ({ me, input }) => {
    const registration = mine(me);
    db.event.seat_limit && taken() + registration.people.length > db.event.seat_limit && fail('total', 'There are not enough seats left.');
    collect(me, input, () => {
        registration.people.forEach((person) => (person.price = Number(price(person.type, me.profile.year))));
        registration.total = total(registration, me.profile.year);
        registration.status = 'submitted';

        return { registration: registration.id, amount: registration.total };
    });

    return go('/me', 'Your registration is submitted.');
});
route('POST', '/reunion/cancel', 'profile module:reunion', ({ me }) => {
    const registration = mine(me);

    if (registration.status === 'draft') {
        db.registrations = db.registrations.filter((item) => item !== registration);

        return go('/me', 'Your registration is removed.');
    }

    registration.status === 'confirmed' || fail('cancel', 'Your payment is still being checked. Ask again once it is confirmed.');
    refundsOpen() || fail('cancel', 'The last day for refunds has passed.');
    registration.people.some((person) => person.entered) && fail('cancel', 'Someone has already entered with these tickets.');
    registration.status = 'cancelling';

    return go('/me', 'The treasurer will return your money.');
});
route('POST', '/reunion/keep', 'profile module:reunion', ({ me }) => {
    mine(me).status = 'confirmed';
    issue(mine(me));

    return go('/me', 'Your tickets work again.');
});
const eventOf = (registration) => db.events.find((event) => event.id === registration.event);
route('GET', '/tickets', 'profile', ({ me }) => {
    const held = db.registrations.filter((item) => item.user === me.id && item.status === 'confirmed' && eventOf(item)?.status !== 'cancelled');

    return page('tickets', {
        ticket: live('messages').ticket,
        year: me.profile.year,
        tickets: held.flatMap((registration) =>
            registration.people.filter(validTicket).map((person) => ({
                ...pick(person, 'type', 'name', 'tshirt_size', 'food_choice'),
                ...pick(validTicket(person), 'id', 'code'),
                used: !!person.entered,
                event: registration.event ? pick(eventOf(registration), 'title', 'starts', 'venue') : null,
            })),
        ),
    });
});
route('POST', '/tickets/{id}/reissue', 'profile', ({ me, args }) => {
    const people = db.registrations.filter((item) => item.user === me.id).flatMap((item) => item.people);
    const person = people.find((one) => String(validTicket(one)?.id) === args[0]);

    if (person.entered) {
        return back('This ticket has already been used to enter.');
    }

    validTicket(person).status = 'void';
    person.tickets.push({ id: id(), code: crypto.randomUUID().replaceAll('-', ''), status: 'valid' });

    return back('A new code is ready. The old one no longer works.');
});

/* Souvenir and gallery */
route('GET', '/souvenir/writings', 'module:souvenir', ({ query }) => {
    const all = shown('souvenir').sort((a, b) => a.year - b.year || a.id - b.id);
    const found = pages(
        all.filter(
            (post) =>
                (!query.year || post.year === Number(query.year)) &&
                (!query.q || [post.title, post.body, writer(post)].some((text) => words(text).includes(words(query.q)))),
        ),
        query,
        40,
    );

    return page('souvenir/writings', {
        filters: query,
        years: [...new Set(all.map((post) => post.year))],
        posts: found.items.map(line),
        prev: found.prev,
        next: found.next,
    });
});
route('GET', '/souvenir/{id}', 'module:souvenir', ({ args }) => {
    const post = db.posts.find((item) => String(item.id) === args[0] && item.status === 'published');

    if (!post) {
        return missing();
    }

    const all = shown('souvenir').sort((a, b) => a.id - b.id);
    const at = all.indexOf(post);
    const near = (other) => (at >= 0 && other ? pick(other, 'id', 'title') : null);

    return page('souvenir/read', {
        post: { ...pick(post, 'id', 'type', 'title', 'body', 'year', 'cover'), writer: writer(post) },
        before: near(all[at - 1]),
        after: near(all[at + 1]),
    });
});
route('GET', '/gallery', 'module:souvenir', ({ query }) => {
    const all = shownPhotos();
    const found = pages(
        all.filter(
            (photo) =>
                (!query.album || photo.album === Number(query.album)) &&
                (!query.decade || Math.floor(photo.taken / 10) * 10 === Number(query.decade)) &&
                (!query.year || photo.year === Number(query.year)),
        ),
        query,
        60,
    );

    return page('souvenir/gallery', {
        filters: query,
        albums: db.albums.filter((album) => all.some((photo) => photo.album === album.id)),
        decades: [...new Set(all.filter((photo) => photo.taken).map((photo) => Math.floor(photo.taken / 10) * 10))].sort(),
        photos: found.items.map(shape),
        prev: found.prev,
        next: found.next,
    });
});
const sending = (me, field = 'title') =>
    !db.until || db.until >= today() || has(me, 'super_admin') || fail(field, 'The last day for sending has passed.');
route('GET', '/contribute', 'approved module:souvenir', ({ me }) =>
    page('contribute', {
        open: !db.until || db.until >= today(),
        until: db.until || null,
        public: allows('souvenir', null),
        year: me.profile.year,
        mayName: has(me, 'super_admin'),
        writing: db.posts
            .filter((post) => post.user === me.id)
            .reverse()
            .map((post) => pick(post, 'id', 'type', 'title', 'body', 'byline', 'status', 'reason', 'year', 'cover')),
        photos: db.photos
            .filter((photo) => photo.user === me.id)
            .reverse()
            .map((photo) => ({ ...shape(photo), ...pick(photo, 'status', 'reason') })),
    }),
);
route('POST', '/contribute/writing', 'approved module:souvenir', async ({ me, input }) => {
    need(input, 'title', 'body');
    let post = input.id && db.posts.find((item) => item.id === Number(input.id) && item.user === me.id);

    if (!post) {
        sending(me);
        post = { id: id(), user: me.id, cover: null, v: 0 };
        db.posts.push(post);
    }

    Object.assign(post, {
        ...pick(input, 'type', 'title', 'body'),
        year: input.type === 'memorial' || has(me, 'super_admin') ? Number(input.year) : me.profile.year,
        byline: has(me, 'super_admin') ? input.byline || null : null,
        status: 'submitted',
        reason: null,
        at: now(),
        v: post.v + 1,
    });

    if (input.photo instanceof Blob) {
        post.cover = (await picture(input.photo, 1000)).src;
    }

    return go('/contribute', 'Thank you. It appears once a super admin approves it.');
});
route('POST', '/contribute/photo', 'approved module:souvenir', async ({ me, input }) => {
    sending(me, 'photo');
    const photo = {
        id: id(),
        user: me.id,
        year: me.profile.year,
        caption: input.caption || null,
        taken: Number(english(input.taken_year)) || null,
        album: null,
        status: 'submitted',
        reason: null,
        ...(await picture(input.photo, 1100)),
    };
    db.photos.push(photo);

    return json({ id: photo.id }, 201);
});
route('DELETE', '/contribute/{kind}/{id}', 'approved module:souvenir', ({ args }) => {
    const list = args[0] === 'photo' ? 'photos' : 'posts';
    db[list] = db[list].filter((item) => String(item.id) !== args[1]);

    return back('Removed.');
});
route('GET', '/review', 'role:super_admin', ({ query }) => {
    const status = query.show === 'published' ? 'published' : 'submitted';
    const posts = db.posts.filter((post) => post.status === status);
    const photos = db.photos.filter((photo) => photo.status === status);

    return page('review', {
        show: status,
        until: db.until || null,
        albums: db.albums.map((album) => album.title),
        writing: {
            total: posts.length,
            prev: null,
            next: null,
            items: posts.map((post) => ({ ...pick(post, 'id', 'type', 'title', 'body', 'year', 'cover'), writer: writer(post), version: post.v })),
        },
        photos: {
            total: photos.length,
            prev: null,
            next: null,
            items: photos.map((photo) => ({
                ...shape(photo),
                writer: nameOf(user(photo.user)),
                album: db.albums.find((album) => album.id === photo.album)?.title ?? null,
            })),
        },
    });
});
route('POST', '/review/settings', 'role:super_admin', ({ input }) => {
    db.until = input.until || null;

    return back('Saved.');
});
route('POST', '/review/{kind}/{id}', 'role:super_admin', ({ input, args }) => {
    const item = db[args[0] === 'photo' ? 'photos' : 'posts'].find((one) => String(one.id) === args[1]);
    input.decision === 'rejected' && need(input, 'reason');
    Object.assign(item, { status: input.decision, reason: input.decision === 'rejected' ? input.reason : null });

    if (input.decision === 'published' && args[0] === 'photo') {
        const title = input.album?.trim();
        let album = title && db.albums.find((one) => one.title === title);

        if (title && !album) {
            album = { id: id(), title };
            db.albums.push(album);
        }

        Object.assign(item, { caption: input.caption || null, album: album ? album.id : null });
    } else if (input.decision === 'published') {
        item.title = input.title || item.title;
        item.body = input.body || item.body;
    }

    return back('Saved.');
});

/* Approvals, money, gate and admin */
route('GET', '/approvals', 'role:batch_representative,super_admin', ({ me }) => {
    const people = mayApprove(me);

    return page('approvals', {
        years: has(me, 'super_admin') ? [] : db.roles.filter((role) => role.user === me.id && role.year).map((role) => role.year),
        total: people.length,
        prevPage: null,
        nextPage: null,
        people: people.map((one) => ({
            id: one.id,
            name: nameOf(one),
            ...pick(one.profile, 'year', 'photo'),
            refused: one.profile.approval === 'rejected',
            group: one.profile.answers.study_group ?? null,
            ...pick(one.profile.answers, 'city', 'profession'),
            paid: HOLDING.includes(mine(one)?.status),
            questions: one.notifications.map((item) => pick(item, 'text', 'answer')),
        })),
    });
});
route('POST', '/approvals/{id}', 'role:batch_representative,super_admin', ({ me, input, args }) => {
    const one = user(args[0]);
    one.profile.approval = input.decision;
    one.profile.refusedBy = input.decision === 'rejected' ? me.id : null;

    if (input.decision === 'approved' && !(mine(one) && issue(mine(one)))) {
        sms(one.phone, 'approved', { name: nameOf(one), url: '/me' });
    }

    return back();
});
route('POST', '/approvals/{id}/question', 'role:batch_representative,super_admin', ({ me, input, args }) => {
    need(input, 'question');
    user(args[0]).notifications.push({ id: id(), text: input.question, from: nameOf(me) });

    return back('Your question has been sent.');
});
/** What other modules say a payment is for, and what they do once it is matched or refused. */
export const purposes = [];
export const settled = [];
const row = (payment) => ({
    ...pick(payment, 'id', 'method', 'transaction_id', 'sender_phone', 'amount', 'at'),
    name: payment.donor ?? nameOf(user(payment.user)),
    year: payment.donor ? null : (user(payment.user)?.profile.year ?? null),
    for: purposes.map((purpose) => purpose(payment)).find(Boolean) ?? {
        bn: 'আশি বছর পূর্তির পুনর্মিলনী',
        en: 'Eighty year reunion',
    },
});
const sum = (status) => db.payments.filter((item) => item.status === status).reduce((all, item) => all + item.amount, 0);
const paidFor = (payment) => db.registrations.find((item) => item.id === payment.registration);
route('GET', '/money', 'role:treasurer', () => {
    const waiting = db.payments.filter((item) => item.status === 'submitted');

    return page('money', {
        count: waiting.length,
        sum: sum('submitted'),
        confirmed: sum('confirmed'),
        refunds: db.payments.filter((item) => item.status === 'confirmed' && paidFor(item)?.status === 'cancelling').map(row),
        prev: null,
        next: null,
        payments: waiting.map(row),
    });
});
route('POST', '/money/{id}', 'role:treasurer', ({ input, args }) => {
    input.decision === 'rejected' && need(input, 'reason');
    const payment = db.payments.find((item) => String(item.id) === args[0]);
    const registration = paidFor(payment);
    Object.assign(payment, { status: input.decision, reason: input.reason || null });

    if (registration) {
        registration.status = input.decision === 'confirmed' ? 'confirmed' : 'draft';
        issue(registration);
    }

    settled.forEach((settle) => settle(payment));
    input.decision === 'rejected' &&
        payment.user &&
        sms(user(payment.user).phone, 'payment', { name: nameOf(user(payment.user)), reason: input.reason, url: '/me' });

    return back();
});
route('POST', '/money/{id}/refund', 'role:treasurer', ({ input, args }) => {
    need(input, 'refund_reference');
    const payment = db.payments.find((item) => String(item.id) === args[0]);
    const registration = paidFor(payment);
    Object.assign(payment, { status: 'refunded', refund_reference: input.refund_reference.toUpperCase() });
    registration.status = 'cancelled';
    registration.people.forEach((person) => person.tickets.forEach((ticket) => (ticket.status = 'void')));
    sms(user(payment.user).phone, 'refunded', { name: nameOf(user(payment.user)), amount: payment.amount });

    return back('Saved.');
});
/** Everyone at one event. The reunion has no event id on its registrations; its own id is 1. */
export const everyone = (event = 1) =>
    db.registrations
        .filter((registration) => (registration.event ?? 1) === Number(event))
        .flatMap((registration) => registration.people.map((person) => ({ person, registration, owner: user(registration.user) })));
const describe = ({ person, owner }) => ({
    name: person.name,
    type: person.type,
    batch: owner.profile.year,
    member: nameOf(owner),
    tshirt: person.tshirt_size,
    food: person.food_choice,
});
const gateEvents = () => [
    ...(live('modules').reunion.on ? [{ id: 1, title: { bn: 'আশি বছর পূর্তির পুনর্মিলনী', en: 'Eighty year reunion' } }] : []),
    ...(live('modules').events.on ? db.events.filter((event) => event.status === 'published').map((event) => pick(event, 'id', 'title')) : []),
];
route('GET', '/gate', 'role:gate_volunteer,event_manager,super_admin', () => page('gate', { events: gateEvents() }));
route('POST', '/gate/scan', 'role:gate_volunteer,event_manager,super_admin', ({ input }) => {
    const entry = everyone(input.event).find(({ person }) => person.tickets.some((ticket) => ticket.code === input.code));

    if (!entry) {
        return json({ result: 'unknown' });
    }

    const { person, registration } = entry;
    const answer = (result) =>
        json({ result, attendee: describe(entry), check_in: person.entered ? pick(person.entered, 'id', 'gate', 'at') : null });

    if (person.entered) {
        return answer(person.entered.key === input.scan_key ? 'ok' : 'used');
    }

    if (person.tickets.find((ticket) => ticket.code === input.code).status !== 'valid' || registration.status !== 'confirmed') {
        return answer('void');
    }

    person.entered = { id: id(), gate: input.gate, at: now(), key: input.scan_key };

    return answer('ok');
});
route('POST', '/gate/search', 'role:gate_volunteer,event_manager,super_admin', ({ input }) =>
    json(
        everyone(input.event)
            .filter(
                ({ person, registration, owner }) =>
                    registration.status === 'confirmed' &&
                    (words(person.name).includes(words(input.q)) || registration.reference === input.q || owner.phone === phoneOf(input.q)),
            )
            .slice(0, 20)
            .map((entry) => ({
                ...describe(entry),
                code: entry.person.entered ? null : (validTicket(entry.person)?.code ?? null),
                entered: !!entry.person.entered,
            })),
    ),
);
route('POST', '/gate/check-ins/{id}', 'role:gate_volunteer,event_manager,super_admin', () => json({ ok: true }));
route('GET', '/admin', 'role:event_manager,super_admin', ({ me }) => {
    const held = everyone().filter(({ registration }) => HOLDING.includes(registration.status));
    const admin = has(me, 'super_admin');

    return page('admin', {
        stats: {
            members: db.users.filter(approved).length,
            pending: db.users.filter((one) => one.profile?.approval === 'pending').length,
            people: held.length,
            confirmedMoney: sum('confirmed'),
            entered: everyone().filter(({ person }) => person.entered).length,
            tshirts: counted(held.map(({ person }) => person.tshirt_size)),
            foods: counted(held.map(({ person }) => person.food_choice)),
        },
        reunion: { ...db.event, ...db.numbers },
        roles: admin
            ? db.roles.map((role) => ({ ...pick(role, 'id', 'role', 'year'), name: nameOf(user(role.user)), phone: user(role.user)?.phone }))
            : null,
        offers: admin
            ? db.offers
                  .filter((offer) => offer.status === 'pending')
                  .map((offer) => ({ ...pick(offer, 'id', 'year'), name: nameOf(user(offer.user)), phone: user(offer.user).phone }))
            : null,
    });
});
route('POST', '/admin/reunion', 'role:event_manager,super_admin', ({ input }) => {
    const number = (value) => (value === '' || value === null || value === undefined ? null : Number(english(value)));
    db.event = {
        status: input.status,
        ...Object.fromEntries(['date', 'closes', 'refund_until'].map((key) => [key, input[key] || null])),
        ...Object.fromEntries(
            ['seat_limit', 'recent_from', 'alumnus', 'alumnus_recent', 'spouse', 'child', 'guest'].map((key) => [key, number(input[key])]),
        ),
    };

    return back('Saved.');
});
route('POST', '/admin/numbers', 'role:super_admin', ({ input }) => {
    ['bkash_number', 'nagad_number'].forEach(
        (key) => (db.numbers[key] = input[key] ? (phoneOf(input[key]) ?? fail(key, 'Enter a correct mobile number.')) : null),
    );

    return back('Saved.');
});
route('POST', '/admin/roles', 'role:super_admin', ({ input }) => {
    need(input, 'phone', ...(input.role === 'batch_representative' ? ['year'] : []));
    const one = db.users.find((other) => other.phone === phoneOf(input.phone)) ?? fail('phone', 'Nobody has joined with this number yet.');
    const year = input.role === 'batch_representative' ? Number(english(input.year)) : null;
    year && representatives(year).length >= 2 && fail('year', 'This batch already has two representatives.');
    db.roles.some((role) => role.user === one.id && role.role === input.role && role.year === year) ||
        db.roles.push({ id: id(), user: one.id, role: input.role, year });

    return back('Saved.');
});
route('DELETE', '/admin/roles/{id}', 'role:super_admin', ({ args }) => {
    const role = db.roles.find((item) => String(item.id) === args[0]);
    role.role === 'super_admin' &&
        db.roles.filter((item) => item.role === 'super_admin').length === 1 &&
        fail('role', 'The last full admin cannot be removed.');
    db.roles = db.roles.filter((item) => item !== role);

    return back('Saved.');
});
route('POST', '/admin/offers/{id}', 'role:super_admin', ({ input, args }) => {
    const offer = db.offers.find((item) => String(item.id) === args[0]);

    if (input.status === 'accepted') {
        representatives(offer.year).length >= 2 && fail('offer', 'This batch already has two representatives.');
        db.roles.push({ id: id(), user: offer.user, role: 'batch_representative', year: offer.year });
    }

    offer.status = input.status;

    return back('Saved.');
});

/* Blood bank */
const { districts, blood, job_fields: fields, job_places: places } = data.community;
const agreed = (item) => item.responses.filter((response) => ['accepted', 'donated'].includes(response.status)).length;
const rests = (donor) => {
    const until = donor.last_donated_on && new Date(Date.parse(donor.last_donated_on) + blood.rest_days * DAY).toISOString().slice(0, 10);

    return until && until > today() ? until : null;
};
const about = (item) => ({ ...pick(item, 'id', 'blood_group', 'bags', 'hospital', 'district', 'area', 'note', 'by'), agreed: agreed(item) });
const donorOf = (one) => db.donors.find((donor) => donor.user === one.id);
route('GET', '/blood', 'approved module:blood', ({ me }) => {
    const donor = donorOf(me);
    const rank = (item) => (item.mine === 'accepted' ? 4 : 0) + (item.mine === 'alerted' ? 2 : 0) + (item.match ? 1 : 0);

    return page('blood/index', {
        districts,
        donor: donor ? { ...pick(donor, 'blood_group', 'district', 'is_available'), restsUntil: rests(donor) } : null,
        requests: openBloods()
            .filter((item) => item.user !== me.id)
            .map((item) => {
                const answer = item.responses.find((response) => response.user === me.id)?.status ?? null;

                return {
                    ...about(item),
                    match: donor?.blood_group === item.blood_group,
                    mine: answer,
                    phone: ['accepted', 'donated'].includes(answer) ? item.contact_phone : null,
                };
            })
            .sort((a, b) => rank(b) - rank(a)),
        own: db.bloods
            .filter((item) => item.user === me.id)
            .reverse()
            .map((item) => ({
                ...about(item),
                state: item.status === 'open' && item.by <= now() ? 'expired' : item.status,
                told: item.responses.length,
                donors: item.responses
                    .filter((response) => ['accepted', 'donated'].includes(response.status))
                    .map((response) => ({
                        id: response.user,
                        name: nameOf(user(response.user)),
                        year: user(response.user).profile.year,
                        phone: user(response.user).phone,
                        gave: response.status === 'donated',
                    })),
            })),
    });
});
route('GET', '/blood/donor', 'approved module:blood', ({ me }) =>
    page('blood/donor', {
        districts,
        groups: blood.groups,
        donor: donorOf(me) ? pick(donorOf(me), 'blood_group', 'district', 'area', 'last_donated_on', 'is_available') : null,
    }),
);
route('POST', '/blood/donor', 'approved module:blood', ({ me, input }) => {
    need(input, 'blood_group', 'district');
    db.donors = [
        ...db.donors.filter((donor) => donor.user !== me.id),
        {
            user: me.id,
            ...pick(input, 'blood_group', 'district', 'area'),
            last_donated_on: input.last_donated_on || null,
            is_available: yes(input.is_available),
        },
    ];

    return go('/blood', 'Saved.');
});
route('DELETE', '/blood/donor', 'approved module:blood', ({ me }) => {
    db.donors = db.donors.filter((donor) => donor.user !== me.id);

    return go('/blood', 'Saved.');
});
route('GET', '/blood/request', 'approved module:blood', ({ me }) => page('blood/request', { districts, groups: blood.groups, phone: me.phone }));
route('POST', '/blood/request', 'approved module:blood', ({ me, input }) => {
    need(input, 'blood_group', 'hospital', 'district', 'contact_phone', 'needed_by');
    const contact = phoneOf(input.contact_phone) ?? fail('contact_phone', 'Enter a correct mobile number.');
    const by = new Date(`${input.needed_by}:00+06:00`);
    (by < new Date() || by - Date.now() > 30 * DAY) && fail('needed_by', 'Choose a time within the next 30 days.');
    openBloods().filter((item) => item.user === me.id).length >= blood.open_limit && fail('blood_group', 'Close an earlier request first.');
    const fitting = db.donors.filter(
        (donor) =>
            donor.user !== me.id &&
            donor.is_available &&
            !rests(donor) &&
            donor.blood_group === input.blood_group &&
            donor.district === input.district &&
            approved(user(donor.user)),
    );
    db.bloods.push({
        id: id(),
        user: me.id,
        ...pick(input, 'blood_group', 'hospital', 'district', 'area', 'note'),
        bags: Number(input.bags),
        contact_phone: contact,
        by: by.toISOString(),
        status: 'open',
        responses: fitting.map((donor) => ({ user: donor.user, status: 'alerted' })),
    });
    fitting.forEach((donor) =>
        sms(user(donor.user).phone, 'blood', { name: nameOf(user(donor.user)), group: input.blood_group, hospital: input.hospital, url: '/blood' }),
    );

    return go('/blood', 'Donors are being told now.');
});
route('POST', '/blood/requests/{id}/answer', 'approved module:blood', ({ me, input, args }) => {
    const item = db.bloods.find((one) => String(one.id) === args[0]);
    let response = item.responses.find((one) => one.user === me.id);

    if (input.answer === 'accepted' && response?.status !== 'accepted') {
        item.status === 'open' || fail('answer', 'This request is closed.');
        agreed(item) >= item.bags && fail('answer', 'Enough donors have already agreed. Thank you.');
    }

    if (!response) {
        response = { user: me.id };
        item.responses.push(response);
    }

    response.status = input.answer;

    if (input.answer === 'donated' && donorOf(me)) {
        donorOf(me).last_donated_on = today();
    }

    if (input.answer === 'accepted') {
        sms(user(item.user).phone, 'donor', { name: nameOf(user(item.user)), donor: nameOf(me), phone: me.phone });
    }

    return back(input.answer === 'accepted' ? 'Thank you. Please call the number shown.' : 'Saved.');
});
route('POST', '/blood/requests/{id}/close', 'approved module:blood', ({ input, args }) => {
    db.bloods.find((one) => String(one.id) === args[0]).status = input.status;

    return back('Saved.');
});

/* Jobs */
const lists = { fields, places: { ...places, ...districts } };
const jobLine = (job) => ({
    ...pick(job, 'id', 'title', 'company', 'city', 'field', 'type', 'deadline', 'at'),
    state: job.status === 'open' && job.deadline < today() ? 'closed' : job.status,
});
const jobOf = (key) => db.jobs.find((job) => String(job.id) === key);
route('GET', '/jobs', 'approved module:jobs', ({ me, query }) => {
    const admin = has(me, 'super_admin');
    const from = {
        saved: () => db.jobs.filter((job) => job.status !== 'removed' && job.savers.includes(me.id)),
        mine: () => db.jobs.filter((job) => job.user === me.id),
        reported: () => (admin ? openReports() : []),
    };
    const fresh = newJobs(me).map((job) => job.id);
    const found = pages(
        (from[query.show] ?? openJobs)()
            .filter(
                (job) =>
                    (!query.q || [job.title, job.company, job.description].some((text) => words(text).includes(words(query.q)))) &&
                    (!query.field || job.field === query.field) &&
                    (!query.city || job.city === query.city) &&
                    (!query.type || job.type === query.type),
            )
            .sort((a, b) => (a.at < b.at ? 1 : -1)),
        query,
        30,
    );
    const alert = db.alerts[me.id];

    if (alert && !Object.values(query).some(Boolean)) {
        alert.seen = now();
    }

    return page('jobs/index', {
        ...lists,
        filters: query,
        jobs: found.items.map((job) => ({ ...jobLine(job), fresh: fresh.includes(job.id) })),
        alert: alert ? pick(alert, 'field', 'city') : null,
        reported: admin ? openReports().length : null,
        prev: found.prev,
        next: found.next,
    });
});
route('GET', '/jobs/new', 'approved module:jobs', () => page('jobs/form', { ...lists, job: null }));
route('POST', '/jobs/alert', 'approved module:jobs', ({ me, input }) => {
    delete db.alerts[me.id];

    if (yes(input.on)) {
        db.alerts[me.id] = { field: input.field || null, city: input.city || null, seen: now() };
    }

    return back('Saved.');
});
route('POST', '/jobs', 'approved module:jobs', ({ me, input }) => {
    need(input, 'title', 'company', 'city', 'field', 'description', 'how_to_apply', 'deadline');
    let job = input.id && db.jobs.find((item) => item.id === Number(input.id) && item.user === me.id);

    if (!job) {
        job = { id: id(), user: me.id, at: now(), savers: [], reports: [] };
        db.jobs.push(job);
    }

    Object.assign(job, pick(input, 'title', 'company', 'city', 'field', 'type', 'description', 'how_to_apply', 'deadline'), { status: 'open' });

    return go(`/jobs/${job.id}`, 'Your job post is live.');
});
route('GET', '/jobs/{id}', 'approved module:jobs', ({ me, args }) => {
    const job = jobOf(args[0]);

    return !job || (job.status === 'removed' && !has(me, 'super_admin') && job.user !== me.id)
        ? missing()
        : page('jobs/show', {
              ...lists,
              job: {
                  ...jobLine(job),
                  ...pick(job, 'description', 'how_to_apply'),
                  poster: nameOf(user(job.user)),
                  year: user(job.user).profile.year,
              },
              own: job.user === me.id,
              saved: job.savers.includes(me.id),
              reports: has(me, 'super_admin')
                  ? job.reports.filter((report) => report.status === 'open').map((report) => pick(report, 'id', 'reason'))
                  : [],
          });
});
route('GET', '/jobs/{id}/edit', 'approved module:jobs', ({ me, args }) => {
    const job = jobOf(args[0]);

    return job?.user === me.id ? page('jobs/form', { ...lists, job: { ...jobLine(job), ...pick(job, 'description', 'how_to_apply') } }) : missing();
});
route('POST', '/jobs/{id}/keep', 'approved module:jobs', ({ me, input, args }) => {
    const job = jobOf(args[0]);
    job.savers = [...job.savers.filter((one) => one !== me.id), ...(yes(input.keep) ? [me.id] : [])];

    return back();
});
route('POST', '/jobs/{id}/close', 'approved module:jobs', ({ args }) => {
    jobOf(args[0]).status = 'closed';

    return back('Saved.');
});
route('POST', '/jobs/{id}/report', 'approved module:jobs', ({ me, input, args }) => {
    need(input, 'reason');
    const job = jobOf(args[0]);
    job.reports = [...job.reports.filter((report) => report.user !== me.id), { id: id(), user: me.id, reason: input.reason, status: 'open' }];

    return back('Thank you. An admin will look at it.');
});
route('POST', '/jobs/{id}/review', 'role:super_admin', ({ input, args }) => {
    const job = jobOf(args[0]);
    job.reports.forEach((report) => (report.status = 'done'));

    if (input.decision === 'remove') {
        job.status = 'removed';
    }

    return go('/jobs', 'Saved.');
});

/* The CMS */
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const waiting = () => Object.keys(db.docs).filter((key) => !same(db.docs[key].draft, db.docs[key].live));
route('GET', '/cms', 'role:super_admin', ({ me }) =>
    page('cms', {
        documents: Object.fromEntries(
            Object.entries(db.docs)
                .filter(([, doc]) => doc.draft)
                .map(([key, doc]) => [key, { content: doc.draft, revision: doc.revision, changed: !same(doc.draft, doc.live) }]),
        ),
        waiting: waiting(),
        catalogue: data.catalogue,
        live: facts(me),
    }),
);
const draft = (key, content) => {
    const doc = (db.docs[key] ??= { live: null, draft: null, revision: 0 });
    doc.draft = content;
    doc.revision += 1;

    if (!doc.draft && !doc.live) {
        delete db.docs[key];
    }

    return json({ revision: doc.revision, content, waiting: waiting() });
};
route('PUT', '/cms', 'role:super_admin', ({ input }) => {
    const { key, content } = input;
    key.startsWith('page:') && !content.title.bn.trim() && fail('content', 'Give the page a Bangla name.');
    key === 'site' && !content.name.bn.trim() && fail('content', 'Give the site a Bangla name.');

    return draft(key, content);
});
route('POST', '/cms/pages', 'role:super_admin', ({ input }) => {
    const taken = db.docs[`page:${input.slug}`] || routes.some((item) => item.method === 'GET' && item.test.test(`/${input.slug}`));
    (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(input.slug) || taken) &&
        fail('content', 'This address is taken or not allowed. Use small English letters, numbers and dashes.');

    return draft(`page:${input.slug}`, input.content);
});
route('DELETE', '/cms/pages', 'role:super_admin', ({ input }) => draft(input.key, null));
route('POST', '/cms/publish', 'role:super_admin', ({ me }) => {
    waiting().forEach((key) => {
        const doc = db.docs[key];
        const keep = (content, by) => db.versions.unshift({ id: id(), key, at: now(), by, content });
        doc.live && !db.versions.some((version) => version.key === key) && keep(doc.live, null);

        if (doc.draft) {
            doc.live = doc.draft;
            keep(doc.draft, nameOf(me));
        } else {
            delete db.docs[key];
        }
    });

    return back('The site is updated.');
});
route('POST', '/cms/discard', 'role:super_admin', () => {
    waiting().forEach((key) => {
        const doc = db.docs[key];
        doc.draft = doc.live;
        doc.revision += 1;

        if (!doc.live) {
            delete db.docs[key];
        }
    });

    return back('The unpublished changes are gone.');
});
route('GET', '/cms/versions', 'role:super_admin', ({ query }) =>
    json(db.versions.filter((version) => version.key === query.key).map((version) => pick(version, 'id', 'at', 'by', 'content'))),
);
route('POST', '/cms/images', 'role:super_admin', async ({ input }) => {
    const path = `/storage/site/${id()}.jpg`;
    db.uploads[path] = (await picture(input.image, 1400, input.image.type === 'image/png')).src;

    return json({ path });
});

/* Lists that the real site gives as Excel files */
export const exports = {
    '/money/export': () => [
        ['Name', 'Batch', 'Amount', 'Method', 'Transaction ID', 'Status'],
        ...db.payments.map((item) => [
            item.donor ?? nameOf(user(item.user)),
            user(item.user)?.profile.year,
            item.amount,
            item.method,
            item.transaction_id,
            item.status,
        ]),
    ],
    '/admin/people/export': () => [
        ['Reference', 'Status', 'Batch', 'Member', 'Person', 'Type', 'T-shirt', 'Food'],
        ...everyone().map(({ person, registration, owner }) => [
            registration.reference,
            registration.status,
            owner.profile.year,
            nameOf(owner),
            person.name,
            person.type,
            person.tshirt_size,
            person.food_choice,
        ]),
    ],
    '/me/data/download': () => {
        const one = current();

        return [
            ['', ''],
            ['Name', nameOf(one)],
            ['Phone', one.phone],
            ['Batch', one.profile.year],
            ...Object.entries(one.profile.answers),
            ['Registration', mine(one)?.reference ?? ''],
        ];
    },
};

/* ---------- pictures ---------- */

/** Draws an uploaded picture again in a smaller size, as the server does. */
async function picture(file, limit, keep = false) {
    const image = await createImageBitmap(file).catch(() => fail('photo', 'This photo could not be read. Please choose another one.'));
    const scale = Math.min(1, limit / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);

    return { src: keep ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.8), width: canvas.width, height: canvas.height };
}
/** Where a picture really is, for the addresses the screens use. */
export function source(address) {
    if (!address?.startsWith('/')) {
        return address;
    }

    const photo = address.match(/^\/pictures\/(?:small|large)\/(\d+)/);
    const real = photo ? db.photos.find((item) => item.id === Number(photo[1]))?.src : (db.uploads[address] ?? address);

    return real?.startsWith('/images/') ? `.${real}` : (real ?? address);
}

/* ---------- answering ---------- */

/** Screens that save what they show keep it as it was written. */
const EDITORS = /^(cms|.+\/form|join\/profile)$/;
let here = '/';
/** Runs one request and gives an Inertia page or a JSON answer. */
export async function ask(method, address, input = {}) {
    const url = new URL(address, 'https://prototype.local');
    const path = url.pathname.replace(/(.)\/$/, '$1');
    const query = Object.fromEntries(url.searchParams);
    const me = current();
    const found = routes.find((item) => item.method === method && item.test.test(path));
    let result;

    try {
        if (found) {
            const stop = found.guards.map((rule) => guard(rule, me)).find(Boolean);
            result = stop ?? (await found.run({ me, input, query, args: path.match(found.test).slice(1).map(decodeURIComponent) }));
        } else {
            result = method === 'GET' ? site(path === '/' ? 'home' : path.slice(1), query) : missing();
        }
    } catch (problem) {
        if (!(problem instanceof Problem)) {
            console.error(problem);
        }

        const errors = problem.errors ?? { page: 'Something went wrong in the prototype.' };
        result = { back: true, errors };
    }

    store();

    if (result.json !== undefined) {
        return result;
    }

    if (result.component) {
        here = path + url.search;

        return {
            page: {
                component: result.component,
                props: { ...shared(null, null), ...(db.locale === 'en' && !EDITORS.test(result.component) ? inEnglish(result.props) : result.props) },
                url: here,
                version: '1',
                clearHistory: false,
                encryptHistory: false,
            },
        };
    }

    // A redirect: the next page carries the message, as the session does on the server.
    const errors = result.errors;
    const next = await ask('GET', result.back ? here : result.to);
    next.page.props.notice = result.notice ?? next.page.props.notice;
    next.page.props.errors = errors ?? next.page.props.errors;

    return { ...next, errors };
}
