import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { useText } from '../../lib/text';
import type { Places } from '../../lib/types';
import { Choice } from '../../parts/place';
import { Screen } from '../../parts/shell';
import { Pages } from '../members';

export type Job = {
    id: number;
    title: string;
    company: string;
    city: string;
    field: string;
    type: 'full_time' | 'part_time' | 'internship' | 'contract' | 'remote';
    deadline: string;
    state: 'open' | 'closed' | 'removed';
};
type Filters = { show?: string; q?: string | null; field?: string | null; city?: string | null; type?: string | null };
type Props = {
    fields: Places;
    places: Places;
    filters: Filters;
    jobs: (Job & { fresh: boolean })[];
    alert: { field: string | null; city: string | null } | null;
    reported: number | null;
    prev: string | null;
    next: string | null;
};

function Alert({ fields, places, alert }: Pick<Props, 'fields' | 'places' | 'alert'>) {
    const { t } = useText();
    const [field, setField] = useState(alert?.field ?? '');
    const [city, setCity] = useState(alert?.city ?? '');
    const save = (on: boolean) => router.post('/jobs/alert', { on, field: field || null, city: city || null }, { preserveScroll: true });

    return (
        <section className="part" style={{ borderTop: '2px solid var(--ink)', paddingTop: 20 }}>
            <h2 className="x h2">{t('ja.heading')}</h2>
            <p style={{ marginTop: 8 }}>{t('ja.note')}</p>
            <div className="fields" style={{ maxWidth: 760 }}>
                <label className="fd">
                    {t('jb.field')}
                    <Choice options={fields} empty={t('members.all')} value={field} onChange={setField} />
                </label>
                <label className="fd">
                    {t('jb.place')}
                    <Choice options={places} empty={t('members.all')} value={city} onChange={setCity} />
                </label>
            </div>
            <div className="act" style={{ marginTop: 22 }}>
                <button type="button" className="sm k" onClick={() => save(true)}>
                    {t(alert ? 'form.save' : 'ja.on')}
                </button>
                {alert && (
                    <button type="button" className="sm r" onClick={() => save(false)}>
                        {t('ja.off')}
                    </button>
                )}
            </div>
        </section>
    );
}

export default function Jobs({ fields, places, filters, jobs, alert, reported, prev, next }: Props) {
    const { t, say, date, num } = useText();
    const [q, setQ] = useState(filters.q ?? '');
    const find = (part: Filters) =>
        router.get('/jobs', Object.fromEntries(Object.entries({ ...filters, q, ...part }).filter(([, value]) => value)) as Record<string, string>, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    const tabs: [string, string][] = [
        ['', t('jb.all')],
        ['saved', t('jb.saved')],
        ['mine', t('jb.mine')],
        ...(reported === null ? [] : [['reported', `${t('jb.reported')}${reported ? ` ${num(reported)}` : ''}`] as [string, string]]),
    ];

    return (
        <Screen title={t('nav.jobs')}>
            <div className="act" style={{ justifyContent: 'space-between' }}>
                <h1 className="x h">{t('jb.heading')}</h1>
                <Link href="/jobs/new" className="btn">
                    {t('jb.post')}
                </Link>
            </div>
            <nav className="act" style={{ marginTop: 30 }}>
                {tabs.map(([key, label]) => (
                    <Link
                        key={key}
                        href={key ? `/jobs?show=${key}` : '/jobs'}
                        className={(filters.show ?? '') === key ? 'sm k' : 'sm'}
                        aria-current={(filters.show ?? '') === key ? 'page' : undefined}
                    >
                        {label}
                    </Link>
                ))}
            </nav>
            <form
                className="sr"
                role="search"
                style={{ marginBottom: 0 }}
                onSubmit={(event) => {
                    event.preventDefault();
                    find({});
                }}
            >
                <label className="fd">
                    {t('jb.search')}
                    <input
                        className="in"
                        type="search"
                        value={q}
                        onChange={(event) => setQ(event.target.value)}
                        onBlur={() => q !== (filters.q ?? '') && find({})}
                    />
                </label>
                <label className="fd">
                    {t('jb.field')}
                    <Choice options={fields} empty={t('members.all')} value={filters.field ?? ''} onChange={(field) => find({ field })} />
                </label>
                <label className="fd">
                    {t('jb.place')}
                    <Choice options={places} empty={t('members.all')} value={filters.city ?? ''} onChange={(city) => find({ city })} />
                </label>
                <label className="fd">
                    {t('jb.type')}
                    <select className="in" value={filters.type ?? ''} onChange={(event) => find({ type: event.target.value })}>
                        <option value="">{t('members.all')}</option>
                        {(['full_time', 'part_time', 'internship', 'contract', 'remote'] as const).map((type) => (
                            <option key={type} value={type}>
                                {t(`jt.${type}`)}
                            </option>
                        ))}
                    </select>
                </label>
            </form>
            <ul className="wl">
                {jobs.map((job) => (
                    <li key={job.id}>
                        <Link href={`/jobs/${job.id}`} className="no">
                            <span>
                                <strong className="x">
                                    {job.title}
                                    {job.fresh && <span className="wait">{t('jb.new')}</span>}
                                </strong>
                                <span style={{ fontSize: 20, fontWeight: 600 }}>{job.company}</span>
                            </span>
                            <p>
                                {say(places[job.city])}, {t(`jt.${job.type}`)}
                                <br />
                                {job.state === 'open'
                                    ? t('jb.until', { date: date(job.deadline) })
                                    : t(job.state === 'removed' ? 'jb.removed' : 'jb.closed')}
                            </p>
                        </Link>
                    </li>
                ))}
            </ul>
            <p role="status" style={{ fontSize: 24 }}>
                {jobs.length === 0 && t('jb.none')}
            </p>
            <Pages prev={prev} next={next} />
            {!filters.show && <Alert key={JSON.stringify(alert)} fields={fields} places={places} alert={alert} />}
        </Screen>
    );
}
