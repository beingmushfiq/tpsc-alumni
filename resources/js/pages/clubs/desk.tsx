import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { useText } from '../../lib/text';
import type { Words } from '../../lib/types';
import { TextArea } from '../../parts/area';
import { Field, TextField } from '../../parts/field';
import { Screen } from '../../parts/shell';

type Role = 'member' | 'moderator' | 'secretary' | 'president';
type Member = { id: number; user: number; name: string; year: number; role: Role; status: 'active' | 'pending' };
type CourseStatus = 'draft' | 'open' | 'running' | 'finished' | 'cancelled';
type Course = {
    id: number;
    title: string;
    about: string | null;
    trainer_name: string | null;
    fee: number;
    seat_limit: number | null;
    min_attendance_percent: number;
    status: CourseStatus;
    people: {
        user: number;
        name: string;
        year: number;
        status: 'awaiting_payment' | 'enrolled' | 'completed';
        attendance: number;
        certificate: string | null;
    }[];
};
type Mark = 'present' | 'late' | 'absent';
type Session = {
    id: number;
    title: string;
    place: string | null;
    online_url: string | null;
    status: 'planned' | 'held';
    course_id: number | null;
    starts: string;
    begun: boolean;
    marks: Record<string, Mark>;
};
type Props = {
    club: { id: number; slug: string; name: Words };
    mayChoose: boolean;
    members: Member[];
    courses: Course[];
    sessions: Session[];
    materials: { id: number; title: string; url: string }[];
};
const stay = { preserveScroll: true };

function People({ desk, members, mayChoose }: { desk: string; members: Member[]; mayChoose: boolean }) {
    const { t, num } = useText();
    const change = (member: Member, part: { status?: string; role?: string }) => router.post(`${desk}/members/${member.id}`, part, stay);
    const waiting = members.filter((member) => member.status === 'pending');

    return (
        <section>
            {waiting.length > 0 && (
                <>
                    <h2 className="x h2" style={{ marginBottom: 16 }}>
                        {t('cd.waiting')}
                    </h2>
                    {waiting.map((member) => (
                        <div key={member.id} className="row">
                            <strong style={{ fontSize: 21, fontWeight: 600 }}>
                                {member.name}, {num(member.year)}
                            </strong>
                            <span className="act">
                                <button type="button" className="sm k" onClick={() => change(member, { status: 'active' })}>
                                    {t('cd.accept')}
                                </button>
                                <button type="button" className="sm r" onClick={() => change(member, { status: 'removed' })}>
                                    {t('cd.refuse')}
                                </button>
                            </span>
                        </div>
                    ))}
                </>
            )}
            <h2 className="x h2" style={{ margin: waiting.length ? '50px 0 16px' : '0 0 16px' }}>
                {t('cl.members', { n: members.length - waiting.length })}
            </h2>
            {members
                .filter((member) => member.status === 'active')
                .map((member) => (
                    <div key={member.id} className="row">
                        <strong style={{ fontSize: 21, fontWeight: 600 }}>
                            {member.name}, {num(member.year)}
                        </strong>
                        {mayChoose ? (
                            <select
                                className="in"
                                style={{ width: 200 }}
                                aria-label={t('cd.role', { name: member.name })}
                                value={member.role}
                                onChange={(event) => change(member, { role: event.target.value })}
                            >
                                {(['member', 'moderator', 'secretary', 'president'] as const).map((role) => (
                                    <option key={role} value={role}>
                                        {t(`cr.${role}`)}
                                    </option>
                                ))}
                            </select>
                        ) : (
                            <span>{t(`cr.${member.role}`)}</span>
                        )}
                        {(mayChoose || member.role === 'member') && (
                            <button type="button" className="sm r" onClick={() => change(member, { status: 'removed' })}>
                                {t('cd.remove')}
                            </button>
                        )}
                    </div>
                ))}
        </section>
    );
}

