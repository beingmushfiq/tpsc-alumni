import { useShared, useText } from '../lib/text';
import type { Live, PageContent } from '../lib/types';
import { Sections } from '../parts/sections';
import { FooterView, Header, Root } from '../parts/shell';

export default function Page({ slug, page, live, start }: { slug: string; page: PageContent; live: Live; start: number | null }) {
    const { say } = useText();
    const { site } = useShared();

    return (
        <Root title={slug === 'home' ? say(site.association) : say(page.title)}>
            <Header />
            <main>
                <Sections key={slug} sections={page.sections} live={live} start={start} />
            </main>
            <FooterView site={site} />
        </Root>
    );
}
