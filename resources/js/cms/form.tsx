import { useState } from 'react';
import { useText } from '../lib/text';
import type { Question } from '../lib/types';
import { type Answer, QuestionField } from '../parts/questions';
import type { Drafts } from './drafts';
import { move, Movers, WordsField } from './fields';
import { History } from './history';
import type { Catalogue, Contents } from './types';

const KINDS = ['text', 'one', 'many', 'yesno', 'date'] as const;
const newId = () => `q${crypto.randomUUID().replaceAll('-', '').slice(0, 10)}`;

export function FormTab({ drafts, contents, catalogue }: { drafts: Drafts; contents: Contents; catalogue: Catalogue }) {
    const { t, say } = useText();
    const [open, setOpen] = useState<string | null>(null);
    const [draft, setDraft] = useState<Question | null>(null);
    const [answers, setAnswers] = useState<Record<string, Answer>>({});
    const [history, setHistory] = useState(false);
    const questions = contents.form.questions;
    const put = (next: Question[]) => drafts.change('form', { questions: next });
    const edit = (id: string, part: Partial<Question>) => put(questions.map((item) => (item.id === id ? { ...item, ...part } : item)));
    const ready = (question: Question) =>
        question.name.bn.trim() !== '' &&
        (!['one', 'many'].includes(question.kind) || question.options.filter((option) => option.name.bn.trim()).length > 1);

    return (
        <div className="wide">
            <section>
                <h1 className="x">{t('forms.heading')}</h1>
                <p className="mu">{t('forms.note')}</p>
                {[t('person.phone'), t('profile.name'), t('batch.ssc'), t('profile.who')].map((name) => (
                    <div className="rw" key={name}>
                        <span>
                            <strong style={{ fontWeight: 600, fontSize: 21 }}>{name}</strong>
                            <br />
                            <span className="mu">{t('forms.fixed')}</span>
                        </span>
                    </div>
                ))}
                {questions.map((question, at) => {
                    const builtIn = catalogue.builtIn.includes(question.id);
                    const name = say(question.name);

                    return (
                        <div key={question.id}>
                            <div className="rw">
                                <button
                                    type="button"
                                    className="nm"
                                    aria-expanded={open === question.id}
                                    onClick={() => setOpen(open === question.id ? null : question.id)}
                                >
                                    <strong style={{ fontWeight: 600, fontSize: 21, textDecoration: question.hidden ? 'line-through' : undefined }}>
                                        {name}
                                    </strong>
                                    <br />
                                    <span className="mu">
                                        {t(`kind.${question.kind}`)},{' '}
                                        {question.hidden ? t('forms.hidden') : question.required ? t('forms.required') : t('forms.optional')}
                                    </span>
                                </button>
                                <Movers name={name} at={at} count={questions.length} onMove={(to) => put(move(questions, at, to))} />
                            </div>
                            {open === question.id && (
                                <div style={{ padding: '0 0 30px' }}>
                                    <QuestionForm question={question} withOptions={!builtIn} onChange={(next) => edit(question.id, next)} />
                                    <div className="act" style={{ marginTop: 20 }}>
                                        <button
                                            type="button"
                                            className="sm"
                                            aria-pressed={question.required}
                                            onClick={() => edit(question.id, { required: !question.required })}
                                        >
                                            {t('forms.required')}
                                        </button>
                                        <button
                                            type="button"
                                            className="sm"
                                            aria-pressed={question.hidden}
                                            onClick={() => edit(question.id, { hidden: !question.hidden })}
                                        >
                                            {t('forms.hide')}
                                        </button>
                                        {!builtIn && (
                                            <button
                                                type="button"
                                                className="sm r"
                                                onClick={() => put(questions.filter((item) => item.id !== question.id))}
                                            >
                                                {t('cms.remove')}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    );
                })}
                {draft ? (
                    <div className="person">
                        <h2 className="x" style={{ fontSize: 34 }}>
                            {t('forms.new')}
                        </h2>
                        <label className="fd">
                            {t('forms.kind')}
                            <select
                                className="in"
                                value={draft.kind}
                                onChange={(event) => {
                                    const kind = event.target.value as Question['kind'];
                                    const options = ['one', 'many'].includes(kind)
                                        ? [0, 1].map(() => ({ id: newId(), name: { bn: '', en: '' } }))
                                        : [];
                                    setDraft({ ...draft, kind, options });
                                }}
                            >
                                {KINDS.map((kind) => (
                                    <option key={kind} value={kind}>
                                        {t(`kind.${kind}`)}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <QuestionForm question={draft} withOptions onChange={(part) => setDraft({ ...draft, ...part })} />
                        <div className="act" style={{ marginTop: 22 }}>
                            <button
                                type="button"
                                className="sm k"
                                disabled={!ready(draft)}
                                onClick={() => {
                                    put([...questions, draft]);
                                    setDraft(null);
                                }}
                            >
                                {t('forms.add')}
                            </button>
                            <button type="button" className="sm l" onClick={() => setDraft(null)}>
                                {t('form.cancel')}
                            </button>
                        </div>
                    </div>
                ) : (
                    <button
                        type="button"
                        className="sm k"
                        style={{ marginTop: 26 }}
                        onClick={() => setDraft({ id: newId(), kind: 'text', name: { bn: '', en: '' }, options: [], required: false, hidden: false })}
                    >
                        {t('forms.new')}
                    </button>
                )}
                <div style={{ marginTop: 40 }}>
                    <button type="button" className="sm" aria-expanded={history} onClick={() => setHistory(!history)}>
                        {t('cms.history')}
                    </button>
                    {history && <History docKey="form" waiting={drafts.waiting} onRestore={(content) => drafts.change('form', content)} />}
                </div>
            </section>
            <section style={{ background: '#ded8d3' }}>
                <div style={{ background: '#fff', maxWidth: 420, margin: '0 auto', padding: '26px 24px 40px' }}>
                    <p className="mu">{t('forms.preview')}</p>
                    {questions
                        .filter((question) => !question.hidden)
                        .map((question) => (
                            <QuestionField
                                key={question.id}
                                question={question}
                                value={answers[question.id] ?? null}
                                onChange={(value) => setAnswers({ ...answers, [question.id]: value })}
                            />
                        ))}
                </div>
            </section>
        </div>
    );
}

function QuestionForm({
    question,
    withOptions,
    onChange,
}: {
    question: Question;
    withOptions: boolean;
    onChange: (part: Partial<Question>) => void;
}) {
    const { t } = useText();
    const options = question.options;

    return (
        <>
            <WordsField name={t('forms.question')} value={question.name} onChange={(name) => onChange({ name })} />
            {withOptions && ['one', 'many'].includes(question.kind) && (
                <fieldset style={{ marginTop: 26 }}>
                    <legend style={{ fontWeight: 600 }}>{t('forms.options')}</legend>
                    {options.map((option, at) => (
                        <div key={option.id} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 14, alignItems: 'end' }}>
                            {(['bn', 'en'] as const).map((side) => (
                                <input
                                    key={side}
                                    className="in"
                                    lang={side}
                                    aria-label={`${t('cms.row', { n: at + 1 })}, ${side === 'bn' ? 'বাংলা' : 'English'}`}
                                    placeholder={side === 'bn' ? 'বাংলা' : 'English'}
                                    value={option.name[side]}
                                    onChange={(event) =>
                                        onChange({
                                            options: options.map((old) =>
                                                old.id === option.id ? { ...old, name: { ...old.name, [side]: event.target.value } } : old,
                                            ),
                                        })
                                    }
                                />
                            ))}
                            <button
                                type="button"
                                className="sm r"
                                disabled={options.length < 3}
                                onClick={() => onChange({ options: options.filter((old) => old.id !== option.id) })}
                            >
                                {t('cms.remove')}
                            </button>
                        </div>
                    ))}
                    <button
                        type="button"
                        className="sm"
                        style={{ marginTop: 16 }}
                        onClick={() => onChange({ options: [...options, { id: newId(), name: { bn: '', en: '' } }] })}
                    >
                        {t('forms.addOption')}
                    </button>
                </fieldset>
            )}
        </>
    );
}
