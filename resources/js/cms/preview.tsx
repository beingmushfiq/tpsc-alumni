import { usePage } from '@inertiajs/react';
import { createContext, type ReactNode, useContext } from 'react';
import type { Locale, Shared } from '../lib/types';
import type { Contents } from './types';

/** Lets the CMS show pages with unpublished texts and in either language. */
export const PreviewContext = createContext<Partial<Shared> | null>(null);

export function PreviewAs({ contents, locale, children }: { contents: Contents; locale: Locale; children: ReactNode }) {
    const { site } = usePage<Shared>().props;

    return (
        <PreviewContext.Provider
            value={{ locale, me: null, site: { ...site, ...contents.site, look: contents.look, words: contents.messages.screen } }}
        >
            {children}
        </PreviewContext.Provider>
    );
}

export const usePreview = () => useContext(PreviewContext);
