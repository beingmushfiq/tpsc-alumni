/* Mentoring, questions, events, clubs, funds and paid membership in the prototype. See server.js. */
import { back, collect, counters, db, everyone, exports, go, issue, numbers, page, purposes, route, settled, tools } from './server.js';

const { id, now, today, fail, need, user, nameOf, has, approved, allows, sms, pick, pages, words, english, DAY } = tools;
const by = (list, key) => db[list].find((item) => item.id === Number(key)) ?? fail('page', 'This page does not exist, or is not open to you.');
const named = (one) => ({ name: nameOf(one), year: one.profile.year });
const number = (value) => (value === '' || value === null || value === undefined ? null : Math.round(Number(english(value))));
const both = (item) => ({ bn: item.name_bn, en: item.name_en || item.name_bn });
/** What is typed in Bangladesh time, as a moment, and back. */
const moment = (typed) => (typed ? new Date(`${typed}:00+06:00`).toISOString() : null);
const typed = (at) => (at ? new Date(new Date(at).getTime() + 6 * 3600000).toISOString().slice(0, 16) : null);
const pageOf = ({ items, prev, next }, name) => ({ [name]: items, prev, next });
const remove = (list, item) => (db[list] = db[list].filter((other) => other !== item));
const latest = (list) => [...list].reverse();

/* Mentoring */
const mentor = (one, phone = false) => ({ ...named(one), photo: one.profile.photo, phone: phone ? one.phone : null });
route('GET', '/mentors', 'approved module:mentoring', ({ me, query }) => {
    const mine = db.mentorRequests.filter((item) => item.user === me.id);
    const q = words(query.q).trim();
    const offers = latest(db.mentorOffers)
        .filter((offer) => offer.is_open && offer.user !== me.id && approved(user(offer.user)))
        .filter((offer) =>
            words([offer.topic, offer.details, nameOf(user(offer.user)), user(offer.user).profile.answers.profession].join(' ')).includes(q),
        )
        .map((offer) => ({
            ...pick(offer, 'id', 'topic', 'details'),
            ...mentor(user(offer.user)),
            profession: user(offer.user).profile.answers.profession || null,
            asked: mine.some((item) => item.offer === offer.id && ['pending', 'accepted'].includes(item.status)),
        }));

    return page('mentors', {
        q: query.q ?? '',
        ...pageOf(pages(offers, query, 30), 'offers'),
        asked: latest(mine).map((item) => {
            const offer = by('mentorOffers', item.offer);

            return { ...pick(item, 'id', 'note', 'status'), topic: offer.topic, ...mentor(user(offer.user), item.status === 'accepted') };
        }),
        own: latest(db.mentorOffers)
            .filter((offer) => offer.user === me.id)
            .map((offer) => ({
                ...pick(offer, 'id', 'topic', 'details', 'is_open'),
                requests: db.mentorRequests
                    .filter((item) => item.offer === offer.id && item.status !== 'declined')
                    .map((item) => ({ ...pick(item, 'id', 'note', 'status'), ...mentor(user(item.user), item.status === 'accepted') })),
            })),
    });
});
route('POST', '/mentors', 'approved module:mentoring', ({ me, input }) => {
    need(input, 'topic');
    const fields = pick(input, 'topic', 'details', 'is_open');
    input.id ? Object.assign(by('mentorOffers', input.id), fields) : db.mentorOffers.push({ id: id(), user: me.id, ...fields });

    return go('/mentors', 'Saved.');
});
route('POST', '/mentors/{id}/ask', 'approved module:mentoring', ({ me, input, args }) => {
    need(input, 'note');
    const offer = by('mentorOffers', args[0]);
    db.mentorRequests.push({ id: id(), offer: offer.id, user: me.id, note: input.note, status: 'pending' });
    sms(user(offer.user).phone, 'mentor', { person: nameOf(me), url: '/mentors' });

    return go('/mentors', 'Your request has been sent.');
});
route('POST', '/mentors/requests/{id}', 'approved module:mentoring', ({ me, input, args }) => {
    const item = by('mentorRequests', args[0]);
    item.status = input.status;
    input.status === 'accepted' && sms(user(item.user).phone, 'mentored', { person: nameOf(me), phone: me.phone });

    return back('Saved.');
});

/* The question board */
const reportsOf = (kind, subject) =>
    db.boardReports.filter((report) => report.kind === kind && report.subject === subject).map((report) => report.reason);
