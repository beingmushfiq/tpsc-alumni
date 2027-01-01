import { Link } from '@inertiajs/react';
import type { FormEvent, ReactNode } from 'react';
import { useText } from '../lib/text';
import { Languages, Root } from './shell';

type Props = { title: string; step?: number; back?: string; year?: number; submit?: () => void; foot?: ReactNode; children: ReactNode };

/** One step of joining or registering: the whole phone screen, or beside the giant year on a laptop. */
export function Steps({ title, step, back, year = 1947, submit, foot, children }: Props) {
    const { t, num } = useText();
    const send = (event: FormEvent) => {
        event.preventDefault();
        submit?.();
    };

    return (
        <Root title={title}>
            <div className="ph">
                <header className="top dark">
                    <div className="tl">
                        <Link href={back ?? '/'} className="ib" aria-label={t('step.back')}>
                            <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                <path d="M20 12H5M11 5l-7 7 7 7" />
                            </svg>
                        </Link>
                        <strong>{title}</strong>
                        {step && <span>{t('step.count', { n: step, all: 5 })}</span>}
                        <Languages />
                    </div>
                    {step && (
                        <div className="rl" aria-hidden="true">
                            {Array.from({ length: 41 }, (_, at) => (
                                <i key={at} className={at === step * 8 - 4 ? 'on' : at % 8 === 4 ? 'big' : ''} />
                            ))}
                        </div>
                    )}
                    <div className="side dig" aria-hidden="true">
                        <img src="/images/campus.jpg" alt="" />
                        <div className="x">
                            {num(String(year).slice(0, 2))}
                            <br />
                            {num(String(year).slice(2))}
                        </div>
                    </div>
                </header>
                <form className="steps" onSubmit={send} noValidate>
                    <main className="bd">{children}</main>
                    {foot && <div className="ft">{foot}</div>}
                </form>
            </div>
        </Root>
    );
}

export function Problem({ id, text }: { id: string; text?: string }) {
    return (
        <p id={id} className="er" role="alert" hidden={!text}>
            {text}
        </p>
    );
}
