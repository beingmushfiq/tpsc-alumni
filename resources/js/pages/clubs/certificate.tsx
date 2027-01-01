import { useShared, useText } from '../../lib/text';
import type { Words } from '../../lib/types';
import { Qr } from '../../parts/qr';
import { Header, Root } from '../../parts/shell';

type Props = { name: string; year: number; course: string; club: Words; trainer: string | null; on: string; url: string; code: string };

/** Open to anyone with the address, which is also in the code, so a printed copy can be checked. */
export default function Certificate({ name, year, course, club, trainer, on, url, code }: Props) {
    const { t, say, num, date } = useText();
    const { site } = useShared();

    return (
        <Root title={t('ce.title')}>
            <div className="no-print">
                <Header />
            </div>
            <main className="wd pg">
                <article className="cert">
                    <header>
                        <img src={site.look.logo} alt="" />
                        <p>{say(site.association)}</p>
                    </header>
                    <div>
                        <p className="x big-year" aria-hidden="true">
                            {num(year)}
                        </p>
                        <h1 className="x">{name}</h1>
                        <p className="lead">{t('ce.text', { year: num(year), course, club: say(club) })}</p>
                    </div>
                    <footer>
                        <p>
                            {t('ce.on', { date: date(on) })}
                            {trainer && (
                                <>
                                    <br />
                                    {t('cl.trainer', { name: trainer })}
                                </>
                            )}
                            <br />
                            <span className="id">
                                {t('ce.code')} {code}
                            </span>
                        </p>
                        <div className="code">
                            <Qr text={url} label={t('ce.check')} />
                        </div>
                    </footer>
                </article>
                <div className="act no-print" style={{ marginTop: 26 }}>
                    <button type="button" className="btn" onClick={() => window.print()}>
                        {t('ce.print')}
                    </button>
                    <p style={{ maxWidth: '30em' }}>{t('ce.check')}</p>
                </div>
            </main>
        </Root>
    );
}