const answersOf = (question) => db.answers.filter((answer) => answer.question === question.id);
const post = (item, kind, me) => ({
    ...pick(item, 'id', 'title', 'body', 'at'),
    ...named(user(item.user)),
    is_hidden: item.hidden,
    own: item.user === me.id,
    reports: has(me, 'super_admin') ? reportsOf(kind, item.id) : [],
});
route('GET', '/questions', 'approved module:mentoring', ({ me, query }) => {
    const q = words(query.q).trim();
    const seen = (question) => answersOf(question).filter((answer) => !answer.hidden);
    const reported = (question) =>
        reportsOf('question', question.id).length || answersOf(question).some((answer) => reportsOf('answer', answer.id).length);
    const found = latest(db.questions)
        .filter((question) => (query.show === 'reported' ? reported(question) : !question.hidden))
        .filter((question) => query.show !== 'mine' || question.user === me.id)
        .filter((question) => query.show !== 'waiting' || seen(question).length === 0)
        .filter((question) => words([question.title, question.body, ...seen(question).map((answer) => answer.body)].join(' ')).includes(q))
        .map((question) => ({ ...pick(question, 'id', 'title', 'at'), ...named(user(question.user)), answers: seen(question).length }));

    return page('questions/index', {
        filters: { show: query.show ?? null, q: query.q ?? '' },
        reported: has(me, 'super_admin') ? new Set(db.boardReports.map((report) => report.kind + report.subject)).size : null,
        ...pageOf(pages(found, query, 30), 'questions'),
    });
});
route('POST', '/questions', 'approved module:mentoring', ({ me, input }) => {
    need(input, 'title');
    const question = { id: id(), user: me.id, ...pick(input, 'title', 'body'), at: now(), hidden: false };
    db.questions.push(question);

    return go(`/questions/${question.id}`, 'Your question is on the board.');
});
route('GET', '/questions/{id}', 'approved module:mentoring', ({ me, args }) => {
    const question = by('questions', args[0]);

    return page('questions/show', {
        question: post(question, 'question', me),
        answers: answersOf(question)
            .filter((answer) => !answer.hidden || has(me, 'super_admin'))
            .map((answer) => post(answer, 'answer', me)),
    });
});
route('POST', '/questions/{id}/answers', 'approved module:mentoring', ({ me, input, args }) => {
    need(input, 'body');
    db.answers.push({ id: id(), question: Number(args[0]), user: me.id, body: input.body, at: now(), hidden: false });

    return back('Thank you for answering.');
});
route('DELETE', '/board/{kind}/{id}', 'approved module:mentoring', ({ args: [kind, key] }) => {
    remove(`${kind}s`, by(`${kind}s`, key));
    db.boardReports = db.boardReports.filter((report) => report.kind !== kind || report.subject !== Number(key));

    return kind === 'question' ? go('/questions', 'Removed.') : back('Removed.');
});
route('POST', '/board/{kind}/{id}/report', 'approved module:mentoring', ({ me, input, args: [kind, key] }) => {
    need(input, 'reason');
    db.boardReports.push({ id: id(), kind, subject: Number(key), user: me.id, reason: input.reason });

    return back('Thank you. An admin will look at it.');
});
route('POST', '/board/{kind}/{id}/review', 'role:super_admin', ({ input, args: [kind, key] }) => {
    by(`${kind}s`, key).hidden = input.decision === 'remove';
    db.boardReports = db.boardReports.filter((report) => report.kind !== kind || report.subject !== Number(key));

    return back('Saved.');
});

/* Events other than the reunion */
const manages = (one) => has(one, 'event_manager', 'super_admin');
const eventLine = (event) => pick(event, 'id', 'title', 'venue', 'status', 'starts', 'price');
const isOver = (event) => event.status === 'finished' || (event.ends ?? event.starts) < now();
const joined = (event) =>
    db.registrations.filter((item) => item.event === event.id && ['submitted', 'confirmed', 'cancelling'].includes(item.status));
