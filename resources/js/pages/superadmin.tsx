import { useForm } from '@inertiajs/react';
import { useText } from '../lib/text';
import { Problem, Steps } from '../parts/steps';

/** The separate door for super admins. Everyone else signs in at /login. */
export default function SuperAdminLogin() {
    const { t } = useText();
    const form = useForm({ username: '', password: '' });

    return (
        <Steps
            title={t('sa.title')}
            submit={() => form.post('/superadmin-login', { onError: () => form.reset('password') })}
            foot={
                <button className="btn w" disabled={form.processing}>
                    {t('nav.login')}
                </button>
            }
        >
            <h1 className="x">{t('sa.title')}</h1>
            <p className="mu">{t('sa.note')}</p>
            <label className="fd">
                {t('sa.username')}
                <input
                    className="in"
                    autoComplete="username"
                    autoCapitalize="none"
                    value={form.data.username}
                    onChange={(event) => form.setData('username', event.target.value)}
                    aria-invalid={!!form.errors.username}
                    aria-describedby="username-problem"
                />
            </label>
            <Problem id="username-problem" text={form.errors.username} />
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
