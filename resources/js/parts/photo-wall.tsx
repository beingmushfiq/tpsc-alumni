import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { useText } from '../lib/text';
import type { Picture } from '../lib/types';

const about = (photo: Picture, num: (value: number) => string) => [photo.caption, photo.taken && num(photo.taken)].filter(Boolean).join(', ');

/** Photos in rows that keep each one's own shape. Tapping one opens it large. */
export function PhotoWall({ photos }: { photos: Picture[] }) {
    const { t, num } = useText();
    const [at, setAt] = useState<number | null>(null);

    return (
        <>
            <div className="pw">
                {photos.map((photo, place) => {
                    // Very wide or tall photos are cropped a little, so no row becomes a strip.
                    const shape = Math.min(2.2, Math.max(0.62, photo.width / photo.height));

                    return (
                        <button
                            type="button"
                            key={photo.id}
                            style={{ flex: `${shape * 10} 1 min(calc(${shape} * var(--row)), 100%)`, aspectRatio: shape }}
                            aria-label={about(photo, num) || t('ph.open')}
                            onClick={() => setAt(place)}
                        >
                            <img src={`/pictures/small/${photo.id}`} alt="" loading="lazy" />
                        </button>
                    );
                })}
            </div>
            {at !== null && photos[at] && <Large photos={photos} at={at} go={setAt} />}
        </>
    );
}

function Large({ photos, at, go }: { photos: Picture[]; at: number; go: (at: number | null) => void }) {
    const { t, num } = useText();
    const box = useRef<HTMLDialogElement>(null);
    const start = useRef(0);
    const photo = photos[at];
    const step = (by: number) => photos[at + by] && go(at + by);
    const keys = (event: KeyboardEvent) => {
        if (event.key === 'ArrowLeft') {
            step(-1);
        } else if (event.key === 'ArrowRight') {
            step(1);
        }
    };

    useEffect(() => box.current?.showModal(), []);

    return (
        <dialog
            ref={box}
            className="lb dark"
            aria-label={about(photo, num) || t('ph.open')}
            onClose={() => go(null)}
            onKeyDown={keys}
            onTouchStart={(event) => (start.current = event.touches[0].clientX)}
            onTouchEnd={(event) => {
                const moved = event.changedTouches[0].clientX - start.current;

                if (Math.abs(moved) > 60 && event.touches.length === 0) {
                    step(moved < 0 ? 1 : -1);
                }
            }}
        >
            <div>
                <span>{t('ph.of', { n: at + 1, all: photos.length })}</span>
                <button type="button" className="plain" onClick={() => box.current?.close()}>
                    {t('nav.close')}
                </button>
            </div>
            <img key={photo.id} src={`/pictures/large/${photo.id}`} alt={photo.caption ?? ''} />
            <div>
                <button type="button" className="plain" disabled={at === 0} style={{ opacity: at === 0 ? 0.35 : 1 }} onClick={() => step(-1)}>
                    {t('ph.prev')}
                </button>
                <p aria-live="polite" style={{ textAlign: 'center' }}>
                    {about(photo, num)}
                </p>
                <button
                    type="button"
                    className="plain"
                    disabled={at === photos.length - 1}
                    style={{ opacity: at === photos.length - 1 ? 0.35 : 1 }}
                    onClick={() => step(1)}
                >
                    {t('ph.next')}
                </button>
            </div>
        </dialog>
    );
}