const seats = (event) => joined(event).flatMap((item) => item.people).length;
const opened = (event) => event.status === 'published' && event.starts > now() && (!event.closes || event.closes >= today());
const place = (event, one) => db.registrations.find((item) => item.event === event.id && item.user === one?.id);
route('GET', '/events', 'module:events', ({ me }) => {
    const manager = manages(me);
    const all = db.events
        .filter((event) => manager || ['published', 'finished'].includes(event.status))
        .sort((a, b) => a.starts.localeCompare(b.starts));
    const past = (event) => isOver(event) || event.status === 'cancelled';

    return page('events/index', {
        coming: all.filter((event) => !past(event)).map(eventLine),
        past: latest(all.filter(past)).map(eventLine),
        manager,
    });
});
const local = (event) => ({
    ...pick(event, 'id', 'about', 'venue', 'seat_limit', 'status', 'closes', 'refund_until', 'price', 'guest'),
    title_bn: event.title.bn,
    title_en: event.title.en,
    starts: typed(event.starts),
    ends: typed(event.ends),
    people: seats(event),
});
route('GET', '/events/new', 'role:event_manager,super_admin', () => page('events/form', { event: null }));
route('GET', '/events/{id}/edit', 'role:event_manager,super_admin', ({ args }) => page('events/form', { event: local(by('events', args[0])) }));
route('POST', '/events', 'role:event_manager,super_admin', ({ input }) => {
    need(input, 'title_bn', 'starts', 'price');
    const event = input.id ? by('events', input.id) : { id: id() };
    Object.assign(event, {
        ...pick(input, 'about', 'venue', 'status'),
        title: { bn: input.title_bn, en: input.title_en || input.title_bn },
        starts: moment(input.starts),
        ends: moment(input.ends),
        closes: input.closes || null,
        refund_until: input.refund_until || null,
        seat_limit: number(input.seat_limit),
        price: number(input.price),
        guest: number(input.guest),
    });
    db.events.includes(event) || db.events.push(event);

    return go(`/events/${event.id}`, 'Saved.');
});
route('GET', '/events/{id}', 'module:events', ({ me, args }) => {
    const event = by('events', args[0]);
    const mine = place(event, me);

    return page('events/show', {
        event: {
            ...eventLine(event),
            ...pick(event, 'about', 'ends', 'guest'),
            closes: event.closes ? `${event.closes}T12:00:00Z` : null,
            seats: event.seat_limit === null ? null : Math.max(0, event.seat_limit - seats(event)),
            open: opened(event),
        },
        guests: 4,
        numbers: numbers(),
        name: nameOf(me) || null,
        mine: mine
            ? {
                  status: mine.status,
                  people: mine.people.map((person) => person.name),
                  rejected: mine.status === 'draft' ? (latest(db.payments).find((item) => item.registration === mine.id)?.reason ?? null) : null,
                  refunds: true,
              }
            : null,
        mayJoin: approved(me),
        manager: manages(me),
    });
});
route('POST', '/events/{id}/register', 'approved module:events', ({ me, input, args }) => {
    const event = by('events', args[0]);
    const guests = input.guests ?? [];
    guests.forEach((name, at) => name?.trim() || fail(`guests.${at}`, db.locale === 'bn' ? 'নাম লিখুন।' : 'Write the name.'));
    opened(event) || fail('guests', 'Registration is closed.');
    event.seat_limit !== null && seats(event) + 1 + guests.length > event.seat_limit && fail('guests', 'There are not enough seats left.');
    const total = event.price + guests.length * (event.guest ?? 0);
    const save = (status) => {
        let registration = place(event, me);

        if (!registration) {
            registration = { id: id(), event: event.id, user: me.id, reference: `TP${crypto.randomUUID().slice(0, 8).toUpperCase()}` };
            db.registrations.push(registration);
        }

        const person = (type, name, price) => ({ id: id(), type, name, price, tshirt_size: null, food_choice: null, tickets: [], entered: null });
        Object.assign(registration, {
            status,
            total,
            people: [person('alumnus', nameOf(me), event.price), ...guests.map((name) => person('guest', name, event.guest))],
        });

        return registration;
    };

    if (total === 0) {
        issue(save('confirmed'));

        return go(`/events/${event.id}`, 'You are on the list. Your tickets are ready.');
    }

    collect(me, input, () => ({ registration: save('submitted').id, amount: total }));

    return go(`/events/${event.id}`, 'Your registration is submitted.');
});
route('POST', '/events/{id}/cancel', 'approved module:events', ({ me, args }) => {
    const event = by('events', args[0]);
    const mine = place(event, me);
    mine.people.some((person) => person.entered) && fail('cancel', 'Someone has already entered with these tickets.');

    if (!db.payments.some((item) => item.registration === mine.id)) {
        remove('registrations', mine);

        return back('Your registration is removed.');
    }

    event.status !== 'cancelled' && event.refund_until && today() > event.refund_until && fail('cancel', 'The last day for refunds has passed.');
    mine.status = 'cancelling';

    return back('The treasurer will return your money.');
});

