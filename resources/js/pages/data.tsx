import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import { useText } from '../lib/text';
import { Screen } from '../parts/shell';
import { Problem } from '../parts/steps';

export default function Data({ obstacle, hasPassword }: { obstacle: 'registration' | 'admin' | null; hasPassword: boolean }) {
    const { t } = useText();
    const [sure, setSure] = useState(false);
    const form = useForm({ password: '' });
    const errors = form.errors as Record<string, string | undefined>;

    return (
        <Screen title={t('data.title')}>
            <h1 className="x h">{t('data.title')}</h1>
            <div className="halves">
                <section>
                    <h2 className="x h2">{t('data.copy')}</h2>
                    <p style={{ margin: '12px 0 24px', maxWidth: '34em' }}>{t('data.copyNote')}</p>
                    <a href="/me/data/download" className="btn" download>
                        {t('data.download')}
                    </a>
                </section>
                <section>
                    <h2 className="x h2">{t('data.delete')}</h2>
                    <p style={{ margin: '12px 0' }}>{t('data.deleteNote')}</p>
                    <p style={{ marginBottom: 24 }}>{t('data.kept')}</p>
                    {obstacle ? (
                        <p style={{ fontWeight: 600 }}>{t(`data.${obstacle}`)}</p>
                    ) : sure ? (
                        <form
                            onSubmit={(event) => {
                                event.preventDefault();
                                form.delete('/me', { preserveScroll: true });
                            }}
                        >
                            {hasPassword && (
                                <label className="fd">
                                    {t('data.password')}
                                    <input
                                        className="in"
                                        type="password"
                                        autoComplete="current-password"
                                        autoFocus
                                        value={form.data.password}
                                        onChange={(event) => form.setData('password', event.target.value)}
                                        aria-invalid={!!errors.password}
                                        aria-describedby="password-problem"
                                    />
                                </label>
                            )}
                            <Problem id="password-problem" text={errors.password ?? errors.delete} />
                            <div className="act" style={{ marginTop: 20 }}>
                                <button className="sm r" disabled={form.processing}>
                                    {t('data.deleteYes')}
                                </button>
                                <button type="button" className="sm l" onClick={() => setSure(false)}>
                                    {t('form.cancel')}
                                </button>
                            </div>
                        </form>
                    ) : (
                        <button type="button" className="sm r" onClick={() => setSure(true)}>
                            {t('data.delete')}
                        </button>
                    )}
                </section>
            </div>
        </Screen>
    );
}
