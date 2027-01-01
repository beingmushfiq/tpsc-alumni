import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useText } from '../lib/text';
import type { Version } from './types';

export function History({ docKey, waiting, onRestore }: { docKey: string; waiting: string[]; onRestore: (content: unknown) => void }) {
    const { t, date } = useText();
    const [versions, setVersions] = useState<Version[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [restored, setRestored] = useState<number | null>(null);

    useEffect(() => {
        let current = true;
        setVersions(null);
        setFailed(false);
        api<Version[]>('GET', `/cms/versions?key=${encodeURIComponent(docKey)}`)
            .then((list) => current && setVersions(list))
            .catch(() => current && setFailed(true));

        return () => {
            current = false;
        };
        // Publishing empties the waiting list and adds a version, so the list is read again.
    }, [docKey, waiting.length]);

    return (
        <>
            <h2 className="x" style={{ fontSize: 32 }}>
                {t('cms.history')}
            </h2>
            <p className="mu" style={{ marginTop: 6 }}>
                {failed ? t('cms.failed') : versions?.length === 0 ? t('cms.noHistory') : t('cms.historyNote')}
            </p>
            {versions?.map((version, at) => (
                <div className="rw" key={version.id}>
                    <span>
                        <strong style={{ fontWeight: 600 }}>{version.by ? date(version.at, true) : t('cms.firstVersion')}</strong>
                        <br />
                        <span className="mu">{version.by ? t('cms.publishedBy', { name: version.by }) : t('cms.startContent')}</span>
                    </span>
                    {restored === version.id ? (
                        <span role="status">{t('cms.restored')}</span>
                    ) : (
                        <button
                            type="button"
                            className="sm"
                            aria-label={t('cms.restoreThis', { n: at + 1 })}
                            onClick={() => {
                                onRestore(version.content);
                                setRestored(version.id);
                            }}
                        >
                            {t('cms.restore')}
                        </button>
                    )}
                </div>
            ))}
        </>
    );
}
