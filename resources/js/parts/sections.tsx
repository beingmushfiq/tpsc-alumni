import { Link } from '@inertiajs/react';
import { type CSSProperties, type ReactNode, useEffect, useState } from 'react';
import { keepStart } from '../lib/start';
import { useShared, useText } from '../lib/text';
import type { Live, Section, Words } from '../lib/types';
import { PhotoWall } from './photo-wall';
import { Qr } from './qr';
import { Share } from './share';
import { WritingList } from './writing-list';
import { YearPicker, yearIn } from './year-picker';

const FIRST = 1947;
type Row = Record<string, Words | string>;
type Shared = { year: number; setYear: (year: number) => void; name: string; setName: (name: string) => void; live: Live };
type Fields = Record<string, never> & Record<string, unknown>;
type Props = Shared & { f: Fields };

/** Reads the fields of one section. The CMS decides what is in them. */
const words = (f: Fields, name: string) => f[name] as Words | undefined;
const line = (f: Fields, name: string) => (f[name] as string) || '';
const rows = (f: Fields) => (f.items as Row[] | undefined) ?? [];

function Go({ href, children, className = 'btn' }: { href: string; children: ReactNode; className?: string }) {
    return href.startsWith('/') ? (
        <Link href={href} className={className}>
            {children}
        </Link>
    ) : (
        <a href={href} className={className}>
            {children}
        </a>
    );
}

function useJoinHref() {
    const { me, site } = useShared();

    return !me ? '/join' : site.modules.includes('reunion') ? '/reunion/register' : '/me';
}

function Wall({ f, year, setYear, live }: Props) {
    const { say, t, num, locale } = useText();
    const { lastYear, site, me } = useShared();
    const batchPage = site.modules.includes('batches');
    const join = useJoinHref();
    const joined = live.counts[year] ?? 0;
    const notes = rows(f).map((row) => ({ year: yearIn((row.title as Words).bn), fact: say(row.text as Words), image: row.image as string }));
    const fact = notes.find((note) => note.year === year && note.fact)?.fact;
    // An old photo stays from its year until the next one. The first photo covers everything before it.
    const old = notes.filter((note) => note.image && note.year).sort((a, b) => a.year - b.year);
    const current = (old.filter((note) => note.year <= year).pop() ?? old[0])?.image ?? '';
    const [seen, setSeen] = useState<string[]>([]);

    if (current && !seen.includes(current)) {
        setSeen([...seen, current]);
    }

    const shift = { transform: `translateX(${-((year - FIRST) / (lastYear - FIRST)) * 10}%)` };
    const numerals = [...Array(10).keys()].map((digit) => num(digit));
    const button = say(words(f, 'button')).replace(/\{(বছর|year)\}/g, num(year));

    return (
        <section className="wall dark">
            <div className="win">
                {line(f, 'image') && <img src={line(f, 'image')} alt="" style={shift} />}
                {seen.map((image) => (
                    <img key={image} src={image} alt="" className="old" style={{ ...shift, opacity: image === current ? 1 : 0 }} />
                ))}
                <div className="mask x" aria-hidden="true">
                    {[...String(year)].map((digit, place) => (
                        <span className="col" key={place}>
                            <span className="reel" style={{ transform: `translateY(calc(var(--h) * -${digit}))` }}>
                                {numerals.map((numeral) => (
                                    <span key={numeral}>{numeral}</span>
                                ))}
                            </span>
                        </span>
                    ))}
                </div>
            </div>
            <div className="wall-in">
                <div className="bar">
                    <h1>
                        {say(words(f, 'title'))} <span>{joined > 0 ? t('wall.joined', { n: joined }) : t('wall.first')}</span>
                        <small key={year}>{fact}</small>
                    </h1>
                    {batchPage && !me && (
                        <Link href={`/batches/${year}`} className="more">
                            {t('bp.page')}
                        </Link>
                    )}
                    <div className="go">
                        <YearPicker label={t('batch.yours')} year={year} onChange={setYear} />
                        {batchPage && me ? (
                            <Link href={`/batches/${year}`} className="btn">
                                {t('bp.page')}
                            </Link>
                        ) : (
                            button && (
                                <Link href={join} className="btn" onClick={() => keepStart({ year })}>
                                    {button}
                                </Link>
                            )
                        )}
                    </div>
                </div>
                <div className="rul">
                    <div className="tk" aria-hidden="true">
                        {Array.from({ length: lastYear - FIRST + 1 }, (_, at) => FIRST + at).map((mark) => (
                            <i key={mark} className={mark % 10 === 0 ? 'dec' : ''}>
                                {mark % 10 === 0 && <b>{num(mark)}</b>}
                            </i>
                        ))}
                    </div>
                    <input
                        type="range"
                        min={FIRST}
                        max={lastYear}
                        value={year}
                        lang={locale}
                        aria-label={t('batch.year')}
                        aria-valuetext={num(year)}
                        onChange={(event) => setYear(Number(event.target.value))}
                    />
                </div>
            </div>
        </section>
    );
}

