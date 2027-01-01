import { useState } from 'react';
import { useText } from '../lib/text';

/** Sends the link of one batch. Phones open their own share sheet; elsewhere the choices are listed. */
export function Share({ year }: { year: number }) {
    const { t } = useText();
    const [open, setOpen] = useState(false);
    const [copied, setCopied] = useState(false);
    const link = () => `${location.origin}/?batch=${year}`;
    const text = t('share.text', { year });

    const share = async () => {
        if (!navigator.share) {
            setOpen(!open);

            return;
        }

        try {
            await navigator.share({ text, url: link() });
        } catch (error) {
            // Closing the sheet is not a problem. Anything else falls back to the list.
            if ((error as Error).name !== 'AbortError') {
                setOpen(true);
            }
        }
    };
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(link());
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        } catch {
            prompt(t('share.copy'), link());
        }
    };

    return (
        <div className="share">
            <button type="button" className="sm" aria-expanded={open} onClick={share}>
                {t('share.call')}
            </button>
            {open && (
                <>
                    <a className="sm" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${text} ${link()}`)}`}>
                        WhatsApp
                    </a>
                    <a
                        className="sm"
                        target="_blank"
                        rel="noreferrer"
                        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link())}`}
                    >
                        Facebook
                    </a>
                    <button type="button" className="sm" onClick={copy}>
                        {t('share.copy')}
                    </button>
                </>
            )}
            <span role="status">{copied && t('share.copied')}</span>
        </div>
    );
}
