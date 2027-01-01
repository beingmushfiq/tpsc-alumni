import { Link } from '@inertiajs/react';
import { keepStart } from '../lib/start';
import { useShared, useText } from '../lib/text';
import type { Picture, Writing } from '../lib/types';
import { Face } from '../parts/photo';
import { PhotoWall } from '../parts/photo-wall';
import { Header, Root } from '../parts/shell';
import { WritingList } from '../parts/writing-list';

type Props = {
    year: number;
    count: number;
    people: { id: number; name: string; photo: string | null }[] | null;
    representatives: string[];
    writings: Writing[];
    photos: Picture[];
    remembered: { id: number; title: string; body: string; writer: string; cover: string | null }[];
    mayJoin: boolean;
    maySend: boolean;
};

export default function BatchPage({ year, count, people, representatives, writings, photos, remembered, mayJoin, maySend }: Props) {
    const { t, num } = useText();
    const { lastYear } = useShared();

    return (
        <Root title={t('bp.title', { year: num(year) })}>
            <Header />
            <div className="dark" style={{ paddingBottom: 44 }}>
                <div className="wd">
                    <h1 className="x" style={{ fontSize: 'clamp(150px, 31vw, 440px)', lineHeight: 0.95 }}>
                        <span className="sr-only">{t('bp.title', { year: num(year) })}</span>
                        <span aria-hidden="true">{num(year)}</span>
                    </h1>
                    <div className="bar" style={{ flexWrap: 'wrap' }}>
                        <div>
                            <p style={{ fontSize: 26, fontWeight: 600 }}>{count > 0 ? t('bp.joined', { n: count }) : t('bp.nobody')}</p>
                            {representatives.length > 0 && <p>{t('bp.reps', { names: representatives.join(', ') })}</p>}
                        </div>
                        {mayJoin && (
                            <Link href="/join" className="btn" onClick={() => keepStart({ year })}>
                                {t('nav.join')}
                            </Link>
                        )}
                        {maySend && (
                            <Link href="/contribute" className="btn">
                                {t('nav.contribute')}
                            </Link>
                        )}
                    </div>
                </div>
            </div>
            <main className="wd" style={{ paddingBottom: 90 }}>
                {people && people.length > 0 && (
                    <section className="part">
                        <h2 className="x h2">{t('bp.people')}</h2>
                        <ul className="names">
                            {people.map((person) => (
                                <li key={person.id} className="who">
                                    {person.photo && <Face photo={person.photo} />}
                                    {person.name}
                                </li>
                            ))}
                        </ul>
                        <Link href={`/members?year=${year}`} className="sm">
                            {t('bp.allPeople')}
                        </Link>
                    </section>
                )}
                {writings.length > 0 && (
                    <section className="part">
                        <h2 className="x h2">{t('bp.writing')}</h2>
                        <WritingList items={writings} years={false} />
                    </section>
                )}
                {photos.length > 0 && (
                    <section className="part">
                        <h2 className="x h2" style={{ marginBottom: 26 }}>
                            {t('bp.photos')}
                        </h2>
                        <PhotoWall photos={photos} />
                        <Link href={`/gallery?year=${year}`} className="sm" style={{ marginTop: 24 }}>
                            {t('ph.all')}
                        </Link>
                    </section>
                )}
                {remembered.length > 0 && (
                    <section className="part">
                        <h2 className="x h2" style={{ marginBottom: 26 }}>
                            {t('bp.remember')}
                        </h2>
                        {remembered.map((person) => (
                            <article className="mem" key={person.id}>
                                {person.cover ? <img src={person.cover} alt={person.title} loading="lazy" /> : <span />}
                                <div>
                                    <h3 className="x">{person.title}</h3>
                                    <p className="pre" style={{ fontSize: 20, margin: '12px 0', maxWidth: '34em' }}>
                                        {person.body}
                                    </p>
                                    {person.writer && <p className="mu">{t('sv.by', { name: person.writer })}</p>}
                                </div>
                            </article>
                        ))}
                    </section>
                )}
                <nav className="act" style={{ marginTop: 90, justifyContent: 'space-between' }}>
                    {year > 1947 ? (
                        <Link href={`/batches/${year - 1}`} className="sm">
                            {t('bp.prev')}, {num(year - 1)}
                        </Link>
                    ) : (
                        <span />
                    )}
                    {year < lastYear && (
                        <Link href={`/batches/${year + 1}`} className="sm">
                            {t('bp.next')}, {num(year + 1)}
                        </Link>
                    )}
                </nav>
            </main>
        </Root>
    );
}