function Ledger({ f, year, name, setName, live }: Props) {
    const { say, t, num } = useText();
    const join = useJoinHref();
    const joined = live.counts[year] ?? 0;

    return (
        <section className="sec black dark ledger">
            <div>
                <h2 className="x">
                    {num(year)}
                    <br />
                    {say(words(f, 'title'))}
                </h2>
                <p className="lead">
                    {joined > 0 ? t('ledger.some', { n: joined }) : t('ledger.empty')} {say(words(f, 'text'))}
                </p>
            </div>
            <div>
                <label className="ln">
                    <span>{num(joined + 1)}</span>
                    <input
                        type="text"
                        autoComplete="name"
                        maxLength={150}
                        aria-label={t('person.name')}
                        placeholder={t('ledger.write')}
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                    />
                </label>
                {[2, 3, 4].map((place) => (
                    <div className="ln" aria-hidden="true" key={place}>
                        <span>{num(joined + place)}</span>
                    </div>
                ))}
                {say(words(f, 'button')) && (
                    <Link href={join} className="btn" style={{ marginTop: 36 }} onClick={() => keepStart({ year, name: name.trim() })}>
                        {say(words(f, 'button'))}
                    </Link>
                )}
                <Share year={year} />
            </div>
        </section>
    );
}

function Months({ f }: Props) {
    const { say } = useText();
    const long = rows(f).some((row) => say(row.title as Words).length > 11);

    return (
        <section className="sec white">
            <h2 className="x big" style={{ marginBottom: 60 }}>
                {say(words(f, 'title'))}
            </h2>
            {rows(f).map((row, at) => (
                <div className={`mo ${long ? 'long' : ''}`} key={at}>
                    <div className="x">{say(row.title as Words)}</div>
                    <p>{say(row.text as Words)}</p>
                </div>
            ))}
            {say(words(f, 'text')) && (
                <p className="lead" style={{ marginTop: 50 }}>
                    {say(words(f, 'text'))}
                </p>
            )}
        </section>
    );
}

