import { useText } from '../lib/text';
import type { Question } from '../lib/types';
import { Problem } from './steps';

export type Answer = string | string[] | null;
const GROUPS = ['science', 'humanities', 'business', 'other'] as const;

/** One sign-up question from the CMS, used in the real form and in the CMS preview. */
export function QuestionField({
    question,
    value,
    error,
    onChange,
}: {
    question: Question;
    value: Answer;
    error?: string;
    onChange: (value: Answer) => void;
}) {
    const { t, say } = useText();
    const id = `q-${question.id}`;
    const label = (
        <>
            {say(question.name)} {!question.required && <span className="mu">{t('form.optional')}</span>}
        </>
    );
    const shared = { id, 'aria-invalid': !!error, 'aria-describedby': `${id}-problem` };
    const options =
        question.id === 'study_group'
            ? GROUPS.map((group) => ({ id: group as string, name: t(`group.${group}`) }))
            : question.kind === 'yesno'
              ? [
                    { id: 'yes', name: t('form.yes') },
                    { id: 'no', name: t('form.no') },
                ]
              : question.options.map((option) => ({ id: option.id, name: say(option.name) }));

    if (question.kind === 'many') {
        const chosen = Array.isArray(value) ? value : [];

        return (
            <fieldset aria-describedby={`${id}-problem`}>
                <legend className="fd">{label}</legend>
                {options.map((option) => (
                    <label className="pick" key={option.id}>
                        <input
                            type="checkbox"
                            checked={chosen.includes(option.id)}
                            onChange={(event) =>
                                onChange(event.target.checked ? [...chosen, option.id] : chosen.filter((item) => item !== option.id))
                            }
                        />
                        {option.name}
                    </label>
                ))}
                <Problem id={`${id}-problem`} text={error} />
            </fieldset>
        );
    }

    const text = typeof value === 'string' ? value : '';

    return (
        <div>
            <label className="fd" htmlFor={id}>
                {label}
            </label>
            {question.kind === 'one' || question.kind === 'yesno' ? (
                <select className="in" {...shared} value={text} onChange={(event) => onChange(event.target.value || null)}>
                    <option value="">{t('form.choose')}</option>
                    {options.map((option) => (
                        <option key={option.id} value={option.id}>
                            {option.name}
                        </option>
                    ))}
                </select>
            ) : (
                <input
                    className="in"
                    {...shared}
                    type={question.kind === 'date' ? 'date' : 'text'}
                    autoComplete={question.id === 'city' ? 'address-level2' : question.id === 'profession' ? 'organization-title' : 'off'}
                    value={text}
                    onChange={(event) => onChange(event.target.value)}
                />
            )}
            <Problem id={`${id}-problem`} text={error} />
        </div>
    );
}
