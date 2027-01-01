import { useText } from '../lib/text';
import { Field } from './field';

/** A box for longer writing. */
export function TextArea({
    id,
    label,
    value,
    onText,
    error,
    optional,
    note,
    max = 5000,
    height = 130,
}: {
    id: string;
    label: string;
    value: string;
    onText: (value: string) => void;
    error?: string;
    optional?: boolean;
    note?: string;
    max?: number;
    height?: number;
}) {
    return (
        <Field {...{ id, label, error, optional, note }}>
            {(tied) => (
                <textarea
                    className="in"
                    style={{ minHeight: height }}
                    maxLength={max}
                    value={value}
                    onChange={(event) => onText(event.target.value)}
                    {...tied}
                />
            )}
        </Field>
    );
}

/** The large day and month that stand beside everything with a date. */
export function DayMark({ at }: { at: string }) {
    const { locale, num } = useText();
    const part = (options: Intl.DateTimeFormatOptions, tag = locale === 'bn' ? 'bn-BD' : 'en-GB') =>
        new Intl.DateTimeFormat(tag, { timeZone: 'Asia/Dhaka', ...options }).format(new Date(at));

    return (
        <p className="day">
            <b className="x">{num(part({ day: 'numeric' }, 'en-GB'))}</b>
            <span>{part({ month: 'long' })}</span>
        </p>
    );
}
