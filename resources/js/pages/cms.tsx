import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import '../../css/cms.css';
import { useDrafts } from '../cms/drafts';
import { FormTab } from '../cms/form';
import { LookTab } from '../cms/look';
import { MessagesTab } from '../cms/messages';
import { ModulesTab } from '../cms/modules';
import { PagesTab } from '../cms/pages';
import type { CmsProps, Contents } from '../cms/types';
import { useShared, useText } from '../lib/text';
import { Languages, Root } from '../parts/shell';

const TABS = ['pages', 'look', 'form', 'messages', 'modules'] as const;

/** A publish or a discard reloads the page data, and the new key starts the editor afresh from it. */
export default function Cms(props: CmsProps) {
    const [round, setRound] = useState(0);
    const [tab, setTab] = useState<(typeof TABS)[number]>('pages');

    return <Editor key={round} {...props} tab={tab} setTab={setTab} restart={() => setRound((now) => now + 1)} />;
}

type EditorProps = CmsProps & { tab: (typeof TABS)[number]; setTab: (tab: (typeof TABS)[number]) => void; restart: () => void };

function Editor({ documents, waiting, catalogue, live, tab, setTab, restart }: EditorProps) {
    const { t } = useText();
    const { site } = useShared();
    const drafts = useDrafts(documents, waiting);
    const [asking, setAsking] = useState(false);
    const [busy, setBusy] = useState(false);
    const contents = Object.fromEntries(Object.entries(drafts.docs).map(([key, doc]) => [key, doc.content])) as unknown as Contents;
    const shared = { drafts, contents, catalogue };
    const send = async (what: 'publish' | 'discard') => {
        setBusy(true);

        if (what === 'discard' || (await drafts.flush())) {
            router.post(`/cms/${what}`, {}, { preserveScroll: true, onSuccess: restart, onFinish: () => setBusy(false) });
        } else {
            setBusy(false);
        }

        setAsking(false);
    };
    const status =
        drafts.state === 'failed'
            ? drafts.problem || t('cms.failed')
            : drafts.state === 'saving'
              ? t('cms.saving')
              : drafts.waiting.length
                ? t('cms.waiting', { n: drafts.waiting.length })
                : t('cms.clean');

    return (
        <Root title={t('nav.cms')}>
            <div className="c">
                <header className="tp dark">
                    <Link href="/me" aria-label={t('nav.me')}>
                        <img src={site.look.logo} alt="" style={{ width: 44, height: 44, objectFit: 'contain' }} />
                    </Link>
                    <nav aria-label={t('nav.cms')}>
                        {TABS.map((name) => (
                            <button
                                type="button"
                                key={name}
                                className="tb"
                                aria-current={tab === name ? 'page' : undefined}
                                onClick={() => setTab(name)}
                            >
                                {t(`tab.${name}`)}
                            </button>
                        ))}
                    </nav>
                    <span role="status" className={drafts.state === 'failed' ? 'who bad' : 'who'}>
                        {status}
                    </span>
                    <Languages />
                    {drafts.waiting.length > 0 &&
                        (asking ? (
                            <span className="act">
                                <button type="button" className="sm" disabled={busy} onClick={() => void send('discard')}>
                                    {t('cms.discardYes')}
                                </button>
                                <button type="button" className="sm l" onClick={() => setAsking(false)}>
                                    {t('form.cancel')}
                                </button>
                            </span>
                        ) : (
                            <button type="button" className="sm l" onClick={() => setAsking(true)}>
                                {t('cms.discard')}
                            </button>
                        ))}
                    <button
                        type="button"
                        className="btn"
                        style={{ minHeight: 48, fontSize: 18 }}
                        disabled={busy || (drafts.waiting.length === 0 && drafts.state === 'saved')}
                        onClick={() => void send('publish')}
                    >
                        {t('cms.publish')}
                    </button>
                </header>
                {tab === 'pages' && <PagesTab {...shared} live={live} />}
                {tab === 'look' && <LookTab {...shared} />}
                {tab === 'form' && <FormTab {...shared} />}
                {tab === 'messages' && <MessagesTab {...shared} />}
                {tab === 'modules' && <ModulesTab {...shared} />}
            </div>
        </Root>
    );
}
