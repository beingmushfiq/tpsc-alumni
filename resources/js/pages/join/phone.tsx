import { Link, useForm } from '@inertiajs/react';
import { useText } from '../../lib/text';
import { Problem, Steps } from '../../parts/steps';

export default function Phone() {
    const { t } = useText();
    const form = useForm({ phone: '' });

    return (
        <Steps
            title={t('join.title')}
            step={1}
            submit={() => form.post('/join')}
            foot={
                <button className="btn w" disabled={form.processing}>
                    {t('join.send')}
                </button>
            }
        >
            <h1 className="x">{t('join.phone')}</h1>
            <p className="mu">{t('join.phoneNote')}</p>
            <label className="fd">
                {t('person.phone')}
                <input
                    className="in"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="01XXXXXXXXX"
                    style={{ fontSize: 34, height: 70 }}
                    value={form.data.phone}
                    onChange={(event) => form.setData('phone', event.target.value)}
                    aria-invalid={!!form.errors.phone}
                    aria-describedby="phone-problem"
                />
            </label>
            <Problem id="phone-problem" text={form.errors.phone} />
            <p style={{ marginTop: 30 }}>
                <Link href="/login">{t('join.haveAccount')}</Link>
            </p>
        </Steps>
    );
}
