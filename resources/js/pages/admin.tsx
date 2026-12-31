import { router, useForm } from '@inertiajs/react';
import { useShared, useText } from '../lib/text';
import { Screen } from '../parts/shell';
import { Problem } from '../parts/steps';

type Reunion = Record<
    | 'date'
    | 'closes'
    | 'refund_until'
    | 'seat_limit'
    | 'recent_from'
    | 'alumnus'
    | 'alumnus_recent'
    | 'spouse'
    | 'child'
    | 'guest'
    | 'bkash_number'
    | 'nagad_number',
    string | number | null
> & { status: string };
type Role = 'super_admin' | 'treasurer' | 'event_manager' | 'batch_representative' | 'gate_volunteer';
type Props = {
    stats: {
        members: number;
        pending: number;
        people: number;
        confirmedMoney: number;
        entered: number;
        tshirts: Record<string, number>;
        foods: Partial<Record<'regular' | 'no_beef' | 'vegetarian', number>>;
    };
    reunion: Reunion;
    roles: { id: number; role: Role; year: number | null; name: string | null; phone: string }[] | null;
    offers: { id: number; name: string | null; phone: string; year: number }[] | null;
};
const ROLES: Role[] = ['super_admin', 'treasurer', 'event_manager', 'batch_representative', 'gate_volunteer'];
const STATES = ['draft', 'published', 'finished', 'cancelled'] as const;