/** Lets a visitor feel the one-scan rule on a sample ticket. */
function TicketRules({ f, year, name }: Props) {
    const { say, t, num } = useText();
    const { site } = useShared();
    const [scans, setScans] = useState(0);
    const states = [t('sample.new'), t('sample.in'), t('sample.used')];
    const buttons = [t('sample.scan'), t('sample.again'), t('sample.reset')];

    return (
        <section className="sec white tkt">
            <div className="paper">
                <div className="paper-main">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 20, fontWeight: 600 }}>
                        <img src={site.look.logo} alt="" style={{ width: 48, height: 48, objectFit: 'contain' }} />
                        {t('sample.title')}
                    </div>
                    <div>
                        <div className="x" style={{ fontSize: 'clamp(40px, 4.6cqw, 62px)', overflowWrap: 'anywhere' }}>
                            {name.trim() || t('sample.name')}
                        </div>
                        <div style={{ fontSize: 24, marginTop: 8 }}>{t('batch.of', { year: num(year) })}</div>
                    </div>
                    <div>{t('sample.note')}</div>
                </div>
                <div className={`stub ${scans ? 'torn' : ''}`}>
                    <div className="qr">
                        <Qr text="TPSC-SAMPLE" />
                    </div>
                    <div role="status" style={{ fontSize: 24, lineHeight: 1.25, fontWeight: 600 }}>
                        {states[scans]}
                    </div>
                </div>
            </div>
            <div>
                <h2 className="x big">{say(words(f, 'title'))}</h2>
                <p className="lead">{say(words(f, 'text'))}</p>
                <button type="button" className="btn dk" onClick={() => setScans((scans + 1) % 3)}>
                    {buttons[scans]}
                </button>
            </div>
        </section>
    );
}

const dhakaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());

/** Whole days until the reunion, and the seats nobody has paid for yet. Each shows only when it is known. */
function Left({ live }: { live: Live }) {
    const { t, num } = useText();
    const days = live.date ? Math.round((Date.parse(live.date) - Date.parse(dhakaToday())) / 86400000) : -1;
    const seats = live.open ? live.seats : null;

    if (days < 0 && seats === null) {
        return null;
    }

    return (
        <div className="left">
            {days === 0 && <p className="x">{t('reunion.today')}</p>}
            {days > 0 && (
                <p>
                    <span className="x">{num(days)}</span> {t('reunion.daysLeft')}
                </p>
            )}
            {seats !== null && (
                <p>
                    {seats > 0 && <span className="x">{num(seats)}</span>} {t(seats > 0 ? 'reunion.seatsLeft' : 'reunion.full')}
                </p>
            )}
        </div>
    );
}

function Strip({ f, live }: Props) {
    const { say, t, date } = useText();
    const { me } = useShared();

    return (
        <section className="strip">
            <h2 className="x">{say(words(f, 'title'))}</h2>
            <p>{live.date ? date(live.date) : t('reunion.month')}</p>
            {f.count !== 'hide' && <Left live={live} />}
            {live.open ? (
                <Link href={me ? '/reunion/register' : '/reunion'} className="btn dk">
                    {say(words(f, 'button')) || t('reunion.register')}
                </Link>
            ) : (
                <p>{t('reunion.closed')}</p>
            )}
        </section>
    );
}

function Register({ f, live }: Props) {
    const { say, t, date } = useText();
    const { me } = useShared();

    return (
        <section className="reg dark">
            <h1 className="x">{say(words(f, 'title'))}</h1>
            <div>
                <p className="lead" style={{ marginBottom: 30 }}>
                    {say(words(f, 'text'))}
                </p>
                {f.count !== 'hide' && <Left live={live} />}
                <dl>
                    <div>
                        <dt>{t('reunion.when')}</dt>
                        <dd>{live.date ? date(live.date) : t('reunion.month')}</dd>
                    </div>
                    <div>
                        <dt>{t('reunion.with')}</dt>
                        <dd>{t('reunion.limits', { child: live.limits.child, guest: live.limits.guest })}</dd>
                    </div>
                    {live.open && live.closes && (
                        <div>
                            <dt>{t('reunion.closes')}</dt>
                            <dd>{date(live.closes)}</dd>
                        </div>
                    )}
                </dl>
                {live.open ? (
                    <Link href={me ? '/reunion/register' : '/join'} className="btn" style={{ marginTop: 32 }}>
                        {say(words(f, 'button')) || t('reunion.register')}
                    </Link>
                ) : (
                    <p style={{ marginTop: 32, fontSize: 21, fontWeight: 600, color: 'var(--gold)' }}>{t('reunion.closed')}</p>
                )}
            </div>
        </section>
    );
}

