import { Link } from '@inertiajs/react';
import QrScanner from 'qr-scanner';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../lib/api';
import { useText } from '../lib/text';
import type { Words } from '../lib/types';
import { Languages, Root } from '../parts/shell';

type Guest = {
    name: string;
    type: 'alumnus' | 'spouse' | 'child' | 'guest';
    batch: number;
    member: string;
    tshirt: string | null;
    food: 'regular' | 'no_beef' | 'vegetarian' | null;
};
type Found = Guest & { code: string | null; entered: boolean };
type Answer = { result: 'ok' | 'used' | 'void' | 'unknown'; attendee?: Guest; check_in?: { id: number; gate: string; at: string } | null };
type Scan = { code: string; key: string };
type View = { at: 'gate' } | { at: 'scan' } | { at: 'list' } | { at: 'busy' } | { at: 'offline'; scan?: Scan } | { at: 'answer'; answer: Answer };

function Camera({ onCode, onFail }: { onCode: (code: string) => void; onFail: () => void }) {
    const video = useRef<HTMLVideoElement>(null);
    const handlers = useRef({ onCode, onFail });
    handlers.current = { onCode, onFail };

    useEffect(() => {
        let done = false;
        const scanner = new QrScanner(
            video.current!,
            ({ data }) => {
                // The camera sees the same code many times a second; only the first reading counts.
                if (!done && data.trim()) {
                    done = true;
                    handlers.current.onCode(data.trim());
                }
            },
            { preferredCamera: 'environment', highlightScanRegion: true, returnDetailedScanResult: true },
        );
        scanner.start().catch(() => handlers.current.onFail());

        return () => {
            done = true;
            scanner.destroy();
        };
    }, []);

    return <video ref={video} playsInline muted />;
}

