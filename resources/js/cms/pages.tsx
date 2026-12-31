import { type FormEvent, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../lib/api';
import { lookStyle } from '../lib/look';
import { useText } from '../lib/text';
import type { Live, Locale, PageContent, Section } from '../lib/types';
import { Sections } from '../parts/sections';
import { FooterView } from '../parts/shell';
import type { Drafts } from './drafts';
import { emptyFields, Fields, missingEnglish, move, Movers, WordsField } from './fields';
import { History } from './history';
import { PreviewAs } from './preview';
import type { Catalogue, Contents } from './types';

type Props = { drafts: Drafts; contents: Contents; catalogue: Catalogue; live: Live };
type Panel = 'section' | 'page' | 'history' | 'new';

const Eye = ({ shut }: { shut: boolean }) => (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
        <circle cx="12" cy="12" r="3" />
        {shut && <path d="M4 20 20 4" />}
    </svg>
);

export function PagesTab({ drafts, contents, catalogue, live }: Props) {
    const { t, say, locale } = useText();
    const [key, setKey] = useState('page:home');
    const [picked, setPicked] = useState<string | null>(null);
    const [panel, setPanel] = useState<Panel>('section');
    const [open, setOpen] = useState(false);
    const [adding, setAdding] = useState(false);
    const [phone, setPhone] = useState(false);
    const [side, setSide] = useState<Locale>(locale);
    const [problem, setProblem] = useState('');
    const pages = Object.keys(drafts.docs).filter((name) => name.startsWith('page:')) as `page:${string}`[];
    const isSite = key === 'site';
    const page = (isSite ? contents['page:home'] : contents[key as 'page:home']) as PageContent | undefined;
    const sections = isSite || !page ? [] : page.sections;
    const section = sections.find((item) => item.id === picked);
    const slug = key.replace('page:', '');
    const links = [
        ...pages.map((name) => ({ href: name === 'page:home' ? '/' : `/${name.slice(5)}`, name: say(contents[name].title) })),
        { href: '/join', name: t('nav.join') },
    ];

    const put = (next: Section[]) => drafts.change(key, { ...page, sections: next });
    const edit = (id: string, part: Partial<Section>) => put(sections.map((item) => (item.id === id ? { ...item, ...part } : item)));
    const pick = (id: string) => {
        setPicked(id);
        setPanel('section');
        setOpen(true);
    };
    const go = (name: string) => {
        setKey(name);
        setPicked(null);
        setPanel(name === 'site' ? 'page' : 'section');
        setOpen(name === 'site');
        setProblem('');
    };
    const add = (type: string) => {
        const id = crypto.randomUUID().slice(0, 12);
        put([...sections, { id, type, hidden: false, fields: emptyFields(catalogue.sections[type].fields) as Section['fields'] }]);
        setAdding(false);
        pick(id);
    };
    const removePage = async () => {
        try {
            await drafts.flush();
            await drafts.remove(key);
            go('page:home');
        } catch (error) {
            setProblem((error instanceof ApiError && error.message) || t('cms.failed'));
        }
    };
    const missing = missingEnglish(isSite ? contents.site : page);

    return (
        <>
            <div className="sb">
                <select aria-label={t('cms.page')} value={key} onChange={(event) => go(event.target.value)}>
                    {pages.map((name) => (
                        <option key={name} value={name}>
                            {say(contents[name].title)}
                        </option>
                    ))}
                    <option value="site">{t('cms.site')}</option>
                </select>
                <button
                    type="button"
                    className="sm l"
                    onClick={() => {
                        setPanel('new');
                        setOpen(true);
                    }}
                >
                    {t('cms.newPage')}
                </button>
                {!isSite && (
                    <button
                        type="button"
                        className="sm l"
                        onClick={() => {
                            setPanel('page');
                            setOpen(true);
                        }}
                    >
                        {t('cms.pageSettings')}
                    </button>
                )}
                <span className="wide-only act" role="group" aria-label={t('cms.screenSize')} style={{ marginLeft: 'auto', gap: 0 }}>
                    <button type="button" className="sm" aria-pressed={!phone} onClick={() => setPhone(false)}>
                        {t('cms.laptop')}
                    </button>
                    <button type="button" className="sm" aria-pressed={phone} onClick={() => setPhone(true)}>
                        {t('cms.phone')}
                    </button>
                </span>
                <button type="button" className="sm" lang={side === 'bn' ? 'en' : 'bn'} onClick={() => setSide(side === 'bn' ? 'en' : 'bn')}>
                    {side === 'bn' ? 'English' : 'বাংলা'}
                </button>
                <button
                    type="button"
                    className="sm"
                    aria-pressed={panel === 'history'}
                    onClick={() => {
                        setPanel(panel === 'history' ? 'section' : 'history');
                        setOpen(panel !== 'history');
                    }}
                >
                    {t('cms.history')}
                </button>
            </div>
            <div className={`ed ${open ? 'is-open' : ''}`}>
                <section className="ls" aria-label={t('cms.sections')}>
                    <h2 className="x" style={{ fontSize: 32 }}>
                        {t('cms.sections')}
                    </h2>
                    {missing > 0 && <p className="mu">{t('cms.missing', { n: missing })}</p>}
                    {sections.map((item, at) => {
                        const kind = say(catalogue.sections[item.type]?.name);
                        const lacks = missingEnglish(item.fields);

                        return (
                            <div className={`it ${item.id === picked ? 'on' : ''} ${item.hidden ? 'off' : ''}`} key={item.id}>
                                <button type="button" className="nm" onClick={() => pick(item.id)}>
                                    <span>{kind}</span>
                                    {lacks > 0 && (
                                        <>
                                            <br />
                                            <small className="mu">{t('cms.lacks', { n: lacks })}</small>
                                        </>
                                    )}
                                </button>
                                <Movers name={kind} at={at} count={sections.length} onMove={(to) => put(move(sections, at, to))} />
                                <button
                                    type="button"
                                    className="ic"
                                    aria-label={item.hidden ? t('cms.show', { name: kind }) : t('cms.hide', { name: kind })}
                                    onClick={() => edit(item.id, { hidden: !item.hidden })}
                                >
                                    <Eye shut={item.hidden} />
                                </button>
                            </div>
                        );
                    })}
                    {!isSite && (
                        <button
                            type="button"
                            className="sm"
                            style={{ marginTop: 20, width: '100%' }}
                            aria-expanded={adding}
                            onClick={() => setAdding(!adding)}
                        >
                            {t('cms.addSection')}
                        </button>
                    )}
                    {adding &&
                        Object.entries(catalogue.sections).map(([type, kind]) => (
                            <button type="button" className="fo" key={type} style={{ fontSize: 19, fontWeight: 600 }} onClick={() => add(type)}>
                                {say(kind.name)}
                            </button>
                        ))}
                </section>
                <Stage phone={phone}>
                    <PreviewAs contents={contents} locale={side}>
                        <div style={{ ...lookStyle(contents.look), background: '#fff' }}>
                            {!isSite && (
                                <Sections
                                    key={key}
                                    sections={sections.filter((item) => !item.hidden)}
                                    live={live}
                                    wrap={(item, content) => (
                                        <Clickable
                                            key={item.id}
                                            name={say(catalogue.sections[item.type]?.name)}
                                            on={item.id === picked}
                                            onPick={() => pick(item.id)}
                                        >
                                            {content}
                                        </Clickable>
                                    )}
                                />
                            )}
                            <Clickable name={t('cms.site')} on={isSite} onPick={() => go('site')}>
                                <FooterView site={contents.site} />
                            </Clickable>
                        </div>
                    </PreviewAs>
                </Stage>
                <section className="pn" aria-label={t('cms.edit')}>
                    <button type="button" className="sm l phone-only" onClick={() => setOpen(false)}>
                        {t('cms.back')}
                    </button>
                    <p role="alert" className="er">
                        {problem}
                    </p>
                    {panel === 'section' &&
                        (section ? (
                            <>
                                <h2 className="x" style={{ fontSize: 32 }}>
                                    {say(catalogue.sections[section.type].name)}
                                </h2>
                                <Fields
                                    fields={catalogue.sections[section.type].fields}
                                    values={section.fields}
                                    links={links}
                                    onChange={(fields) => edit(section.id, { fields: fields as Section['fields'] })}
                                />
                                <button
                                    type="button"
                                    className="sm r"
                                    style={{ marginTop: 40 }}
                                    onClick={() => {
                                        put(sections.filter((item) => item.id !== section.id));
                                        setPicked(null);
                                        setOpen(false);
                                    }}
                                >
                                    {t('cms.removeSection')}
                                </button>
                            </>
                        ) : (
                            <p>{t('cms.pickSection')}</p>
                        ))}
                    {panel === 'page' &&
                        (isSite ? (
                            <SiteForm drafts={drafts} contents={contents} />
                        ) : (
                            page && (
                                <>
                                    <h2 className="x" style={{ fontSize: 32 }}>
                                        {t('cms.pageSettings')}
                                    </h2>
                                    <p className="mu">/{slug === 'home' ? '' : slug}</p>
                                    <WordsField
                                        name={t('cms.pageName')}
                                        value={page.title}
                                        onChange={(title) => drafts.change(key, { ...page, title })}
                                    />
                                    {slug !== 'home' && (
                                        <label className="pick" style={{ marginTop: 20 }}>
                                            <input
                                                type="checkbox"
                                                checked={page.menu}
                                                onChange={(event) => drafts.change(key, { ...page, menu: event.target.checked })}
                                            />
                                            {t('cms.inMenu')}
                                        </label>
                                    )}
                                    {!catalogue.fixedPages.includes(slug) && (
                                        <button type="button" className="sm r" style={{ marginTop: 40 }} onClick={() => void removePage()}>
                                            {t('cms.removePage')}
                                        </button>
                                    )}
                                </>
                            )
                        ))}
                    {panel === 'new' && (
                        <NewPage
                            onMade={(name, content, saved) => {
                                drafts.add(name, content, saved);
                                go(name);
                            }}
                        />
                    )}
                    {panel === 'history' && <History docKey={key} waiting={drafts.waiting} onRestore={(content) => drafts.change(key, content)} />}
                </section>
            </div>
        </>
    );
}

/** Shows the page at a real laptop or phone width, shrunk to fit the space beside the panels. */
function Stage({ phone, children }: { phone: boolean; children: React.ReactNode }) {
    const box = useRef<HTMLDivElement>(null);
    const [room, setRoom] = useState(800);

    useEffect(() => {
        const watch = new ResizeObserver(([entry]) => setRoom(entry.contentRect.width));
        watch.observe(box.current!);

        return () => watch.disconnect();
    }, []);

    const width = phone || room < 600 ? Math.min(390, room) : 1280;

    return (
        <div className="st" ref={box}>
            <div style={{ width, zoom: Math.min(1, room / width), margin: '0 auto', flex: 'none' }}>{children}</div>
        </div>
    );
}

/** In the preview a click selects the section; its own links and buttons stay quiet. */
function Clickable({ name, on, onPick, children }: { name: string; on: boolean; onPick: () => void; children: React.ReactNode }) {
    const box = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (on) {
            box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
    }, [on]);

    return (
        <div
            ref={box}
            className={`sc ${on ? 'on' : ''}`}
            title={name}
            onClickCapture={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onPick();
            }}
        >
            <div inert>{children}</div>
        </div>
    );
}

