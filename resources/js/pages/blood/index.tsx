import { Link, router } from '@inertiajs/react';
import { type ReactNode } from 'react';
import { useShared, useText } from '../../lib/text';
import type { Places } from '../../lib/types';
import { Screen } from '../../parts/shell';
import { Problem } from '../../parts/steps';

type Facts = {
    id: number;
    blood_group: string;
    bags: number;
    hospital: string;
    district: string;
    area: string | null;
    note: string | null;
    by: string;
    agreed: number;
};
type Ask = Facts & { match: boolean; mine: 'alerted' | 'accepted' | 'declined' | 'donated' | null; phone: string | null };
type Own = Facts & {
    state: 'open' | 'fulfilled' | 'cancelled' | 'expired';
    told: number;
    donors: { id: number; name: string; year: number; phone: string; gave: boolean }[];
};
type Props = {
    districts: Places;
    donor: { blood_group: string; district: string; is_available: boolean; restsUntil: string | null } | null;
    requests: Ask[];
    own: Own[];
};

function Need({ item, districts, children }: { item: Facts; districts: Places; children: ReactNode }) {
    const { t, say, date } = useText();

    return (
        <article className="need">
            <p className="x">{item.blood_group}</p>
            <div>
                <h3 style={{ fontSize: 26, lineHeight: 1.3 }}>{item.hospital}</h3>
                <p style={{ fontSize: 20 }}>{[item.area, say(districts[item.district])].filter(Boolean).join(', ')}</p>
                <p style={{ fontSize: 20, fontWeight: 600 }}>
                    {t('bl.bags', { n: item.bags })}, {t('bl.by', { when: date(item.by, true) })}
                </p>
                {item.note && <p style={{ marginTop: 8, maxWidth: '36em' }}>{item.note}</p>}
                {children}
            </div>
        </article>
    );
}

export default function Blood({ districts, donor, requests, own }: Props) {
    const { t, say, num, date } = useText();
    const { errors } = useShared();
    const answer = (id: number, value: 'accepted' | 'declined' | 'donated') =>
        router.post(`/blood/requests/${id}/answer`, { answer: value }, { preserveScroll: true });
    const close = (id: number, status: 'fulfilled' | 'cancelled') => router.post(`/blood/requests/${id}/close`, { status }, { preserveScroll: true });

    return (
        <Screen title={t('nav.blood')}>
            <h1 className="x h">{t('bl.heading')}</h1>
            <div className="act" style={{ marginTop: 24 }}>
                <Link href="/blood/request" className="btn">
                    {t('bl.ask')}
                </Link>
                {!donor && (
                    <Link href="/blood/donor" className="btn dk">
                        {t('bl.be')}
                    </Link>
                )}
            </div>
            {donor && (
                <div className="row" style={{ marginTop: 44 }}>
                    <span>
                        <strong style={{ fontSize: 21, fontWeight: 600 }}>
                            {t('bl.you', { group: donor.blood_group, place: say(districts[donor.district]) })}
                        </strong>
                        {(!donor.is_available || donor.restsUntil) && (
                            <>
                                <br />
                                {donor.is_available ? t('bl.rest', { date: date(donor.restsUntil!) }) : t('bl.off')}
                            </>
                        )}
                    </span>
                    <Link href="/blood/donor" className="sm">
                        {t('bl.change')}
                    </Link>
                </div>
            )}
            <Problem id="answer-problem" text={errors.answer} />
            {own.length > 0 && (
                <section className="part">
                    <h2 className="x h2" style={{ marginBottom: 16 }}>
                        {t('bl.mine')}
                    </h2>
                    {own.map((item) => (
                        <Need key={item.id} item={item} districts={districts}>
                            <p>
                                {t(`bl.${item.state}`)}. {t('bl.told', { n: item.told })}
                            </p>
                            {item.donors.length === 0 && item.state === 'open' && <p>{t('bl.noneYet')}</p>}
                            {item.donors.map((person) => (
                                <p key={person.id} style={{ fontSize: 21, marginTop: 8 }}>
                                    <strong style={{ fontWeight: 600 }}>
                                        {person.name}, {num(person.year)}
                                    </strong>{' '}
                                    <a href={`tel:${person.phone}`}>{person.phone}</a> {person.gave && t('bl.gave')}
                                </p>
                            ))}
                            {item.state === 'open' && (
                                <div className="act" style={{ marginTop: 16 }}>
                                    <button type="button" className="sm k" onClick={() => close(item.id, 'fulfilled')}>
                                        {t('bl.closeDone')}
                                    </button>
                                    <button type="button" className="sm r" onClick={() => close(item.id, 'cancelled')}>
                                        {t('bl.closeOff')}
                                    </button>
                                </div>
                            )}
                        </Need>
                    ))}
                </section>
            )}
            <section className="part">
                <h2 className="x h2">{t('bl.now')}</h2>
                <p className="mu" style={{ margin: '8px 0 20px' }}>
                    {t('bl.share')}
                </p>
                {requests.length === 0 && <p style={{ fontSize: 24 }}>{t('bl.none')}</p>}
                {requests.map((item) => (
                    <Need key={item.id} item={item} districts={districts}>
                        {item.match && <p>{t('bl.forYou')}</p>}
                        {item.agreed > 0 && <p>{t('bl.agreed', { n: item.agreed })}</p>}
                        {item.mine === 'donated' ? (
                            <p style={{ fontWeight: 600 }}>{t('bl.thanks')}</p>
                        ) : item.mine === 'accepted' ? (
                            <div className="act" style={{ marginTop: 16 }}>
                                <a href={`tel:${item.phone}`} className="btn">
                                    {t('bl.call')} {item.phone}
                                </a>
                                <button type="button" className="sm" onClick={() => answer(item.id, 'donated')}>
                                    {t('bl.gave')}
                                </button>
                                <button type="button" className="sm r" onClick={() => answer(item.id, 'declined')}>
                                    {t('bl.withdraw')}
                                </button>
                            </div>
                        ) : item.agreed >= item.bags ? (
                            <p>{t('bl.enough')}</p>
                        ) : (
                            <div className="act" style={{ marginTop: 16 }}>
                                <button type="button" className="sm k" onClick={() => answer(item.id, 'accepted')}>
                                    {t('bl.can')}
                                </button>
                                {item.mine === 'alerted' && (
                                    <button type="button" className="sm r" onClick={() => answer(item.id, 'declined')}>
                                        {t('bl.cannot')}
                                    </button>
                                )}
                            </div>
                        )}
                    </Need>
                ))}
            </section>
        </Screen>
    );
}
