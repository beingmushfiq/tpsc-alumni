import { Link, useForm } from '@inertiajs/react';
import { useText } from '../lib/text';
import { Problem, Steps } from '../parts/steps';

/** The prototype and a developer's machine also sign members in by username. On the real site members use their number. */
export default function Login({ byName = false }: { byName?: boolean }) {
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
                {byName ? `${t('sa.username')} / ${t('person.phone')}` : t('person.phone')}
                <input
                    className="in"
                    type={byName ? 'text' : 'tel'}
                    inputMode={byName ? 'text' : 'tel'}
                    autoCapitalize="none"
                    autoComplete="username"
                    placeholder={byName ? undefined : '01XXXXXXXXX'}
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
