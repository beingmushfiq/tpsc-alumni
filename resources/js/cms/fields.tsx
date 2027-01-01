import { useId, useState } from 'react';
import { api, ApiError } from '../lib/api';
import { useText } from '../lib/text';
import type { Words } from '../lib/types';
import type { Field } from './types';

export const NO_WORDS: Words = { bn: '', en: '' };

const Arrow = ({ up = false }: { up?: boolean }) => (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        <path d={up ? 'M12 20V5M5 12l7-7 7 7' : 'M12 4v15M5 12l7 7 7-7'} />
    </svg>
);

export function Movers({ name, at, count, onMove }: { name: string; at: number; count: number; onMove: (to: number) => void }) {
    const { t } = useText();

    return (
        <>
            <button type="button" className="ic" aria-label={t('cms.up', { name })} disabled={at === 0} onClick={() => onMove(at - 1)}>
                <Arrow up />
            </button>
            <button type="button" className="ic" aria-label={t('cms.down', { name })} disabled={at === count - 1} onClick={() => onMove(at + 1)}>
                <Arrow />
            </button>
        </>
    );
}

export function move<T>(list: T[], from: number, to: number) {
    const next = [...list];
    next.splice(to, 0, ...next.splice(from, 1));

    return next;
}

export function WordsField({
    name,
    value = NO_WORDS,
    long = false,
    onChange,
}: {
    name: string;
    value?: Words;
    long?: boolean;
    onChange: (value: Words) => void;
}) {
    const { t } = useText();

    return (
        <>
            {(['bn', 'en'] as const).map((side) => {
                const shared = {
                    className: 'in',
                    lang: side,
                    value: value[side],
                    placeholder: side === 'en' ? t('cms.enEmpty') : undefined,
                    onChange: (event: { target: { value: string } }) => onChange({ ...value, [side]: event.target.value }),
                };

                return (
                    <label className="fd" key={side}>
                        {name}, {side === 'bn' ? 'বাংলা' : 'English'}
                        {long ? <textarea maxLength={6000} {...shared} /> : <input maxLength={300} {...shared} />}
                    </label>
                );
            })}
        </>
    );
}

export function ImageField({ name, value, onChange }: { name: string; value: string; onChange: (value: string) => void }) {
    const { t } = useText();
    const id = useId();
    const [state, setState] = useState('');
    const pick = async (file?: File) => {
        if (!file) {
            return;
        }

        setState(t('cms.uploading'));
        const form = new FormData();
        form.append('image', file);

        try {
            onChange((await api<{ path: string }>('POST', '/cms/images', form)).path);
            setState('');
        } catch (error) {
            setState((error instanceof ApiError && error.message) || t('cms.uploadFailed'));
        }
    };

    return (
        <div className="fd">
            {name}
            {value && <img src={value} alt="" style={{ maxHeight: 150, maxWidth: '100%', margin: '10px 0', objectFit: 'contain' }} />}
            <div className="act" style={{ marginTop: 8 }}>
                <input
                    id={id}
                    type="file"
                    className="sr-only"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => void pick(event.target.files?.[0])}
                />
                <label htmlFor={id} className="sm" style={{ cursor: 'pointer' }}>
                    {value ? t('cms.otherImage') : t('cms.addImage')}
                </label>
                {value && (
                    <button type="button" className="sm r" onClick={() => onChange('')}>
                        {t('cms.remove')}
                    </button>
                )}
            </div>
            <p role="status">{state}</p>
        </div>
    );
}

const emptyOf = (field: Field): unknown =>
    field.kind === 'list'
        ? []
        : field.kind === 'choice'
          ? Object.keys(field.options ?? {})[0]
          : ['image', 'link'].includes(field.kind)
            ? ''
            : NO_WORDS;

export const emptyFields = (fields: Record<string, Field>) =>
    Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, emptyOf(field)]));

/** Draws the right input for every field of a section, including lists of smaller rows. */
export function Fields({
    fields,
    values,
    links,
    onChange,
}: {
    fields: Record<string, Field>;
    values: Record<string, unknown>;
    links: { href: string; name: string }[];
    onChange: (values: Record<string, unknown>) => void;
}) {
    const { t, say } = useText();
    const listId = useId();

    return Object.entries(fields).map(([key, field]) => {
        const put = (value: unknown) => onChange({ ...values, [key]: value });
        const name = say(field.name);

        if (field.kind === 'text' || field.kind === 'long') {
            return <WordsField key={key} name={name} long={field.kind === 'long'} value={values[key] as Words} onChange={put} />;
        }

        if (field.kind === 'image') {
            return <ImageField key={key} name={name} value={(values[key] as string) ?? ''} onChange={put} />;
        }

        if (field.kind === 'link') {
            return (
                <label className="fd" key={key}>
                    {name}
                    <input
                        className="in"
                        list={listId}
                        placeholder="/reunion"
                        value={(values[key] as string) ?? ''}
                        onChange={(event) => put(event.target.value)}
                    />
                    <datalist id={listId}>
                        {links.map((link) => (
                            <option key={link.href} value={link.href}>
                                {link.name}
                            </option>
                        ))}
                    </datalist>
                </label>
            );
        }

        if (field.kind === 'choice') {
            return (
                <label className="fd" key={key}>
                    {name}
                    <select className="in" value={values[key] as string} onChange={(event) => put(event.target.value)}>
                        {Object.entries(field.options ?? {}).map(([option, words]) => (
                            <option key={option} value={option}>
                                {say(words)}
                            </option>
                        ))}
                    </select>
                </label>
            );
        }

        const rows = (values[key] as Record<string, unknown>[]) ?? [];

        return (
            <fieldset key={key} style={{ marginTop: 34 }}>
                <legend className="x" style={{ fontSize: 26 }}>
                    {name}
                </legend>
                {rows.map((row, at) => {
                    const label = say(row.title as Words) || t('cms.row', { n: at + 1 });

                    return (
                        <details className="rowed" key={at} open={rows.length === 1 || !say(row.title as Words)}>
                            <summary>{label}</summary>
                            <div className="act">
                                <Movers name={label} at={at} count={rows.length} onMove={(to) => put(move(rows, at, to))} />
                                <button type="button" className="sm r" onClick={() => put(rows.filter((_, place) => place !== at))}>
                                    {t('cms.remove')}
                                </button>
                            </div>
                            <Fields
                                fields={field.fields ?? {}}
                                values={row}
                                links={links}
                                onChange={(next) => put(rows.map((old, place) => (place === at ? next : old)))}
                            />
                        </details>
                    );
                })}
                <button
                    type="button"
                    className="sm"
                    style={{ marginTop: 16 }}
                    onClick={() =>
                        put(
                            key === 'items' && 'date' in (field.fields ?? {})
                                ? [emptyFields(field.fields ?? {}), ...rows]
                                : [...rows, emptyFields(field.fields ?? {})],
                        )
                    }
                >
                    {t('cms.addRow')}
                </button>
            </fieldset>
        );
    });
}

/** How many texts have Bangla but no English yet. */
export function missingEnglish(value: unknown): number {
    if (Array.isArray(value)) {
        return value.reduce((sum: number, item) => sum + missingEnglish(item), 0);
    }

    if (value && typeof value === 'object') {
        const words = value as Partial<Words>;

        return typeof words.bn === 'string' && typeof words.en === 'string'
            ? Number(words.bn !== '' && words.en === '')
            : Object.values(value).reduce((sum: number, item) => sum + missingEnglish(item), 0);
    }

    return 0;
}
