import { useForm } from '@inertiajs/react';
import { useText } from '../../lib/text';
import { TextField } from '../../parts/field';
import { emptyPayment, type Numbers, PayFields } from '../../parts/pay';
import { Screen } from '../../parts/shell';
import { type Fund, Progress } from './index';

type Props = {
    fund: Fund & { about: string | null };
    gifts: { id: number; name: string | null; year: number | null; amount: number; at: string }[];
    expenses: { id: number; title: string; amount: number; on: string }[];
    numbers: Numbers;
    name: string | null;
};

function Give({ fund, numbers, name }: Props) {
    const { t, money } = useText();
    const form = useForm({ amount: '', donor_name: '', is_anonymous: false, ...emptyPayment(numbers) });
    const errors = form.errors as Record<string, string | undefined>;
    const amount = Number(form.data.amount.replace(/[০-৯]/g, (digit) => String('০১২৩৪৫৬৭৮৯'.indexOf(digit))).replace(/,/g, ''));
    form.transform((data) => ({ ...data, amount: Number.isFinite(amount) ? amount : data.amount }));

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                form.post(`/giving/${fund.id}`, { preserveScroll: true, onSuccess: () => form.reset() });
            }}
        >
            <h2 className="x h2">{t('gv.give')}</h2>
            <div className="act" style={{ marginTop: 16 }}>
                {[500, 1000, 5000].map((sum) => (
                    <button type="button" key={sum} className="sm" aria-pressed={amount === sum} onClick={() => form.setData('amount', String(sum))}>
                        {money(sum)}
                    </button>
                ))}
            </div>
            <TextField
                id="amount"
                label={t('gv.amount')}
                inputMode="numeric"
                error={errors.amount}
                value={form.data.amount}
                onText={(value) => form.setData('amount', value)}
            />
            {!name && (
                <TextField
                    id="donor_name"
                    label={t('person.name')}
                    autoComplete="name"
                    maxLength={150}
                    error={errors.donor_name}
                    value={form.data.donor_name}
                    onText={(value) => form.setData('donor_name', value)}
                />
            )}
            <label className="pick" style={{ marginTop: 22 }}>
                <input type="checkbox" checked={form.data.is_anonymous} onChange={(event) => form.setData('is_anonymous', event.target.checked)} />
                {t('gv.unnamed')}
            </label>
            {amount > 0 && (
                <PayFields
                    numbers={numbers}
                    amount={amount}
                    data={form.data}
                    errors={errors}
                    onChange={(part) => form.setData({ ...form.data, ...part })}
                />
            )}
            <button className="btn" style={{ marginTop: 26 }} disabled={form.processing || Object.keys(numbers).length === 0}>
                {t('pay.submit')}
            </button>
        </form>
    );
}

export default function FundPage(props: Props) {
    const { fund, gifts, expenses } = props;
    const { t, say, num, money, date } = useText();

    return (
        <Screen title={say(fund.name)}>
            <h1 className="x h">{say(fund.name)}</h1>
            {fund.about && <p style={{ fontSize: 21, marginTop: 18, maxWidth: '36em', whiteSpace: 'pre-line' }}>{fund.about}</p>}
            <div className="halves">
                <div>
                    <Progress fund={fund} />
                    <dl className="sums">
                        <div>
                            <dt>{t('gv.spent')}</dt>
                            <dd className="x">{money(fund.spent)}</dd>
                        </div>
                        <div>
                            <dt>{t('gv.left')}</dt>
                            <dd className="x">{money(fund.raised - fund.spent)}</dd>
                        </div>
                    </dl>
                    <section className="part">
                        <h2 className="x h2" style={{ marginBottom: 16 }}>
                            {t('gv.expenses')}
                        </h2>
                        {expenses.length === 0 && <p>{t('gv.noExpenses')}</p>}
                        {expenses.map((item) => (
                            <div key={item.id} className="row">
                                <span style={{ fontSize: 20 }}>
                                    {item.title}
                                    <br />
                                    <span className="mu">{date(item.on)}</span>
                                </span>
                                <strong className="x" style={{ fontSize: 30 }}>
                                    {money(item.amount)}
                                </strong>
                            </div>
                        ))}
                    </section>
                    <section className="part">
                        <h2 className="x h2" style={{ marginBottom: 16 }}>
                            {t('gv.gifts')}
                        </h2>
                        {gifts.length === 0 && <p>{t('gv.noGifts')}</p>}
                        {gifts.map((gift) => (
                            <div key={gift.id} className="row">
                                <span style={{ fontSize: 20 }}>
                                    {gift.name ? [gift.name, gift.year && num(gift.year)].filter(Boolean).join(', ') : t('gv.someone')}
                                    <br />
                                    <span className="mu">{date(gift.at)}</span>
                                </span>
                                <strong className="x" style={{ fontSize: 30 }}>
                                    {money(gift.amount)}
                                </strong>
                            </div>
                        ))}
                    </section>
                </div>
                <aside>{fund.status === 'open' ? <Give {...props} /> : <p style={{ fontSize: 24, fontWeight: 600 }}>{t('gv.closed')}</p>}</aside>
            </div>
        </Screen>
    );
}
