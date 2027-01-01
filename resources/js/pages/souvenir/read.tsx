import { Link } from '@inertiajs/react';
import { useShared, useText } from '../../lib/text';
import { Screen } from '../../parts/shell';

type Near = { id: number; title: string } | null;
type Props = {
    post: { id: number; type: 'souvenir' | 'memorial'; title: string; body: string; writer: string; year: number | null; cover: string | null };
    before: Near;
    after: Near;
};

export default function Read({ post, before, after }: Props) {
    const { t, num } = useText();
    const { site } = useShared();
    const year = post.year && num(post.year);

    return (
        <Screen title={post.title}>
            <article className="art">
                <header>
                    {year && (
                        <p className="x" style={{ fontSize: 'clamp(64px, 9vw, 130px)', lineHeight: 1, color: 'var(--main)' }}>
                            {site.modules.includes('batches') ? (
                                <Link href={`/batches/${post.year}`} style={{ textDecoration: 'none' }}>
                                    {year}
                                </Link>
                            ) : (
                                year
                            )}
                        </p>
                    )}
                    {post.type === 'memorial' && <p style={{ fontSize: 21 }}>{t('sv.remember')}</p>}
                    <h1 className="x" style={{ marginTop: 10 }}>
                        {post.title}
                    </h1>
                    {post.writer && <p style={{ marginTop: 18, fontSize: 21, fontWeight: 600 }}>{t('sv.by', { name: post.writer })}</p>}
                </header>
                <div>
                    {post.cover && <img src={post.cover} alt="" style={{ marginBottom: 36 }} />}
                    <p className="text">{post.body}</p>
                </div>
            </article>
            {(before || after) && (
                <nav className="halves" style={{ marginTop: 90 }}>
                    {[
                        { near: before, name: t('sv.before') },
                        { near: after, name: t('sv.after') },
                    ].map(({ near, name }) =>
                        near ? (
                            <Link key={name} href={`/souvenir/${near.id}`} className="row" style={{ textDecoration: 'none' }}>
                                <span>
                                    {name}
                                    <strong className="x" style={{ display: 'block', fontSize: 36 }}>
                                        {near.title}
                                    </strong>
                                </span>
                            </Link>
                        ) : (
                            <span key={name} />
                        ),
                    )}
                </nav>
            )}
        </Screen>
    );
}
