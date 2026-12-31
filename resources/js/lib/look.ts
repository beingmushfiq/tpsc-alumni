import type { CSSProperties } from 'react';
import type { Look } from './types';

/** The tested fonts. All are served by the site itself, so nothing is fetched from another company. */
export const FACES: Record<string, string> = {
    anek: "'Anek Bangla Variable', sans-serif",
    'noto-sans': "'Noto Sans Bengali Variable', sans-serif",
    hind: "'Hind Siliguri', sans-serif",
    'noto-serif': "'Noto Serif Bengali Variable', serif",
};

const light = (hex: string) =>
    [1, 3, 5]
        .map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
        .map((part) => (part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
        .reduce((sum, part, index) => sum + part * [0.2126, 0.7152, 0.0722][index], 0);

/** WCAG contrast between two colours, from 1 to 21. */
export function contrast(first: string, second: string) {
    const [a, b] = [light(first), light(second)];

    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const readable = (ground: string, black: string) => (contrast(ground, '#ffffff') >= contrast(ground, black) ? '#ffffff' : black);

export function lookStyle(look: Look) {
    return {
        '--main': look.main,
        '--on-main': readable(look.main, look.black),
        '--gold': look.gold,
        '--on-gold': readable(look.gold, look.black),
        '--black': look.black,
        fontFamily: FACES[look.font] ?? FACES.anek,
    } as CSSProperties;
}
