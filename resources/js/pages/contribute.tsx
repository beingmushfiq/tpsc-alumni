import { router, useForm } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { ApiError, api } from '../lib/api';
import { useShared, useText } from '../lib/text';
import type { Picture } from '../lib/types';
import { shrink } from '../parts/photo';
import { Screen } from '../parts/shell';
import { Problem } from '../parts/steps';

type Status = { status: 'submitted' | 'published' | 'rejected'; reason: string | null };
type Post = Status & {
    id: number;
    type: 'souvenir' | 'memorial';
    title: string;
    body: string;
    byline: string | null;
    year: number | null;
    cover: string | null;
};
type Props = {
    open: boolean;
    until: string | null;
    public: boolean;
    year: number;
    mayName: boolean;
    writing: Post[];
    photos: (Picture & Status)[];
};
type Kind = 'souvenir' | 'photo' | 'memorial';
const KEY = 'tpsc.writing';

/** A long text is not lost when the page reloads or the phone runs out of memory. */
function stored(): { title?: string; body?: string } {
    try {
        return JSON.parse(sessionStorage.getItem(KEY) ?? '{}');
    } catch {
        return {};
    }
}
const store = (value: object | null) => {
    try {
        if (value) {
            sessionStorage.setItem(KEY, JSON.stringify(value));
        } else {
            sessionStorage.removeItem(KEY);
        }
    } catch {
        // Without storage the text simply lives on the page.
    }
};

function WritingForm({
    type,
    year,
    mayName,
    post,
    done,
}: {
    type: 'souvenir' | 'memorial';
    year: number;
    mayName: boolean;
    post?: Post;
    done: () => void;
}) {
    const { t, num } = useText();
    const { lastYear } = useShared();
    const keep = !post && type === 'souvenir';
    const [start] = useState(() => (keep ? stored() : {}));
    const [bad, setBad] = useState(false);
    const form = useForm({
        id: post?.id ?? null,
        type,
        title: post?.title ?? start.title ?? '',
        body: post?.body ?? start.body ?? '',
        year: post?.year ?? year,
        byline: post?.byline ?? '',
        photo: null as File | null,
    });
    const { title, body } = form.data;
    const memorial = type === 'memorial';

    useEffect(() => {
        if (keep) {
            store({ title, body });
        }
    }, [keep, title, body]);

    const pick = async (file?: File) => {
        setBad(false);

        if (file) {
            try {
                form.setData('photo', await shrink(file, 1600));
            } catch {
                setBad(true);
            }
        }
    };

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                form.post('/contribute/writing', {
                    preserveScroll: true,
                    onSuccess: () => {
                        if (keep) {
                            store(null);
                        }
                        done();
                    },
                });
            }}
        >
            <label className="fd">
                {t(memorial ? 'ct.who' : 'ct.title')}
                <input
                    className="in"
                    maxLength={200}
                    value={title}
                    onChange={(event) => form.setData('title', event.target.value)}
                    aria-invalid={!!form.errors.title}
                    aria-describedby="title-problem"
                />
            </label>
            <Problem id="title-problem" text={form.errors.title} />
            {(memorial || mayName) && (
                <label className="fd">
                    {t(memorial ? 'ct.whose' : 'ct.batch')}
                    <select className="in" value={form.data.year} onChange={(event) => form.setData('year', Number(event.target.value))}>
                        {Array.from({ length: lastYear - 1946 }, (_, at) => lastYear - at).map((option) => (
                            <option key={option} value={option}>
                                {num(option)}
                            </option>
                        ))}
                    </select>
                </label>
            )}
            <label className="fd">
                {t(memorial ? 'ct.memory' : 'ct.body')}
                <textarea
                    className="in"
                    style={{ minHeight: memorial ? 200 : 380, lineHeight: 1.7 }}
                    maxLength={30000}
                    value={body}
                    onChange={(event) => form.setData('body', event.target.value)}
                    aria-invalid={!!form.errors.body}
                    aria-describedby="body-problem"
                />
            </label>
            <Problem id="body-problem" text={form.errors.body} />
            {mayName && (
                <label className="fd">
                    {t('ct.byline')}
                    <input className="in" maxLength={150} value={form.data.byline} onChange={(event) => form.setData('byline', event.target.value)} />
                </label>
            )}
            <div className="fd">
                {t('ct.cover')} <span className="mu">{t('form.optional')}</span>
                <div className="act" style={{ marginTop: 10 }}>
                    <Thumb file={form.data.photo} saved={post?.cover} />
                    <label className="sm file">
                        {t('ct.pickOne')}
                        <input type="file" className="sr-only" accept="image/*" onChange={(event) => void pick(event.target.files?.[0])} />
                    </label>
                </div>
            </div>
            <Problem id="cover-problem" text={bad ? t('photo.bad') : form.errors.photo} />
            <div className="act" style={{ marginTop: 34 }}>
                <button className="btn" disabled={form.processing}>
                    {t(form.processing ? 'ct.sending' : 'ct.send')}
                </button>
                {post && (
                    <button type="button" className="sm l" onClick={done}>
                        {t('form.cancel')}
                    </button>
                )}
            </div>
        </form>
    );
}