function Attendance({ desk, session, people }: { desk: string; session: Session; people: { user: number; name: string }[] }) {
    const { t } = useText();
    const [open, setOpen] = useState(false);
    const [marks, setMarks] = useState<Record<string, Mark>>(
        Object.fromEntries(people.map((person) => [person.user, session.marks[person.user] ?? 'present'])),
    );

    if (!open) {
        return (
            <button type="button" className={session.status === 'held' ? 'sm' : 'sm k'} onClick={() => setOpen(true)}>
                {t(session.status === 'held' ? 'cd.attendanceAgain' : 'cd.attendance')}
            </button>
        );
    }

    return (
        <div style={{ flexBasis: '100%' }}>
            {people.length === 0 && <p>{t('cd.nobody')}</p>}
            {people.map((person) => (
                <div key={person.user} className="act" role="group" aria-label={person.name} style={{ padding: '8px 0' }}>
                    <span style={{ flex: '1 1 180px', fontSize: 20 }}>{person.name}</span>
                    {(['present', 'late', 'absent'] as const).map((mark) => (
                        <button
                            type="button"
                            key={mark}
                            className="sm"
                            aria-pressed={marks[person.user] === mark}
                            onClick={() => setMarks({ ...marks, [person.user]: mark })}
                        >
                            {t(`cm.${mark}`)}
                        </button>
                    ))}
                </div>
            ))}
            <div className="act" style={{ marginTop: 14 }}>
                {people.length > 0 && (
                    <button
                        type="button"
                        className="sm k"
                        onClick={() =>
                            router.post(`${desk}/sessions/${session.id}/attendance`, { marks }, { ...stay, onSuccess: () => setOpen(false) })
                        }
                    >
                        {t('form.save')}
                    </button>
                )}
                <button type="button" className="sm l" onClick={() => setOpen(false)}>
                    {t('form.cancel')}
                </button>
            </div>
        </div>
    );
}