/* Clubs */
const people = (club, status = 'active') => db.clubMembers.filter((item) => item.club === club.id && item.status === status);
const memberOf = (club, one) => db.clubMembers.find((item) => item.club === club.id && item.user === one.id);
const runs = (club, one) => has(one, 'super_admin') || people(club).some((item) => item.user === one.id && item.role !== 'member');
const chooses = (club, one) => has(one, 'super_admin') || people(club).some((item) => item.user === one.id && item.role === 'president');
const coming = (club) =>
    db.clubSessions
        .filter((item) => item.club === club.id && item.status === 'planned' && item.ends > now())
        .sort((a, b) => a.starts.localeCompare(b.starts));
const coursesOf = (club) => latest(db.courses.filter((course) => course.club === club.id));
const enrolled = (course) => db.enrolments.filter((item) => item.course === course.id);
const attendance = (course, one) => {
    const held = db.clubSessions.filter((item) => item.course === course.id && item.status === 'held');

    return held.length ? Math.floor((held.filter((item) => ['present', 'late'].includes(item.marks[one])).length * 100) / held.length) : 0;
};
route('GET', '/clubs', 'approved module:clubs', ({ me }) => {
    const admin = has(me, 'super_admin');

    return page('clubs/index', {
        clubs: db.clubs
            .filter((club) => admin || club.status === 'active')
            .map((club) => {
                const mine = memberOf(club, me)?.status;

                return {
                    ...pick(club, 'id', 'slug', 'category', 'status'),
                    name: both(club),
                    members: people(club).length,
                    next: coming(club)[0]?.starts ?? null,
                    mine: ['active', 'pending'].includes(mine) ? mine : null,
                };
            }),
        admin,
    });
});
const CATEGORIES = ['skill', 'language', 'literature', 'debate', 'science_tech', 'sports', 'arts', 'photography', 'volunteering', 'career', 'other'];
route('GET', '/clubs/new', 'role:super_admin', () => page('clubs/form', { categories: CATEGORIES, club: null }));
route('GET', '/clubs/{id}/edit', 'role:super_admin', ({ args }) => page('clubs/form', { categories: CATEGORIES, club: by('clubs', args[0]) }));
route('POST', '/clubs', 'role:super_admin', ({ input }) => {
    need(input, 'name_bn', 'name_en', 'slug');
    const wrong = !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(input.slug) || input.slug === 'new';
    const used = db.clubs.some((club) => club.slug === input.slug && club.id !== input.id);
    (wrong || used) && fail('slug', db.locale === 'bn' ? 'এই ঠিকানাটি নেওয়া যাবে না।' : 'This address cannot be used.');
    const club = input.id ? by('clubs', input.id) : { id: id() };
    Object.assign(club, pick(input, 'name_bn', 'name_en', 'slug', 'category', 'about', 'join_rule', 'status'));
    db.clubs.includes(club) || db.clubs.push(club);

    return go(`/clubs/${club.slug}`, 'Saved.');
});
route('GET', '/clubs/{slug}', 'approved module:clubs', ({ me, args }) => {
    const club = db.clubs.find((item) => item.slug === args[0]) ?? fail('page', 'This page does not exist, or is not open to you.');
    const mine = memberOf(club, me)?.status ?? null;
    const run = runs(club, me);
    const inside = run || mine === 'active';
    const own = (course) => enrolled(course).find((item) => item.user === me.id);

    return page('clubs/show', {
        club: { ...pick(club, 'id', 'slug', 'category', 'about', 'join_rule', 'status'), name: both(club) },
        mine,
        runs: run,
        waiting: run ? people(club, 'pending').length : 0,
        count: people(club).length,
        officers: people(club)
            .filter((item) => item.role !== 'member')
            .map((item) => ({ ...pick(item, 'id', 'role'), ...named(user(item.user)) })),
        sessions: coming(club).map((item) => {
            const course = item.course && by('courses', item.course);

            return {
                ...pick(item, 'id', 'title', 'place', 'starts'),
                course: course ? course.title : null,
                url: inside && (!course || run || ['enrolled', 'completed'].includes(own(course)?.status)) ? item.online_url : null,
            };
        }),
        courses: coursesOf(club)
            .filter((course) => course.status !== 'draft')
            .map((course) => {
                const item = own(course);
                const last = item && latest(db.payments).find((payment) => payment.enrolment === item.id);

                return {
                    ...pick(course, 'id', 'title', 'about', 'trainer_name', 'fee', 'min_attendance_percent', 'status'),
                    seats: course.seat_limit ? Math.max(0, course.seat_limit - enrolled(course).length) : null,
                    mine: item
                        ? {
                              status: item.status,
                              checking: last?.status === 'submitted',
                              rejected: last?.status === 'rejected' ? last.reason : null,
                              attendance: attendance(course, me.id),
                              certificate: item.certificate ?? null,
                          }
                        : null,
                };
            }),
        materials: inside ? latest(db.materials.filter((item) => item.club === club.id)) : null,
        numbers: numbers(),
    });
});
const admit = (club, one, status) => {
    const mine = memberOf(club, one);
    mine ? Object.assign(mine, { status }) : db.clubMembers.push({ id: id(), club: club.id, user: one.id, role: 'member', status });
};
route('POST', '/clubs/{id}/join', 'approved module:clubs', ({ me, args }) => {
    const club = by('clubs', args[0]);
    memberOf(club, me)?.status === 'removed' && fail('join', 'Please talk to the people who run this club first.');
    admit(club, me, club.join_rule === 'open' ? 'active' : 'pending');

    return back(club.join_rule === 'open' ? 'Welcome to the club.' : 'The club will answer your request.');
});
route('POST', '/clubs/{id}/leave', 'approved module:clubs', ({ me, args }) => {
    Object.assign(memberOf(by('clubs', args[0]), me), { status: 'left', role: 'member' });

    return back('Saved.');
});
route('POST', '/clubs/courses/{id}/enrol', 'approved module:clubs', ({ me, input, args }) => {
    const course = by('courses', args[0]);
    const save = (status) => {
        admit(by('clubs', course.club), me, 'active');
        let item = enrolled(course).find((other) => other.user === me.id);

        if (!item) {
            item = { id: id(), course: course.id, user: me.id };
            db.enrolments.push(item);
        }

        item.status = status;

        return item;
    };

    if (course.fee === 0) {
        save('enrolled');

        return back('You are in the course.');
    }

    collect(me, input, () => ({ enrolment: save('awaiting_payment').id, amount: course.fee }));

    return back('The treasurer will check your payment.');
});
route('GET', '/certificates/{code}', '', ({ args }) => {
    const item = db.enrolments.find((other) => other.certificate === args[0]) ?? fail('page', 'This page does not exist, or is not open to you.');
    const course = by('courses', item.course);

    return page('clubs/certificate', {
        ...named(user(item.user)),
        course: course.title,
        club: both(by('clubs', course.club)),
        trainer: course.trainer_name,
        on: item.on,
        url: `https://example.com/certificates/${item.certificate}`,
        code: item.certificate,
    });
});