export default function Gate({ events }: { events: { id: number; title: Words }[] }) {
    const { t, say, num, date } = useText();
    const kept = events.find((item) => item.id === Number(localStorage.getItem('tpsc.gate.event')))?.id;
    const [event, setEvent] = useState(kept ?? events[0]?.id);
    const [gate, setGate] = useState(() => localStorage.getItem('tpsc.gate') ?? '');
    const [view, setView] = useState<View>({ at: gate && (kept || events.length < 2) ? 'scan' : 'gate' });
    const [term, setTerm] = useState('');
    const [found, setFound] = useState<Found[] | null>(null);
    const [problem, setProblem] = useState('');
    const [noCamera, setNoCamera] = useState(false);
    const [given, setGiven] = useState({ tshirt_given: true, coupons_given: true });

    const send = useCallback(
        async (scan: Scan) => {
            setView({ at: 'busy' });

            try {
                const answer = await api<Answer>('POST', '/gate/scan', { code: scan.code, gate, scan_key: scan.key, event });
                setGiven({ tshirt_given: true, coupons_given: true });
                setProblem('');
                setView({ at: 'answer', answer });
                navigator.vibrate?.(answer.result === 'ok' ? 80 : [120, 80, 120]);
            } catch (error) {
                if (error instanceof ApiError && error.status < 500) {
                    setProblem(error.message || t('gate.signIn'));
                    setView({ at: 'list' });
                } else {
                    // The same key is sent again, so a lost answer never counts as a second entry.
                    setView({ at: 'offline', scan });
                }
            }
        },
        [gate, event, t],
    );
    const read = (code: string) => void send({ code, key: crypto.randomUUID() });
    const next = () => {
        setFound(null);
        setTerm('');
        setProblem('');
        setView({ at: 'scan' });
    };
    const finish = async (id: number) => {
        try {
            await api('POST', `/gate/check-ins/${id}`, given);
            next();
        } catch {
            setProblem(t('gate.notSaved'));
        }
    };
    const search = async (submit: FormEvent) => {
        submit.preventDefault();
        setProblem('');

        try {
            setFound(await api<Found[]>('POST', '/gate/search', { q: term, event }));
        } catch (error) {
            setProblem((error instanceof ApiError && error.message) || t('gate.offline'));
        }
    };

    if (view.at === 'gate') {
        return (
            <Root title={t('nav.gate')}>
                <form
                    className="gate"
                    onSubmit={(submit) => {
                        submit.preventDefault();
                        const name = gate.trim();

                        if (name) {
                            localStorage.setItem('tpsc.gate', name);
                            localStorage.setItem('tpsc.gate.event', String(event));
                            setGate(name);
                            setView({ at: 'scan' });
                        }
                    }}
                >
                    <div style={{ textAlign: 'right' }}>
                        <Languages />
                    </div>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                        <h1 className="x h">{t('gate.which')}</h1>
                        {events.length > 1 && (
                            <label className="fd">
                                {t('gate.event')}
                                <select className="in" value={event} onChange={(change) => setEvent(Number(change.target.value))}>
                                    {events.map((item) => (
                                        <option key={item.id} value={item.id}>
                                            {say(item.title)}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        )}
                        <label className="fd">
                            {t('gate.name')}
                            <input className="in" maxLength={50} value={gate} onChange={(event) => setGate(event.target.value)} />
                        </label>
                    </div>
                    <div style={{ display: 'grid', gap: 10 }}>
                        <button className="btn">{t('gate.start')}</button>
                        <Link href="/me" className="btn gh">
                            {t('step.back')}
                        </Link>
                    </div>
                </form>
            </Root>
        );
    }

    const bar = (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, fontWeight: 600, minHeight: 44, alignItems: 'center' }}>
            <button
                type="button"
                className="plain"
                style={{ minHeight: 44, marginRight: 'auto', textAlign: 'left' }}
                onClick={() => setView({ at: 'gate' })}
            >
                {[gate, events.length > 1 && say(events.find((item) => item.id === event)?.title)].filter(Boolean).join(', ')}
            </button>
            <Languages />
            <Link href="/me">{t('gate.leave')}</Link>
        </div>
    );

    if (view.at === 'list') {
        return (
            <Root title={t('nav.gate')}>
                <div className="gate">
                    {bar}
                    <div style={{ flex: 1, paddingTop: 20 }}>
                        <h1 className="x h">{t('gate.list')}</h1>
                        <form onSubmit={search}>
                            <label className="fd">
                                {t('gate.find')}
                                <input className="in" type="search" value={term} onChange={(event) => setTerm(event.target.value)} />
                            </label>
                            <button className="sm k" style={{ marginTop: 18 }}>
                                {t('gate.search')}
                            </button>
                        </form>
                        <p role="alert" className="er">
                            {problem}
                        </p>
                        {found?.map((guest, at) => (
                            <div className="row" key={at} style={{ marginTop: at ? 0 : 24 }}>
                                <span>
                                    <strong style={{ fontWeight: 600, fontSize: 23 }}>
                                        {guest.name}, {num(guest.batch)}
                                    </strong>
                                    <br />
                                    <span className="mu">
                                        {t(`type.${guest.type}`)}, {t('gate.member', { name: guest.member })}
                                    </span>
                                </span>
                                {guest.code ? (
                                    <button type="button" className="sm k" onClick={() => read(guest.code!)}>
                                        {t('gate.let')}
                                    </button>
                                ) : (
                                    <strong style={{ fontWeight: 600 }}>{guest.entered ? t('gate.already') : t('gate.noTicket')}</strong>
                                )}
                            </div>
                        ))}
                        {found?.length === 0 && <p style={{ marginTop: 20 }}>{t('gate.nobody')}</p>}
                    </div>
                    <div style={{ marginTop: 24 }}>
                        <button type="button" className="btn dk w" onClick={next}>
                            {t('gate.scan')}
                        </button>
                    </div>
                </div>
            </Root>
        );
    }

    if (view.at === 'scan' || view.at === 'busy') {
        return (
            <Root title={t('nav.gate')} className="dark">
                <div className="gate">
                    {bar}
                    <div
                        style={{
                            flex: 1,
                            position: 'relative',
                            minHeight: 320,
                            maxHeight: 720,
                            margin: '10px auto',
                            display: 'grid',
                            placeContent: 'center',
                        }}
                    >
                        {view.at === 'busy' ? (
                            <h1 className="x h" role="status">
                                {t('gate.checking')}
                            </h1>
                        ) : noCamera ? (
                            <p style={{ fontSize: 23, maxWidth: '24em' }}>{t('gate.noCamera')}</p>
                        ) : (
                            <div style={{ position: 'absolute', inset: 0 }}>
                                <Camera onCode={read} onFail={() => setNoCamera(true)} />
                            </div>
                        )}
                    </div>
                    <div>
                        <p style={{ fontSize: 21, fontWeight: 600, marginBottom: 14 }}>{t('gate.point')}</p>
                        <button type="button" className="btn gh w" onClick={() => setView({ at: 'list' })}>
                            {t('gate.openList')}
                        </button>
                    </div>
                </div>
            </Root>
        );
    }

    if (view.at === 'offline') {
        return (
            <Root title={t('nav.gate')} className="dark">
                <div className="gate">
                    {bar}
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }} role="alert">
                        <h1 className="x" style={{ fontSize: 82, lineHeight: 1 }}>
                            {t('gate.stopped')}
                        </h1>
                        <p style={{ marginTop: 16, fontSize: 25, lineHeight: 1.35, fontWeight: 600 }}>{t('gate.hotspot')}</p>
                        <p style={{ marginTop: 6, fontSize: 20 }}>{t('gate.offlineNote')}</p>
                    </div>
                    <div style={{ display: 'grid', gap: 10 }}>
                        <button type="button" className="btn" style={{ minHeight: 68 }} onClick={() => (view.scan ? void send(view.scan) : next())}>
                            {t('gate.retry')}
                        </button>
                        <button type="button" className="btn gh" onClick={() => setView({ at: 'list' })}>
                            {t('gate.openList')}
                        </button>
                    </div>
                </div>
            </Root>
        );
    }

    const { result, attendee: guest, check_in: entry } = view.answer;
    const ok = result === 'ok';
    const notes = {
        ok: guest?.tshirt ? t('gate.hand') : t('gate.welcome'),
        used: entry ? t('gate.usedNote', { gate: entry.gate, time: date(entry.at, true) }) : '',
        void: t('gate.voidNote'),
        unknown: t('gate.unknownNote'),
    };

    return (
        <Root title={t('nav.gate')}>
            <div
                className={ok ? 'gate' : 'gate dark'}
                style={ok ? { background: 'var(--gold)', color: 'var(--on-gold)' } : { background: '#b3231a' }}
            >
                {bar}
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }} role="status">
                    <h1 className="x" style={{ fontSize: 'clamp(64px, 21vw, 110px)', lineHeight: 1 }}>
                        {t(`gate.${result}`)}
                    </h1>
                    {guest && (
                        <p style={{ marginTop: 16, fontSize: 25, lineHeight: 1.35, fontWeight: 600 }}>
                            {guest.name}, {t('batch.of', { year: num(guest.batch) })}
                        </p>
                    )}
                    <p style={{ marginTop: 6, fontSize: 20 }}>
                        {guest && `${t(`type.${guest.type}`)}, `}
                        {notes[result]}
                    </p>
                    {ok && guest?.tshirt && (
                        <div style={{ marginTop: 26, borderTop: '3px solid' }}>
                            <label
                                style={{ display: 'flex', alignItems: 'center', gap: 16, borderBottom: '1px solid', fontSize: 22, fontWeight: 600 }}
                            >
                                <input
                                    type="checkbox"
                                    style={{ width: 28, height: 28, accentColor: '#16110e' }}
                                    checked={given.tshirt_given}
                                    onChange={(event) => setGiven({ ...given, tshirt_given: event.target.checked })}
                                />
                                <span style={{ flex: 1 }}>{t('person.tshirt')}</span>
                                <span className="x" style={{ fontSize: 62 }}>
                                    {guest.tshirt}
                                </span>
                            </label>
                            <label
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 16,
                                    borderBottom: '1px solid',
                                    padding: '14px 0',
                                    fontSize: 22,
                                    fontWeight: 600,
                                }}
                            >
                                <input
                                    type="checkbox"
                                    style={{ width: 28, height: 28, accentColor: '#16110e' }}
                                    checked={given.coupons_given}
                                    onChange={(event) => setGiven({ ...given, coupons_given: event.target.checked })}
                                />
                                <span style={{ flex: 1 }}>{t('gate.coupons')}</span>
                                {t(`food.${guest.food ?? 'regular'}`)}
                            </label>
                            <p style={{ padding: '14px 0', fontSize: 22, fontWeight: 600 }}>{t('gate.wristband')}</p>
                        </div>
                    )}
                    <p role="alert" style={{ fontWeight: 600 }}>
                        {problem}
                    </p>
                </div>
                <div style={{ display: 'grid', gap: 10 }}>
                    <button
                        type="button"
                        className="btn dk"
                        style={{ minHeight: 68, fontSize: 22 }}
                        onClick={() => (ok && entry && guest?.tshirt ? void finish(entry.id) : next())}
                    >
                        {ok && guest?.tshirt ? t('gate.given') : t('gate.next')}
                    </button>
                    {!ok && (
                        <button type="button" className="btn gh" onClick={() => setView({ at: 'list' })}>
                            {t('gate.openList')}
                        </button>
                    )}
                </div>
            </div>
        </Root>
    );
}
