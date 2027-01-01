import { useId, useState } from 'react';
import { useShared, useText } from '../lib/text';

const FIRST = 1947;
const BANGLA = '০১২৩৪৫৬৭৮৯';
const plain = (text: string) => text.replace(/[০-৯]/g, (digit) => String(BANGLA.indexOf(digit))).replace(/\D/g, '');

/** The first year written in a text, in Bangla or English digits, or 0. */
export const yearIn = (text: string) => Number(plain(text).slice(0, 4));

/** Type a batch year in Bangla or English digits, or open the list. A slider beside it can move the same year. */
export function YearPicker({
    year,
    onChange,
    label,
    disabled,
}: {
    year: number;
    onChange: (year: number) => void;
    label: string;
    disabled?: boolean;
}) {
    const { t, num } = useText();
    const { lastYear } = useShared();
    const id = useId();
    const [typed, setTyped] = useState<string | null>(null);
    const valid = (value: number) => value >= FIRST && value <= lastYear;
    const wrong = typed?.length === 4 && !valid(Number(typed));

    const type = (text: string) => {
        const digits = plain(text).slice(0, 4);
        setTyped(digits);

        if (digits.length === 4 && valid(Number(digits))) {
            onChange(Number(digits));
        }
    };
    const finish = () => {
        // People often write only "98" for 1998.
        if (typed?.length === 2) {
            const whole = [1900, 2000].map((century) => century + Number(typed)).find(valid);

            if (whole) {
                onChange(whole);
            }
        }

        setTyped(null);
    };

    return (
        <div className="yp">
            <label htmlFor={id}>{label}</label>
            <div>
                <input
                    id={id}
                    className="x"
                    inputMode="numeric"
                    autoComplete="off"
                    disabled={disabled}
                    value={typed === null ? num(year) : num(typed)}
                    aria-invalid={wrong}
                    aria-describedby={`${id}-range`}
                    onFocus={(event) => event.target.select()}
                    onChange={(event) => type(event.target.value)}
                    onBlur={finish}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                            event.preventDefault();
                            finish();
                        } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                            event.preventDefault();
                            const next = year + (event.key === 'ArrowUp' ? 1 : -1);
                            setTyped(null);

                            if (valid(next)) {
                                onChange(next);
                            }
                        }
                    }}
                />
                <span className="yp-list">
                    <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                        <path d="M5 9l7 7 7-7" />
                    </svg>
                    <select
                        aria-label={t('batch.pick')}
                        disabled={disabled}
                        value={year}
                        onChange={(event) => {
                            setTyped(null);
                            onChange(Number(event.target.value));
                        }}
                    >
                        {Array.from({ length: lastYear - FIRST + 1 }, (_, at) => lastYear - at).map((option) => (
                            <option key={option} value={option}>
                                {num(option)}
                            </option>
                        ))}
                    </select>
                </span>
            </div>
            <p id={`${id}-range`} className={wrong ? 'yp-wrong' : 'sr-only'} role={wrong ? 'alert' : undefined}>
                {t('batch.range', { from: FIRST, to: lastYear })}
            </p>
        </div>
    );
}
