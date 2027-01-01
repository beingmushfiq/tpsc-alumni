import { router } from '@inertiajs/react';
import { useState } from 'react';
import { useShared, useText } from '../lib/text';
import { Problem } from './steps';

/** A square photo. Without one the space stays empty, so names still line up. */
export function Face({ photo, size = 60 }: { photo: string | null; size?: number }) {
    return photo ? (
        <img className="face" src={photo} alt="" loading="lazy" style={{ width: size, height: size }} />
    ) : (
        <span className="face" aria-hidden="true" style={{ width: size, height: size }} />
    );
}

/** Makes a phone photo small before it is sent, which saves mobile data and turns it the right way up. */
export async function shrink(file: File, limit = 1280): Promise<File> {
    const picture = await createImageBitmap(file);
    const scale = Math.min(1, limit / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    const pen = canvas.getContext('2d')!;
    pen.fillStyle = '#fff';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.88));

    if (!blob) {
        throw new Error('no picture');
    }

    return new File([blob], 'photo.jpg', { type: 'image/jpeg' });
}

export function MyPhoto({ photo }: { photo: string | null }) {
    const { t } = useText();
    const { errors } = useShared();
    const [busy, setBusy] = useState(false);
    const [bad, setBad] = useState(false);

    const send = async (input: HTMLInputElement) => {
        const file = input.files?.[0];
        input.value = '';

        if (!file) {
            return;
        }

        setBusy(true);
        setBad(false);

        try {
            const small = await shrink(file);
            router.post('/me/photo', { photo: small }, { preserveScroll: true, onFinish: () => setBusy(false) });
        } catch {
            setBad(true);
            setBusy(false);
        }
    };

    return (
        <div className="row">
            <div className="who">
                {photo && <img className="face" src={photo} alt={t('photo.yours')} style={{ width: 120, height: 120 }} />}
                <p className="mu">{t('photo.note')}</p>
            </div>
            <div className="act">
                <label className="sm file" aria-disabled={busy}>
                    {t(photo ? 'photo.change' : 'photo.add')}
                    <input type="file" className="sr-only" accept="image/*" disabled={busy} onChange={(event) => send(event.target)} />
                </label>
                {photo && (
                    <button type="button" className="sm r" onClick={() => router.delete('/me/photo', { preserveScroll: true })}>
                        {t('photo.remove')}
                    </button>
                )}
            </div>
            <Problem id="photo-problem" text={bad ? t('photo.bad') : errors.photo} />
        </div>
    );
}
