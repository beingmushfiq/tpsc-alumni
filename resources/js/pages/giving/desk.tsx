import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { useShared, useText } from '../../lib/text';
import { TextArea } from '../../parts/area';
import { Field, TextField } from '../../parts/field';
import { Screen } from '../../parts/shell';
import { Problem } from '../../parts/steps';
import type { Application } from './help';
import type { Fund } from './index';

type Full = Fund & { name_bn: string; name_en: string; about: string | null };
type Sent = Application & { sender: string; year: number; phone: string };
type Props = {
    admin: boolean;
    treasurer: boolean;
    funds: Full[];
    applications: Sent[];
    fees: { annual: number | null; lifetime: number | null };
    members: number;
};
const stay = { preserveScroll: true };

function FundForm({ fund, onDone }: { fund?: Full; onDone: () => void }) {
    const { t } = useText();
    const form = useForm({
        id: fund?.id ?? null,
        name_bn: fund?.name_bn ?? '',
        name_en: fund?.name_en ?? '',
        type: fund?.type ?? ('general' as Fund['type']),
        about: fund?.about ?? '',
        target_amount: String(fund?.target ?? ''),
        status: fund?.status ?? ('open' as Fund['status']),
    });
    const { data, setData, errors } = form;

    return (
        <form
            style={{ marginBottom: 40 }}
            onSubmit={(event) => {
                event.preventDefault();
                form.post('/funds', { ...stay, onSuccess: onDone });
            }}
        >
            <TextField
                id="name_bn"
                label={t('ev.nameBn')}
                maxLength={150}
                error={errors.name_bn}
                value={data.name_bn}
                onText={(value) => setData('name_bn', value)}
            />
            <TextField
                id="name_en"
                label={t('ev.nameEn')}
                optional
                maxLength={150}
                error={errors.name_en}
                value={data.name_en}
                onText={(value) => setData('name_en', value)}
            />
            <Field id="type" label={t('gd.type')} error={errors.type}>
                {(tied) => (
                    <select className="in" value={data.type} onChange={(event) => setData('type', event.target.value as Fund['type'])} {...tied}>
                        {(['general', 'scholarship', 'emergency'] as const).map((type) => (
                            <option key={type} value={type}>
                                {t(`gt.${type}`)}
                            </option>
                        ))}
                    </select>
                )}
            </Field>
            <TextArea id="about" label={t('ev.about')} optional error={errors.about} value={data.about} onText={(value) => setData('about', value)} />
            <TextField
                id="target_amount"
                type="number"
                min={1}
                label={t('gd.target')}
                optional
                error={errors.target_amount}
                value={data.target_amount}
                onText={(value) => setData('target_amount', value)}
            />
            <Field id="status" label={t('ev.state')} error={errors.status}>
                {(tied) => (
                    <select
                        className="in"
                        value={data.status}
                        onChange={(event) => setData('status', event.target.value as Fund['status'])}
                        {...tied}
                    >
                        <option value="open">{t('gd.open')}</option>
                        <option value="closed">{t('gv.closed')}</option>
                    </select>
                )}
            </Field>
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

function Spend({ funds }: { funds: Full[] }) {
    const { t, say } = useText();
    const form = useForm({ fund_id: String(funds[0]?.id ?? ''), title: '', amount: '', spent_on: '' });
    const { data, setData, errors } = form;

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                form.post('/funds/expenses', { ...stay, onSuccess: () => form.reset('title', 'amount') });
            }}
        >
            <h2 className="x h2">{t('gd.spend')}</h2>
            <p style={{ marginTop: 8 }}>{t('gd.spendNote')}</p>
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
                id="title"
                label={t('gd.what')}
                maxLength={200}
                error={errors.title}
                value={data.title}
                onText={(value) => setData('title', value)}
            />
            <TextField
                id="amount"
                type="number"
                min={1}
                label={t('gv.amount')}
                error={errors.amount}
                value={data.amount}
                onText={(value) => setData('amount', value)}
            />
            <TextField
                id="spent_on"
                type="date"
                label={t('gd.on')}
                error={errors.spent_on}
                value={data.spent_on}
                onText={(value) => setData('spent_on', value)}
            />
            <button className="sm k" style={{ marginTop: 22 }} disabled={form.processing}>
                {t('form.save')}
            </button>
        </form>
    );
}

function Fees({ fees, members }: Pick<Props, 'fees' | 'members'>) {
    const { t } = useText();
    const form = useForm({ annual: String(fees.annual ?? ''), lifetime: String(fees.lifetime ?? '') });

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                form.post('/membership/fees', stay);
            }}
        >
            <h2 className="x h2">{t('gd.fees')}</h2>
            <p style={{ marginTop: 8 }}>{t('gd.feesNote', { n: members })}</p>
            {(['annual', 'lifetime'] as const).map((plan) => (
                <TextField
                    key={plan}
                    id={plan}
                    type="number"
                    min={1}
                    label={t(`ms.${plan}`)}
                    optional
                    error={form.errors[plan]}
                    value={form.data[plan]}
                    onText={(value) => form.setData(plan, value)}
                />
            ))}
            <button className="sm k" style={{ marginTop: 22 }} disabled={form.processing}>
                {t('form.save')}
            </button>
        </form>
    );
}

