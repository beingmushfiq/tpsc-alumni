import { useText } from '../lib/text';
import { TextField } from './field';
import { Problem } from './steps';

export type Numbers = { bkash?: string; nagad?: string };
export const emptyPayment = (numbers: Numbers) => ({
    method: Object.keys(numbers)[0] ?? 'bkash',
    transaction_id: '',
    sender_phone: '',
});
type Payment = ReturnType<typeof emptyPayment>;

/** Where to send the money and what to write down afterwards. The treasurer matches it by hand. */
export function PayFields({
    numbers,
    amount,
    data,
    errors,
    onChange,
}: {
    numbers: Numbers;
    amount: number;
    data: Payment;
    errors: Partial<Record<string, string>>;
    onChange: (part: Partial<Payment>) => void;
}) {
    const { t, money } = useText();
    const methods = Object.keys(numbers) as (keyof Numbers)[];
    const method = data.method as keyof Numbers;

    if (methods.length === 0) {
        return <p style={{ marginTop: 20, fontWeight: 600 }}>{t('pay.noNumber')}</p>;
    }

    return (
        <fieldset style={{ marginTop: 30, borderTop: '2px solid var(--ink)', paddingTop: 20 }}>
            <p className="x h2">{t('pay.heading', { amount: money(amount) })}</p>
            <p style={{ marginTop: 8 }}>{t('pay.note')}</p>
            <div role="group" aria-label={t('pay.method')} className="act" style={{ marginTop: 18 }}>
                {methods.map((key) => (
                    <button type="button" key={key} className="sm" aria-pressed={method === key} onClick={() => onChange({ method: key })}>
                        {t(`pay.${key}`)}
                    </button>
                ))}
            </div>
            <p style={{ marginTop: 18 }}>{t('pay.to', { method: t(`pay.${method}`) })}</p>
            <p className="x" style={{ fontSize: 44, lineHeight: 1.1, userSelect: 'all' }}>
                {numbers[method]?.replace(/^\+88/, '')}
            </p>
            <Problem id="method-problem" text={errors.method} />
            <TextField
                id="transaction_id"
                label={t('pay.id')}
                autoCapitalize="characters"
                autoComplete="off"
                maxLength={20}
                error={errors.transaction_id}
                value={data.transaction_id}
                onText={(value) => onChange({ transaction_id: value.trim() })}
            />
            <TextField
                id="sender_phone"
                label={t('pay.from')}
                type="tel"
                inputMode="tel"
                placeholder="01XXXXXXXXX"
                error={errors.sender_phone}
                value={data.sender_phone}
                onText={(value) => onChange({ sender_phone: value })}
            />
        </fieldset>
    );
}
