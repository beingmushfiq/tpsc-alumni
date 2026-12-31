import { router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { useShared, useText } from '../lib/text';
import { Face } from '../parts/photo';
import { Header, Root } from '../parts/shell';
import { Problem } from '../parts/steps';
import { Pages } from './members';

type Person = {
    id: number;
    name: string;
    year: number;
    photo: string | null;
    refused: boolean;
    group: 'science' | 'humanities' | 'business' | 'other' | null;
    city: string | null;
    profession: string | null;
    paid: boolean;
    questions: { text: string; answer: string | null }[];
};

function Row({ person }: { person: Person }) {
    const { t, num } = useText();
    const [asking, setAsking] = useState(false);
    const form = useForm({ question: '' });
    const decide = (decision: 'approved' | 'rejected') => router.post(`/approvals/${person.id}`, { decision }, { preserveScroll: true });

    return (
        <section style={{ padding: '22px 0', borderBottom: '1px solid var(--rule)' }}>
            {person.photo && <Face photo={person.photo} size={120} />}
            <h2 className="x" style={{ fontSize: 40 }}>
                {person.name}, {num(person.year)}
            </h2>
            <p className="mu">{[person.group && t(`group.${person.group}`), person.profession, person.city].filter(Boolean).join(', ')}</p>
            <p style={{ margin: '2px 0 14px' }}>{person.refused ? t('approve.refused') : person.paid ? t('approve.paid') : t('approve.notPaid')}</p>
            {person.questions.map((question, at) => (
                <p key={at} style={{ marginBottom: 12 }}>
                    {question.text}
                    <br />
                    <strong style={{ fontWeight: 600 }}>{question.answer ?? t('approve.noAnswer')}</strong>
                </p>
            ))}
            {asking ? (
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.post(`/approvals/${person.id}/question`, {
                            preserveScroll: true,
                            onSuccess: () => {
                                form.reset();
                                setAsking(false);
                            },
                        });
                    }}
                >
                    <label className="fd">
                        {t('approve.question')}
                        <input
                            className="in"
                            autoFocus
                            maxLength={500}
                            value={form.data.question}
                            onChange={(event) => form.setData('question', event.target.value)}
                        />
                    </label>
                    <Problem id={`ask-${person.id}`} text={form.errors.question} />
                    <div className="act" style={{ marginTop: 16 }}>
                        <button className="sm k" disabled={form.processing}>
                            {t('approve.send')}
                        </button>
                        <button type="button" className="sm l" onClick={() => setAsking(false)}>
                            {t('form.cancel')}
                        </button>
                    </div>
                </form>
            ) : (
                <div className="act">
                    <button type="button" className="sm k" onClick={() => decide('approved')}>
                        {t('approve.yes')}
                    </button>
                    <button type="button" className="sm" onClick={() => setAsking(true)}>
                        {t('approve.ask')}
                    </button>
                    <button type="button" className="sm r" onClick={() => decide('rejected')}>
                        {t('approve.no')}
                    </button>
                </div>
            )}
        </section>
    );
}

export default function Approvals({
    years,
    total,
    people,
    prevPage,
    nextPage,
}: {
    years: number[];
    total: number;
    people: Person[];
    prevPage: string | null;
    nextPage: string | null;
}) {
    const { t, num } = useText();
    const { errors } = useShared();

    return (
        <Root title={t('nav.approvals')}>
            <Header />
            <div className="dark" style={{ paddingBottom: 26 }}>
                <div className="wd">
                    {years.length > 0 && (
                        <p className="x" style={{ fontSize: 'clamp(104px, 18vw, 240px)', lineHeight: 0.95 }}>
                            {years.map(num).join(', ')}
                        </p>
                    )}
                    <h1 style={{ fontSize: 26, fontWeight: 600, marginTop: 10 }}>{total ? t('approve.waiting', { n: total }) : t('approve.done')}</h1>
                </div>
            </div>
            <main className="wd" style={{ paddingTop: 14, paddingBottom: 80 }}>
                <Problem id="problem" text={errors.decision} />
                {people.map((person) => (
                    <Row key={person.id} person={person} />
                ))}
                <Pages prev={prevPage} next={nextPage} />
            </main>
        </Root>
    );
}
