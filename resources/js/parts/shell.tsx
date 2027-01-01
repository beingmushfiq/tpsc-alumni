import { Head, Link, router, usePage } from '@inertiajs/react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { lookStyle } from '../lib/look';
import { digits, type TextId, useShared, useText } from '../lib/text';
import type { Words } from '../lib/types';

/** The pages each kind of person can open, in the order they are shown. */
export function useOwnPages() {
    const { me, site } = useShared();
    const has = (...roles: string[]) => roles.some((role) => me?.roles.includes(role));
    const all: [string, TextId, boolean | undefined][] = [
        ['/me', 'nav.me', !!me],
        ['/tickets', 'nav.tickets', !!me && (site.modules.includes('reunion') || site.modules.includes('events'))],
        ['/events', 'nav.events', site.modules.includes('events')],
        ['/members', 'nav.members', me?.approved && site.modules.includes('members')],
        ['/blood', 'nav.blood', me?.approved && site.modules.includes('blood')],
        ['/jobs', 'nav.jobs', me?.approved && site.modules.includes('jobs')],
        ['/mentors', 'nav.mentors', me?.approved && site.modules.includes('mentoring')],
        ['/questions', 'nav.questions', me?.approved && site.modules.includes('mentoring')],
        ['/clubs', 'nav.clubs', me?.approved && site.modules.includes('clubs')],
        ['/giving', 'nav.giving', site.modules.includes('giving')],
        ['/membership', 'nav.membership', me?.approved && site.modules.includes('membership')],
        ['/contribute', 'nav.contribute', me?.approved && site.modules.includes('souvenir')],
        ['/approvals', 'nav.approvals', has('batch_representative', 'super_admin')],
        ['/money', 'nav.money', has('treasurer')],
        ['/funds', 'nav.funds', has('treasurer', 'super_admin')],
        ['/gate', 'nav.gate', has('gate_volunteer', 'event_manager', 'super_admin')],
        ['/admin', 'nav.admin', has('event_manager', 'super_admin')],
        ['/review', 'nav.review', has('super_admin')],
        ['/cms', 'nav.cms', has('super_admin')],
    ];

    return all.filter(([, , shown]) => shown).map(([href, id]) => ({ href, id, count: me?.counts[href] ?? 0 }));
}

export function Root({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
    const { site, notice, locale } = useShared();
    const { say } = useText();
    const [shown, setShown] = useState<string | null>(null);

    useEffect(() => {
        document.documentElement.lang = locale;
    }, [locale]);

    useEffect(() => {
        setShown(notice);
        const timer = setTimeout(() => setShown(null), 5000);

        return () => clearTimeout(timer);
    }, [notice]);

    return (
        <div className={`root ${className}`} style={lookStyle(site.look)}>
            <Head title={`${title} | ${say(site.name)}`} />
            {children}
            <div role="status" aria-live="polite">
                {shown && <p className="notice">{digits(shown, locale)}</p>}
            </div>
        </div>
    );
}

/** The name of an own page, with how many people wait there. */
export function OwnPage({ id, count }: { id: TextId; count: number }) {
    const { t, num } = useText();

    return (
        <span>
            {t(id)}
            {count > 0 && <span className="wait">{num(count)}</span>}
        </span>
    );
}

const setLocale = (locale: string) => router.post('/locale', { locale }, { preserveScroll: true, preserveState: true });

/** Both languages by name, the one in use marked. */
export function Languages() {
    const { t, locale } = useText();

    return (
        <div className="lang" role="group" aria-label={t('nav.language')}>
            {(['bn', 'en'] as const).map((one) => (
                <button type="button" key={one} lang={one} aria-pressed={one === locale} onClick={() => one === locale || setLocale(one)}>
                    {one === 'bn' ? 'বাংলা' : 'English'}
                </button>
            ))}
        </div>
    );
}

export function Header() {
    const { site, me } = useShared();
    const { t, say } = useText();
    const { url } = usePage();
    const path = url.split('?')[0];
    const own = useOwnPages();
    const sheet = useRef<HTMLDialogElement>(null);
    const current = (href: string) => (path === href ? 'page' : undefined);

    useEffect(() => router.on('navigate', () => sheet.current?.close()), []);

    return (
        <header className="hd dark">
            <div className="wd hd-in">
                <Link href="/" className="brand">
                    <img src={site.look.logo} alt="" />
                    {say(site.name)}
                </Link>
                {site.menu.map((item) => (
                    <Link key={item.slug} href={`/${item.slug}`} className="plain hid" aria-current={current(`/${item.slug}`)}>
                        {say(item.title)}
                    </Link>
                ))}
                <Languages />
                <Link href={me ? '/me' : '/login'} className="plain hid" aria-current={current(me ? '/me' : '/login')}>
                    {me ? t('nav.me') : t('nav.login')}
                </Link>
                <button type="button" className={`plain ${me ? '' : 'only-ph'}`} onClick={() => sheet.current?.showModal()}>
                    {t('nav.menu')}
                </button>
            </div>
            <dialog ref={sheet} className="sheet dark" aria-label={t('nav.menu')}>
                <div className="wd hd-in">
                    <span style={{ marginRight: 'auto' }}>
                        <Languages />
                    </span>
                    <button type="button" className="plain" onClick={() => sheet.current?.close()}>
                        {t('nav.close')}
                    </button>
                </div>
                <nav className="wd">
                    {site.menu.map((item) => (
                        <Link key={item.slug} href={`/${item.slug}`} className="x">
                            {say(item.title)}
                        </Link>
                    ))}
                    {!me && (
                        <>
                            <Link href="/join" className="x">
                                {t('nav.join')}
                            </Link>
                            <Link href="/login" className="x">
                                {t('nav.login')}
                            </Link>
                        </>
                    )}
                    {own.map((page) => (
                        <Link key={page.href} href={page.href} className="s">
                            <OwnPage {...page} />
                        </Link>
                    ))}
                    {me && (
                        <Link href="/logout" method="post" as="button" className="sm l" style={{ marginLeft: -8 }}>
                            {t('nav.logout')}
                        </Link>
                    )}
                </nav>
            </dialog>
        </header>
    );
}

export function FooterView({ site }: { site: { association: Words; address: Words; phone: string; email: string; facebook: string } }) {
    const { say } = useText();

    return (
        <footer className="dark">
            <div className="wd foot">
                <strong>
                    {say(site.association)}
                    <br />
                    <span style={{ fontWeight: 500 }}>{say(site.address)}</span>
                </strong>
                {site.phone && <a href={`tel:${site.phone}`}>{site.phone}</a>}
                {site.email && <a href={`mailto:${site.email}`}>{site.email}</a>}
                {site.facebook && <a href={site.facebook}>Facebook</a>}
            </div>
        </footer>
    );
}

/** A page for members or staff. */
export function Screen({ title, children }: { title: string; children: ReactNode }) {
    return (
        <Root title={title}>
            <Header />
            <main className="wd pg">{children}</main>
        </Root>
    );
}
