import { router } from '@inertiajs/react';
import { useText } from '../../lib/text';
import type { Picture } from '../../lib/types';
import { PhotoWall } from '../../parts/photo-wall';
import { Screen } from '../../parts/shell';
import { Pages } from '../members';

type Filters = { album?: string | null; decade?: string | null; year?: string | null };
type Props = {
    filters: Filters;
    albums: { id: number; title: string }[];
    decades: number[];
    photos: Picture[];
    prev: string | null;
    next: string | null;
};

export default function Gallery({ filters, albums, decades, photos, prev, next }: Props) {
    const { t, num } = useText();
    const find = (part: Filters) =>
        router.get('/gallery', Object.fromEntries(Object.entries({ ...filters, ...part }).filter(([, value]) => value)) as Record<string, string>, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });

    return (
        <Screen title={t('ph.heading')}>
            <h1 className="x h">{t('ph.heading')}</h1>
            <div className="act" style={{ margin: '20px 0 40px', gap: 32 }}>
                {albums.length > 0 && (
                    <label className="fd" style={{ margin: 0, minWidth: 220 }}>
                        {t('ph.album')}
                        <select className="in" value={filters.album ?? ''} onChange={(event) => find({ album: event.target.value })}>
                            <option value="">{t('members.all')}</option>
                            {albums.map((album) => (
                                <option key={album.id} value={album.id}>
                                    {album.title}
                                </option>
                            ))}
                        </select>
                    </label>
                )}
                {decades.length > 1 && (
                    <label className="fd" style={{ margin: 0, minWidth: 220 }}>
                        {t('ph.decade')}
                        <select className="in" value={filters.decade ?? ''} onChange={(event) => find({ decade: event.target.value })}>
                            <option value="">{t('members.all')}</option>
                            {decades.map((decade) => (
                                <option key={decade} value={decade}>
                                    {t('ph.decadeOf', { year: num(decade) })}
                                </option>
                            ))}
                        </select>
                    </label>
                )}
            </div>
            <PhotoWall photos={photos} />
            <p role="status" style={{ fontSize: 24 }}>
                {photos.length === 0 && t('ph.none')}
            </p>
            <Pages prev={prev} next={next} />
        </Screen>
    );
}
