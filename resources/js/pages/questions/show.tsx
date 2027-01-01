import { router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { useText } from '../../lib/text';
import { TextArea } from '../../parts/area';
import { TextField } from '../../parts/field';
import { Screen } from '../../parts/shell';

type Written = {
    id: number;
    body: string | null;
    is_hidden: boolean;
    name: string | null;
    year: number | null;
    at: string;
    own: boolean;
    reports: string[];
};
type Kind = 'question' | 'answer';

/** Who wrote it, and what the reader may do with it. */
function Foot({ kind, item }: { kind: Kind; item: Written }) {
    const { t, num, date } = useText();
    const [open, setOpen] = useState<'report' | 'remove' | null>(null);
    const form = useForm({ reason: '' });
    const url = `/board/${kind}/${item.id}`;
    const review = (decision: 'remove' | 'keep') => router.post(`${url}/review`, { decision }, { preserveScroll: true });

    return (
        <>
            <p style={{ marginTop: 16 }}>
                <strong style={{ fontWeight: 600 }}>{item.name ? `${item.name}, ${t('batch.of', { year: num(item.year!) })}` : t('qs.gone')}</strong>{' '}
                <span className="mu">{date(item.at)}</span>
            </p>
            {open === null && (
                <button type="button" className="sm l" style={{ marginLeft: -8 }} onClick={() => setOpen(item.own ? 'remove' : 'report')}>
                    {t(item.own ? 'qs.remove' : 'jb.report')}
                </button>
            )}
            {open === 'remove' && (
                <div className="act" style={{ marginTop: 10 }}>
                    <button type="button" className="sm r" onClick={() => router.delete(url, { preserveScroll: true })}>
                        {t('qs.removeYes')}
                    </button>
                    <button type="button" className="sm l" onClick={() => setOpen(null)}>
                        {t('form.cancel')}
                    </button>
                </div>
            )}
            {open === 'report' && (
                <form
                    className="narrow"
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.post(`${url}/report`, { preserveScroll: true, onSuccess: () => setOpen(null) });
                    }}
                >
                    <TextField
                        id={`reason-${kind}-${item.id}`}
                        label={t('qs.why')}
                        autoFocus
                        maxLength={500}
                        error={form.errors.reason}
                        value={form.data.reason}
                        onText={(value) => form.setData('reason', value)}
                    />
                    <div className="act" style={{ marginTop: 16 }}>
                        <button className="sm k" disabled={form.processing}>
                            {t('jb.report')}
                        </button>
                        <button type="button" className="sm l" onClick={() => setOpen(null)}>
                            {t('form.cancel')}
                        </button>
                    </div>
                </form>
            )}
            {(item.reports.length > 0 || item.is_hidden) && (
                <div style={{ borderTop: '2px solid var(--alert)', marginTop: 16, paddingTop: 12 }}>
                    {item.is_hidden && <p style={{ fontWeight: 600 }}>{t('qs.hidden')}</p>}
                    {item.reports.map((reason, at) => (
                        <p key={at}>{reason}</p>
                    ))}
                    <div className="act" style={{ marginTop: 12 }}>
                        {!item.is_hidden && (
                            <button type="button" className="sm k" onClick={() => review('remove')}>
                                {t('qs.hide')}
                            </button>
                        )}
                        <button type="button" className="sm" onClick={() => review('keep')}>
                            {t(item.is_hidden ? 'qs.show' : 'jb.fine')}
                        </button>
                    </div>
                </div>
            )}
        </>
    );
}

export default function Question({ question, answers }: { question: Written & { title: string }; answers: (Written & { body: string })[] }) {
    const { t } = useText();
    const form = useForm({ body: '' });

    return (
        <Screen title={question.title}>
            <div className="art">
                <header>
                    <h1 className="x">{question.title}</h1>
                    {question.body && (
                        <p className="text" style={{ marginTop: 20 }}>
                            {question.body}
                        </p>
                    )}
                    <Foot kind="question" item={question} />
                </header>
                <div>
                    <h2 className="x h2">{answers.length ? t('qs.count', { n: answers.length }) : t('qs.noAnswer')}</h2>
                    {answers.map((answer) => (
                        <article key={answer.id} style={{ borderTop: '2px solid var(--ink)', marginTop: 22, paddingTop: 20 }}>
                            <p className="text">{answer.body}</p>
                            <Foot kind="answer" item={answer} />
                        </article>
                    ))}
                    {!question.is_hidden && (
                        <form
                            style={{ borderTop: '2px solid var(--ink)', marginTop: 34 }}
                            onSubmit={(event) => {
                                event.preventDefault();
                                form.post(`/questions/${question.id}/answers`, { preserveScroll: true, onSuccess: () => form.reset() });
                            }}
                        >
                            <TextArea
                                id="body"
                                label={t('qs.answer')}
                                error={form.errors.body}
                                value={form.data.body}
                                onText={(value) => form.setData('body', value)}
                            />
                            <button className="btn" style={{ marginTop: 22 }} disabled={form.processing}>
                                {t('qs.sendAnswer')}
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </Screen>
    );
}
