import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { useShared, useText } from '../../lib/text';
import type { Words } from '../../lib/types';
import { DayMark } from '../../parts/area';
import { emptyPayment, type Numbers, PayFields } from '../../parts/pay';
import { Screen } from '../../parts/shell';
import { Problem } from '../../parts/steps';
import type { Category } from './index';

type Course = {
    id: number;
    title: string;
    about: string | null;
    trainer_name: string | null;
    fee: number;
    min_attendance_percent: number;
    status: 'open' | 'running' | 'finished' | 'cancelled';
    seats: number | null;
    mine: {
        status: 'awaiting_payment' | 'enrolled' | 'completed';
        checking: boolean;
        rejected: string | null;
        attendance: number;
        certificate: string | null;
    } | null;
};
type Props = {
    club: { id: number; slug: string; name: Words; category: Category; about: string | null; join_rule: 'open' | 'request'; status: string };
    mine: 'active' | 'pending' | 'left' | 'removed' | null;
    runs: boolean;
    waiting: number;
    count: number;
    officers: { id: number; role: 'moderator' | 'secretary' | 'president'; name: string; year: number }[];
    sessions: { id: number; title: string; place: string | null; course: string | null; starts: string; url: string | null }[];
    courses: Course[];
    materials: { id: number; title: string; url: string }[] | null;
    numbers: Numbers;
};

function CourseLine({ course, numbers }: { course: Course; numbers: Numbers }) {
    const { t, money } = useText();
    const [paying, setPaying] = useState(false);
    const form = useForm(emptyPayment(numbers));
    form.transform((data) => ({ ...data, fee: course.fee }));
    const errors = form.errors as Record<string, string | undefined>;
    const enrol = () => form.post(`/clubs/courses/${course.id}/enrol`, { preserveScroll: true, onSuccess: () => setPaying(false) });
    const { mine } = course;
    const open = course.status === 'open' && (mine ? mine.status === 'awaiting_payment' && !mine.checking : course.seats !== 0);
    const seats = course.status !== 'open' ? t(`cs.${course.status}`) : course.seats === null ? null : t('ev.seats', { n: course.seats });

    return (
        <article style={{ borderTop: '2px solid var(--ink)', padding: '20px 0 34px' }}>
            <h3 className="x" style={{ fontSize: 34, lineHeight: 1.2 }}>
                {course.title}
            </h3>
            <p style={{ fontSize: 20, marginTop: 6 }}>
                {[course.trainer_name && t('cl.trainer', { name: course.trainer_name }), course.fee ? money(course.fee) : t('ev.free'), seats]
                    .filter(Boolean)
                    .join(', ')}
            </p>
            {course.about && <p style={{ marginTop: 10, maxWidth: '36em', whiteSpace: 'pre-line' }}>{course.about}</p>}
            {mine && mine.status !== 'awaiting_payment' && (
                <p style={{ marginTop: 12, fontWeight: 600 }}>
                    {t('cl.enrolled')} {t('cl.attendance', { n: mine.attendance, need: course.min_attendance_percent })}
                </p>
            )}
            {mine?.checking && <p style={{ marginTop: 12, fontWeight: 600 }}>{t('status.submitted')}</p>}
            {open && mine?.rejected && <p className="er">{t('me.payRejected', { reason: mine.rejected })}</p>}
            {mine?.certificate && (
                <Link href={`/certificates/${mine.certificate}`} className="sm k" style={{ marginTop: 14 }}>
                    {t('cl.certificate')}
                </Link>
            )}
            {open && !paying && (
                <button
                    type="button"
                    className="sm k"
                    style={{ marginTop: 14 }}
                    disabled={form.processing}
                    onClick={() => (course.fee ? setPaying(true) : enrol())}
                >
                    {t('cl.enrol')}
                </button>
            )}
            {open && paying && (
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        enrol();
                    }}
                >
                    <PayFields
                        numbers={numbers}
                        amount={course.fee}
                        data={form.data}
                        errors={errors}
                        onChange={(part) => form.setData({ ...form.data, ...part })}
                    />
                    <div className="act" style={{ marginTop: 22 }}>
                        <button className="sm k" disabled={form.processing || Object.keys(numbers).length === 0}>
                            {t('pay.submit')}
                        </button>
                        <button type="button" className="sm l" onClick={() => setPaying(false)}>
                            {t('form.cancel')}
                        </button>
                    </div>
                </form>
            )}
            <Problem id={`enrol-${course.id}`} text={errors.enrol} />
        </article>
    );
}

