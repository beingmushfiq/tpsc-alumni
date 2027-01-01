import { Link } from '@inertiajs/react';
import { useText } from '../../lib/text';
import type { Words } from '../../lib/types';
import { DayMark } from '../../parts/area';
import { Screen } from '../../parts/shell';

export type EventLine = {
    id: number;
    title: Words;
    venue: string | null;
    status: 'draft' | 'published' | 'finished' | 'cancelled';
    starts: string | null;
    price: number | null;
};

function Line({ event }: { event: EventLine }) {
    const { t, say, date, money } = useText();

    return (
        <li>
            <Link href={`/events/${event.id}`}>
                {event.starts ? <DayMark at={event.starts} /> : <span />}
                <strong className="x">{say(event.title)}</strong>
                <p>
                    {event.starts && date(event.starts, true)}
                    <br />
                    {event.venue}
                    <br />
                    <span style={{ fontWeight: 600 }}>
                        {event.status === 'draft' || event.status === 'cancelled'
                            ? t(`ev.${event.status}`)
                            : event.price
                              ? money(event.price)
                              : t('ev.free')}
                    </span>
                </p>
            </Link>
        </li>
    );
}

export default function Events({ coming, past, manager }: { coming: EventLine[]; past: EventLine[]; manager: boolean }) {
    const { t } = useText();

    return (
        <Screen title={t('nav.events')}>
            <div className="act" style={{ justifyContent: 'space-between' }}>
                <h1 className="x h">{t('ev.heading')}</h1>
                {manager && (
                    <Link href="/events/new" className="btn">
                        {t('ev.new')}
                    </Link>
                )}
            </div>
            <ul className="wl">
                {coming.map((event) => (
                    <Line key={event.id} event={event} />
                ))}
            </ul>
            {coming.length === 0 && <p style={{ fontSize: 24 }}>{t('ev.none')}</p>}
            {past.length > 0 && (
                <section className="part">
                    <h2 className="x h2">{t('ev.past')}</h2>
                    <ul className="wl" style={{ marginTop: 20 }}>
                        {past.map((event) => (
                            <Line key={event.id} event={event} />
                        ))}
                    </ul>
                </section>
            )}
        </Screen>
    );
}
