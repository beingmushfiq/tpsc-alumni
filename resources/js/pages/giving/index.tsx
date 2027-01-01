import { Link } from '@inertiajs/react';
import { useText } from '../../lib/text';
import type { Words } from '../../lib/types';
import { Screen } from '../../parts/shell';

export type Fund = {
    id: number;
    type: 'general' | 'scholarship' | 'emergency';
    status: 'open' | 'closed';
    name: Words;
    target: number | null;
    raised: number;
    spent: number;
    givers: number;
};

/** What came in, against the target when there is one. */
export function Progress({ fund }: { fund: Fund }) {
    const { t, money } = useText();

    return (
        <>
            <p className="x" style={{ fontSize: 'clamp(44px, 6vw, 76px)', lineHeight: 1 }}>
                {money(fund.raised)}
            </p>
            {fund.target !== null && (
                <div className="bar-line" aria-hidden="true">
                    <i style={{ width: `${Math.min(100, (fund.raised * 100) / fund.target)}%` }} />
                </div>
            )}
            <p style={{ fontSize: 19 }}>
                {fund.target !== null && `${t('gv.target', { sum: money(fund.target) })} `}
                {t('gv.givers', { n: fund.givers })}
            </p>
        </>
    );
}

export default function Giving({ funds, mayApply }: { funds: Fund[]; mayApply: boolean }) {
    const { t, say } = useText();

    return (
        <Screen title={t('nav.giving')}>
            <h1 className="x h">{t('gv.heading')}</h1>
            <p style={{ fontSize: 21, margin: '18px 0 0', maxWidth: '36em' }}>{t('gv.lead')}</p>
            <ul className="wl">
                {funds.map((fund) => (
                    <li key={fund.id}>
                        <Link href={`/giving/${fund.id}`} className="no">
                            <span>
                                <strong className="x">{say(fund.name)}</strong>
                                <span style={{ fontSize: 20, fontWeight: 600 }}>{t(fund.status === 'closed' ? 'gv.closed' : `gt.${fund.type}`)}</span>
                            </span>
                            <span>
                                <Progress fund={fund} />
                            </span>
                        </Link>
                    </li>
                ))}
            </ul>
            {funds.length === 0 && <p style={{ fontSize: 24 }}>{t('gv.none')}</p>}
            {mayApply && funds.some((fund) => fund.type !== 'general' && fund.status === 'open') && (
                <section className="part" style={{ borderTop: '2px solid var(--ink)', paddingTop: 20 }}>
                    <h2 className="x h2">{t('gh.heading')}</h2>
                    <p style={{ margin: '8px 0 20px', maxWidth: '36em' }}>{t('gh.lead')}</p>
                    <Link href="/giving/help" className="btn dk">
                        {t('gh.ask')}
                    </Link>
                </section>
            )}
        </Screen>
    );
}
