import { router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { useText } from '../lib/text';
import type { Words } from '../lib/types';
import { Screen } from '../parts/shell';
import { Problem } from '../parts/steps';
import { Pages } from './members';

type Payment = {
    id: number;
    method: 'bkash' | 'nagad';
    transaction_id: string;
    sender_phone: string;
    amount: number;
    name: string;
    year: number | null;
    for: Words;
    at: string;
};
type Props = { count: number; sum: number; confirmed: number; refunds: Payment[]; payments: Payment[]; prev: string | null; next: string | null };

/** One line of the list. The same form asks for a reason or for the refund's transaction ID. */
function Line({ payment, refund = false }: { payment: Payment; refund?: boolean }) {
    const { t, say, num, money, date } = useText();
    const [writing, setWriting] = useState(refund);
    const field = refund ? 'refund_reference' : 'reason';
    const form = useForm<Record<string, string>>({ [field]: '', decision: 'rejected' });

    return (
        <tr>
            <th scope="row">
                {[payment.name, payment.year && num(payment.year)].filter(Boolean).join(', ')}
                <br />
                <span style={{ fontWeight: 500 }}>{say(payment.for)}</span>
            </th>
            <td className="n x" style={{ fontSize: 30 }}>
                {money(payment.amount)}
            </td>
            <td className="full">
                {t(`pay.${payment.method}`)}, <span className="id">{payment.transaction_id}</span>
                <br />
                <span className="mu">
                    {payment.sender_phone}, {date(payment.at, true)}
                </span>
            </td>
            <td className="ac">
                {writing ? (
                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            form.post(refund ? `/money/${payment.id}/refund` : `/money/${payment.id}`, { preserveScroll: true });
                        }}
                    >
                        <label style={{ fontWeight: 600, fontSize: 17 }}>
                            {refund ? t('money.refundId') : t('money.reason')}
                            <input
                                className="in"
                                maxLength={refund ? 20 : 300}
                                value={form.data[field]}
                                onChange={(event) => form.setData(field, event.target.value)}
                                aria-invalid={!!form.errors[field]}
                                aria-describedby={`problem-${payment.id}`}
                            />
                        </label>
                        <Problem id={`problem-${payment.id}`} text={form.errors[field]} />
                        <div className="act" style={{ marginTop: 12 }}>
                            <button className="sm k" disabled={form.processing}>
                                {refund ? t('money.returned') : t('money.sendBack')}
                            </button>
                            {!refund && (
                                <button type="button" className="sm l" onClick={() => setWriting(false)}>
                                    {t('form.cancel')}
                                </button>
                            )}
                        </div>
                    </form>
                ) : (
                    <div className="act">
                        <button
                            type="button"
                            className="sm k"
                            disabled={form.processing}
                            onClick={() => router.post(`/money/${payment.id}`, { decision: 'confirmed' }, { preserveScroll: true })}
                        >
                            {t('money.match')}
                        </button>
                        <button type="button" className="sm r" onClick={() => setWriting(true)}>
                            {t('money.noMatch')}
                        </button>
                    </div>
                )}
            </td>
        </tr>
    );
}

function Table({ payments, refund }: { payments: Payment[]; refund?: boolean }) {
    const { t } = useText();

    return (
        <table className="tbl">
            <thead>
                <tr>
                    <th scope="col">{t('money.who')}</th>
                    <th scope="col" className="n">
                        {t('money.amount')}
                    </th>
                    <th scope="col">{t('money.how')}</th>
                    <th scope="col">{t('money.decision')}</th>
                </tr>
            </thead>
            <tbody>
                {payments.map((payment) => (
                    <Line key={payment.id} payment={payment} refund={refund} />
                ))}
            </tbody>
        </table>
    );
}

export default function Money({ count, sum, confirmed, refunds, payments, prev, next }: Props) {
    const { t, money } = useText();

    return (
        <Screen title={t('nav.money')}>
            <h1 className="x h">{count ? t('money.waiting', { n: count, sum: money(sum) }) : t('money.done')}</h1>
            <p style={{ margin: '18px 0 26px', fontSize: 21, maxWidth: '36em' }}>{t('money.note', { sum: money(confirmed) })}</p>
            <a href="/money/export" className="sm" style={{ marginBottom: 40 }}>
                {t('list.excel')}
            </a>
            {refunds.length > 0 && (
                <section style={{ marginBottom: 60 }}>
                    <h2 className="x h2">{t('money.refunds', { n: refunds.length })}</h2>
                    <p style={{ margin: '8px 0 16px' }}>{t('money.refundNote')}</p>
                    <Table payments={refunds} refund />
                </section>
            )}
            {payments.length > 0 && <Table payments={payments} />}
            <Pages prev={prev} next={next} />
        </Screen>
    );
}