function Sessions({ desk, sessions, courses, members }: { desk: string } & Pick<Props, 'sessions' | 'courses' | 'members'>) {
    const { t, date } = useText();
    const [adding, setAdding] = useState(false);
    const form = useForm({ title: '', course_id: '', starts: '', minutes: '60', place: '', online_url: '' });
    const { data, setData, errors } = form;
    const field = (
        id: 'title' | 'starts' | 'minutes' | 'place' | 'online_url',
        label: string,
        rest: { type?: string; note?: string; maxLength?: number; optional?: boolean } = {},
    ) => <TextField id={`s-${id}`} label={label} error={errors[id]} value={data[id]} onText={(value) => setData(id, value)} {...rest} />;

    return (
        <section className="part">
            <div className="act" style={{ justifyContent: 'space-between', marginBottom: 16 }}>
                <h2 className="x h2">{t('cd.sessions')}</h2>
                {!adding && (
                    <button type="button" className="sm k" onClick={() => setAdding(true)}>
                        {t('cd.addSession')}
                    </button>
                )}
            </div>
            {adding && (
                <form
                    style={{ marginBottom: 40 }}
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.post(`${desk}/sessions`, {
                            ...stay,
                            onSuccess: () => {
                                form.reset();
                                setAdding(false);
                            },
                        });
                    }}
                >
                    {field('title', t('cd.sessionTitle'), { maxLength: 200 })}
                    {courses.length > 0 && (
                        <Field id="s-course" label={t('cd.forCourse')} optional error={errors.course_id}>
                            {(tied) => (
                                <select
                                    className="in"
                                    value={data.course_id}
                                    onChange={(event) => setData('course_id', event.target.value)}
                                    {...tied}
                                >
                                    <option value="">{t('cd.wholeClub')}</option>
                                    {courses.map((course) => (
                                        <option key={course.id} value={course.id}>
                                            {course.title}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </Field>
                    )}
                    {field('starts', t('ev.starts'), { type: 'datetime-local' })}
                    {field('minutes', t('cd.minutes'), { type: 'number' })}
                    {field('place', t('ev.venue'), { maxLength: 200, optional: !!data.online_url })}
                    {field('online_url', t('cd.link'), { type: 'url', optional: true, note: t('cd.linkNote') })}
                    <div className="act" style={{ marginTop: 22 }}>
                        <button className="sm k" disabled={form.processing}>
                            {t('form.save')}
                        </button>
                        <button type="button" className="sm l" onClick={() => setAdding(false)}>
                            {t('form.cancel')}
                        </button>
                    </div>
                </form>
            )}
            {sessions.length === 0 && <p>{t('cl.noSessions')}</p>}
            {sessions.map((session) => {
                const course = courses.find((item) => item.id === session.course_id);
                const people = course
                    ? course.people.filter((person) => person.status !== 'awaiting_payment')
                    : members.filter((member) => member.status === 'active');

                return (
                    <div key={session.id} className="row">
                        <p style={{ fontSize: 19 }}>
                            <strong style={{ fontSize: 21, fontWeight: 600 }}>{session.title}</strong>
                            <br />
                            {[course?.title, date(session.starts, true), session.place ?? t('cl.online')].filter(Boolean).join(', ')}
                        </p>
                        {session.begun ? (
                            <Attendance key={session.status} desk={desk} session={session} people={people} />
                        ) : (
                            <button type="button" className="sm r" onClick={() => router.post(`${desk}/sessions/${session.id}/cancel`, {}, stay)}>
                                {t('cd.cancelSession')}
                            </button>
                        )}
                    </div>
                );
            })}
        </section>
    );
}

function CourseForm({ desk, course, onDone }: { desk: string; course?: Course; onDone: () => void }) {
    const { t } = useText();
    const form = useForm({
        id: course?.id ?? null,
        title: course?.title ?? '',
        about: course?.about ?? '',
        trainer_name: course?.trainer_name ?? '',
        fee: String(course?.fee ?? 0),
        seat_limit: String(course?.seat_limit ?? ''),
        min_attendance_percent: String(course?.min_attendance_percent ?? 80),
        status: course?.status ?? ('open' as CourseStatus),
    });
    const { data, setData, errors } = form;
    const field = (
        id: 'title' | 'trainer_name' | 'fee' | 'seat_limit' | 'min_attendance_percent',
        label: string,
        rest: { type?: string; note?: string; maxLength?: number; optional?: boolean } = {},
    ) => <TextField id={`c-${id}`} label={label} error={errors[id]} value={data[id]} onText={(value) => setData(id, value)} {...rest} />;

    return (
        <form
            style={{ marginBottom: 40 }}
            onSubmit={(event) => {
                event.preventDefault();
                form.post(`${desk}/courses`, { ...stay, onSuccess: onDone });
            }}
        >
            {field('title', t('cd.courseTitle'), { maxLength: 200 })}
            <TextArea
                id="c-about"
                label={t('ev.about')}
                optional
                max={3000}
                error={errors.about}
                value={data.about}
                onText={(value) => setData('about', value)}
            />
            {field('trainer_name', t('cd.trainer'), { maxLength: 150, optional: true })}
            {field('fee', t('cd.fee'), { type: 'number', note: t('ev.priceNote') })}
            {field('seat_limit', t('ev.limit'), { type: 'number', optional: true })}
            {field('min_attendance_percent', t('cd.need'), { type: 'number' })}
            <Field id="c-status" label={t('ev.state')} error={errors.status}>
                {(tied) => (
                    <select className="in" value={data.status} onChange={(event) => setData('status', event.target.value as CourseStatus)} {...tied}>
                        {(['draft', 'open', 'running', 'finished', 'cancelled'] as const).map((status) => (
                            <option key={status} value={status}>
                                {t(`cs.${status}`)}
                            </option>
                        ))}
                    </select>
                )}
            </Field>
            <div className="act" style={{ marginTop: 22 }}>
                <button className="sm k" disabled={form.processing}>
                    {t('form.save')}
                </button>
                <button type="button" className="sm l" onClick={onDone}>
                    {t('form.cancel')}
                </button>
            </div>
        </form>
    );
}

function Courses({ desk, courses }: { desk: string; courses: Course[] }) {
    const { t, num } = useText();
    const [editing, setEditing] = useState<number | 'new' | null>(null);

    return (
        <section className="part">
            <div className="act" style={{ justifyContent: 'space-between', marginBottom: 16 }}>
                <h2 className="x h2">{t('cl.courses')}</h2>
                {editing !== 'new' && (
                    <button type="button" className="sm k" onClick={() => setEditing('new')}>
                        {t('cd.addCourse')}
                    </button>
                )}
            </div>
            {editing === 'new' && <CourseForm desk={desk} onDone={() => setEditing(null)} />}
            {courses.map((course) =>
                editing === course.id ? (
                    <CourseForm key={course.id} desk={desk} course={course} onDone={() => setEditing(null)} />
                ) : (
                    <article key={course.id} style={{ borderTop: '2px solid var(--ink)', padding: '20px 0 34px' }}>
                        <div className="act" style={{ justifyContent: 'space-between' }}>
                            <h3 style={{ fontSize: 24, fontWeight: 600 }}>
                                {course.title}, {t(`cs.${course.status}`)}
                            </h3>
                            <button type="button" className="sm" onClick={() => setEditing(course.id)}>
                                {t('jb.edit')}
                            </button>
                        </div>
                        {course.people.length === 0 && <p>{t('cd.nobody')}</p>}
                        <ul style={{ listStyle: 'none', padding: 0, margin: '12px 0 0' }}>
                            {course.people.map((person) => (
                                <li key={person.user} style={{ fontSize: 19, padding: '6px 0' }}>
                                    {person.name}, {num(person.year)}:{' '}
                                    {person.status === 'awaiting_payment' ? (
                                        t('cd.unpaid')
                                    ) : person.certificate ? (
                                        <Link href={`/certificates/${person.certificate}`}>{t('cl.certificate')}</Link>
                                    ) : (
                                        t('cl.attendance', { n: person.attendance, need: course.min_attendance_percent })
                                    )}
                                </li>
                            ))}
                        </ul>
                        {course.status === 'finished' && course.people.some((person) => person.status === 'enrolled') && (
                            <div style={{ marginTop: 16 }}>
                                <p style={{ marginBottom: 12 }}>{t('cd.certNote', { n: course.min_attendance_percent })}</p>
                                <button
                                    type="button"
                                    className="sm k"
                                    onClick={() => router.post(`${desk}/courses/${course.id}/certificates`, {}, stay)}
                                >
                                    {t('cd.certificates')}
                                </button>
                            </div>
                        )}
                    </article>
                ),
            )}
        </section>
    );
}

function Materials({ desk, materials }: { desk: string; materials: Props['materials'] }) {
    const { t } = useText();
    const form = useForm({ title: '', url: '' });

    return (
        <section>
            <h2 className="x h2" style={{ marginBottom: 16 }}>
                {t('cl.materials')}
            </h2>
            {materials.map((item) => (
                <div key={item.id} className="row">
                    <a href={item.url} target="_blank" rel="noreferrer" style={{ fontSize: 20, fontWeight: 600 }}>
                        {item.title}
                    </a>
                    <button type="button" className="sm r" onClick={() => router.delete(`${desk}/materials/${item.id}`, stay)}>
                        {t('cd.remove')}
                    </button>
                </div>
            ))}
            <form
                style={{ borderTop: '2px solid var(--ink)' }}
                onSubmit={(event) => {
                    event.preventDefault();
                    form.post(`${desk}/materials`, { ...stay, onSuccess: () => form.reset() });
                }}
            >
                <TextField
                    id="m-title"
                    label={t('cd.materialTitle')}
                    maxLength={200}
                    error={form.errors.title}
                    value={form.data.title}
                    onText={(value) => form.setData('title', value)}
                />
                <TextField
                    id="m-url"
                    type="url"
                    label={t('cd.link')}
                    placeholder="https://"
                    error={form.errors.url}
                    value={form.data.url}
                    onText={(value) => form.setData('url', value)}
                />
                <button className="sm k" style={{ marginTop: 20 }} disabled={form.processing}>
                    {t('cd.addMaterial')}
                </button>
            </form>
        </section>
    );
}

export default function ClubDesk({ club, mayChoose, members, courses, sessions, materials }: Props) {
    const { t, say } = useText();
    const desk = `/clubs/${club.id}/desk`;

    return (
        <Screen title={t('cl.run')}>
            <h1 className="x h">{say(club.name)}</h1>
            <div className="act" style={{ marginTop: 22 }}>
                <Link href={`/clubs/${club.slug}`} className="sm">
                    {t('cd.page')}
                </Link>
            </div>
            <div className="halves">
                <div>
                    <People desk={desk} members={members} mayChoose={mayChoose} />
                    <Sessions desk={desk} sessions={sessions} courses={courses} members={members} />
                    <Courses desk={desk} courses={courses} />
                </div>
                <Materials desk={desk} materials={materials} />
            </div>
        </Screen>
    );
}
