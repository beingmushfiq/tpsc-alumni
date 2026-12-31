export type Locale = 'bn' | 'en';
export type Words = { bn: string; en: string };
export type FieldValue = Words | string | Record<string, unknown>[];
export type Section = { id: string; type: string; hidden: boolean; fields: Record<string, FieldValue> };
export type PageContent = { title: Words; menu: boolean; sections: Section[] };
export type Look = { logo: string; main: string; gold: string; black: string; font: string };
export type SiteInfo = { name: Words; association: Words; address: Words; phone: string; email: string; facebook: string };
export type MenuItem = { slug: string; title: Words };
export type Live = {
    counts: Record<string, number>;
    open: boolean;
    date: string | null;
    closes: string | null;
    seats: number | null;
    limits: Record<string, number>;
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
    me: { name: string | null; approved: boolean; roles: string[]; waiting: number } | null;
    errors: Record<string, string>;
    [key: string]: unknown;
};
