import { Link } from '@inertiajs/react';
import { useText } from '../../lib/text';
import type { Words } from '../../lib/types';
import { Screen } from '../../parts/shell';

export type Category =
    'skill' | 'language' | 'literature' | 'debate' | 'science_tech' | 'sports' | 'arts' | 'photography' | 'volunteering' | 'career' | 'other';
type Club = {
    id: number;
    slug: string;
    name: Words;
    category: Category;
    status: 'active' | 'closed';
    members: number;
    next: string | null;
    mine: 'active' | 'pending' | null;
};

export default function Clubs({ clubs, admin }: { clubs: Club[]; admin: boolean }) {
    const { t, say, date } = useText();

    return (
        <Screen title={t('nav.clubs')}>
            <div className="act" style={{ justifyContent: 'space-between' }}>
                <h1 className="x h">{t('cl.heading')}</h1>
                {admin && (
                    <Link href="/clubs/new" className="btn">
                        {t('cl.new')}
                    </Link>
                )}
            </div>
            <ul className="wl">
                {clubs.map((club) => {
                    const state = club.status === 'closed' ? 'cl.closed' : club.mine === 'active' ? 'cl.in' : club.mine ? 'cl.pending' : null;

                    return (
                        <li key={club.id}>
                            <Link href={`/clubs/${club.slug}`} className="no">
                                <span>
                                    <strong className="x">{say(club.name)}</strong>
                                    <span style={{ fontSize: 20, fontWeight: 600 }}>{t(`cc.${club.category}`)}</span>
                                </span>
                                <p>
                                    {t('cl.members', { n: club.members })}
                                    <br />
                                    {club.next && t('cl.next', { when: date(club.next, true) })}
                                    <br />
                                    {state && <span style={{ fontWeight: 600 }}>{t(state)}</span>}
                                </p>
                            </Link>
                        </li>
                    );
                })}
            </ul>
            {clubs.length === 0 && <p style={{ fontSize: 24 }}>{t('cl.none')}</p>}
        </Screen>
    );
}
