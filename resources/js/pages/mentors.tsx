import { router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { useText } from '../lib/text';
import { TextArea } from '../parts/area';
import { TextField } from '../parts/field';
import { Face } from '../parts/photo';
import { Screen } from '../parts/shell';
import { Pages } from './members';

type Person = { name: string; year: number; photo: string | null; phone: string | null };
type Status = 'pending' | 'accepted' | 'declined' | 'finished';
type Offer = Person & { id: number; topic: string; details: string | null; profession: string | null; asked: boolean };
type Own = {
    id: number;
    topic: string;
    details: string | null;
    is_open: boolean;
    requests: (Person & { id: number; note: string; status: Status })[];
};
type Props = {
    q: string;
    offers: Offer[];
    asked: (Person & { id: number; note: string; topic: string; status: Status })[];
    own: Own[];
    prev: string | null;
    next: string | null;
};

const answer = (id: number, status: Status) => router.post(`/mentors/requests/${id}`, { status }, { preserveScroll: true });

function Who({ person, more }: { person: Person; more?: string | null }) {
    const { t, num } = useText();

    return (
        <div className="who">
            {person.photo && <Face photo={person.photo} size={60} />}
            <p style={{ fontSize: 20 }}>
                <strong style={{ display: 'inline', fontSize: 'inherit', fontWeight: 600 }}>{person.name}</strong>,{' '}
                {t('batch.of', { year: num(person.year) })}
                {more && (
                    <>
                        <br />
                        {more}
                    </>
                )}
                {person.phone && (
                    <>
                        <br />
                        <a href={`tel:${person.phone}`}>{person.phone}</a>
                    </>
                )}
            </p>
        </div>
    );
}

function OfferForm({ offer, onDone }: { offer?: Own; onDone: () => void }) {
    const { t } = useText();
    const form = useForm({ id: offer?.id ?? null, topic: offer?.topic ?? '', details: offer?.details ?? '', is_open: offer?.is_open ?? true });

    return (
        <form
            className="narrow"
            onSubmit={(event) => {
                event.preventDefault();
                form.post('/mentors', { preserveScroll: true, onSuccess: onDone });
            }}
        >
            <TextField
                id="topic"
                label={t('mn.topic')}
                note={t('mn.topicNote')}
                maxLength={150}
                error={form.errors.topic}
                value={form.data.topic}
                onText={(value) => form.setData('topic', value)}
            />
            <TextArea
                id="details"
                label={t('mn.details')}
                optional
                max={1000}
                error={form.errors.details}
                value={form.data.details}
                onText={(value) => form.setData('details', value)}
            />
            <div className="act" style={{ marginTop: 22 }}>
                <button className="sm k" disabled={form.processing}>
                    {t('form.save')}
                </button>
                <button type="button" className="sm l" onClick={onDone}>
                    {t('form.cancel')}
                </button>
            </div>
        </form>
    );
}

function Card({ offer }: { offer: Offer }) {
    const { t } = useText();
    const [asking, setAsking] = useState(false);
    const form = useForm({ note: '' });

    return (
        <li>
            <article className="it no">
                <div>
                    <strong className="x">{offer.topic}</strong>
                    {offer.details && <p style={{ marginTop: 10, maxWidth: '36em', whiteSpace: 'pre-line' }}>{offer.details}</p>}
                </div>
                <div>
                    <Who person={offer} more={offer.profession} />
                    {offer.asked ? (
                        <p style={{ marginTop: 14, fontWeight: 600 }}>{t('mn.sent')}</p>
                    ) : asking ? (
                        <form
                            onSubmit={(event) => {
                                event.preventDefault();
                                form.post(`/mentors/${offer.id}/ask`, { preserveScroll: true });
                            }}
                        >
                            <TextArea
                                id={`note-${offer.id}`}
                                label={t('mn.note')}
                                max={1000}
                                height={100}
                                error={form.errors.note}
                                value={form.data.note}
                                onText={(value) => form.setData('note', value)}
                            />
                            <div className="act" style={{ marginTop: 16 }}>
                                <button className="sm k" disabled={form.processing}>
                                    {t('mn.send')}
                                </button>
                                <button type="button" className="sm l" onClick={() => setAsking(false)}>
                                    {t('form.cancel')}
                                </button>
                            </div>
                        </form>
                    ) : (
                        <button type="button" className="sm k" style={{ marginTop: 16 }} onClick={() => setAsking(true)}>
                            {t('mn.ask')}
                        </button>
                    )}
                </div>
            </article>
        </li>
    );
}

export default function Mentors({ q, offers, asked, own, prev, next }: Props) {
    const { t } = useText();
    const [text, setText] = useState(q);
    const [editing, setEditing] = useState<number | 'new' | null>(null);
    const find = () => router.get('/mentors', text ? { q: text } : {}, { preserveState: true, preserveScroll: true, replace: true });

    return (
        <Screen title={t('nav.mentors')}>
            <h1 className="x h">{t('mn.heading')}</h1>
            <p style={{ fontSize: 21, margin: '18px 0 26px', maxWidth: '36em' }}>{t('mn.lead')}</p>
            {editing === 'new' ? (
                <OfferForm onDone={() => setEditing(null)} />
            ) : (
                <button type="button" className="btn" onClick={() => setEditing('new')}>
                    {t('mn.offer')}
                </button>
            )}
            {own.length > 0 && (
                <section className="part">
                    <h2 className="x h2" style={{ marginBottom: 16 }}>
                        {t('mn.mine')}
                    </h2>
                    {own.map((offer) =>
                        editing === offer.id ? (
                            <OfferForm key={offer.id} offer={offer} onDone={() => setEditing(null)} />
                        ) : (
                            <div key={offer.id} style={{ borderTop: '2px solid var(--ink)', padding: '20px 0 30px' }}>
                                <div className="act" style={{ justifyContent: 'space-between' }}>
                                    <h3 style={{ fontSize: 24, fontWeight: 600 }}>{offer.topic}</h3>
                                    <span className="act">
                                        <button type="button" className="sm" onClick={() => setEditing(offer.id)}>
                                            {t('jb.edit')}
                                        </button>
                                        <button
                                            type="button"
                                            className="sm l"
                                            onClick={() =>
                                                router.post(
                                                    '/mentors',
                                                    { id: offer.id, topic: offer.topic, details: offer.details, is_open: !offer.is_open },
                                                    { preserveScroll: true },
                                                )
                                            }
                                        >
                                            {t(offer.is_open ? 'mn.pause' : 'mn.resume')}
                                        </button>
                                    </span>
                                </div>
                                {offer.requests.length === 0 && <p className="mu">{t('mn.nobody')}</p>}
                                {offer.requests.map((item) => (
                                    <div key={item.id} style={{ marginTop: 20 }}>
                                        <Who person={item} />
                                        <p style={{ margin: '8px 0 12px', maxWidth: '36em', whiteSpace: 'pre-line' }}>{item.note}</p>
                                        {item.status === 'pending' && (
                                            <div className="act">
                                                <button type="button" className="sm k" onClick={() => answer(item.id, 'accepted')}>
                                                    {t('mn.yes')}
                                                </button>
                                                <button type="button" className="sm r" onClick={() => answer(item.id, 'declined')}>
                                                    {t('mn.no')}
                                                </button>
                                            </div>
                                        )}
                                        {item.status === 'accepted' && (
                                            <button type="button" className="sm" onClick={() => answer(item.id, 'finished')}>
                                                {t('mn.finish')}
                                            </button>
                                        )}
                                        {item.status === 'finished' && <p className="mu">{t('mn.finished')}</p>}
                                    </div>
                                ))}
                            </div>
                        ),
                    )}
                </section>
            )}
            {asked.length > 0 && (
                <section className="part">
                    <h2 className="x h2" style={{ marginBottom: 16 }}>
                        {t('mn.asked')}
                    </h2>
                    {asked.map((item) => (
                        <div key={item.id} className="row">
                            <div>
                                <strong style={{ fontSize: 21, fontWeight: 600 }}>{item.topic}</strong>
                                <Who person={item} />
                            </div>
                            <span className="act">
                                <strong style={{ fontWeight: 600 }}>{t(`mn.${item.status}`)}</strong>
                                {item.status === 'pending' && (
                                    <button type="button" className="sm r" onClick={() => answer(item.id, 'finished')}>
                                        {t('mn.withdraw')}
                                    </button>
                                )}
                            </span>
                        </div>
                    ))}
                </section>
            )}
            <section className="part">
                <h2 className="x h2">{t('mn.all')}</h2>
                <form
                    role="search"
                    className="narrow"
                    onSubmit={(event) => {
                        event.preventDefault();
                        find();
                    }}
                >
                    <label className="fd" style={{ marginTop: 16 }}>
                        {t('mn.search')}
                        <input
                            className="in"
                            type="search"
                            value={text}
                            onChange={(event) => setText(event.target.value)}
                            onBlur={() => text !== q && find()}
                        />
                    </label>
                </form>
                <ul className="wl">
                    {offers.map((offer) => (
                        <Card key={offer.id} offer={offer} />
                    ))}
                </ul>
                <p role="status" style={{ fontSize: 24 }}>
                    {offers.length === 0 && t('mn.none')}
                </p>
                <Pages prev={prev} next={next} />
            </section>
        </Screen>
    );
}
