import { useForm } from '@inertiajs/react';
import { type ComponentProps } from 'react';
import { useText } from '../../lib/text';
import { TextArea } from '../../parts/area';
import { Field, TextField } from '../../parts/field';
import { Screen } from '../../parts/shell';

type Status = 'draft' | 'published' | 'finished' | 'cancelled';
type Event = {
    id: number;
    title_bn: string;
    title_en: string;
    about: string | null;
    venue: string | null;
    seat_limit: number | null;
    status: Status;
    starts: string;
    ends: string | null;
    closes: string | null;
    refund_until: string | null;
    price: number | null;
    guest: number | null;
    people: number;
};

export default function EventForm({ event }: { event: Event | null }) {
    const { t } = useText();
    const form = useForm({
        id: event?.id ?? null,
        title_bn: event?.title_bn ?? '',
        title_en: event?.title_en ?? '',
        about: event?.about ?? '',
        venue: event?.venue ?? '',
        starts: event?.starts ?? '',
        ends: event?.ends ?? '',
        closes: event?.closes ?? '',
        refund_until: event?.refund_until ?? '',
        seat_limit: String(event?.seat_limit ?? ''),
        price: String(event?.price ?? 0),
        guest: String(event?.guest ?? ''),
        status: event?.status ?? ('published' as Status),
    });
    const { data, setData, errors } = form;
    const field = (
        id: 'title_bn' | 'title_en' | 'venue' | 'starts' | 'ends' | 'closes' | 'refund_until' | 'seat_limit' | 'price' | 'guest',
        label: string,
        rest: Partial<ComponentProps<typeof TextField>> = {},
    ) => <TextField id={id} label={label} error={errors[id]} value={data[id]} onText={(value) => setData(id, value)} {...rest} />;

    return (
        <Screen title={t(event ? 'jb.edit' : 'ev.new')}>
            <h1 className="x h">{t(event ? 'jb.edit' : 'ev.new')}</h1>
            {!!event?.people && <p style={{ marginTop: 16, fontWeight: 600 }}>{t('ev.already', { n: event.people })}</p>}
            <form
                className="narrow"
                onSubmit={(submit) => {
                    submit.preventDefault();
                    form.post('/events');
                }}
            >
                {field('title_bn', t('ev.nameBn'), { maxLength: 200 })}
                {field('title_en', t('ev.nameEn'), { maxLength: 200, optional: true })}
                <TextArea
                    id="about"
                    label={t('ev.about')}
                    optional
                    max={6000}
                    height={200}
                    error={errors.about}
                    value={data.about}
                    onText={(value) => setData('about', value)}
                />
                {field('venue', t('ev.venue'), { maxLength: 200, optional: true })}
                {field('starts', t('ev.starts'), { type: 'datetime-local' })}
                {field('ends', t('ev.ends'), { type: 'datetime-local', optional: true })}
                {field('closes', t('reunion.closes'), { type: 'date', optional: true })}
                {field('price', t('ev.price'), { type: 'number', min: 0, note: t('ev.priceNote') })}
                {field('guest', t('ev.guestPrice'), { type: 'number', min: 0, optional: true, note: t('ev.guestNote') })}
                {Number(data.price) + Number(data.guest) > 0 && field('refund_until', t('ev.refund'), { type: 'date', optional: true })}
                {field('seat_limit', t('ev.limit'), { type: 'number', min: 1, optional: true })}
                <Field id="status" label={t('ev.state')} error={errors.status}>
                    {(tied) => (
                        <select className="in" value={data.status} onChange={(change) => setData('status', change.target.value as Status)} {...tied}>
                            {(['draft', 'published', 'finished', 'cancelled'] as const).map((status) => (
                                <option key={status} value={status}>
                                    {t(`ev.${status}`)}
                                </option>
                            ))}
                        </select>
                    )}
                </Field>
                <button className="btn" style={{ marginTop: 34 }} disabled={form.processing}>
                    {t('form.save')}
                </button>
            </form>
        </Screen>
    );
}
