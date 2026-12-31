import { usePage } from '@inertiajs/react';
import screens from '../../../lang/screens.json';
import { usePreview } from '../cms/preview';
import type { Locale, Shared, Words } from './types';

export type TextId = keyof typeof screens;
const BANGLA = '০১২৩৪৫৬৭৮৯';

/** Digits in the reader's script, without separators: years, codes, counts of steps. */
export const digits = (value: string | number, locale: Locale) =>
    locale === 'bn' ? String(value).replace(/\d/g, (digit) => BANGLA[Number(digit)]) : String(value);

/** Amounts, grouped the way Bangladesh writes them: 1,50,000. */
export const amount = (value: number, locale: Locale) => digits(value.toLocaleString('en-IN'), locale);

/** English falls back to Bangla, because a page may be published with Bangla alone. */
export const say = (words: Words | undefined, locale: Locale) => (words ? (locale === 'en' && words.en ? words.en : words.bn) : '');

const PARTS: [number, string][] = [
    [4, 'রাত'],
    [6, 'ভোর'],
    [12, 'সকাল'],
    [15, 'দুপুর'],
    [18, 'বিকেল'],
    [20, 'সন্ধ্যা'],
    [24, 'রাত'],
];

/** The time in Bangladesh, in Bangla with the part of the day that people say aloud. */
function clock(moment: Date, locale: Locale) {
    const [hour, minute] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', hour: '2-digit', minute: '2-digit' }).format(moment).split(':');
    const time = `${Number(hour) % 12 || 12}:${minute}`;

    return locale === 'bn'
        ? `${PARTS.find(([end]) => Number(hour) < end)?.[1]} ${digits(time, locale)}`
        : `${time} ${Number(hour) < 12 ? 'AM' : 'PM'}`;
}

export function useShared() {
    const preview = usePreview();
    const { props } = usePage<Shared>();

    return preview ? { ...props, ...preview } : props;
}

export function useText() {
    const { locale, site } = useShared();

    return {
        locale,
        say: (words: Words | undefined) => say(words, locale),
        num: (value: string | number) => digits(value, locale),
        money: (value: number) => `৳${amount(value, locale)}`,
        date: (value: string, time = false) => {
            const moment = new Date(value.length === 10 ? `${value}T12:00:00+06:00` : value);
            const day = new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', {
                timeZone: 'Asia/Dhaka',
                day: 'numeric',
                month: 'long',
                ...(time ? {} : { year: 'numeric' }),
            }).format(moment);

            return time ? `${day}, ${clock(moment, locale)}` : day;
        },
        t: (id: TextId, values: Record<string, string | number> = {}) => {
            const own = site.words[id];
            const text = say(
                own?.bn || own?.en ? { bn: own.bn || screens[id].bn, en: own.en || (own.bn ? own.bn : screens[id].en) } : screens[id],
                locale,
            );

            return Object.entries(values).reduce((line, [name, value]) => line.replaceAll(`:${name}`, digits(value, locale)), text);
        },
    };
}
export type Text = ReturnType<typeof useText>;
