import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { useText } from '../lib/text';
import type { Page, Picture } from '../lib/types';
import { Screen } from '../parts/shell';
import { Problem } from '../parts/steps';
import { Pages } from './members';

type Writing = {
    id: number;
    type: 'souvenir' | 'memorial';
    title: string;
    body: string;
    writer: string;
    year: number | null;
    cover: string | null;
    version: number;
};
type Photo = Picture & { writer: string; album: string | null };
type Props = { show: 'submitted' | 'published'; until: string | null; albums: string[]; writing: Page<Writing>; photos: Page<Photo> };

/** The two answers to one thing: publish it, or return it with a reason. */
function Answer({ url, live, values }: { url: string; live: boolean; values: Record<string, string | number | null> }) {
    const { t } = useText();
    const [returning, setReturning] = useState(false);
    const form = useForm({ reason: '' });

    return returning ? (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                form.transform((data) => ({ ...data, decision: 'rejected' }));
                form.post(url, { preserveScroll: true });
            }}
        >
            <label className="fd">
                {t('rv.reason')}
                <input
                    className="in"
                    autoFocus
                    maxLength={300}
                    value={form.data.reason}
                    onChange={(event) => form.setData('reason', event.target.value)}
                />
            </label>
            <Problem id={`${url}-problem`} text={form.errors.reason} />
            <div className="act" style={{ marginTop: 16 }}>
                <button className="sm k" disabled={form.processing}>
                    {t(live ? 'rv.takeDown' : 'rv.return')}
                </button>
                <button type="button" className="sm l" onClick={() => setReturning(false)}>
                    {t('form.cancel')}
                </button>
            </div>
        </form>
    ) : (
        <div className="act" style={{ marginTop: 16 }}>
            <button type="button" className="sm k" onClick={() => router.post(url, { ...values, decision: 'published' }, { preserveScroll: true })}>
                {t(live ? 'rv.save' : 'rv.approve')}
            </button>
            <button type="button" className="sm r" onClick={() => setReturning(true)}>
                {t(live ? 'rv.takeDown' : 'rv.return')}
            </button>
        </div>
    );
}

function OneWriting({ item, live }: { item: Writing; live: boolean }) {
    const { t, num } = useText();
    const [title, setTitle] = useState(item.title);
    const [body, setBody] = useState(item.body);

    return (
        <article style={{ borderTop: '2px solid var(--ink)', padding: '20px 0 50px', maxWidth: 860 }}>
            <p>
                {item.type === 'memorial' && `${t('sv.remember')}, `}
                {t('rv.from', { name: item.writer, year: item.year ? num(item.year) : '' })}
            </p>
            <label className="fd">
                {t(item.type === 'memorial' ? 'ct.who' : 'ct.title')}
                <input className="in" maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
            </label>
            {item.cover && <img src={item.cover} alt="" style={{ maxHeight: 320, marginTop: 20 }} />}
            <label className="fd">
                {t('rv.writing')}
                <textarea
                    className="in"
                    style={{ minHeight: 300, lineHeight: 1.7 }}
                    maxLength={30000}
                    value={body}
                    onChange={(event) => setBody(event.target.value)}
                />
            </label>
            <Answer url={`/review/writing/${item.id}`} live={live} values={{ title, body, version: item.version }} />
        </article>
    );
}

function OnePhoto({ item, live }: { item: Photo; live: boolean }) {
    const { t, num } = useText();
    const [caption, setCaption] = useState(item.caption ?? '');
    const [album, setAlbum] = useState(item.album ?? '');

    return (
        <article>
            <a href={`/pictures/large/${item.id}`} target="_blank" rel="noreferrer" aria-label={t('ph.open')}>
                <img src={`/pictures/small/${item.id}`} alt={item.caption ?? ''} loading="lazy" />
            </a>
            <p style={{ marginTop: 10 }}>
                {t('rv.from', { name: item.writer, year: item.year ? num(item.year) : '' })}
                {item.taken && ` (${num(item.taken)})`}
            </p>
            <label className="fd" style={{ marginTop: 12 }}>
                {t('ct.caption')}
                <input className="in" maxLength={300} value={caption} onChange={(event) => setCaption(event.target.value)} />
            </label>
            <label className="fd" style={{ marginTop: 16 }}>
                {t('ph.album')}
                <input className="in" list="albums" maxLength={200} value={album} onChange={(event) => setAlbum(event.target.value)} />
            </label>
            <Answer url={`/review/photo/${item.id}`} live={live} values={{ caption, album }} />
        </article>
    );
}

export default function Review({ show, until, albums, writing, photos }: Props) {
    const { t } = useText();
    const live = show === 'published';
    const settings = useForm({ until: until ?? '' });

    return (
        <Screen title={t('nav.review')}>
            <h1 className="x h">{t('nav.review')}</h1>
            <nav className="act" style={{ margin: '26px 0 50px' }}>
                <Link href="/review" className={live ? 'sm' : 'sm k'} aria-current={live ? undefined : 'page'}>
                    {t('rv.waiting')}
                </Link>
                <Link href="/review?show=published" className={live ? 'sm k' : 'sm'} aria-current={live ? 'page' : undefined}>
                    {t('rv.published')}
                </Link>
            </nav>
            <datalist id="albums">
                {albums.map((album) => (
                    <option key={album} value={album} />
                ))}
            </datalist>
            {writing.total + photos.total === 0 && <p style={{ fontSize: 24, marginBottom: 70 }}>{t('rv.nothing')}</p>}
            {writing.total > 0 && (
                <section style={{ marginBottom: 70 }}>
                    <h2 className="x h2" style={{ marginBottom: 20 }}>
                        {t('rv.writing')}
                    </h2>
                    {writing.items.map((item) => (
                        <OneWriting key={`${item.id}-${item.version}`} item={item} live={live} />
                    ))}
                    <Pages prev={writing.prev} next={writing.next} />
                </section>
            )}
            {photos.total > 0 && (
                <section style={{ marginBottom: 70 }}>
                    <h2 className="x h2" style={{ marginBottom: 20 }}>
                        {t('rv.photos')}
                    </h2>
                    <div className="chk">
                        {photos.items.map((item) => (
                            <OnePhoto key={item.id} item={item} live={live} />
                        ))}
                    </div>
                    <Pages prev={photos.prev} next={photos.next} />
                </section>
            )}
            <form
                style={{ borderTop: '2px solid var(--ink)', paddingTop: 20, maxWidth: 480 }}
                onSubmit={(event) => {
                    event.preventDefault();
                    settings.post('/review/settings', { preserveScroll: true });
                }}
            >
                <label className="fd" style={{ marginTop: 0 }}>
                    {t('rv.until')}
                    <input
                        className="in"
                        type="date"
                        value={settings.data.until}
                        onChange={(event) => settings.setData('until', event.target.value)}
                    />
                </label>
                <p className="mu" style={{ margin: '8px 0 16px' }}>
                    {t('rv.untilNote')}
                </p>
                <button className="sm k" disabled={settings.processing}>
                    {t('form.save')}
                </button>
            </form>
        </Screen>
    );
}
