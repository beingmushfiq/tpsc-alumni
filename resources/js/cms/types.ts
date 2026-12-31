import type { Live, Look, PageContent, Question, SiteInfo, Words } from '../lib/types';

export type Field = {
    kind: 'text' | 'long' | 'image' | 'link' | 'choice' | 'list';
    name: Words;
    options?: Record<string, Words>;
    fields?: Record<string, Field>;
};
export type ModuleSetting = { on: boolean; who: 'everyone' | 'members' | 'batch' | 'admins'; year: number | null };
export type Messages = { sms: Record<string, Words>; screen: Record<string, Words>; ticket: { top: Words; bottom: Words } };
export type Contents = {
    site: SiteInfo;
    look: Look;
    form: { questions: Question[] };
    messages: Messages;
    modules: Record<string, ModuleSetting>;
    [page: `page:${string}`]: PageContent;
};
export type Doc = { content: unknown; revision: number; changed: boolean };
export type Catalogue = {
    sections: Record<string, { name: Words; fields: Record<string, Field> }>;
    fonts: Record<string, string>;
    sms: Record<string, { name: Words; words: Words; tokens: string[]; needs: string[] }>;
    tokens: Record<string, Words>;
    modules: Record<string, { name: Words; about: Words; ready: boolean; widest: 'everyone' | 'members' }>;
    screen: Record<string, Words>;
    fixedPages: string[];
    builtIn: string[];
};
export type CmsProps = { documents: Record<string, Doc>; waiting: string[]; catalogue: Catalogue; live: Live };
export type Version = { id: number; at: string; by: string | null; content: unknown };
