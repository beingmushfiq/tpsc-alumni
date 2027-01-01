import { router, useForm } from '@inertiajs/react';
import { useText } from '../../lib/text';
import type { Places } from '../../lib/types';
import { Field, TextField } from '../../parts/field';
import { Choice } from '../../parts/place';
import { Screen } from '../../parts/shell';
import { Problem } from '../../parts/steps';

/** The eight blood groups as large buttons, easy to hit on a phone. */
export function Groups({ groups, value, error, onChange }: { groups: string[]; value: string; error?: string; onChange: (group: string) => void }) {
    const { t } = useText();

    return (
        <fieldset aria-describedby="group-problem">
            <legend className="fd" style={{ padding: '26px 0 0' }}>
                {t('bl.group')}
            </legend>
            <div className="bg">
                {groups.map((group) => (
                    <button type="button" key={group} className="x" aria-pressed={value === group} onClick={() => onChange(group)}>
                        {group}
                    </button>
                ))}
            </div>
            <Problem id="group-problem" text={error} />
        </fieldset>
    );
}

type Donor = { blood_group: string; district: string; area: string | null; last_donated_on: string | null; is_available: boolean };

export default function DonorPage({ districts, groups, donor }: { districts: Places; groups: string[]; donor: Donor | null }) {
    const { t } = useText();
    const form = useForm({
        blood_group: donor?.blood_group ?? '',
        district: donor?.district ?? '',
        area: donor?.area ?? '',
        last_donated_on: donor?.last_donated_on ?? '',
        is_available: donor?.is_available ?? true,
    });
    const { data, setData, errors } = form;

    return (
        <Screen title={t('bl.be')}>
            <h1 className="x h">{donor ? t('bl.change') : t('bl.be')}</h1>
            <p style={{ fontSize: 21, marginTop: 14, maxWidth: '34em' }}>{t('bl.donorNote')}</p>
            <form
                className="narrow"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.post('/blood/donor');
                }}
            >
                <Groups groups={groups} value={data.blood_group} error={errors.blood_group} onChange={(group) => setData('blood_group', group)} />
                <Field id="district" label={t('place.district')} error={errors.district}>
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
                    id="last"
                    type="date"
                    label={t('bl.last')}
                    optional
                    error={errors.last_donated_on}
                    value={data.last_donated_on}
                    onText={(value) => setData('last_donated_on', value)}
                />
                <label className="pick">
                    <input type="checkbox" checked={data.is_available} onChange={(event) => setData('is_available', event.target.checked)} />
                    {t('bl.available')}
                </label>
                <div className="act" style={{ marginTop: 34 }}>
                    <button className="btn" disabled={form.processing}>
                        {t('form.save')}
                    </button>
                    {donor && (
                        <button type="button" className="sm r" onClick={() => router.delete('/blood/donor')}>
                            {t('bl.stop')}
                        </button>
                    )}
                </div>
            </form>
        </Screen>
    );
}
