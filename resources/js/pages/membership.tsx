import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import { useText } from '../lib/text';
import { emptyPayment, type Numbers, PayFields } from '../parts/pay';
import { Screen } from '../parts/shell';
import { Problem } from '../parts/steps';

type Plan = 'annual' | 'lifetime';
type Props = {
    fees: Record<Plan, number | null>;
    current: { plan: Plan; until: string | null } | null;
    checking: boolean;
    rejected: string | null;
    numbers: Numbers;
};

export default function Membership({ fees, current, checking, rejected, numbers }: Props) {
    const { t, money, date } = useText();
    const [plan, setPlan] = useState<Plan | null>(null);
    const form = useForm(emptyPayment(numbers));
    const errors = form.errors as Record<string, string | undefined>;
    const plans = (['annual', 'lifetime'] as const).filter((key) => fees[key] !== null);
    form.transform((data) => ({ ...data, plan, amount: plan && fees[plan] }));

    return (
        <Screen title={t('nav.membership')}>
            <h1 className="x h">
                {current ? (current.plan === 'lifetime' ? t('ms.isLifetime') : t('ms.isAnnual', { date: date(current.until!) })) : t('ms.heading')}
            </h1>
            <p style={{ fontSize: 21, marginTop: 18, maxWidth: '36em' }}>{t('ms.lead')}</p>
            {checking ? (
                <p style={{ fontSize: 24, fontWeight: 600, marginTop: 40 }}>{t('status.submitted')}</p>
            ) : current?.plan === 'lifetime' ? null : plans.length === 0 ? (
                <p style={{ fontSize: 24, marginTop: 40 }}>{t('ms.none')}</p>
            ) : (
                <form
                    className="narrow"
                    style={{ marginTop: 44 }}
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.post('/membership', { preserveScroll: true, onSuccess: () => setPlan(null) });
                    }}
                >
                    {rejected && <p className="er">{t('me.payRejected', { reason: rejected })}</p>}
                    {plans.map((key) => (
                        <div key={key} className="row">
                            <p style={{ fontSize: 19 }}>
                                <strong className="x" style={{ fontSize: 36 }}>
                                    {t(`ms.${key}`)}
                                </strong>
                                <br />
                                {t(`ms.${key}Note`)}
                            </p>
                            <button type="button" className="sm" style={{ fontSize: 22 }} aria-pressed={plan === key} onClick={() => setPlan(key)}>
                                {money(fees[key]!)}
                            </button>
                        </div>
                    ))}
                    {plan && (
                        <>
                            <PayFields
                                numbers={numbers}
                                amount={fees[plan]!}
                                data={form.data}
                                errors={errors}
                                onChange={(part) => form.setData({ ...form.data, ...part })}
                            />
                            <Problem id="plan-problem" text={errors.plan} />
                            <button className="btn" style={{ marginTop: 26 }} disabled={form.processing || Object.keys(numbers).length === 0}>
                                {t('pay.submit')}
                            </button>
                        </>
                    )}
                </form>
            )}
        </Screen>
    );
}
