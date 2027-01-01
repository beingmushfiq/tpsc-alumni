import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import { readStart } from '../../lib/start';
import { useShared, useText } from '../../lib/text';
import type { Question } from '../../lib/types';
import { type Answer, QuestionField } from '../../parts/questions';
import { Problem, Steps } from '../../parts/steps';
import { YearPicker } from '../../parts/year-picker';

type Props = {
    profile: { name_bn: string | null; name_en: string | null; phone_visibility: string; year: number } | null;
    answers: Record<string, Answer>;
    questions: Question[];
    batchLocked: boolean;
    hasPassword: boolean;
};

export default function Profile({ profile, answers, questions, batchLocked, hasPassword }: Props) {
    const { t, num } = useText();
    const { lastYear } = useShared();
    const [start] = useState(readStart);
    const form = useForm({
        name: profile?.name_bn ?? profile?.name_en ?? start.name ?? '',
        year: profile?.year ?? start.year ?? 1998,
        phone_visibility: profile?.phone_visibility ?? 'request',
        password: '',
        answers: Object.fromEntries(questions.map((question) => [question.id, answers[question.id] ?? null])) as Record<string, Answer>,
    });
    const errors = form.errors as Record<string, string | undefined>;

    return (
        <Steps
            title={profile ? t('profile.edit') : t('join.title')}
            step={profile ? undefined : 3}
            back={profile ? '/me' : '/'}
            year={form.data.year}
            submit={() => form.post('/join/profile')}
            foot={
                <>
                    {form.hasErrors && <p className="er">{t('form.check')}</p>}
                    <button className="btn w" disabled={form.processing}>
                        {profile ? t('form.save') : t('form.next')}
                    </button>
                </>
            }
        >
            <h1 className="x">{profile ? t('profile.edit') : t('profile.batch')}</h1>
            <p className="mu">{batchLocked ? t('profile.locked') : t('profile.batchNote')}</p>
            <div className="join-dig dig">
                <img src="/images/campus.jpg" alt="" />
                <div className="x" aria-hidden="true">
                    {num(form.data.year)}
                </div>
            </div>
            <div style={{ marginTop: 22 }}>
                <YearPicker label={t('batch.ssc')} year={form.data.year} disabled={batchLocked} onChange={(year) => form.setData('year', year)} />
            </div>
            <input
                id="year"
                type="range"
                className="line"
                style={{ marginTop: 14 }}
                min={1947}
                max={lastYear}
                disabled={batchLocked}
                value={form.data.year}
                aria-label={t('batch.ssc')}
                aria-valuetext={num(form.data.year)}
                aria-describedby="year-problem"
                onChange={(event) => form.setData('year', Number(event.target.value))}
            />
            <Problem id="year-problem" text={errors.year} />
            <label className="fd">
                {t('profile.name')}
                <input
                    className="in"
                    autoComplete="name"
                    maxLength={150}
                    value={form.data.name}
                    onChange={(event) => form.setData('name', event.target.value)}
                    aria-invalid={!!errors.name}
                    aria-describedby="name-problem"
                />
            </label>
            <Problem id="name-problem" text={errors.name} />
            {questions.map((question) => (
                <QuestionField
                    key={question.id}
                    question={question}
                    value={form.data.answers[question.id]}
                    error={errors[`answers.${question.id}`]}
                    onChange={(value) => form.setData('answers', { ...form.data.answers, [question.id]: value })}
                />
            ))}
            <label className="fd">
                {t('profile.who')}
                <select
                    className="in"
                    style={{ fontSize: 21 }}
                    value={form.data.phone_visibility}
                    onChange={(event) => form.setData('phone_visibility', event.target.value)}
                >
                    <option value="request">{t('who.request')}</option>
                    <option value="batch">{t('who.batch')}</option>
                    <option value="members">{t('who.members')}</option>
                </select>
            </label>
            <label className="fd">
                {hasPassword ? t('profile.newPassword') : t('profile.password')}
                <input
                    className="in"
                    type="password"
                    autoComplete="new-password"
                    value={form.data.password}
                    onChange={(event) => form.setData('password', event.target.value)}
                    aria-invalid={!!errors.password}
                    aria-describedby="password-note password-problem"
                />
            </label>
            <p id="password-note" className="mu" style={{ marginTop: 8 }}>
                {hasPassword ? t('profile.passwordKeep') : t('profile.passwordNote')}
            </p>
            <Problem id="password-problem" text={errors.password} />
        </Steps>
    );
}
