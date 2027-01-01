import { useText } from '../lib/text';
import type { Places } from '../lib/types';

/** A list to choose from whose names come from the server, such as districts or fields of work. */
export function Choice({
    options,
    value,
    empty,
    onChange,
    ...rest
}: {
    options: Places;
    value: string;
    /** The first line, for "choose" or "all". Without it something is always chosen. */
    empty?: string;
    onChange: (value: string) => void;
    id?: string;
    'aria-invalid'?: boolean;
    'aria-describedby'?: string;
}) {
    const { say } = useText();

    return (
        <select className="in" value={value} onChange={(event) => onChange(event.target.value)} {...rest}>
            {empty !== undefined && <option value="">{empty}</option>}
            {Object.entries(options).map(([key, name]) => (
                <option key={key} value={key}>
                    {say(name)}
                </option>
            ))}
        </select>
    );
}
