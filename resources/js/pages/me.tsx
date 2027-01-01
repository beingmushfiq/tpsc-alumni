import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { useShared, useText } from '../lib/text';
import { MyPhoto } from '../parts/photo';
import { OwnPage, Screen, useOwnPages } from '../parts/shell';
import { Problem } from '../parts/steps';

type Props = {
    profile: {
        approval: 'pending' | 'approved' | 'rejected';
        profession: string | null;
        city: string | null;
        name: string;
        year: number;
        phone: string;
        photo: string | null;
    };
    registration: {
        status: 'draft' | 'submitted' | 'confirmed' | 'cancelling' | 'cancelled';
        people: number;
        refundsOpen: boolean;
        refundUntil: string | null;
        rejectedReason: string | null;
    } | null;
    representative: 'yes' | 'pending' | 'accepted' | 'declined' | 'open' | null;
    questions: { id: string; text: string; from: string }[];
    requests: { id: number; name: string; year: number }[];
};

function Asked({ question }: { question: Props['questions'][number] }) {
    const { t } = useText();
    const form = useForm({ answer: '' });

    return (
        <form
            className="row"
            onSubmit={(event) => {
                event.preventDefault();
                form.post(`/me/questions/${question.id}`, { preserveScroll: true });
            }}
        >
            <label style={{ fontWeight: 600 }}>
                {question.from}: {question.text}
                <input
                    className="in"
                    maxLength={500}
                    value={form.data.answer}
                    onChange={(event) => form.setData('answer', event.target.value)}
                    aria-invalid={!!form.errors.answer}
                />
            </label>
            <button className="sm k" disabled={form.processing}>
                {t('me.answer')}
            </button>
        </form>
    );
}