/* Running a club */
const desk = (method, path, run) =>
    route(method, `/clubs/{id}/desk${path}`, 'approved module:clubs', (request) => {
        const club = by('clubs', request.args[0]);
        runs(club, request.me) || fail('page', 'This page does not exist, or is not open to you.');

        return run({ ...request, club, key: request.args[1] }) ?? back('Saved.');
    });
desk('GET', '', ({ me, club }) =>
    page('clubs/desk', {
        club: { ...pick(club, 'id', 'slug'), name: both(club) },
        mayChoose: chooses(club, me),
        members: [...people(club, 'pending'), ...people(club)].map((item) => ({
            ...pick(item, 'id', 'user', 'role', 'status'),
            ...named(user(item.user)),
        })),
        courses: coursesOf(club).map((course) => ({
            ...pick(course, 'id', 'title', 'about', 'trainer_name', 'fee', 'seat_limit', 'min_attendance_percent', 'status'),
            people: enrolled(course).map((item) => ({
                ...pick(item, 'user', 'status', 'certificate'),
                ...named(user(item.user)),
                attendance: attendance(course, item.user),
            })),
        })),
        sessions: db.clubSessions
            .filter((item) => item.club === club.id && item.status !== 'cancelled')
            .sort((a, b) => b.starts.localeCompare(a.starts))
            .map((item) => ({
                ...pick(item, 'id', 'title', 'place', 'online_url', 'status', 'starts', 'marks'),
                course_id: item.course,
                begun: item.starts < now(),
            })),
        materials: latest(db.materials.filter((item) => item.club === club.id)),
    }),
);
desk('POST', '/members/{member}', ({ input, club, key }) => {
    const item = by('clubMembers', key);
    item.status === 'pending' &&
        input.status === 'active' &&
        sms(user(item.user).phone, 'club', { club: both(club)[db.locale], url: `/clubs/${club.slug}` });
    Object.assign(item, input.role ? { role: input.role } : { status: input.status, ...(input.status === 'removed' ? { role: 'member' } : {}) });
});
desk('POST', '/courses', ({ input, club }) => {
    need(input, 'title', 'fee', 'min_attendance_percent');
    const course = input.id ? by('courses', input.id) : { id: id(), club: club.id };
    input.id && course.fee !== number(input.fee) && enrolled(course).length && fail('fee', 'The fee cannot change once someone has enrolled.');
    Object.assign(course, {
        ...pick(input, 'title', 'about', 'trainer_name', 'status'),
        fee: number(input.fee),
        seat_limit: number(input.seat_limit),
        min_attendance_percent: number(input.min_attendance_percent),
    });
    db.courses.includes(course) || db.courses.push(course);
});
desk('POST', '/courses/{course}/certificates', ({ key }) => {
    const course = by('courses', key);
    const fitting = enrolled(course).filter((item) => item.status === 'enrolled' && attendance(course, item.user) >= course.min_attendance_percent);
    fitting.forEach((item) =>
        Object.assign(item, { status: 'completed', certificate: crypto.randomUUID().replaceAll('-', '').slice(0, 26), on: now() }),
    );

    return { ...back(), notice: tools.tr(':count certificates given.', { count: fitting.length }) };
});
desk('POST', '/sessions', ({ input, club }) => {
    need(input, 'title', 'starts', 'minutes', ...(input.online_url ? [] : ['place']));
    const starts = moment(input.starts);
    db.clubSessions.push({
        id: id(),
        club: club.id,
        course: number(input.course_id),
        title: input.title,
        place: input.place || null,
        online_url: input.online_url || null,
        status: 'planned',
        starts,
        ends: new Date(new Date(starts).getTime() + number(input.minutes) * 60000).toISOString(),
        marks: {},
    });
});
desk('POST', '/sessions/{session}/cancel', ({ key }) => void (by('clubSessions', key).status = 'cancelled'));
desk(
    'POST',
    '/sessions/{session}/attendance',
    ({ input, key }) => void Object.assign(by('clubSessions', key), { marks: input.marks, status: 'held' }),
);
desk('POST', '/materials', ({ input, club }) => {
    need(input, 'title', 'url');
    db.materials.push({ id: id(), club: club.id, ...pick(input, 'title', 'url') });
});
desk('DELETE', '/materials/{material}', ({ key }) => {
    remove('materials', by('materials', key));

    return back('Removed.');
});

