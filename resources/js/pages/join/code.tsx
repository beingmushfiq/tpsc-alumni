import { router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { useText } from '../../lib/text';
import { Problem, Steps } from '../../parts/steps';

export default function Code({ phone }: { phone: string }) {
    const { t } = useText();
    const form = useForm({ code: '' });
    const [again, setAgain] = useState('');
    const resend = () =>
        router.post(
            '/join',
            { phone },
            { onSuccess: () => setAgain(t('join.sentAgain')), onError: (errors) => setAgain(Object.values(errors)[0] ?? '') },
        );

    return (
        <Steps
            title={t('join.title')}
            step={2}
            back="/join"
            submit={() => form.post('/join/code')}
            foot={
                <button className="btn w" disabled={form.processing}>
                    {t('join.confirm')}
                </button>
            }
        >
            <h1 className="x">{t('join.code')}</h1>
            <p className="mu">{t('join.codeNote')}</p>
            <p style={{ fontWeight: 600 }}>{phone}</p>
            <label className="fd">
                {t('join.codeLabel')}
                <input
                    className="in"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    maxLength={6}
                    placeholder="000000"
                    style={{ fontSize: 58, height: 92, letterSpacing: 12 }}
                    value={form.data.code}
                    onChange={(event) => form.setData('code', event.target.value)}
                    aria-invalid={!!form.errors.code}
                    aria-describedby="code-problem"
                />
            </label>
            <Problem id="code-problem" text={form.errors.code} />
            <button type="button" className="sm" style={{ marginTop: 26 }} onClick={resend}>
                {t('join.again')}
            </button>
            <p role="status" style={{ marginTop: 10 }}>
                {again}
            </p>
        </Steps>
    );
}
