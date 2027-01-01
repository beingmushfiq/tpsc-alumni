import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { useText } from '../../lib/text';
import { TextArea } from '../../parts/area';
import { TextField } from '../../parts/field';
import { Screen } from '../../parts/shell';
import { Pages } from '../members';

type Props = {
    filters: { show?: string; q?: string | null };
    questions: { id: number; title: string; name: string | null; year: number | null; at: string; answers: number }[];
    reported: number | null;
    prev: string | null;
    next: string | null;
};

export default function Questions({ filters, questions, reported, prev, next }: Props) {
    const { t, num, date } = useText();
    const [asking, setAsking] = useState(false);
    const [q, setQ] = useState(filters.q ?? '');
    const form = useForm({ title: '', body: '' });
    const tabs: [string, string][] = [
        ['', t('qs.all')],
        ['waiting', t('qs.waiting')],
        ['mine', t('qs.mine')],
        ...(reported === null ? [] : [['reported', `${t('jb.reported')}${reported ? ` ${num(reported)}` : ''}`] as [string, string]]),
    ];
    const find = () =>
        router.get('/questions', Object.fromEntries(Object.entries({ ...filters, q }).filter(([, value]) => value)) as Record<string, string>, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });

    return (
        <Screen title={t('nav.questions')}>
            <div className="act" style={{ justifyContent: 'space-between' }}>
                <h1 className="x h">{t('qs.heading')}</h1>
                {!asking && (
                    <button type="button" className="btn" onClick={() => setAsking(true)}>
                        {t('qs.ask')}
                    </button>
                )}
            </div>
            {asking && (
                <form
                    className="narrow"
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.post('/questions');
                    }}
                >
                    <TextField
                        id="title"
                        label={t('qs.title')}
                        autoFocus
                        maxLength={250}
                        error={form.errors.title}
                        value={form.data.title}
                        onText={(value) => form.setData('title', value)}
                    />
                    <TextArea
                        id="body"
                        label={t('qs.body')}
                        optional
                        error={form.errors.body}
                        value={form.data.body}
                        onText={(value) => form.setData('body', value)}
                    />
                    <div className="act" style={{ marginTop: 22 }}>
                        <button className="sm k" disabled={form.processing}>
                            {t('qs.send')}
                        </button>
                        <button type="button" className="sm l" onClick={() => setAsking(false)}>
                            {t('form.cancel')}
                        </button>
                    </div>
                </form>
            )}
            <nav className="act" style={{ marginTop: 30 }}>
                {tabs.map(([key, label]) => (
                    <Link
                        key={key}
                        href={key ? `/questions?show=${key}` : '/questions'}
                        className={(filters.show ?? '') === key ? 'sm k' : 'sm'}
                        aria-current={(filters.show ?? '') === key ? 'page' : undefined}
                    >
                        {label}
                    </Link>
                ))}
            </nav>
            <form
                role="search"
                className="narrow"
                onSubmit={(event) => {
                    event.preventDefault();
                    find();
                }}
            >
                <label className="fd">
                    {t('qs.search')}
                    <input
                        className="in"
                        type="search"
                        value={q}
                        onChange={(event) => setQ(event.target.value)}
                        onBlur={() => q !== (filters.q ?? '') && find()}
                    />
                </label>
            </form>
            <ul className="wl">
                {questions.map((item) => (
                    <li key={item.id}>
                        <Link href={`/questions/${item.id}`} className="no">
                            <strong className="x">{item.title}</strong>
                            <p>
                                {item.name ? `${item.name}, ${t('batch.of', { year: num(item.year!) })}` : t('qs.gone')}
                                <br />
                                {date(item.at)}
                                <br />
                                <span style={{ fontWeight: 600 }}>{item.answers ? t('qs.count', { n: item.answers }) : t('qs.noAnswer')}</span>
                            </p>
                        </Link>
                    </li>
                ))}
            </ul>
            <p role="status" style={{ fontSize: 24 }}>
                {questions.length === 0 && t('qs.none')}
            </p>
            <Pages prev={prev} next={next} />
        </Screen>
    );
}
