import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { useShared, useText } from '../lib/text';
import type { Words } from '../lib/types';
import { Qr, qrModules } from '../parts/qr';
import { Header, Root } from '../parts/shell';

type Ticket = {
    id: number;
    code: string;
    name: string;
    type: 'alumnus' | 'spouse' | 'child' | 'guest';
    tshirt_size: string | null;
    food_choice: 'regular' | 'no_beef' | 'vegetarian' | null;
    used: boolean;
    /** Empty for the reunion, whose ticket is designed in the CMS. */
    event: { title: Words; starts: string | null; venue: string | null } | null;
};

export default function Tickets({ ticket: design, year, tickets }: { ticket: { top: Words; bottom: Words }; year: number; tickets: Ticket[] }) {
    const { t, say, num, date } = useText();
    const { site } = useShared();
    const [asking, setAsking] = useState<number | null>(null);

    const heading = (ticket: Ticket) => say(ticket.event?.title ?? design.top);
    const extra = (ticket: Ticket) =>
        ticket.event
            ? [ticket.event.starts && date(ticket.event.starts, true), ticket.event.venue].filter(Boolean).join(', ')
            : `${t('person.tshirt')} ${ticket.tshirt_size}, ${t(`food.${ticket.food_choice ?? 'regular'}`)}`;

    /** Draws the ticket as a picture, so it can be shown at the gate without a connection. */
    const save = async (ticket: Ticket) => {
        const canvas = document.createElement('canvas');
        const [width, height] = [900, 1500];
        canvas.width = width;
        canvas.height = height;
        const pen = canvas.getContext('2d')!;
        const face = getComputedStyle(document.querySelector('.root')!).fontFamily;
        await document.fonts.ready;
        pen.fillStyle = site.look.gold;
        pen.fillRect(0, 0, width, height);
        pen.fillStyle = getComputedStyle(document.querySelector('.tc')!).color;
        const write = (text: string, y: number, size: number, weight = 600) => {
            pen.font = `${weight} ${size}px ${face}`;
            pen.fillText(text, 60, y, width - 120);
        };
        write(heading(ticket), 90, 40);
        write(num(year), 320, 260, 800);
        write(ticket.name, 420, 60);
        write(t(`type.${ticket.type}`), 485, 40, 500);
        const { size, at } = qrModules(ticket.code);
        const cell = Math.floor(700 / size);
        const [left, top] = [(width - cell * size) / 2, 570];
        pen.fillStyle = '#fff';
        pen.fillRect(60, top - 40, width - 120, cell * size + 80);
        pen.fillStyle = '#0f0c0a';

        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                if (at(x, y)) {
                    pen.fillRect(left + x * cell, top + y * cell, cell, cell);
                }
            }
        }

        pen.fillStyle = getComputedStyle(document.querySelector('.tc')!).color;
        write(extra(ticket), 1390, 40);
        write(say(design.bottom), 1450, 36, 500);
        const link = document.createElement('a');
        link.download = `ticket-${year}-${ticket.id}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
    };

    return (
        <Root title={t('nav.tickets')} className="dark">
            <Header />
            <main style={{ paddingBottom: 60 }}>
                <div className="wd" style={{ paddingTop: 30, paddingBottom: 26 }}>
                    <h1 className="x h">{t('nav.tickets')}</h1>
                    {tickets.length === 0 && (
                        <>
                            <p style={{ fontSize: 21, margin: '16px 0 28px', maxWidth: '32em' }}>{t('tickets.none')}</p>
                            <Link href="/me" className="btn">
                                {t('nav.me')}
                            </Link>
                        </>
                    )}
                    {tickets.length > 1 && <p style={{ marginTop: 8 }}>{t('tickets.swipe', { n: tickets.length })}</p>}
                </div>
                {tickets.length > 0 && (
                    <div className="snap" tabIndex={0} role="region" aria-label={t('nav.tickets')}>
                        {tickets.map((ticket) => (
                            <div key={ticket.id} style={{ flex: 'none', scrollSnapAlign: 'center' }}>
                                <article className="tc">
                                    <div style={{ padding: '18px 22px 14px' }}>
                                        <div style={{ fontWeight: 600 }}>{heading(ticket)}</div>
                                        <div className="x" style={{ fontSize: 118, lineHeight: 1 }}>
                                            {num(year)}
                                        </div>
                                        <h2 style={{ fontSize: 25, lineHeight: 1.25, fontWeight: 600 }}>{ticket.name}</h2>
                                        <div>{t(`type.${ticket.type}`)}</div>
                                    </div>
                                    <div style={{ padding: '0 22px 18px' }}>
                                        <div className="qr" style={{ padding: 22 }}>
                                            {ticket.used ? (
                                                <p className="x" style={{ fontSize: 40, padding: '70px 0', textAlign: 'center', color: '#16110e' }}>
                                                    {t('tickets.entered')}
                                                </p>
                                            ) : (
                                                <Qr text={ticket.code} label={t('tickets.code', { name: ticket.name })} />
                                            )}
                                        </div>
                                    </div>
                                    <div style={{ borderTop: '3px dashed', padding: '14px 22px 16px', fontWeight: 600 }}>
                                        <div>{extra(ticket)}</div>
                                        <div style={{ fontWeight: 500 }}>{say(design.bottom)}</div>
                                    </div>
                                </article>
                                {!ticket.used && (
                                    <div style={{ display: 'grid', gap: 10, marginTop: 14, width: 'min(322px, calc(100vw - 60px))' }}>
                                        {asking === ticket.id ? (
                                            <>
                                                <p>{t('tickets.reissueNote')}</p>
                                                <button
                                                    type="button"
                                                    className="btn"
                                                    onClick={() =>
                                                        router.post(
                                                            `/tickets/${ticket.id}/reissue`,
                                                            {},
                                                            { preserveScroll: true, onFinish: () => setAsking(null) },
                                                        )
                                                    }
                                                >
                                                    {t('tickets.reissueYes')}
                                                </button>
                                                <button type="button" className="sm l" style={{ color: '#fff' }} onClick={() => setAsking(null)}>
                                                    {t('form.cancel')}
                                                </button>
                                            </>
                                        ) : (
                                            <>
                                                <button type="button" className="btn" onClick={() => save(ticket)}>
                                                    {t('tickets.save')}
                                                </button>
                                                <button type="button" className="btn gh" onClick={() => setAsking(ticket.id)}>
                                                    {t('tickets.lost')}
                                                </button>
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </main>
        </Root>
    );
}