/* Funds and help */
const gifts = (fund) =>
    db.payments
        .filter((payment) => payment.donation && payment.status === 'confirmed')
        .map((payment) => ({ payment, gift: by('donations', payment.donation) }))
        .filter(({ gift }) => gift.fund === fund.id);
const spentOf = (fund) => db.expenses.filter((item) => item.fund === fund.id);
const sum = (items) => items.reduce((all, item) => all + item.amount, 0);
const fundLine = (fund) => ({
    ...pick(fund, 'id', 'type', 'status', 'target'),
    name: both(fund),
    raised: sum(gifts(fund).map(({ payment }) => payment)),
    spent: sum(spentOf(fund)),
    givers: gifts(fund).length,
});
route('GET', '/giving', 'module:giving', ({ me }) => page('giving/index', { funds: db.funds.map(fundLine), mayApply: approved(me) }));
const aidLine = (item) => ({
    ...pick(item, 'id', 'applicant_name', 'details', 'amount_requested', 'amount_approved', 'status', 'at'),
    fund: both(by('funds', item.fund)),
});
route('GET', '/giving/help', 'approved module:giving', ({ me }) =>
    page('giving/help', {
        funds: db.funds
            .filter((fund) => fund.status === 'open' && fund.type !== 'general')
            .map((fund) => ({ ...pick(fund, 'id', 'type'), name: both(fund) })),
        own: latest(db.aid.filter((item) => item.user === me.id)).map(aidLine),
    }),
);
route('POST', '/giving/help', 'approved module:giving', ({ me, input }) => {
    need(input, 'fund_id', 'applicant_name', 'details');
    db.aid.push({
        id: id(),
        fund: Number(input.fund_id),
        user: me.id,
        ...pick(input, 'applicant_name', 'details'),
        amount_requested: number(input.amount_requested),
        amount_approved: null,
        status: 'submitted',
        at: now(),
    });

    return back('Your request has been sent. Only the super admins and the treasurer can read it.');
});
route('GET', '/giving/{id}', 'module:giving', ({ me, args }) => {
    const fund = by('funds', args[0]);

    return page('giving/show', {
        fund: { ...fundLine(fund), about: fund.about },
        gifts: gifts(fund)
            .sort((a, b) => b.payment.at.localeCompare(a.payment.at))
            .map(({ payment, gift }) => ({
                id: gift.id,
                name: gift.unnamed ? null : (gift.donor ?? nameOf(user(gift.user))),
                year: gift.unnamed || gift.donor ? null : user(gift.user).profile.year,
                ...pick(payment, 'amount', 'at'),
            })),
        expenses: latest(spentOf(fund)),
        numbers: numbers(),
        name: nameOf(me) || null,
    });
});
route('POST', '/giving/{id}', 'module:giving', ({ me, input, args }) => {
    need(input, 'amount', ...(me ? [] : ['donor_name']));
    const amount = number(input.amount);
    amount >= 10 || fail('amount', db.locale === 'bn' ? 'কমপক্ষে ১০ টাকা লিখুন।' : 'Write at least 10 taka.');
    collect(me, input, () => {
        const gift = { id: id(), fund: Number(args[0]), user: me?.id ?? null, donor: me ? null : input.donor_name, unnamed: !!input.is_anonymous };
        db.donations.push(gift);

        return { donation: gift.id, amount, ...(me ? {} : { donor: input.donor_name }) };
    });

    return back('Thank you. Your gift shows here once the treasurer has matched it.');
});
const RANK = ['submitted', 'reviewing', 'approved', 'paid', 'declined'];
const lastDay = (one) =>
    db.memberships.filter((item) => item.user === one.id && item.status === 'active').sort((a, b) => (b.ends ?? '9').localeCompare(a.ends ?? '9'))[0];
