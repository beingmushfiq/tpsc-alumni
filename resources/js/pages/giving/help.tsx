import { useForm } from '@inertiajs/react';
import { useText } from '../../lib/text';
import type { Words } from '../../lib/types';
import { TextArea } from '../../parts/area';
import { Field, TextField } from '../../parts/field';
import { Screen } from '../../parts/shell';

export type Application = {
    id: number;
    fund: Words;
    applicant_name: string;
    details: string;
    amount_requested: number | null;
    amount_approved: number | null;
    status: 'submitted' | 'reviewing' | 'approved' | 'declined' | 'paid';
    at: string;
};
type Props = { funds: { id: number; type: 'scholarship' | 'emergency'; name: Words }[]; own: Application[] };

export default function Help({ funds, own }: Props) {
    const { t, say, date, money } = useText();
    const form = useForm({ fund_id: String(funds[0]?.id ?? ''), applicant_name: '', details: '', amount_requested: '' });
    const { data, setData, errors } = form;

    return (
        <Screen title={t('gh.heading')}>
            <h1 className="x h">{t('gh.heading')}</h1>
            <p style={{ fontSize: 21, marginTop: 18, maxWidth: '36em' }}>{t('gh.private')}</p>
            {own.length > 0 && (
                <section className="part">
                    <h2 className="x h2" style={{ marginBottom: 16 }}>
                        {t('gh.mine')}
                    </h2>
                    {own.map((item) => (
                        <div key={item.id} className="row">
                            <span style={{ fontSize: 20 }}>
                                <strong style={{ fontWeight: 600 }}>{item.applicant_name}</strong>, {say(item.fund)}
                                <br />
                                <span className="mu">{date(item.at)}</span>
                            </span>
                            <strong style={{ fontWeight: 600 }}>
                                {t(`gs.${item.status}`)}
                                {item.amount_approved !== null && `, ${money(item.amount_approved)}`}
                            </strong>
                        </div>
                    ))}
                </section>
            )}
            {funds.length === 0 ? (
                <p style={{ fontSize: 24, marginTop: 40 }}>{t('gh.none')}</p>
            ) : (
                <form
                    className="narrow"
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.post('/giving/help', { onSuccess: () => form.reset() });
                    }}
                >
                    <Field id="fund_id" label={t('gh.fund')} error={errors.fund_id}>
                        {(tied) => (
                            <select className="in" value={data.fund_id} onChange={(event) => setData('fund_id', event.target.value)} {...tied}>
                                {funds.map((fund) => (
                                    <option key={fund.id} value={fund.id}>
                                        {say(fund.name)}
                                    </option>
                                ))}
                            </select>
                        )}
                    </Field>
                    <TextField
                        id="applicant_name"
                        label={t('gh.who')}
                        maxLength={150}
                        error={errors.applicant_name}
                        value={data.applicant_name}
                        onText={(value) => setData('applicant_name', value)}
                    />
                    <TextArea
                        id="details"
                        label={t('gh.details')}
                        height={200}
                        error={errors.details}
                        value={data.details}
                        onText={(value) => setData('details', value)}
                    />
                    <TextField
                        id="amount_requested"
                        type="number"
                        min={1}
                        label={t('gh.amount')}
                        optional
                        error={errors.amount_requested}
                        value={data.amount_requested}
                        onText={(value) => setData('amount_requested', value)}
                    />
                    <button className="btn" style={{ marginTop: 34 }} disabled={form.processing}>
                        {t('gh.send')}
                    </button>
                </form>
            )}
        </Screen>
    );
}
