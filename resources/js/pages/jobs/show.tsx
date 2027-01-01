import { Link, router, useForm } from '@inertiajs/react';
import { Fragment, useState } from 'react';
import { useText } from '../../lib/text';
import type { Places } from '../../lib/types';
import { TextField } from '../../parts/field';
import { Screen } from '../../parts/shell';
import type { Job } from './index';

type Props = {
    fields: Places;
    places: Places;
    job: Job & { description: string; how_to_apply: string; poster: string; year: number };
    own: boolean;
    saved: boolean;
    reports: { id: number; reason: string }[];
};

/** Turns web and email addresses in plain text into links. Everything else stays text. */
function Linked({ text }: { text: string }) {
    return text.split(/(https?:\/\/[^\s<>"]+[^\s<>".,;:!?)।]|[\w.+-]+@[\w-]+(?:\.[\w-]+)+)/).map((part, at) =>
        at % 2 === 0 ? (
            <Fragment key={at}>{part}</Fragment>
        ) : (
            <a key={at} href={part.startsWith('http') ? part : `mailto:${part}`} target="_blank" rel="noreferrer nofollow">
                {part}
            </a>
        ),
    );
}

export default function Show({ fields, places, job, own, saved, reports }: Props) {
    const { t, say, date, num } = useText();
    const [reporting, setReporting] = useState(false);
    const report = useForm({ reason: '' });
    const review = (decision: 'remove' | 'keep') => router.post(`/jobs/${job.id}/review`, { decision });

    return (
        <Screen title={job.title}>
            {reports.length > 0 && (
                <section style={{ borderTop: '2px solid var(--alert)', paddingTop: 16, marginBottom: 50 }}>
                    <h2 className="x h2">{t('jb.reported')}</h2>
                    {reports.map((item) => (
                        <p key={item.id} style={{ marginTop: 8 }}>
                            {item.reason}
                        </p>
                    ))}
                    <div className="act" style={{ marginTop: 16 }}>
                        <button type="button" className="sm k" onClick={() => review('remove')}>
                            {t('jb.remove')}
                        </button>
                        <button type="button" className="sm" onClick={() => review('keep')}>
                            {t('jb.fine')}
                        </button>
                    </div>
                </section>
            )}
            <div className="art">
                <header>
                    <h1 className="x">{job.title}</h1>
                    <p style={{ fontSize: 26, fontWeight: 600, marginTop: 14 }}>{job.company}</p>
                    <p style={{ fontSize: 20, marginTop: 6 }}>{[say(places[job.city]), t(`jt.${job.type}`), say(fields[job.field])].join(', ')}</p>
                    <p style={{ fontSize: 20, marginTop: 6, color: 'var(--alert)', fontWeight: 600 }}>
                        {job.state === 'open' ? t('jb.until', { date: date(job.deadline) }) : t(job.state === 'removed' ? 'jb.removed' : 'jb.closed')}
                    </p>
                    <p style={{ marginTop: 20 }}>{t('jb.by', { name: job.poster, year: num(job.year) })}</p>
                    <div className="act" style={{ marginTop: 24 }}>
                        {own ? (
                            job.state !== 'removed' && (
                                <>
                                    <Link href={`/jobs/${job.id}/edit`} className="sm">
                                        {t('jb.edit')}
                                    </Link>
                                    {job.state === 'open' && (
                                        <button type="button" className="sm r" onClick={() => router.post(`/jobs/${job.id}/close`)}>
                                            {t('jb.close')}
                                        </button>
                                    )}
                                </>
                            )
                        ) : (
                            <>
                                <button
                                    type="button"
                                    className={saved ? 'sm' : 'sm k'}
                                    onClick={() => router.post(`/jobs/${job.id}/keep`, { keep: !saved }, { preserveScroll: true })}
                                >
                                    {t(saved ? 'jb.unkeep' : 'jb.keep')}
                                </button>
                                {!reporting && (
                                    <button type="button" className="sm r" onClick={() => setReporting(true)}>
                                        {t('jb.report')}
                                    </button>
                                )}
                            </>
                        )}
                    </div>
                    {reporting && (
                        <form
                            onSubmit={(event) => {
                                event.preventDefault();
                                report.post(`/jobs/${job.id}/report`, { preserveScroll: true, onSuccess: () => setReporting(false) });
                            }}
                        >
                            <TextField
                                id="reason"
                                label={t('jb.why')}
                                autoFocus
                                maxLength={500}
                                error={report.errors.reason}
                                value={report.data.reason}
                                onText={(value) => report.setData('reason', value)}
                            />
                            <div className="act" style={{ marginTop: 16 }}>
                                <button className="sm k" disabled={report.processing}>
                                    {t('jb.report')}
                                </button>
                                <button type="button" className="sm l" onClick={() => setReporting(false)}>
                                    {t('form.cancel')}
                                </button>
                            </div>
                        </form>
                    )}
                </header>
                <div>
                    <p className="text">{job.description}</p>
                    <h2 className="x h2" style={{ margin: '50px 0 12px' }}>
                        {t('jb.apply')}
                    </h2>
                    <p className="text">
                        <Linked text={job.how_to_apply} />
                    </p>
                    <p style={{ marginTop: 30, fontWeight: 600 }}>{t('jb.warning')}</p>
                </div>
            </div>
        </Screen>
    );
}