function Asks({ f }: Props) {
    const { say } = useText();
    const [open, setOpen] = useState(0);
    const items = rows(f);
    const chosen = Math.min(open, items.length - 1);

    return (
        <section className="sec white">
            <h2 className="asks-h">{say(words(f, 'title'))}</h2>
            <div className="asks">
                {items.map((row, at) => (
                    <button type="button" className="qq x" key={at} aria-pressed={at === chosen} onClick={() => setOpen(at)}>
                        {say(row.title as Words)}
                    </button>
                ))}
            </div>
            <p className="ans" aria-live="polite">
                {say(items[chosen]?.text as Words)}
            </p>
        </section>
    );
}

function Plain({ f }: Props) {
    const { say } = useText();
    const ground = line(f, 'ground');

    return (
        <section className={`sec ${ground} ${ground === 'black' ? 'dark' : ''}`}>
            <h2 className="x big">{say(words(f, 'title'))}</h2>
            <p className="lead" style={{ marginTop: 24 }}>
                {say(words(f, 'text'))}
            </p>
            {say(words(f, 'button')) && line(f, 'href') && (
                <div style={{ marginTop: 32 }}>
                    <Go href={line(f, 'href')} className={ground === 'white' ? 'btn' : 'btn dk'}>
                        {say(words(f, 'button'))}
                    </Go>
                </div>
            )}
        </section>
    );
}

function Photo({ f }: Props) {
    const { say } = useText();

    return (
        <section className={`phg ${line(f, 'ground')}`}>
            {line(f, 'image') ? <img src={line(f, 'image')} alt={say(words(f, 'alt'))} loading="lazy" /> : <span />}
            <div>
                <h2 className="x big">{say(words(f, 'title'))}</h2>
                <p className="lead" style={{ marginTop: 24 }}>
                    {say(words(f, 'text'))}
                </p>
            </div>
        </section>
    );
}

function Numbers({ f }: Props) {
    const { say } = useText();

    return (
        <section className="sec white">
            <h2 className="x big">{say(words(f, 'title'))}</h2>
            <div className="nu">
                {rows(f).map((row, at) => (
                    <div key={at}>
                        <div className="x">{say(row.title as Words)}</div>
                        <p>{say(row.text as Words)}</p>
                    </div>
                ))}
            </div>
        </section>
    );
}

