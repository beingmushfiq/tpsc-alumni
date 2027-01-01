import { Link, router } from '@inertiajs/react';
import { type FormEvent, useState } from 'react';
import { useShared, useText } from '../lib/text';
import { Face } from '../parts/photo';
import { Screen } from '../parts/shell';

type Person = {
    id: number;
    name: string;
    year: number;
    photo: string | null;
    profession: string | null;
    city: string | null;
    phone: string | null;
    request: 'pending' | 'accepted' | 'declined' | null;
    self: boolean;
};
type Filters = { q?: string | null; year?: string | null; city?: string | null; profession?: string | null };
type Props = {
    filters: Filters;
    years: number[];
    cities: string[];
    professions: string[];
    people: Person[];
    prev: string | null;
    next: string | null;
};

export default function Members({ filters, years, cities, professions, people, prev, next }: Props) {
    const { t, num } = useText();
    const { site } = useShared();
    const [name, setName] = useState(filters.q ?? '');
    const find = (part: Filters) =>
        router.get(
            '/members',
            Object.fromEntries(Object.entries({ ...filters, q: name, ...part }).filter(([, value]) => value)) as Record<string, string>,
            { preserveState: true, preserveScroll: true, replace: true },
        );
    const search = (event: FormEvent) => {
        event.preventDefault();
        find({});
    };
    const groups = [...new Set(people.map((person) => person.year))];
    const lists: ['year' | 'city' | 'profession', string, (string | number)[]][] = [
        ['year', t('batch.short'), years],
        ['city', t('person.city'), cities],
        ['profession', t('person.profession'), professions],
    ];

    return (
        <Screen title={t('nav.members')}>
            <h1 className="x h">{t('members.heading')}</h1>
            <form className="sr" onSubmit={search} role="search">
                <label className="fd">
                    {t('person.name')}
                    <input
                        className="in"
                        type="search"
                        style={{ fontSize: 34 }}
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        onBlur={() => name !== (filters.q ?? '') && find({})}
                    />
                </label>
                {lists.map(([key, label, options]) => (
                    <label className="fd" key={key}>
                        {label}
                        <select className="in" value={filters[key] ?? ''} onChange={(event) => find({ [key]: event.target.value })}>
                            <option value="">{t('members.all')}</option>
                            {options.map((option) => (
                                <option key={option} value={option}>
                                    {key === 'year' ? num(option) : option}
                                </option>
                            ))}
                        </select>
                    </label>
                ))}
            </form>
            {groups.map((year) => (
                <section className="grp" key={year}>
                    <h2 className="x" style={{ fontSize: 104, lineHeight: 1 }}>
                        {site.modules.includes('batches') ? (
                            <Link href={`/batches/${year}`} style={{ textDecoration: 'none' }}>
                                {num(year)}
                            </Link>
                        ) : (
                            num(year)
                        )}
                    </h2>
                    <div>
                        {people
                            .filter((person) => person.year === year)
                            .map((person) => (
                                <div className="pr" key={person.id}>
                                    <span className="who">
                                        {people.some((other) => other.year === year && other.photo) && <Face photo={person.photo} />}
                                        <strong style={{ fontSize: 27, lineHeight: 1.3, fontWeight: 600 }}>{person.name}</strong>
                                    </span>
                                    <span style={{ fontSize: 19 }}>{[person.profession, person.city].filter(Boolean).join(', ')}</span>
                                    {person.self ? (
                                        <span className="mu">{t('members.you')}</span>
                                    ) : person.phone ? (
                                        <a href={`tel:${person.phone}`} style={{ fontSize: 21, fontWeight: 600 }}>
                                            {person.phone}
                                        </a>
                                    ) : person.request ? (
                                        <span className="mu">{t(person.request === 'declined' ? 'members.declined' : 'members.asked')}</span>
                                    ) : (
                                        <button
                                            type="button"
                                            className="sm"
                                            style={{ justifySelf: 'start' }}
                                            onClick={() => router.post(`/members/${person.id}/contact`, {}, { preserveScroll: true })}
                                        >
                                            {t('members.ask')}
                                        </button>
                                    )}
                                </div>
                            ))}
                    </div>
                </section>
            ))}
            <p role="status" style={{ fontSize: 24 }}>
                {people.length === 0 && t('members.none')}
            </p>
            <Pages prev={prev} next={next} />
        </Screen>
    );
}

export function Pages({ prev, next }: { prev: string | null; next: string | null }) {
    const { t } = useText();

    return (
        <div className="act" style={{ marginTop: 26 }}>
            {prev && (
                <Link href={prev} className="sm">
                    {t('list.prev')}
                </Link>
            )}
            {next && (
                <Link href={next} className="sm">
                    {t('list.next')}
                </Link>
            )}
        </div>
    );
}
