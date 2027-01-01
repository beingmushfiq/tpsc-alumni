import type { InputHTMLAttributes, ReactNode } from 'react';
import { useText } from '../lib/text';
import { Problem } from './steps';

type Tied = { id: string; 'aria-invalid': boolean; 'aria-describedby': string };

/** A label, its input and what is wrong with it, tied together for screen readers. */
export function Field({
    id,
    label,
    error,
    optional,
    note,
    children,
}: {
    id: string;
    label: string;
    error?: string;
    optional?: boolean;
    note?: string;
    children: (tied: Tied) => ReactNode;
}) {
    const { t } = useText();

    return (
        <div>
            <label className="fd" htmlFor={id}>
                {label} {optional && <span className="mu">{t('form.optional')}</span>}
            </label>
            {children({ id, 'aria-invalid': !!error, 'aria-describedby': `${id}-problem` })}
            {note && (
                <p className="mu" style={{ marginTop: 8 }}>
                    {note}
                </p>
            )}
            <Problem id={`${id}-problem`} text={error} />
        </div>
    );
}

export function TextField({
    id,
    label,
    error,
    optional,
    note,
    value,
    onText,
    ...rest
}: {
    id: string;
    label: string;
    error?: string;
    optional?: boolean;
    note?: string;
    value: string;
    onText: (value: string) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'value'>) {
    return (
        <Field {...{ id, label, error, optional, note }}>
            {(tied) => <input className="in" value={value} onChange={(event) => onText(event.target.value)} {...rest} {...tied} />}
        </Field>
    );
}
