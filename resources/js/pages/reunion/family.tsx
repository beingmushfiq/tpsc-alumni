import { useForm } from '@inertiajs/react';
import { useText } from '../../lib/text';
import { Problem, Steps } from '../../parts/steps';

type Kind = 'alumnus' | 'spouse' | 'child' | 'guest';
type Person = { type: Kind; name: string; tshirt_size: string; food_choice: 'regular' | 'no_beef' | 'vegetarian' };
type Props = {
    open: boolean;
    people: Person[];
    prices: Record<Kind, number> | null;
    limits: Record<string, number>;
    sizes: string[];
    foods: Person['food_choice'][];
};
const KINDS: Kind[] = ['alumnus', 'spouse', 'child', 'guest'];

export default function Family({ open, people, prices, limits, sizes, foods }: Props) {
    const { t, num, money } = useText();
    const form = useForm({ people });
    const errors = form.errors as Record<string, string | undefined>;
    const list = form.data.people;
    const count = (kind: Kind) => list.filter((person) => person.type === kind).length;
    const add = (kind: Kind) => {
        const next = [...list, { type: kind, name: '', tshirt_size: kind === 'child' ? 'S' : 'M', food_choice: 'regular' as const }];

        form.setData(
            'people',
            next.sort((a, b) => KINDS.indexOf(a.type) - KINDS.indexOf(b.type)),
        );
    };
    const remove = (kind: Kind) => {
        const last = list.map((person) => person.type).lastIndexOf(kind);

        form.setData(
            'people',
            list.filter((_, at) => at !== last),
        );
    };
    const change = (at: number, part: Partial<Person>) =>
        form.setData(
            'people',
            list.map((person, place) => (place === at ? { ...person, ...part } : person)),
        );

    if (!open) {
        return (
            <Steps title={t('reunion.title')} back="/me">
                <h1 className="x">{t('reunion.closed')}</h1>
                <p>{t('reunion.closedNote')}</p>
            </Steps>
        );
    }

    return (
        <Steps
            title={t('reunion.title')}
            step={4}
            back="/me"
            submit={() => form.post('/reunion/register')}
            foot={
                <>
                    <Problem id="people-problem" text={errors.people ?? (form.hasErrors ? t('form.check') : undefined)} />
                    <button className="btn w" disabled={form.processing}>
                        {prices ? t('family.toPay') : t('form.save')}
                    </button>
                </>
            }
        >
            <h1 className="x">{t('family.heading')}</h1>
            <p className="mu">{t('family.note')}</p>
            <div style={{ marginTop: 14 }}>
                {KINDS.map((kind) => (
                    <div className="cnt" key={kind}>
                        <span>
                            <strong style={{ fontSize: 21, fontWeight: 600 }}>{kind === 'alumnus' ? t('family.me') : t(`type.${kind}`)}</strong>
                            {prices && (
                                <>
                                    <br />
                                    <span className="mu">{money(prices[kind])}</span>
                                </>
                            )}
                        </span>
                        {kind !== 'alumnus' && (
                            <button
                                type="button"
                                aria-label={t('family.less', { kind: t(`type.${kind}`) })}
                                disabled={count(kind) === 0}
                                onClick={() => remove(kind)}
                            >
                                −
                            </button>
                        )}
                        <strong className="x" style={{ width: 30, textAlign: 'center', fontSize: 32 }} aria-live="polite">
                            {num(count(kind))}
                        </strong>
                        {kind !== 'alumnus' && (
                            <button
                                type="button"
                                aria-label={t('family.more', { kind: t(`type.${kind}`) })}
                                disabled={count(kind) >= limits[kind]}
                                onClick={() => add(kind)}
                            >
                                +
                            </button>
                        )}
                    </div>
                ))}
            </div>
            <h2 className="x" style={{ fontSize: 38, marginTop: 44 }}>
                {t('family.each')}
            </h2>
            {list.map((person, at) => {
                const place = list.slice(0, at + 1).filter((other) => other.type === person.type).length;
                const who = `${t(`type.${person.type}`)}${count(person.type) > 1 ? ` ${num(place)}` : ''}`;

                return (
                    <fieldset className="person" key={at}>
                        <legend className="sr-only">{who}</legend>
                        <label style={{ fontWeight: 600 }}>
                            {who}, {t('person.name')}
                            <input
                                className="in"
                                maxLength={150}
                                value={person.name}
                                onChange={(event) => change(at, { name: event.target.value })}
                                aria-invalid={!!errors[`people.${at}.name`]}
                                aria-describedby={`name-${at}`}
                            />
                        </label>
                        <Problem id={`name-${at}`} text={errors[`people.${at}.name`]} />
                        <div className="two">
                            <label className="fd">
                                {t('person.tshirt')}
                                <select
                                    className="in"
                                    value={person.tshirt_size}
                                    onChange={(event) => change(at, { tshirt_size: event.target.value })}
                                >
                                    {sizes.map((size) => (
                                        <option key={size}>{size}</option>
                                    ))}
                                </select>
                            </label>
                            <label className="fd">
                                {t('person.food')}
                                <select
                                    className="in"
                                    value={person.food_choice}
                                    onChange={(event) => change(at, { food_choice: event.target.value as Person['food_choice'] })}
                                >
                                    {foods.map((food) => (
                                        <option key={food} value={food}>
                                            {t(`food.${food}`)}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>
                    </fieldset>
                );
            })}
            {prices && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderTop: '2px solid' }}>
                    <span style={{ fontSize: 22, fontWeight: 600 }}>{t('family.total')}</span>
                    <span className="x" style={{ fontSize: 54 }}>
                        {money(list.reduce((sum, person) => sum + prices[person.type], 0))}
                    </span>
                </div>
            )}
        </Steps>
    );
}
