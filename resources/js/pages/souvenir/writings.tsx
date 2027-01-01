import { router } from '@inertiajs/react';
import { useState } from 'react';
import { useText } from '../../lib/text';
import type { Writing } from '../../lib/types';
import { Screen } from '../../parts/shell';
import { WritingList } from '../../parts/writing-list';
import { Pages } from '../members';

type Filters = { q?: string | null; year?: string | null };
type Props = { filters: Filters; years: number[]; posts: Writing[]; prev: string | null; next: string | null };

export default function Writings({ filters, years, posts, prev, next }: Props) {
    const { t, num } = useText();
    const [q, setQ] = useState(filters.q ?? '');
    const find = (part: Filters) =>
        router.get(
            '/souvenir/writings',
            Object.fromEntries(Object.entries({ ...filters, q, ...part }).filter(([, value]) => value)) as Record<string, string>,
            { preserveState: true, preserveScroll: true, replace: true },
        );

    return (
        <Screen title={t('rv.writing')}>
            <h1 className="x h">{t('sv.all')}</h1>
            <form
                className="sr"
                role="search"
                style={{ gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)' }}
                onSubmit={(event) => {
                    event.preventDefault();
                    find({});
                }}
            >
                <label className="fd">
                    {t('sv.search')}
                    <input
                        className="in"
                        type="search"
                        value={q}
                        onChange={(event) => setQ(event.target.value)}
                        onBlur={() => q !== (filters.q ?? '') && find({})}
                    />
                </label>
                <label className="fd">
                    {t('batch.short')}
                    <select className="in" value={filters.year ?? ''} onChange={(event) => find({ year: event.target.value })}>
                        <option value="">{t('members.all')}</option>
                        {years.map((year) => (
                            <option key={year} value={year}>
                                {num(year)}
                            </option>
                        ))}
                    </select>
                </label>
            </form>
            <WritingList items={posts} />
            <p role="status" style={{ fontSize: 24 }}>
                {posts.length === 0 && t(filters.q || filters.year ? 'sv.noneFound' : 'sv.none')}
            </p>
            <Pages prev={prev} next={next} />
        </Screen>
    );
}