const running = (one) => {
    const last = lastDay(one);

    return last && (!last.ends || last.ends >= today()) ? last : null;
};
route('GET', '/funds', 'role:treasurer,super_admin', ({ me }) =>
    page('giving/desk', {
        admin: has(me, 'super_admin'),
        treasurer: has(me, 'treasurer'),
        funds: db.funds.map((fund) => ({ ...fundLine(fund), ...pick(fund, 'name_bn', 'name_en', 'about') })),
        applications: latest(db.aid)
            .sort((a, b) => RANK.indexOf(a.status) - RANK.indexOf(b.status))
            .map((item) => ({ ...aidLine(item), sender: nameOf(user(item.user)), year: user(item.user).profile.year, phone: user(item.user).phone })),
        fees: db.fees,
        members: db.users.filter(running).length,
    }),
);
route('POST', '/funds', 'role:super_admin', ({ input }) => {
    need(input, 'name_bn');
    const fund = input.id ? by('funds', input.id) : { id: id() };
    Object.assign(fund, { ...pick(input, 'name_bn', 'name_en', 'type', 'about', 'status'), target: number(input.target_amount) });
    db.funds.includes(fund) || db.funds.push(fund);

    return back('Saved.');
});
const spend = (fund, title, amount, on) => {
    const { raised, spent } = fundLine(fund);
    raised - spent >= amount || fail('amount', 'This fund does not hold that much money.');
    db.expenses.push({ id: id(), fund: fund.id, title, amount, on });
};
route('POST', '/funds/expenses', 'role:treasurer', ({ input }) => {
    need(input, 'title', 'amount', 'spent_on');
    spend(by('funds', input.fund_id), input.title, number(input.amount), input.spent_on);

    return back('Saved.');
});
route('POST', '/funds/help/{id}', 'role:treasurer,super_admin', ({ input, args }) => {
    const item = by('aid', args[0]);
    const fund = by('funds', item.fund);
    input.status === 'approved' && need(input, 'amount_approved');
    input.status === 'paid' &&
        spend(fund, tools.tr(fund.type === 'scholarship' ? 'A scholarship' : 'Emergency help for one person'), item.amount_approved, today());
    Object.assign(item, { status: input.status, ...(input.status === 'approved' ? { amount_approved: number(input.amount_approved) } : {}) });

    return back('Saved.');
});

