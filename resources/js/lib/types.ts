export type Locale = 'bn' | 'en';
export type Words = { bn: string; en: string };
export type FieldValue = Words | string | Record<string, unknown>[];
export type Section = { id: string; type: string; hidden: boolean; fields: Record<string, FieldValue> };
export type PageContent = { title: Words; menu: boolean; sections: Section[] };
export type Look = { logo: string; main: string; gold: string; black: string; font: string };
export type SiteInfo = { name: Words; association: Words; address: Words; phone: string; email: string; facebook: string };
export type MenuItem = { slug: string; title: Words };
export type Writing = { id: number; title: string; writer: string; year: number | null; start: string };
export type Picture = { id: number; width: number; height: number; caption: string | null; taken: number | null; year: number | null };
export type Page<T> = { total: number; prev: string | null; next: string | null; items: T[] };
export type Places = Record<string, Words>;
export type Live = {
    counts: Record<string, number>;
    open: boolean;
    date: string | null;
    closes: string | null;
    seats: number | null;
    limits: Record<string, number>;
    writings: Writing[];
    photos: Picture[];
};
export type Question = {
    id: string;
    kind: 'text' | 'one' | 'many' | 'yesno' | 'date';
    name: Words;
    options: { id: string; name: Words }[];
    required: boolean;
    hidden: boolean;
};
export type Shared = {
    locale: Locale;
    site: SiteInfo & { look: Look; words: Record<string, Words>; menu: MenuItem[]; modules: string[] };
    lastYear: number;
    notice: string | null;
    me: { name: string | null; approved: boolean; roles: string[]; counts: Record<string, number> } | null;
    errors: Record<string, string>;
    [key: string]: unknown;
};
