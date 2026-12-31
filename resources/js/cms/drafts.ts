import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../lib/api';
import type { Doc } from './types';

type Saved = { revision: number; waiting: string[] };
export type SaveState = 'saved' | 'saving' | 'failed';

/**
 * Holds every draft, and saves one shortly after its last change. Saves of the same document go one
 * after another, because each needs the revision number that the one before it returned.
 */
export function useDrafts(initial: Record<string, Doc>, firstWaiting: string[]) {
    const [docs, setDocs] = useState(initial);
    const [waiting, setWaiting] = useState(firstWaiting);
    const [state, setState] = useState<SaveState>('saved');
    const [problem, setProblem] = useState('');
    const latest = useRef(Object.fromEntries(Object.entries(initial).map(([key, doc]) => [key, doc.content])));
    const revisions = useRef(Object.fromEntries(Object.entries(initial).map(([key, doc]) => [key, doc.revision])));
    const dirty = useRef(new Set<string>());
    const running = useRef<Promise<boolean> | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

    const flush = useCallback(async (): Promise<boolean> => {
        clearTimeout(timer.current);

        if (running.current) {
            await running.current;
        }

        if (dirty.current.size === 0) {
            return true;
        }

        setState('saving');
        running.current = (async () => {
            for (const key of [...dirty.current]) {
                dirty.current.delete(key);

                try {
                    const saved = await api<Saved>('PUT', '/cms', { key, revision: revisions.current[key], content: latest.current[key] as object });
                    revisions.current[key] = saved.revision;
                    setWaiting(saved.waiting);
                } catch (error) {
                    dirty.current.add(key);
                    setProblem(error instanceof ApiError ? error.message : '');
                    setState('failed');

                    return false;
                }
            }

            setProblem('');
            setState(dirty.current.size ? 'saving' : 'saved');

            return true;
        })();
        const worked = await running.current;
        running.current = null;

        return worked && dirty.current.size > 0 ? flush() : worked;
    }, []);

    const change = useCallback(
        (key: string, content: unknown) => {
            latest.current[key] = content;
            dirty.current.add(key);
            setDocs((now) => ({ ...now, [key]: { ...now[key], content } }));
            setState('saving');
            clearTimeout(timer.current);
            timer.current = setTimeout(() => void flush(), 900);
        },
        [flush],
    );

    const add = useCallback((key: string, content: unknown, saved: Saved) => {
        latest.current[key] = content;
        revisions.current[key] = saved.revision;
        setDocs((now) => ({ ...now, [key]: { content, revision: saved.revision, changed: true } }));
        setWaiting(saved.waiting);
    }, []);

    const remove = useCallback(async (key: string) => {
        const saved = await api<Saved>('DELETE', '/cms/pages', { key, revision: revisions.current[key] });
        dirty.current.delete(key);
        setDocs((now) => Object.fromEntries(Object.entries(now).filter(([name]) => name !== key)));
        setWaiting(saved.waiting);
    }, []);

    useEffect(() => {
        const warn = (event: BeforeUnloadEvent) => {
            if (dirty.current.size > 0) {
                event.preventDefault();
            }
        };
        window.addEventListener('beforeunload', warn);

        return () => window.removeEventListener('beforeunload', warn);
    }, []);

    return { docs, waiting, state, problem, setProblem, change, add, remove, flush };
}
export type Drafts = ReturnType<typeof useDrafts>;