/* Paid membership */
route('GET', '/membership', 'approved module:membership', ({ me }) => {
    const last = latest(db.payments).find((item) => item.membership && item.user === me.id);
    const current = running(me);

    return page('membership', {
        fees: db.fees,
        current: current ? { plan: current.plan, until: current.ends } : null,
        checking: last?.status === 'submitted',
        rejected: last?.status === 'rejected' ? last.reason : null,
        numbers: numbers(),
    });
});
route('POST', '/membership', 'approved module:membership', ({ me, input }) => {
    collect(me, input, () => {
        const item = { id: id(), user: me.id, plan: input.plan, status: 'awaiting_payment', ends: null };
        db.memberships.push(item);

        return { membership: item.id, amount: db.fees[input.plan] };
    });

    return back('The treasurer will check your payment.');
});
route('POST', '/membership/fees', 'role:super_admin', ({ input }) => {
    db.fees = { annual: number(input.annual), lifetime: number(input.lifetime) };

    return back('Saved.');
});

/* What payments are for, and what happens once the treasurer has matched one */
purposes.push((payment) => {
    if (payment.registration) {
        const event = db.registrations.find((item) => item.id === payment.registration)?.event;

        return event ? by('events', event).title : null;
    }

    if (payment.donation) {
        return both(by('funds', by('donations', payment.donation).fund));
    }

    if (payment.enrolment) {
        const { title } = by('courses', by('enrolments', payment.enrolment).course);

        return { bn: title, en: title };
    }

    return by('memberships', payment.membership).plan === 'annual'
        ? { bn: 'বার্ষিক সদস্য ফি', en: 'Annual membership' }
        : { bn: 'আজীবন সদস্য ফি', en: 'Lifetime membership' };
});
settled.push((payment) => {
    const yes = payment.status === 'confirmed';

    if (payment.enrolment && yes) {
        by('enrolments', payment.enrolment).status = 'enrolled';
    }

    if (payment.membership) {
        const item = by('memberships', payment.membership);
        const from = running(user(item.user))?.ends;
        const ends = new Date(new Date(`${from ?? today()}T00:00:00Z`).getTime() + (from ? 365 : 364) * DAY).toISOString().slice(0, 10);
        Object.assign(item, yes ? { status: 'active', ends: item.plan === 'annual' ? ends : null } : { status: 'cancelled' });
    }
});
counters.push((one) => {
    const admin = has(one, 'super_admin');
    const treasurer = has(one, 'treasurer');
    const ask = approved(one) && allows('mentoring', one);
    const run = db.clubMembers.filter((item) => item.user === one.id && item.status === 'active' && item.role !== 'member').map((item) => item.club);
    const offers = db.mentorOffers.filter((offer) => offer.user === one.id).map((offer) => offer.id);

    return {
        '/mentors': ask ? db.mentorRequests.filter((item) => item.status === 'pending' && offers.includes(item.offer)).length : 0,
        '/questions': ask && admin ? new Set(db.boardReports.map((report) => report.kind + report.subject)).size : 0,
        '/clubs': allows('clubs', one) ? db.clubMembers.filter((item) => item.status === 'pending' && run.includes(item.club)).length : 0,
        '/money': treasurer ? db.payments.filter((item) => item.status === 'submitted').length : 0,
        '/funds': db.aid.filter((item) => (admin && item.status === 'submitted') || (treasurer && item.status === 'approved')).length,
    };
});

/** The lists that the real site gives as files. */
export function table(href) {
    const event = href.match(/^\/events\/(\d+)\/people$/);

    return event
        ? [
              ['Reference', 'Status', 'Batch', 'Member', 'Person', 'Type', 'Price'],
              ...everyone(event[1]).map(({ person, registration, owner }) => [
                  registration.reference,
                  registration.status,
                  owner.profile.year,
                  nameOf(owner),
                  person.name,
                  person.type,
                  person.price,
              ]),
          ]
        : exports[href]?.();
}
