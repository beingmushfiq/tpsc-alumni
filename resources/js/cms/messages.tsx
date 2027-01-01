import { useMemo, useState } from 'react';
import { useText } from '../lib/text';
import type { Words } from '../lib/types';
import { Qr } from '../parts/qr';
import type { Drafts } from './drafts';
import { WordsField } from './fields';
import { History } from './history';
import type { Catalogue, Contents, Messages } from './types';

/** How many SMS a text is billed as. Bangla letters leave room for 70 characters, or 67 in each part of a long one. */
export function smsParts(text: string) {
    const plain = /^[\x20-\x7e\n]*$/.test(text);
    const [one, many] = plain ? [160, 153] : [70, 67];

    return { length: text.length, parts: text.length <= one ? 1 : Math.ceil(text.length / many) };
}

export function MessagesTab({ drafts, contents, catalogue }: { drafts: Drafts; contents: Contents; catalogue: Catalogue }) {
    const { t, say, num } = useText();
    const [picked, setPicked] = useState(Object.keys(catalogue.sms)[0]);
    const [term, setTerm] = useState('');
    const [history, setHistory] = useState(false);
    const messages = contents.messages;
    const put = (part: Partial<Messages>) => drafts.change('messages', { ...messages, ...part });
    const sms = catalogue.sms[picked];
    const text = messages.sms[picked] ?? sms.words;
    const cost = smsParts(text.bn);
    const signs = sms.tokens.map((token) => catalogue.tokens[token].bn);
    const lost = sms.needs.filter((token) => !text.bn.includes(catalogue.tokens[token].bn) && !text.bn.includes(catalogue.tokens[token].en));
    const setSms = (words: Words) => put({ sms: { ...messages.sms, [picked]: words } });
    const found = useMemo(() => {
        const wanted = term.trim().toLowerCase();

        return wanted.length < 2
            ? []
            : Object.entries(catalogue.screen)
                  .filter(([id, words]) =>
                      [words.bn, words.en, messages.screen[id]?.bn, messages.screen[id]?.en].some((line) => line?.toLowerCase().includes(wanted)),
                  )
                  .slice(0, 25);
    }, [term, catalogue.screen, messages.screen]);
    const without = (list: Record<string, Words>, id: string) => Object.fromEntries(Object.entries(list).filter(([name]) => name !== id));

    return (
        <div className="wide">
            <section>
                <h1 className="x">{t('msg.heading')}</h1>
                {Object.entries(catalogue.sms).map(([id, item]) => (
                    <button
                        type="button"
                        className="fo"
                        key={id}
                        aria-pressed={picked === id}
                        style={{ fontSize: 21, fontWeight: 600 }}
                        onClick={() => setPicked(id)}
                    >
                        {say(item.name)}
                    </button>
                ))}
                <WordsField name="SMS" long value={text} onChange={setSms} />
                <p role="status" className={lost.length || cost.parts > 2 ? 'er' : 'mu'} style={{ marginTop: 10 }}>
                    {lost.length
                        ? t('msg.lost', { sign: catalogue.tokens[lost[0]].bn })
                        : cost.parts > 1
                          ? t('msg.long', { n: cost.length, parts: cost.parts })
                          : t('msg.short', { n: cost.length })}
                </p>
                <p className="mu" style={{ marginTop: 10 }}>
                    {t('msg.signs')} {signs.join(' ')}
                </p>
                {messages.sms[picked] && (
                    <button type="button" className="sm" style={{ marginTop: 16 }} onClick={() => put({ sms: without(messages.sms, picked) })}>
                        {t('msg.original')}
                    </button>
                )}

                <h2 className="x" style={{ fontSize: 42, marginTop: 70 }}>
                    {t('msg.screen')}
                </h2>
                <p className="mu">{t('msg.screenNote')}</p>
                <label className="fd">
                    {t('msg.search')}
                    <input className="in" type="search" value={term} onChange={(event) => setTerm(event.target.value)} />
                </label>
                {term.trim().length > 1 && found.length === 0 && <p style={{ marginTop: 14 }}>{t('msg.nothing')}</p>}
                {found.map(([id, original]) => (
                    <div className="person" key={id}>
                        <WordsField
                            name={t('msg.words')}
                            long={original.bn.length > 60}
                            value={messages.screen[id] ?? original}
                            onChange={(words) => put({ screen: { ...messages.screen, [id]: words } })}
                        />
                        {/:\w/.test(original.en) && (
                            <p className="mu">{t('msg.keep', { signs: [...original.en.matchAll(/:[a-z]+/g)].map(String).join(' ') })}</p>
                        )}
                        {messages.screen[id] && (
                            <button
                                type="button"
                                className="sm"
                                style={{ marginTop: 12 }}
                                onClick={() => put({ screen: without(messages.screen, id) })}
                            >
                                {t('msg.original')}
                            </button>
                        )}
                    </div>
                ))}
                <div style={{ marginTop: 50 }}>
                    <button type="button" className="sm" aria-expanded={history} onClick={() => setHistory(!history)}>
                        {t('cms.history')}
                    </button>
                    {history && <History docKey="messages" waiting={drafts.waiting} onRestore={(content) => drafts.change('messages', content)} />}
                </div>
            </section>
            <section className="dark">
                <h2 className="x" style={{ fontSize: 42 }}>
                    {t('msg.ticket')}
                </h2>
                <p>{t('msg.ticketNote')}</p>
                <WordsField name={t('msg.top')} value={messages.ticket.top} onChange={(top) => put({ ticket: { ...messages.ticket, top } })} />
                <WordsField
                    name={t('msg.bottom')}
                    value={messages.ticket.bottom}
                    onChange={(bottom) => put({ ticket: { ...messages.ticket, bottom } })}
                />
                <div className="tc" style={{ marginTop: 34, width: 322, maxWidth: '100%' }}>
                    <div style={{ padding: '18px 22px' }}>
                        <strong>{say(messages.ticket.top)}</strong>
                        <div className="x" style={{ fontSize: 104, lineHeight: 1 }}>
                            {num(2005)}
                        </div>
                        <strong style={{ fontSize: 24 }}>{t('sample.name')}</strong>
                    </div>
                    <div className="qr" style={{ margin: '0 22px 18px', padding: 22 }}>
                        <Qr text="TPSC-SAMPLE" />
                    </div>
                    <div style={{ borderTop: '3px dashed', padding: '14px 22px', fontWeight: 600 }}>{say(messages.ticket.bottom)}</div>
                </div>
            </section>
        </div>
    );
}
