import { useForm } from '@inertiajs/react';
import { useText } from '../../lib/text';
import type { Places } from '../../lib/types';
import { Field, TextField } from '../../parts/field';
import { Choice } from '../../parts/place';
import { Screen } from '../../parts/shell';
import type { Job } from './index';

type Props = { fields: Places; places: Places; job: (Job & { description: string; how_to_apply: string }) | null };

export default function JobForm({ fields, places, job }: Props) {
    const { t } = useText();
    const form = useForm({
        id: job?.id ?? null,
        title: job?.title ?? '',
        company: job?.company ?? '',
        city: job?.city ?? '',
        field: job?.field ?? '',
        type: job?.type ?? 'full_time',
        description: job?.description ?? '',
        how_to_apply: job?.how_to_apply ?? '',
        deadline: job?.deadline ?? '',
    });
    const { data, setData, errors } = form;

    return (
        <Screen title={t('jb.post')}>
            <h1 className="x h">{t('jb.post')}</h1>
            <form
                className="narrow"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.post('/jobs');
                }}
            >
                <TextField
                    id="title"
                    label={t('jb.title')}
                    error={errors.title}
                    maxLength={200}
                    value={data.title}
                    onText={(value) => setData('title', value)}
                />
                <TextField
                    id="company"
                    label={t('jb.company')}
                    error={errors.company}
                    maxLength={150}
                    value={data.company}
                    onText={(value) => setData('company', value)}
                />
                <Field id="city" label={t('jb.place')} error={errors.city}>
                    {(tied) => <Choice options={places} empty="" value={data.city} onChange={(value) => setData('city', value)} {...tied} />}
                </Field>
                <Field id="field" label={t('jb.field')} error={errors.field}>
                    {(tied) => <Choice options={fields} empty="" value={data.field} onChange={(value) => setData('field', value)} {...tied} />}
                </Field>
                <Field id="type" label={t('jb.type')} error={errors.type}>
                    {(tied) => (
                        <select className="in" value={data.type} onChange={(event) => setData('type', event.target.value as Job['type'])} {...tied}>
                            {(['full_time', 'part_time', 'internship', 'contract', 'remote'] as const).map((type) => (
                                <option key={type} value={type}>
                                    {t(`jt.${type}`)}
                                </option>
                            ))}
                        </select>
                    )}
                </Field>
                <Field id="description" label={t('jb.about')} error={errors.description}>
                    {(tied) => (
                        <textarea
                            className="in"
                            style={{ minHeight: 220 }}
                            maxLength={6000}
                            value={data.description}
                            onChange={(event) => setData('description', event.target.value)}
                            {...tied}
                        />
                    )}
                </Field>
                <Field id="how_to_apply" label={t('jb.apply')} note={t('jb.applyNote')} error={errors.how_to_apply}>
                    {(tied) => (
                        <textarea
                            className="in"
                            style={{ minHeight: 110 }}
                            maxLength={1000}
                            value={data.how_to_apply}
                            onChange={(event) => setData('how_to_apply', event.target.value)}
                            {...tied}
                        />
                    )}
                </Field>
                <TextField
                    id="deadline"
                    type="date"
                    label={t('jb.deadline')}
                    error={errors.deadline}
                    value={data.deadline}
                    onText={(value) => setData('deadline', value)}
                />
                <button className="btn" style={{ marginTop: 34 }} disabled={form.processing}>
                    {t(job ? 'form.save' : 'jb.send')}
                </button>
            </form>
        </Screen>
    );
}
