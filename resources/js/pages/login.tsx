import { Link, useForm } from '@inertiajs/react';
import { useText } from '../lib/text';
import { Problem, Steps } from '../parts/steps';

export default function Login() {
    const { t } = useText();
    const form = useForm({ phone: '', password: '' });

    return (
        <Steps
            title={t('nav.login')}
            submit={() => form.post('/login', { onError: () => form.reset('password') })}
            foot={
                <>
                    <button className="btn w" disabled={form.processing}>
                        {t('nav.login')}
                    </button>
                    <Link href="/join" className="btn gh w">
                        {t('login.byCode')}
                    </Link>
                </>
            }
        >
            <h1 className="x">{t('login.heading')}</h1>
            <p className="mu">{t('login.note')}</p>
            <label className="fd">
                {t('person.phone')}
                <input
                    className="in"
                    type="tel"
                    inputMode="tel"
                    autoComplete="username"
                    placeholder="01XXXXXXXXX"
                    value={form.data.phone}
                    onChange={(event) => form.setData('phone', event.target.value)}
                    aria-invalid={!!form.errors.phone}
                    aria-describedby="phone-problem"
                />
            </label>
            <Problem id="phone-problem" text={form.errors.phone} />
            <label className="fd">
                {t('person.password')}
                <input
                    className="in"
                    type="password"
                    autoComplete="current-password"
                    value={form.data.password}
                    onChange={(event) => form.setData('password', event.target.value)}
                    aria-invalid={!!form.errors.password}
                    aria-describedby="password-problem"
                />
            </label>
            <Problem id="password-problem" text={form.errors.password} />
        </Steps>
    );
}
