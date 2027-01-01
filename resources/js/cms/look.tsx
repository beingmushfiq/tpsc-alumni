import { useState } from 'react';
import { contrast, FACES, lookStyle } from '../lib/look';
import { useText } from '../lib/text';
import type { Drafts } from './drafts';
import { ImageField } from './fields';
import { History } from './history';
import type { Catalogue, Contents } from './types';

export function LookTab({ drafts, contents, catalogue }: { drafts: Drafts; contents: Contents; catalogue: Catalogue }) {
    const { t, num } = useText();
    const [history, setHistory] = useState(false);
    const look = contents.look;
    const put = (part: Partial<typeof look>) => drafts.change('look', { ...look, ...part });
    const best = (ground: string) => Math.max(contrast(ground, '#ffffff'), contrast(ground, look.black));
    const problems = [
        best(look.main) < 4.5 && t('look.badMain'),
        best(look.gold) < 4.5 && t('look.badGold'),
        contrast(look.black, '#ffffff') < 7 && t('look.badBlack'),
        contrast(look.main, look.black) < 3 && t('look.badLine'),
    ].filter(Boolean);

    return (
        <div className="wide">
            <section>
                <h1 className="x">{t('look.heading')}</h1>
                <p className="mu">{t('look.note')}</p>
                {(['main', 'gold', 'black'] as const).map((name) => (
                    <div className="rw" key={name}>
                        <label htmlFor={`colour-${name}`}>
                            <strong style={{ fontWeight: 600, fontSize: 21 }}>{t(`look.${name}`)}</strong>
                            <br />
                            <span className="mu">{t(`look.${name}Note`)}</span>
                        </label>
                        <input type="color" id={`colour-${name}`} value={look[name]} onChange={(event) => put({ [name]: event.target.value })} />
                    </div>
                ))}
                <p role="status" className={problems.length ? 'er' : 'mu'} style={{ marginTop: 18, minHeight: 54 }}>
                    {problems.length ? problems.join(' ') : t('look.fine')}
                </p>
                <h2 className="x" style={{ fontSize: 34, marginTop: 18 }}>
                    {t('look.font')}
                </h2>
                {Object.entries(catalogue.fonts).map(([id, name]) => (
                    <button
                        type="button"
                        className="fo"
                        key={id}
                        aria-pressed={look.font === id}
                        style={{ fontFamily: FACES[id], fontWeight: 700 }}
                        onClick={() => put({ font: id })}
                    >
                        {name} ১৯৪৭
                    </button>
                ))}
                <ImageField name={t('look.logo')} value={look.logo} onChange={(logo) => put({ logo })} />
                <button type="button" className="sm" style={{ marginTop: 40 }} aria-expanded={history} onClick={() => setHistory(!history)}>
                    {t('cms.history')}
                </button>
                {history && (
                    <div style={{ marginTop: 20 }}>
                        <History docKey="look" waiting={drafts.waiting} onRestore={(content) => drafts.change('look', content)} />
                    </div>
                )}
            </section>
            <section className="dark" style={lookStyle(look)}>
                <p>{t('cms.preview')}</p>
                <div className="dig" style={{ height: 250, margin: '16px -48px 0' }} aria-hidden="true">
                    <img src="/images/campus.jpg" alt="" />
                    <div className="x" style={{ fontSize: 250, lineHeight: 1 }}>
                        {num(1998)}
                    </div>
                </div>
                <h2 className="x" style={{ fontSize: 58, marginTop: 30 }}>
                    {t('look.sample')}
                </h2>
                <span className="btn" style={{ marginTop: 20 }}>
                    {t('nav.join')}
                </span>
                <div style={{ background: 'var(--gold)', color: 'var(--on-gold)', padding: '24px 28px', marginTop: 34, maxWidth: 420 }}>
                    <div className="x" style={{ fontSize: 84 }}>
                        {num(2005)}
                    </div>
                    <strong style={{ fontSize: 23 }}>{t('sample.name')}</strong>
                    <br />
                    {t('sample.note')}
                </div>
            </section>
        </div>
    );
}