function SiteForm({ drafts, contents }: { drafts: Drafts; contents: Contents }) {
    const { t } = useText();
    const site = contents.site;
    const put = (part: Partial<typeof site>) => drafts.change('site', { ...site, ...part });

    return (
        <>
            <h2 className="x" style={{ fontSize: 32 }}>
                {t('cms.site')}
            </h2>
            <WordsField name={t('site.name')} value={site.name} onChange={(name) => put({ name })} />
            <WordsField name={t('site.association')} value={site.association} onChange={(association) => put({ association })} />
            <WordsField name={t('site.address')} value={site.address} onChange={(address) => put({ address })} />
            {(['phone', 'email', 'facebook'] as const).map((name) => (
                <label className="fd" key={name}>
                    {t(`site.${name}`)}
                    <input className="in" value={site[name]} onChange={(event) => put({ [name]: event.target.value })} />
                </label>
            ))}
        </>
    );
}

function NewPage({ onMade }: { onMade: (key: string, content: PageContent, saved: { revision: number; waiting: string[] }) => void }) {
    const { t } = useText();
    const [title, setTitle] = useState({ bn: '', en: '' });
    const [slug, setSlug] = useState('');
    const [problem, setProblem] = useState('');
    const make = async (event: FormEvent) => {
        event.preventDefault();
        const content: PageContent = { title, menu: false, sections: [] };

        try {
            onMade(`page:${slug}`, content, await api('POST', '/cms/pages', { slug, content }));
        } catch (error) {
            setProblem((error instanceof ApiError && error.message) || t('cms.failed'));
        }
    };

    return (
        <form onSubmit={make}>
            <h2 className="x" style={{ fontSize: 32 }}>
                {t('cms.newPage')}
            </h2>
            <WordsField name={t('cms.pageName')} value={title} onChange={setTitle} />
            <label className="fd">
                {t('cms.address')}
                <input className="in" placeholder="history" value={slug} onChange={(event) => setSlug(event.target.value.toLowerCase())} />
            </label>
            <p className="er" role="alert">
                {problem}
            </p>
            <button className="sm k" style={{ marginTop: 20 }}>
                {t('cms.makePage')}
            </button>
        </form>
    );
}
