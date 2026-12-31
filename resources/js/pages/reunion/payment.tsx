import { Link, useForm } from '@inertiajs/react';
import { useText } from '../../lib/text';
import { Problem, Steps } from '../../parts/steps';

type Method = 'bkash' | 'nagad';
type Props = { open: boolean; ready: boolean; total: number | null; numbers: Partial<Record<Method, string>>; people: number; reference: string };

export default function Payment({ open, ready, total, numbers, people, reference }: Props) {
    const { t, money } = useText();
    const methods = Object.keys(numbers) as Method[];
    const form = useForm({ method: methods[0] ?? 'bkash', transaction_id: '', sender_phone: '' });
    // Always the total on screen, also after a price change sent the member back here.
    form.transform((data) => ({ ...data, total }));
    const errors = form.errors as Record<string, string | undefined>;
    const problem = errors.total ?? errors.people ?? errors.method;

    if (!open || !ready) {
        return (
            <Steps
                title={t('reunion.title')}
                step={5}
                back="/reunion/register"
                foot={
                    <Link href="/me" className="btn dk w">
                        {t('nav.me')}
                    </Link>
                }
            >
                <h1 className="x">{open ? t('pay.waitHeading') : t('reunion.closed')}</h1>
                <p style={{ fontSize: 21 }}>{open ? t('pay.waitNote', { n: people }) : t('reunion.closedNote')}</p>
            </Steps>
        );
    }

    return (
        <Steps
            title={t('reunion.title')}
            step={5}
            back="/reunion/register"
            submit={() => form.post('/reunion/payment')}
            foot={
                <>
                    <Problem id="pay-problem" text={problem} />
                    <button className="btn w" disabled={form.processing}>
                        {t('pay.submit')}
                    </button>
                </>
            }
        >
            <h1 className="x">{t('pay.heading', { amount: money(total ?? 0) })}</h1>
            <p className="mu">{t('pay.note')}</p>
            <div role="group" aria-label={t('pay.method')} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', marginTop: 24 }}>
                {methods.map((method) => (
                    <button
                        type="button"
                        key={method}
                        className="sm"
                        style={{ minHeight: 58, fontSize: 20 }}
                        aria-pressed={form.data.method === method}
                        onClick={() => form.setData('method', method)}
                    >
                        {t(`pay.${method}`)}
                    </button>
                ))}
            </div>
            <p className="fd">{t('pay.to', { method: t(`pay.${form.data.method}`) })}</p>
            <p className="x" style={{ fontSize: 44, userSelect: 'all' }}>
                {numbers[form.data.method]?.replace(/^\+88/, '')}
            </p>
            <p className="mu">
                {t('pay.reference')} <strong>{reference}</strong>
            </p>
            <label className="fd">
                {t('pay.id')}
                <input
                    className="in"
                    autoCapitalize="characters"
                    autoComplete="off"
                    maxLength={20}
                    value={form.data.transaction_id}
                    onChange={(event) => form.setData('transaction_id', event.target.value.trim())}
                    aria-invalid={!!errors.transaction_id}
                    aria-describedby="id-problem"
                />
            </label>
            <Problem id="id-problem" text={errors.transaction_id} />
            <label className="fd">
                {t('pay.from')}
                <input
                    className="in"
                    type="tel"
                    inputMode="tel"
                    placeholder="01XXXXXXXXX"
                    value={form.data.sender_phone}
                    onChange={(event) => form.setData('sender_phone', event.target.value)}
                    aria-invalid={!!errors.sender_phone}
                    aria-describedby="from-problem"
                />
            </label>
            <Problem id="from-problem" text={errors.sender_phone} />
        </Steps>
    );
}