function People({ f }: Props) {
    const { say } = useText();
    const photos = rows(f).some((row) => row.image);

    return (
        <section className="sec white">
            <h2 className="x big">{say(words(f, 'title'))}</h2>
            <p className="lead" style={{ marginTop: 24 }}>
                {say(words(f, 'text'))}
            </p>
            {rows(f).length > 0 && (
                <ul className="ppl">
                    {rows(f).map((row, at) => (
                        <li key={at} className={photos ? '' : 'no'}>
                            {photos && (row.image ? <img src={row.image as string} alt="" loading="lazy" /> : <span />)}
                            <strong className="x">{say(row.title as Words)}</strong>
                            <span>{say(row.text as Words)}</span>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

function Notices({ f }: Props) {
    const { say } = useText();

    return (
        <section className="sec white">
            <h2 className="x big">{say(words(f, 'title'))}</h2>
            <ul className="nt">
                {rows(f).map((row, at) => (
                    <li key={at}>
                        <time>{say(row.date as Words)}</time>
                        <div>
                            <h3 className="x">{say(row.title as Words)}</h3>
                            <p>{say(row.text as Words)}</p>
                        </div>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function Writings({ f, live }: Props) {
    const { say, t } = useText();
    const { me } = useShared();
    const button = say(words(f, 'button'));

    return (
        <section className="sec white">
            <h2 className="x big">{say(words(f, 'title'))}</h2>
            <p className="lead" style={{ marginTop: 24 }}>
                {say(words(f, 'text'))}
            </p>
            <WritingList items={live.writings} />
            {live.writings.length === 0 && <p style={{ marginTop: 40, fontSize: 21 }}>{t('sv.none')}</p>}
            <div className="act" style={{ marginTop: 40 }}>
                {button && (me?.approved || !me) && (
                    <Link href="/contribute" className="btn">
                        {button}
                    </Link>
                )}
                {live.writings.length > 0 && (
                    <Link href="/souvenir/writings" className="btn dk">
                        {t('sv.all')}
                    </Link>
                )}
            </div>
        </section>
    );
}

function Gallery({ f, live }: Props) {
    const { say, t } = useText();

    return (
        <section className="sec black dark">
            <h2 className="x big">{say(words(f, 'title'))}</h2>
            <p className="lead" style={{ marginTop: 24, marginBottom: 50 }}>
                {say(words(f, 'text'))}
            </p>
            <PhotoWall photos={live.photos} />
            {live.photos.length === 0 ? (
                <p style={{ fontSize: 21 }}>{t('ph.none')}</p>
            ) : (
                say(words(f, 'button')) && (
                    <Link href="/gallery" className="btn" style={{ marginTop: 40 }}>
                        {say(words(f, 'button'))}
                    </Link>
                )
            )}
        </section>
    );
}

function Contact({ f }: Props) {
    const { say } = useText();
    const { site } = useShared();

    return (
        <section className="sec black dark con">
            <div>
                <h2 className="x big">{say(words(f, 'title'))}</h2>
                <p className="lead" style={{ marginTop: 20 }}>
                    {say(words(f, 'text'))}
                </p>
            </div>
            <div className="x">
                {site.phone && <a href={`tel:${site.phone}`}>{site.phone}</a>}
                {site.email && <a href={`mailto:${site.email}`}>{site.email}</a>}
                {site.facebook && <a href={site.facebook}>Facebook</a>}
                <p style={{ fontSize: 'clamp(28px, 3.4cqw, 50px)', padding: '16px 0' }}>{say(site.address)}</p>
            </div>
        </section>
    );
}

function Closing({ f }: Props) {
    const { say } = useText();

    return (
        <section className="end dark">
            {line(f, 'image') && <img src={line(f, 'image')} alt="" loading="lazy" />}
            <h2 className="x">{say(words(f, 'title'))}</h2>
            {say(words(f, 'button')) && line(f, 'href') && <Go href={line(f, 'href')}>{say(words(f, 'button'))}</Go>}
        </section>
    );
}

const KINDS: Record<string, (props: Props) => ReactNode> = {
    wall: Wall,
    strip: Strip,
    ledger: Ledger,
    months: Months,
    ticket: TicketRules,
    register: Register,
    asks: Asks,
    text: Plain,
    photo: Photo,
    numbers: Numbers,
    people: People,
    notices: Notices,
    writings: Writings,
    gallery: Gallery,
    contact: Contact,
    closing: Closing,
};

type SectionsProps = {
    sections: Section[];
    live: Live;
    /** The year where the wall stops: the batch in a shared link, or the member's own. */
    start?: number | null;
    style?: CSSProperties;
    /** Wraps each section, so the CMS can make it clickable. */
    wrap?: (section: Section, content: ReactNode) => ReactNode;
};

export function Sections({ sections, live, start, style, wrap }: SectionsProps) {
    const [year, setYear] = useState(FIRST);
    const [name, setName] = useState('');

    // The wall rolls from the first batch to a middle one, which shows that the years move.
    useEffect(() => {
        const timer = setTimeout(() => setYear((now) => (now === FIRST ? (start ?? 1998) : now)), 350);

        return () => clearTimeout(timer);
    }, [start]);

    return (
        <div className="pv" style={style}>
            {sections.map((section) => {
                const Kind = KINDS[section.type];

                if (!Kind) {
                    return null;
                }

                const content = <Kind key={section.id} f={section.fields as Fields} {...{ year, setYear, name, setName, live }} />;

                return wrap ? wrap(section, content) : content;
            })}
        </div>
    );
}