function Decide({ item, admin, treasurer }: { item: Sent; admin: boolean; treasurer: boolean }) {
    const { t, say, num, money, date } = useText();
    const form = useForm({ status: 'approved', amount_approved: String(item.amount_requested ?? '') });
    const waiting = item.status === 'submitted' || item.status === 'reviewing';

    return (
        <article style={{ borderTop: '2px solid var(--ink)', padding: '20px 0 34px' }}>
            <h3 style={{ fontSize: 24, fontWeight: 600 }}>
                {item.applicant_name}, {say(item.fund)}
            </h3>
            <p className="mu">
                {item.sender}, {num(item.year)}, <a href={`tel:${item.phone}`}>{item.phone}</a>, {date(item.at)}
            </p>
            <p style={{ marginTop: 10, maxWidth: '36em', whiteSpace: 'pre-line' }}>{item.details}</p>
            {item.amount_requested !== null && (
                <p style={{ marginTop: 8, fontWeight: 600 }}>{t('gd.asked', { sum: money(item.amount_requested) })}</p>
            )}
            {waiting && admin ? (
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        form.post(`/funds/help/${item.id}`, stay);
                    }}
                >
                    <TextField
                        id={`approve-${item.id}`}
                        type="number"
                        min={1}
                        label={t('gd.approve')}
                        error={form.errors.amount_approved}
                        value={form.data.amount_approved}
                        onText={(value) => form.setData('amount_approved', value)}
                    />
                    <div className="act" style={{ marginTop: 16 }}>
                        <button className="sm k" disabled={form.processing}>
                            {t('gd.yes')}
                        </button>
                        <button type="button" className="sm r" onClick={() => router.post(`/funds/help/${item.id}`, { status: 'declined' }, stay)}>
                            {t('gd.no')}
                        </button>
                    </div>
                </form>
            ) : (
                <p style={{ marginTop: 10, fontWeight: 600 }}>
                    {t(`gs.${item.status}`)}
                    {item.amount_approved !== null && `, ${money(item.amount_approved)}`}
                </p>
            )}
            {item.status === 'approved' && treasurer && (
                <button
                    type="button"
                    className="sm k"
                    style={{ marginTop: 14 }}
                    onClick={() => router.post(`/funds/help/${item.id}`, { status: 'paid' }, stay)}
                >
                    {t('gd.paid')}
                </button>
            )}
        </article>
    );
}

export default function FundsDesk({ admin, treasurer, funds, applications, fees, members }: Props) {
    const { t, say, money } = useText();
    const { errors } = useShared();
    const [editing, setEditing] = useState<number | 'new' | null>(null);

    return (
        <Screen title={t('nav.funds')}>
            <h1 className="x h">{t('nav.funds')}</h1>
            <div className="halves">
                <div>
                    <div className="act" style={{ justifyContent: 'space-between', marginBottom: 16 }}>
                        <h2 className="x h2">{t('gd.funds')}</h2>
                        {admin && editing !== 'new' && (
                            <button type="button" className="sm k" onClick={() => setEditing('new')}>
                                {t('gd.new')}
                            </button>
                        )}
                    </div>
                    {editing === 'new' && <FundForm onDone={() => setEditing(null)} />}
                    {funds.map((fund) =>
                        editing === fund.id ? (
                            <FundForm key={fund.id} fund={fund} onDone={() => setEditing(null)} />
                        ) : (
                            <div key={fund.id} className="row">
                                <p style={{ fontSize: 19 }}>
                                    <Link href={`/giving/${fund.id}`} style={{ fontSize: 22, fontWeight: 600 }}>
                                        {say(fund.name)}
                                    </Link>
                                    <br />
                                    {t('gd.sums', { in: money(fund.raised), out: money(fund.spent), left: money(fund.raised - fund.spent) })}
                                </p>
                                {admin && (
                                    <button type="button" className="sm" onClick={() => setEditing(fund.id)}>
                                        {t('jb.edit')}
                                    </button>
                                )}
                            </div>
                        ),
                    )}
                    <section className="part">
                        <h2 className="x h2" style={{ marginBottom: 16 }}>
                            {t('gd.help')}
                        </h2>
                        <Problem id="help-problem" text={errors.amount} />
                        {applications.length === 0 && <p>{t('gd.noHelp')}</p>}
                        {applications.map((item) => (
                            <Decide key={`${item.id}-${item.status}`} item={item} admin={admin} treasurer={treasurer} />
                        ))}
                    </section>
                </div>
                <aside style={{ display: 'grid', gap: 60 }}>
                    {treasurer && funds.length > 0 && <Spend funds={funds} />}
                    {admin && <Fees fees={fees} members={members} />}
                </aside>
            </div>
        </Screen>
    );
}
