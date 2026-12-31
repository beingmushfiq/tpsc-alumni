import { useState } from 'react';
import { useShared, useText } from '../lib/text';
import type { Drafts } from './drafts';
import { History } from './history';
import type { Catalogue, Contents, ModuleSetting } from './types';

export function ModulesTab({ drafts, contents, catalogue }: { drafts: Drafts; contents: Contents; catalogue: Catalogue }) {
    const { t, say, num } = useText();
    const { lastYear } = useShared();
    const [history, setHistory] = useState(false);

    return (
        <div className="one">
            <h1 className="x">{t('mod.heading')}</h1>
            <p className="mu" style={{ marginBottom: 30, maxWidth: '42em' }}>
                {t('mod.note')}
            </p>
            {Object.entries(catalogue.modules).map(([id, module]) => {
                const setting: ModuleSetting = contents.modules[id] ?? { on: false, who: 'admins', year: null };
                const put = (part: Partial<ModuleSetting>) => drafts.change('modules', { ...contents.modules, [id]: { ...setting, ...part } });
                const name = say(module.name);

                return (
                    <div className="md" key={id}>
                        <span>
                            <strong>{name}</strong>
                            <br />
                            <span className="mu">{say(module.about)}</span>
                        </span>
                        <button
                            type="button"
                            className="sw"
                            role="switch"
                            aria-checked={setting.on}
                            aria-label={name}
                            disabled={!module.ready}
                            onClick={() => put({ on: !setting.on })}
                        >
                            <i />
                        </button>
                        <span>
                            {module.ready && (
                                <select
                                    className="in"
                                    aria-label={t('mod.who', { name })}
                                    value={setting.who}
                                    disabled={!setting.on}
                                    onChange={(event) => {
                                        const who = event.target.value as ModuleSetting['who'];
                                        put({ who, year: who === 'batch' ? (setting.year ?? 2005) : null });
                                    }}
                                >
                                    {(['everyone', 'members', 'batch', 'admins'] as const)
                                        .filter((who) => who !== 'everyone' || module.widest === 'everyone')
                                        .map((who) => (
                                            <option key={who} value={who}>
                                                {t(`mod.${who}`)}
                                            </option>
                                        ))}
                                </select>
                            )}
                            {setting.who === 'batch' && (
                                <select
                                    className="in"
                                    aria-label={t('batch.year')}
                                    value={setting.year ?? 2005}
                                    onChange={(event) => put({ year: Number(event.target.value) })}
                                >
                                    {Array.from({ length: lastYear - 1946 }, (_, at) => lastYear - at).map((year) => (
                                        <option key={year} value={year}>
                                            {num(year)}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </span>
                    </div>
                );
            })}
            <button type="button" className="sm" style={{ marginTop: 40 }} aria-expanded={history} onClick={() => setHistory(!history)}>
                {t('cms.history')}
            </button>
            {history && (
                <div style={{ maxWidth: 640, marginTop: 20 }}>
                    <History docKey="modules" waiting={drafts.waiting} onRestore={(content) => drafts.change('modules', content)} />
                </div>
            )}
        </div>
    );
}