function Thumb({ file, saved }: { file: File | null; saved?: string | null }) {
    const [url, setUrl] = useState<string | null>(null);

    useEffect(() => {
        const made = file && URL.createObjectURL(file);
        setUrl(made);

        return () => {
            if (made) {
                URL.revokeObjectURL(made);
            }
        };
    }, [file]);

    const src = url ?? saved;

    return src ? <img src={src} alt="" style={{ maxHeight: 150, maxWidth: 240 }} /> : null;
}

type Chosen = { key: number; file: File; caption: string; taken: string; error?: string };

/** Several photos at once. Each is sent on its own, so a weak connection never loses the whole set. */
function PhotoForm() {
    const { t } = useText();
    const { lastYear } = useShared();
    const [chosen, setChosen] = useState<Chosen[]>([]);
    const [busy, setBusy] = useState(false);
    const [bad, setBad] = useState('');
    const count = useRef(0);
    const put = (key: number, part: Partial<Chosen>) => setChosen((now) => now.map((item) => (item.key === key ? { ...item, ...part } : item)));

    const pick = async (input: HTMLInputElement) => {
        const files = [...(input.files ?? [])].slice(0, 20);
        input.value = '';
        setBad('');

        for (const file of files) {
            try {
                const small = await shrink(file, 1800);
                setChosen((now) => [...now, { key: count.current++, file: small, caption: '', taken: '' }]);
            } catch {
                setBad(t('photo.bad'));
            }
        }
    };

    const send = async () => {
        setBusy(true);
        setBad('');
        let failed = false;

        for (const item of chosen) {
            const body = new FormData();
            body.append('photo', item.file);
            body.append('caption', item.caption);
            body.append('taken_year', item.taken);

            try {
                await api('POST', '/contribute/photo', body);
                setChosen((now) => now.filter((other) => other.key !== item.key));
            } catch (error) {
                failed = true;
                put(item.key, { error: (error instanceof ApiError && error.message) || undefined });
            }
        }

        setBusy(false);
        setBad(failed ? t('ct.notSent') : '');
        router.reload({ only: ['photos', 'me'] });
    };

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                void send();
            }}
        >
            <p style={{ margin: '24px 0' }}>{t('ct.people')}</p>
            <label className="sm file" aria-disabled={busy}>
                {t('ct.pick')}
                <input type="file" multiple className="sr-only" accept="image/*" disabled={busy} onChange={(event) => void pick(event.target)} />
            </label>
            {chosen.map((item) => (
                <div className="person" key={item.key}>
                    <Thumb file={item.file} />
                    <label className="fd">
                        {t('ct.caption')}
                        <input
                            className="in"
                            maxLength={300}
                            value={item.caption}
                            onChange={(event) => put(item.key, { caption: event.target.value })}
                        />
                    </label>
                    <label className="fd">
                        {t('ct.taken')} <span className="mu">{t('form.optional')}</span>
                        <input
                            className="in"
                            type="number"
                            inputMode="numeric"
                            min={1940}
                            max={lastYear}
                            value={item.taken}
                            onChange={(event) => put(item.key, { taken: event.target.value })}
                        />
                    </label>
                    <Problem id={`photo-${item.key}`} text={item.error} />
                    <button
                        type="button"
                        className="sm r"
                        style={{ marginTop: 10 }}
                        disabled={busy}
                        onClick={() => setChosen((now) => now.filter((other) => other.key !== item.key))}
                    >
                        {t('ct.remove')}
                    </button>
                </div>
            ))}
            <Problem id="photos-problem" text={bad} />
            {chosen.length > 0 && (
                <button className="btn" style={{ marginTop: 24 }} disabled={busy}>
                    {busy ? t('ct.sending') : t('ct.sendAll', { n: chosen.length })}
                </button>
            )}
        </form>
    );
}

