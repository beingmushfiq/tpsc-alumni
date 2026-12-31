/** What a visitor typed on the home page, carried to the sign-up form on the same device. */
const KEY = 'tpsc.start';

export const keepStart = (start: { year?: number; name?: string }) => {
    try {
        sessionStorage.setItem(KEY, JSON.stringify(start));
    } catch {
        // Private browsing can refuse storage; the form is then simply empty.
    }
};

export const readStart = (): { year?: number; name?: string } => {
    try {
        return JSON.parse(sessionStorage.getItem(KEY) ?? '{}');
    } catch {
        return {};
    }
};