export default function Admin({ stats, reunion, roles, offers }: Props) {
    const { t, num, money } = useText();
    const { errors } = useShared();
    const { bkash_number, nagad_number, ...event } = reunion;
    const form = useForm<Record<string, string | number | null>>(event);
    const numbers = useForm<Record<string, string>>({ bkash_number: String(bkash_number ?? ''), nagad_number: String(nagad_number ?? '') });
    const role = useForm({ phone: '', role: 'gate_volunteer' as Role, year: '' });
    const field = (name: string, label: string, type: 'date' | 'number') => (
        <div key={name}>
            <label className="fd">
                {label}
                <input
                    className="in"
                    type={type}
                    min={type === 'number' ? 0 : undefined}
                    value={form.data[name] ?? ''}
                    onChange={(change) => form.setData(name, change.target.value || null)}
                    aria-invalid={!!form.errors[name]}
                    aria-describedby={`${name}-problem`}
                />
            </label>
            <Problem id={`${name}-problem`} text={form.errors[name]} />
        </div>
    );
    const numbersOf: [string, string][] = [
        [t('admin.members'), num(stats.members)],
        [t('admin.pending'), num(stats.pending)],
        [t('admin.people'), num(stats.people)],
        [t('admin.money'), money(stats.confirmedMoney)],
        [t('admin.entered'), num(stats.entered)],
    ];
    const orders = [
        ...Object.entries(stats.tshirts).map(([size, total]) => `${size}: ${num(total)}`),
        ...Object.entries(stats.foods).map(([food, total]) => `${t(`food.${food as 'regular'}`)}: ${num(total)}`),
    ];

    return (
        <Screen title={t('nav.admin')}>
            <h1 className="x h">{t('nav.admin')}</h1>
            <dl className="stats">
                {numbersOf.map(([label, value]) => (
                    <div key={label} style={{ display: 'flex', flexDirection: 'column-reverse', justifyContent: 'flex-end' }}>
                        <dt>{label}</dt>
                        <dd className="x">{value}</dd>
                    </div>
                ))}
            </dl>
            <div className="row">
                <p>{orders.length ? orders.join(', ') : t('admin.noOrders')}</p>
                <a href="/admin/people/export" className="sm">
                    {t('list.excel')}
                </a>
            </div>

            {offers && offers.length > 0 && (
                <section style={{ marginTop: 50 }}>
                    <h2 className="x h2">{t('admin.offers')}</h2>
                    <p style={{ margin: '8px 0 18px' }}>{t('admin.offersNote')}</p>
                    <Problem id="offer-problem" text={errors.offer} />
                    {offers.map((offer) => (
                        <div className="row" key={offer.id}>
                            <span>
                                <strong style={{ fontWeight: 600, fontSize: 23 }}>
                                    {offer.name}, {num(offer.year)}
                                </strong>
                                <br />
                                <span className="mu">{offer.phone}</span>
                            </span>
                            <span className="act">
                                <button
                                    type="button"
                                    className="sm k"
                                    onClick={() => router.post(`/admin/offers/${offer.id}`, { status: 'accepted' }, { preserveScroll: true })}
                                >
                                    {t('admin.accept')}
                                </button>
                                <button
                                    type="button"
                                    className="sm r"
                                    onClick={() => router.post(`/admin/offers/${offer.id}`, { status: 'declined' }, { preserveScroll: true })}
                                >
                                    {t('admin.decline')}
                                </button>
                            </span>
                        </div>
                    ))}
                </section>
            )}

            <form
                style={{ marginTop: 60 }}
                onSubmit={(submit) => {
                    submit.preventDefault();
                    form.post('/admin/reunion', { preserveScroll: true });
                }}
            >
                <h2 className="x h2">{t('admin.reunion')}</h2>
                <p style={{ marginTop: 8, maxWidth: '40em' }}>{t('admin.reunionNote')}</p>
                <div className="fields">
                    <label className="fd">
                        {t('admin.state')}
                        <select className="in" value={form.data.status ?? ''} onChange={(change) => form.setData('status', change.target.value)}>
                            {STATES.map((state) => (
                                <option key={state} value={state}>
                                    {t(`event.${state}`)}
                                </option>
                            ))}
                        </select>
                    </label>
                    {field('date', t('admin.date'), 'date')}
                    {field('closes', t('admin.closes'), 'date')}
                    {field('refund_until', t('admin.refundUntil'), 'date')}
                    {field('seat_limit', t('admin.seats'), 'number')}
                </div>
                <h3 className="x" style={{ fontSize: 30, marginTop: 44 }}>
                    {t('admin.prices')}
                </h3>
                <p>{t('admin.pricesNote')}</p>
                <div className="fields">
                    {field('alumnus', t('type.alumnus'), 'number')}
                    {field('alumnus_recent', t('admin.recent', { year: num(form.data.recent_from ?? '') }), 'number')}
                    {field('recent_from', t('admin.recentFrom'), 'number')}
                    {field('spouse', t('type.spouse'), 'number')}
                    {field('child', t('type.child'), 'number')}
                    {field('guest', t('type.guest'), 'number')}
                </div>
                <button className="btn" style={{ marginTop: 34 }} disabled={form.processing}>
                    {t('form.save')}
                </button>
            </form>

            {roles && (
                <div className="halves" style={{ marginTop: 80 }}>
                    <section>
                        <h2 className="x h2" style={{ marginBottom: 16 }}>
                            {t('admin.roles')}
                        </h2>
                        <Problem id="roles-problem" text={errors.role && !role.errors.role ? errors.role : undefined} />
                        {roles.map((item) => (
                            <div className="row" key={item.id}>
                                <span>
                                    <strong style={{ fontWeight: 600, fontSize: 21 }}>{item.name ?? item.phone}</strong>
                                    <br />
                                    <span className="mu">
                                        {t(`role.${item.role}`)}
                                        {item.year ? `, ${num(item.year)}` : ''}
                                    </span>
                                </span>
                                <button
                                    type="button"
                                    className="sm r"
                                    onClick={() => router.delete(`/admin/roles/${item.id}`, { preserveScroll: true })}
                                >
                                    {t('admin.remove')}
                                </button>
                            </div>
                        ))}
                        <form
                            className="person"
                            onSubmit={(submit) => {
                                submit.preventDefault();
                                role.post('/admin/roles', { preserveScroll: true, onSuccess: () => role.reset() });
                            }}
                        >
                            <h3 className="x" style={{ fontSize: 30 }}>
                                {t('admin.addRole')}
                            </h3>
                            <label className="fd">
                                {t('person.phone')}
                                <input
                                    className="in"
                                    type="tel"
                                    value={role.data.phone}
                                    onChange={(change) => role.setData('phone', change.target.value)}
                                />
                            </label>
                            <Problem id="role-phone" text={role.errors.phone} />
                            <label className="fd">
                                {t('admin.role')}
                                <select
                                    className="in"
                                    value={role.data.role}
                                    onChange={(change) => role.setData('role', change.target.value as Role)}
                                >
                                    {ROLES.map((name) => (
                                        <option key={name} value={name}>
                                            {t(`role.${name}`)}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            {role.data.role === 'batch_representative' && (
                                <label className="fd">
                                    {t('batch.short')}
                                    <input
                                        className="in"
                                        type="number"
                                        placeholder="2005"
                                        value={role.data.year}
                                        onChange={(change) => role.setData('year', change.target.value)}
                                    />
                                </label>
                            )}
                            <Problem id="role-year" text={role.errors.year ?? role.errors.role} />
                            <button className="sm k" style={{ marginTop: 22 }} disabled={role.processing}>
                                {t('admin.addRole')}
                            </button>
                        </form>
                    </section>
                    <form
                        onSubmit={(submit) => {
                            submit.preventDefault();
                            numbers.post('/admin/numbers', { preserveScroll: true });
                        }}
                    >
                        <h2 className="x h2">{t('admin.numbers')}</h2>
                        <p style={{ marginTop: 8 }}>{t('admin.numbersNote')}</p>
                        {(['bkash', 'nagad'] as const).map((method) => (
                            <div key={method}>
                                <label className="fd">
                                    {t(`pay.${method}`)}
                                    <input
                                        className="in"
                                        type="tel"
                                        placeholder="01XXXXXXXXX"
                                        value={numbers.data[`${method}_number`]}
                                        onChange={(change) => numbers.setData(`${method}_number`, change.target.value)}
                                    />
                                </label>
                                <Problem id={`${method}-problem`} text={numbers.errors[`${method}_number`]} />
                            </div>
                        ))}
                        <button className="sm k" style={{ marginTop: 22 }} disabled={numbers.processing}>
                            {t('form.save')}
                        </button>
                    </form>
                </div>
            )}
        </Screen>
    );
}