function Remove({ href }: { href: string }) {
    const { t } = useText();
    const [sure, setSure] = useState(false);

    return sure ? (
        <>
            <button type="button" className="sm r" onClick={() => router.delete(href, { preserveScroll: true })}>
                {t('ct.sure')}
            </button>
            <button type="button" className="sm l" onClick={() => setSure(false)}>
                {t('form.cancel')}
            </button>
        </>
    ) : (
        <button type="button" className="sm r" onClick={() => setSure(true)}>
            {t('ct.remove')}
        </button>
    );
}

export default function Contribute({ open, until, public: isPublic, year, mayName, writing, photos }: Props) {
    const { t, date } = useText();
    const [kind, setKind] = useState<Kind>('souvenir');
    const [editing, setEditing] = useState<Post | null>(null);
    const [turn, setTurn] = useState(0);
    const form = useRef<HTMLElement>(null);
    const state = (item: Status) => (item.status === 'rejected' ? t('ct.rejected', { reason: item.reason ?? '' }) : t(`ct.${item.status}`));
    const may = open || mayName;

    return (
        <Screen title={t('nav.contribute')}>
            <h1 className="x h">{t('nav.contribute')}</h1>
            <p style={{ fontSize: 21, marginTop: 14, maxWidth: '34em' }}>
                {open ? t('ct.note') : t('ct.closed')} {open && isPublic && t('ct.public')} {open && until && t('ct.until', { date: date(until) })}
            </p>
            <div className="halves">
                <section ref={form} style={{ scrollMarginTop: 90 }}>
                    {(may || editing) && !editing && (
                        <div className="act" role="group" aria-label={t('ct.what')}>
                            {(['souvenir', 'photo', 'memorial'] as const).map((option) => (
                                <button type="button" key={option} className="sm" aria-pressed={kind === option} onClick={() => setKind(option)}>
                                    {t(({ souvenir: 'ct.story', photo: 'ct.photo', memorial: 'ct.memorial' } as const)[option])}
                                </button>
                            ))}
                        </div>
                    )}
                    {editing ? (
                        <WritingForm
                            key={`e${editing.id}`}
                            type={editing.type}
                            year={year}
                            mayName={mayName}
                            post={editing}
                            done={() => setEditing(null)}
                        />
                    ) : (
                        may &&
                        (kind === 'photo' ? (
                            <PhotoForm />
                        ) : (
                            <WritingForm key={`${kind}${turn}`} type={kind} year={year} mayName={mayName} done={() => setTurn(turn + 1)} />
                        ))
                    )}
                </section>
                {writing.length + photos.length > 0 && (
                    <section>
                        <h2 className="x h2" style={{ marginBottom: 16 }}>
                            {t('ct.mine')}
                        </h2>
                        {writing.map((post) => (
                            <div className="row" key={post.id}>
                                <span>
                                    <strong style={{ fontSize: 23, fontWeight: 600 }}>{post.title}</strong>
                                    <br />
                                    {state(post)}
                                </span>
                                <span className="act">
                                    {post.status !== 'published' && (
                                        <button
                                            type="button"
                                            className="sm"
                                            onClick={() => {
                                                setEditing(post);
                                                form.current?.scrollIntoView({ behavior: 'smooth' });
                                            }}
                                        >
                                            {t('ct.edit')}
                                        </button>
                                    )}
                                    <Remove href={`/contribute/writing/${post.id}`} />
                                </span>
                            </div>
                        ))}
                        {photos.map((photo) => (
                            <div className="row" key={photo.id}>
                                <span className="who">
                                    <img
                                        className="face"
                                        src={`/pictures/small/${photo.id}`}
                                        alt={photo.caption ?? ''}
                                        style={{ width: 92, height: 92 }}
                                    />
                                    <span>
                                        {photo.caption && <strong style={{ display: 'block', fontWeight: 600 }}>{photo.caption}</strong>}
                                        {state(photo)}
                                    </span>
                                </span>
                                <span className="act">
                                    <Remove href={`/contribute/photo/${photo.id}`} />
                                </span>
                            </div>
                        ))}
                    </section>
                )}
            </div>
        </Screen>
    );
}