export default function Me({ profile, registration, representative, questions, requests }: Props) {
    const { t, num, date } = useText();
    const { site, errors } = useShared();
    const [asking, setAsking] = useState(false);
    const own = useOwnPages().filter((page) => page.href !== '/me');
    const reunion = site.modules.includes('reunion');
    const status = registration?.status;
    const approval = { pending: t('me.waiting'), approved: t('me.approved'), rejected: t('me.rejected') }[profile.approval];

    return (
        <Screen title={t('nav.me')}>
            <p className="x" style={{ fontSize: 'clamp(110px, 21vw, 300px)', lineHeight: 0.9, color: 'var(--main)' }}>
                {num(profile.year)}
            </p>
            <h1 className="x h" style={{ marginTop: 14 }}>
                {profile.name}
            </h1>
            <p style={{ fontSize: 21, marginTop: 10 }}>{[profile.profession, profile.city, approval].filter(Boolean).join(', ')}</p>
            <div className="halves">
                <div>
                    {questions.length > 0 && (
                        <section style={{ marginBottom: 50 }}>
                            <h2 className="x h2">{t('me.questions')}</h2>
                            {questions.map((question) => (
                                <Asked key={question.id} question={question} />
                            ))}
                        </section>
                    )}
                    {reunion && (
                        <section style={{ marginBottom: 50 }}>
                            <h2 className="x h2" style={{ marginBottom: 16 }}>
                                {t('reunion.title')}
                            </h2>
                            {registration?.rejectedReason && status === 'draft' && (
                                <p className="er" style={{ marginBottom: 16 }}>
                                    {t('me.payRejected', { reason: registration.rejectedReason })}
                                </p>
                            )}
                            {!registration && (
                                <div className="row">
                                    <p>{t('me.notRegistered')}</p>
                                    <Link href="/reunion/register" className="btn">
                                        {t('reunion.register')}
                                    </Link>
                                </div>
                            )}
                            {registration && (
                                <>
                                    <div className="row">
                                        <span>{t('me.people')}</span>
                                        <strong style={{ fontWeight: 600 }}>{t('me.count', { n: registration.people })}</strong>
                                    </div>
                                    <div className="row">
                                        <span>{t('me.payment')}</span>
                                        <strong style={{ fontWeight: 600 }}>{t(`status.${registration.status}`)}</strong>
                                    </div>
                                    <div className="row">
                                        <span>{t('me.batchApproval', { year: num(profile.year) })}</span>
                                        <strong style={{ fontWeight: 600 }}>{approval}</strong>
                                    </div>
                                </>
                            )}
                            <div className="act">
                                {status === 'draft' && (
                                    <>
                                        <Link href="/reunion/payment" className="btn">
                                            {t('me.finish')}
                                        </Link>
                                        <Link href="/reunion/register" className="sm">
                                            {t('me.changePeople')}
                                        </Link>
                                    </>
                                )}
                                {status === 'confirmed' && profile.approval === 'approved' && (
                                    <Link href="/tickets" className="btn">
                                        {t('nav.tickets')}
                                    </Link>
                                )}
                                {status === 'cancelling' && (
                                    <button type="button" className="sm" onClick={() => router.post('/reunion/keep')}>
                                        {t('me.keep')}
                                    </button>
                                )}
                                {status === 'confirmed' && registration?.refundsOpen && !asking && (
                                    <button type="button" className="sm r" onClick={() => setAsking(true)}>
                                        {t('me.cancel')}
                                    </button>
                                )}
                            </div>
                            {asking && status === 'confirmed' && (
                                <div className="person">
                                    <p style={{ marginBottom: 16 }}>
                                        {t('me.cancelNote')}{' '}
                                        {registration?.refundUntil && t('me.cancelUntil', { date: date(registration.refundUntil) })}
                                    </p>
                                    <div className="act">
                                        <button type="button" className="sm k" onClick={() => router.post('/reunion/cancel')}>
                                            {t('me.cancelYes')}
                                        </button>
                                        <button type="button" className="sm l" onClick={() => setAsking(false)}>
                                            {t('me.cancelNo')}
                                        </button>
                                    </div>
                                </div>
                            )}
                            <Problem id="cancel-problem" text={errors.cancel} />
                        </section>
                    )}
                    {requests.length > 0 && (
                        <section>
                            <h2 className="x h2" style={{ marginBottom: 16 }}>
                                {t('me.requests')}
                            </h2>
                            {requests.map((request) => (
                                <div className="row" key={request.id}>
                                    <strong style={{ fontWeight: 600, fontSize: 21 }}>
                                        {request.name}, {num(request.year)}
                                    </strong>
                                    <span className="act">
                                        {(['accepted', 'declined'] as const).map((answer) => (
                                            <button
                                                type="button"
                                                key={answer}
                                                className={answer === 'accepted' ? 'sm k' : 'sm r'}
                                                onClick={() =>
                                                    router.post(`/contact-requests/${request.id}`, { status: answer }, { preserveScroll: true })
                                                }
                                            >
                                                {t(answer === 'accepted' ? 'me.give' : 'me.refuse')}
                                            </button>
                                        ))}
                                    </span>
                                </div>
                            ))}
                        </section>
                    )}
                </div>
                <aside>
                    <MyPhoto photo={profile.photo} />
                    {own.map((page) => (
                        <Link key={page.href} href={page.href} className="row" style={{ textDecoration: 'none', fontSize: 23, fontWeight: 600 }}>
                            <OwnPage {...page} />
                        </Link>
                    ))}
                    {site.modules.includes('batches') && (
                        <Link href={`/batches/${profile.year}`} className="row" style={{ textDecoration: 'none', fontSize: 23, fontWeight: 600 }}>
                            {t('bp.page')}
                        </Link>
                    )}
                    <Link href="/join/profile" className="row" style={{ textDecoration: 'none', fontSize: 23, fontWeight: 600 }}>
                        {t('profile.edit')}
                    </Link>
                    <Link href="/me/data" className="row" style={{ textDecoration: 'none', fontSize: 23, fontWeight: 600 }}>
                        {t('data.title')}
                    </Link>
                    {representative && representative !== 'accepted' && (
                        <div className="row">
                            <p>
                                {representative === 'open'
                                    ? t('rep.open')
                                    : representative === 'yes'
                                      ? t('rep.yes')
                                      : representative === 'pending'
                                        ? t('rep.pending')
                                        : t('rep.declined')}
                            </p>
                            {representative === 'open' && (
                                <button type="button" className="sm" onClick={() => router.post('/representatives', {}, { preserveScroll: true })}>
                                    {t('rep.offer')}
                                </button>
                            )}
                        </div>
                    )}
                    <div className="row">
                        <span className="mu">{profile.phone}</span>
                        <button type="button" className="sm l" onClick={() => router.post('/logout')}>
                            {t('nav.logout')}
                        </button>
                    </div>
                </aside>
            </div>
        </Screen>
    );
}
