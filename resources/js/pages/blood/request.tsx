import { useForm } from '@inertiajs/react';
import { useText } from '../../lib/text';
import type { Places } from '../../lib/types';
import { Field, TextField } from '../../parts/field';
import { Choice } from '../../parts/place';
import { Screen } from '../../parts/shell';
import { Groups } from './donor';

export default function Ask({ districts, groups, phone }: { districts: Places; groups: string[]; phone: string }) {
    const { t, num } = useText();
    const form = useForm({ blood_group: '', bags: 1, hospital: '', district: '', area: '', contact_phone: phone, needed_by: '', note: '' });
    const { data, setData, errors } = form;

    return (
        <Screen title={t('bl.ask')}>
            <h1 className="x h">{t('bl.ask')}</h1>
            <form
                className="narrow"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.post('/blood/request');
                }}
            >
                <Groups groups={groups} value={data.blood_group} error={errors.blood_group} onChange={(group) => setData('blood_group', group)} />
                <Field id="bags" label={t('bl.howMany')} error={errors.bags}>
                    {(tied) => (
                        <select className="in" value={data.bags} onChange={(event) => setData('bags', Number(event.target.value))} {...tied}>
                            {Array.from({ length: 10 }, (_, at) => at + 1).map((bags) => (
                                <option key={bags} value={bags}>
                                    {num(bags)}
                                </option>
                            ))}
                        </select>
                    )}
                </Field>
                <TextField
                    id="hospital"
                    label={t('bl.hospital')}
                    error={errors.hospital}
                    maxLength={200}
                    value={data.hospital}
                    onText={(value) => setData('hospital', value)}
                />
                <Field id="district" label={t('bl.hospitalDistrict')} error={errors.district}>
                    {(tied) => (
                        <Choice options={districts} empty="" value={data.district} onChange={(value) => setData('district', value)} {...tied} />
                    )}
                </Field>
                <TextField
                    id="area"
                    label={t('place.area')}
                    optional
                    error={errors.area}
                    maxLength={100}
                    value={data.area}
                    onText={(value) => setData('area', value)}
                />
                <TextField
                    id="needed_by"
                    type="datetime-local"
                    label={t('bl.when')}
                    error={errors.needed_by}
                    value={data.needed_by}
                    onText={(value) => setData('needed_by', value)}
                />
                <TextField
                    id="contact_phone"
                    type="tel"
                    label={t('bl.contact')}
                    note={t('bl.contactNote')}
                    error={errors.contact_phone}
                    value={data.contact_phone}
                    onText={(value) => setData('contact_phone', value)}
                />
                <TextField
                    id="note"
                    label={t('bl.note')}
                    optional
                    error={errors.note}
                    maxLength={500}
                    value={data.note}
                    onText={(value) => setData('note', value)}
                />
                <p style={{ margin: '34px 0 16px' }}>{t('bl.emergency')}</p>
                <button className="btn" disabled={form.processing}>
                    {t('bl.send')}
                </button>
            </form>
        </Screen>
    );
}
