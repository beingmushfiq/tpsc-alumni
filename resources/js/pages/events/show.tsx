import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { useShared, useText } from '../../lib/text';
import { DayMark } from '../../parts/area';
import { emptyPayment, type Numbers, PayFields } from '../../parts/pay';
import { Screen } from '../../parts/shell';
import { Problem } from '../../parts/steps';
import type { EventLine } from './index';

type Props = {
    event: EventLine & {
        about: string | null;
        ends: string | null;
        closes: string | null;
        guest: number | null;
        seats: number | null;
        open: boolean;
    };
    guests: number;
    numbers: Numbers;
    name: string | null;
    mine: { status: 'draft' | 'submitted' | 'confirmed' | 'cancelling' | 'cancelled'; people: string[]; rejected: string | null } | null;
    mayJoin: boolean;
    manager: boolean;
};

function Register({ event, guests: limit, numbers, name, mine }: Props) {
    const { t, money } = useText();
    const form = useForm({ guests: mine?.status === 'draft' ? mine.people.slice(1) : ([] as string[]), ...emptyPayment(numbers) });
    const errors = form.errors as Record<string, string | undefined>;
    const { guests } = form.data;
    const total = (event.price ?? 0) + guests.length * (event.guest ?? 0);
    form.transform((data) => ({ ...data, total }));

    return (
        <form
            onSubmit={(submit) => {
                submit.preventDefault();
                form.post(`/events/${event.id}/register`, { preserveScroll: true });
            }}
        >
            <h2 className="x h2">{t('ev.join')}</h2>
            {mine?.rejected && <p className="er">{t('me.payRejected', { reason: mine.rejected })}</p>}
            <p style={{ marginTop: 10, fontSize: 21, fontWeight: 600 }}>{name}</p>
            {guests.map((guest, at) => (
                <div key={at}>
                    <label className="fd">
                        {t('ev.guest', { n: at + 1 })}
                        <input
                            className="in"
                            maxLength={150}
                            value={guest}
                            onChange={(change) =>
                                form.setData(
                                    'guests',
                                    guests.map((other, index) => (index === at ? change.target.value : other)),
                                )
                            }
                            aria-invalid={!!errors[`guests.${at}`]}
                            aria-describedby={`guest-${at}`}
                        />
                    </label>
                    <Problem id={`guest-${at}`} text={errors[`guests.${at}`]} />
                </div>
            ))}
            {event.guest !== null && (
                <div className="act" style={{ marginTop: 18 }}>
                    {guests.length < limit && (
                        <button type="button" className="sm" onClick={() => form.setData('guests', [...guests, ''])}>
                            {event.guest ? t('ev.addGuest', { price: money(event.guest) }) : t('ev.addGuestFree')}
                        </button>
                    )}
                    {guests.length > 0 && (
                        <button type="button" className="sm r" onClick={() => form.setData('guests', guests.slice(0, -1))}>
                            {t('ev.lessGuest')}
                        </button>
                    )}
                </div>
            )}
            {total > 0 && (
                <PayFields
                    numbers={numbers}
                    amount={total}
                    data={form.data}
                    errors={errors}
                    onChange={(part) => form.setData({ ...form.data, ...part })}
                />
            )}
            <Problem id="register-problem" text={errors.guests ?? errors.total} />
            <button className="btn" style={{ marginTop: 26 }} disabled={form.processing || (total > 0 && Object.keys(numbers).length === 0)}>
                {t(total > 0 ? 'pay.submit' : 'ev.send')}
            </button>
        </form>
    );
}

export default function EventPage(props: Props) {
    const { event, mine, mayJoin, manager } = props;
    const { t, say, date, money } = useText();
    const { me, errors } = useShared();
    const [leaving, setLeaving] = useState(false);

    return (
        <Screen title={say(event.title)}>
            <div className="art">
                <header>
                    {event.starts && <DayMark at={event.starts} />}
                    <h1 className="x" style={{ marginTop: 20 }}>
                        {say(event.title)}
                    </h1>
                    <p style={{ fontSize: 21, marginTop: 16, fontWeight: 600 }}>
                        {event.starts && date(event.starts, true)}
                        <br />
                        {event.venue}
                    </p>
                    <p style={{ fontSize: 21, marginTop: 10 }}>
                        {event.price ? money(event.price) : t('ev.free')}
                        {event.seats !== null && event.open && `, ${event.seats ? t('ev.seats', { n: event.seats }) : t('ev.full')}`}
                    </p>
                    {event.closes && event.open && <p style={{ marginTop: 6 }}>{t('ev.closes', { date: date(event.closes) })}</p>}
                    {manager && (
                        <div className="act" style={{ marginTop: 22 }}>
                            <Link href={`/events/${event.id}/edit`} className="sm">
                                {t('jb.edit')}
                            </Link>
                            <a href={`/events/${event.id}/people`} className="sm">
                                {t('list.excel')}
                            </a>
                        </div>
                    )}
                </header>
                <div>
                    {event.about && (
                        <p className="text" style={{ marginBottom: 44 }}>
                            {event.about}
                        </p>
                    )}
                    {event.status === 'cancelled' && <p style={{ fontSize: 24, fontWeight: 600, marginBottom: 30 }}>{t('ev.cancelledNote')}</p>}
                    {mine && mine.status !== 'draft' ? (
                        <section style={{ borderTop: '2px solid var(--ink)', paddingTop: 20 }}>
                            <h2 className="x h2">{t(mine.status === 'confirmed' ? 'ev.in' : `status.${mine.status}`)}</h2>
                            <p style={{ fontSize: 21, marginTop: 8 }}>{mine.people.join(', ')}</p>
                            {mine.status === 'confirmed' && (
                                <div className="act" style={{ marginTop: 20 }}>
                                    {event.status === 'published' && (
                                        <Link href="/tickets" className="btn">
                                            {t('nav.tickets')}
                                        </Link>
                                    )}
                                    <button
                                        type="button"
                                        className="sm r"
                                        onClick={() =>
                                            leaving ? router.post(`/events/${event.id}/cancel`, {}, { preserveScroll: true }) : setLeaving(true)
                                        }
                                    >
                                        {t(leaving ? 'ev.leaveYes' : 'me.cancel')}
                                    </button>
                                    {leaving && (
                                        <button type="button" className="sm l" onClick={() => setLeaving(false)}>
                                            {t('form.cancel')}
                                        </button>
                                    )}
                                </div>
                            )}
                            <Problem id="cancel-problem" text={errors.cancel} />
                        </section>
                    ) : !event.open ? (
                        event.status !== 'cancelled' && <p style={{ fontSize: 24, fontWeight: 600 }}>{t('reunion.closed')}</p>
                    ) : mayJoin ? (
                        <Register {...props} />
                    ) : (
                        <>
                            <p style={{ fontSize: 21, marginBottom: 20 }}>{t(me ? 'ev.wait' : 'ev.signIn')}</p>
                            {!me && (
                                <div className="act">
                                    <Link href="/join" className="btn">
                                        {t('nav.join')}
                                    </Link>
                                    <Link href="/login" className="btn dk">
                                        {t('nav.login')}
                                    </Link>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </Screen>
    );
}