export default function ClubPage({ club, mine, runs, waiting, count, officers, sessions, courses, materials, numbers }: Props) {
    const { t, say, num, date } = useText();
    const { errors, me } = useShared();
    const [leaving, setLeaving] = useState(false);
    const post = (action: 'join' | 'leave') =>
        router.post(`/clubs/${club.id}/${action}`, {}, { preserveScroll: true, onSuccess: () => setLeaving(false) });

    return (
        <Screen title={say(club.name)}>
            <h1 className="x h">{say(club.name)}</h1>
            <p style={{ fontSize: 21, marginTop: 14, fontWeight: 600 }}>
                {t(`cc.${club.category}`)}, {t('cl.members', { n: count })}
            </p>
            {club.about && <p style={{ fontSize: 21, marginTop: 14, maxWidth: '36em', whiteSpace: 'pre-line' }}>{club.about}</p>}
            <div className="act" style={{ marginTop: 24 }}>
                {runs && (
                    <Link href={`/clubs/${club.id}/desk`} className="btn dk">
                        {t('cl.run')}
                        {waiting > 0 && <span className="wait">{num(waiting)}</span>}
                    </Link>
                )}
                {me?.roles.includes('super_admin') && (
                    <Link href={`/clubs/${club.id}/edit`} className="sm">
                        {t('jb.edit')}
                    </Link>
                )}
                {mine === 'active' && (
                    <button type="button" className="sm r" onClick={() => (leaving ? post('leave') : setLeaving(true))}>
                        {t(leaving ? 'cl.leaveYes' : 'cl.leave')}
                    </button>
                )}
                {leaving && (
                    <button type="button" className="sm l" onClick={() => setLeaving(false)}>
                        {t('form.cancel')}
                    </button>
                )}
                {mine === 'pending' && <strong style={{ fontSize: 21, fontWeight: 600 }}>{t('cl.pending')}</strong>}
                {mine !== 'active' && mine !== 'pending' && club.status === 'active' && (
                    <button type="button" className="btn" onClick={() => post('join')}>
                        {t(club.join_rule === 'open' ? 'cl.join' : 'cl.ask')}
                    </button>
                )}
            </div>
            <Problem id="join-problem" text={errors.join} />
            <div className="halves">
                <div>
                    <h2 className="x h2" style={{ marginBottom: 16 }}>
                        {t('cl.sessions')}
                    </h2>
                    {sessions.length === 0 && <p>{t('cl.noSessions')}</p>}
                    {sessions.map((session) => (
                        <div key={session.id} className="when">
                            <DayMark at={session.starts} />
                            <div>
                                <h3 style={{ fontSize: 24, lineHeight: 1.3 }}>{session.title}</h3>
                                <p style={{ fontSize: 19 }}>
                                    {[session.course, date(session.starts, true), session.place ?? t('cl.online')].filter(Boolean).join(', ')}
                                </p>
                                {session.url && (
                                    <a href={session.url} target="_blank" rel="noreferrer" className="sm" style={{ marginTop: 10 }}>
                                        {t('cl.enter')}
                                    </a>
                                )}
                            </div>
                        </div>
                    ))}
                    {courses.length > 0 && (
                        <section className="part">
                            <h2 className="x h2" style={{ marginBottom: 16 }}>
                                {t('cl.courses')}
                            </h2>
                            {courses.map((course) => (
                                <CourseLine key={course.id} course={course} numbers={numbers} />
                            ))}
                        </section>
                    )}
                </div>
                <aside>
                    {officers.length > 0 && (
                        <section style={{ marginBottom: 50 }}>
                            <h2 className="x h2" style={{ marginBottom: 16 }}>
                                {t('cl.officers')}
                            </h2>
                            {officers.map((officer) => (
                                <div key={officer.id} className="row">
                                    <strong style={{ fontSize: 21, fontWeight: 600 }}>
                                        {officer.name}, {num(officer.year)}
                                    </strong>
                                    <span>{t(`cr.${officer.role}`)}</span>
                                </div>
                            ))}
                        </section>
                    )}
                    <h2 className="x h2" style={{ marginBottom: 16 }}>
                        {t('cl.materials')}
                    </h2>
                    {!materials?.length && <p>{t(materials ? 'cl.noMaterials' : 'cl.materialsIn')}</p>}
                    {materials?.map((item) => (
                        <a key={item.id} href={item.url} target="_blank" rel="noreferrer" className="row" style={{ fontSize: 20, fontWeight: 600 }}>
                            {item.title}
                        </a>
                    ))}
                </aside>
            </div>
        </Screen>
    );
}
