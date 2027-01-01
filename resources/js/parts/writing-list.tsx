import { Link } from '@inertiajs/react';
import { useText } from '../lib/text';
import type { Writing } from '../lib/types';

export function WritingList({ items, years = true }: { items: Writing[]; years?: boolean }) {
    const { num } = useText();

    return (
        <ul className="wl">
            {items.map((item) => (
                <li key={item.id}>
                    <Link href={`/souvenir/${item.id}`} className={years ? undefined : 'no'}>
                        {years && <b className="x">{item.year && num(item.year)}</b>}
                        <span>
                            <strong className="x">{item.title}</strong>
                            <span style={{ fontSize: 19, fontWeight: 600 }}>{item.writer}</span>
                        </span>
                        <p>{item.start}</p>
                    </Link>
                </li>
            ))}
        </ul>
    );
}
