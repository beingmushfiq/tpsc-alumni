import { useForm } from '@inertiajs/react';
import { useText } from '../../lib/text';
import { TextArea } from '../../parts/area';
import { Field, TextField } from '../../parts/field';
import { Screen } from '../../parts/shell';
import type { Category } from './index';

type Club = {
    id: number;
    name_bn: string;
    name_en: string;
    slug: string;
    category: Category;
    about: string | null;
    join_rule: 'open' | 'request';
    status: 'active' | 'closed';
};
const address = (name: string) =>
    name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

export default function ClubForm({ club, categories }: { club: Club | null; categories: Category[] }) {
    const { t } = useText();
    const form = useForm({
        id: club?.id ?? null,
        name_bn: club?.name_bn ?? '',
        name_en: club?.name_en ?? '',
        slug: club?.slug ?? '',
        category: club?.category ?? ('skill' as Category),
        about: club?.about ?? '',
        join_rule: club?.join_rule ?? ('open' as Club['join_rule']),
        status: club?.status ?? ('active' as Club['status']),
    });
    const { data, setData, errors } = form;
    const choice = (id: 'category' | 'join_rule' | 'status', label: string, options: [string, string][]) => (
        <Field id={id} label={label} error={errors[id]}>
            {(tied) => (
                <select className="in" value={data[id]} onChange={(event) => setData({ ...data, [id]: event.target.value })} {...tied}>
                    {options.map(([value, name]) => (
                        <option key={value} value={value}>
                            {name}
                        </option>
                    ))}
                </select>
            )}
        </Field>
    );

    return (
        <Screen title={t(club ? 'jb.edit' : 'cl.new')}>
            <h1 className="x h">{t(club ? 'jb.edit' : 'cl.new')}</h1>
            <form
                className="narrow"
                onSubmit={(event) => {
                    event.preventDefault();
                    form.post('/clubs');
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
                    maxLength={150}
                    error={errors.name_en}
                    value={data.name_en}
                    // The address follows the name until someone writes their own.
                    onText={(value) => setData({ ...data, name_en: value, slug: data.slug === address(data.name_en) ? address(value) : data.slug })}
                />
                <TextField
                    id="slug"
                    label={t('cl.slug')}
                    note={`/clubs/${data.slug}`}
                    maxLength={120}
                    error={errors.slug}
                    value={data.slug}
                    onText={(value) => setData('slug', value)}
                />
                {choice(
                    'category',
                    t('cl.category'),
                    categories.map((category) => [category, t(`cc.${category}`)]),
                )}
                <TextArea
                    id="about"
                    label={t('ev.about')}
                    optional
                    error={errors.about}
                    value={data.about}
                    onText={(value) => setData('about', value)}
                />
                {choice('join_rule', t('cl.rule'), [
                    ['open', t('cl.ruleOpen')],
                    ['request', t('cl.ruleAsk')],
                ])}
                {choice('status', t('ev.state'), [
                    ['active', t('cl.active')],
                    ['closed', t('cl.closed')],
                ])}
                <button className="btn" style={{ marginTop: 34 }} disabled={form.processing}>
                    {t('form.save')}
                </button>
            </form>
        </Screen>
    );
}
