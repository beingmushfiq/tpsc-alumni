import '@fontsource-variable/anek-bangla/standard.css';
import '@fontsource-variable/noto-sans-bengali/standard.css';
import '@fontsource-variable/noto-serif-bengali/standard.css';
import '@fontsource/hind-siliguri/500.css';
import '@fontsource/hind-siliguri/600.css';
import '@fontsource/hind-siliguri/700.css';
import { createInertiaApp, router } from '@inertiajs/react';
import axios from 'axios';
import { createRoot } from 'react-dom/client';
import '../resources/css/app.css';
import './bar.css';
import { Bar } from './bar.jsx';
import { table } from './more.js';
import { ask, source } from './server.js';

const HERE = '/prototype-here';
let address = '/';

/** Turns form data back into the nested values the server would see. */
function plain(body) {
    if (typeof body === 'string') {
        return body ? JSON.parse(body) : {};
    }

    if (!(body instanceof FormData)) {
        return body ?? {};
    }

    const all = {};

    for (const [name, value] of body) {
        const keys = name.replace(/\]/g, '').split('[');
        keys.reduce((spot, key, at) => (at === keys.length - 1 ? (spot[key] = value) : (spot[key] ??= {})), all);
    }

    return all;
}

// Inertia asks the server through axios. Here the answer comes from server.js instead.
axios.defaults.adapter = async (config) => {
    const url = new URL(config.url, location.href);
    const wanted = url.pathname === HERE ? address : url.pathname + url.search;
    const query = new URLSearchParams(Object.entries(config.params ?? {}).filter(([, value]) => value !== null && value !== undefined));
    const body = plain(config.data);
    const method = (body._method ?? config.method ?? 'get').toUpperCase();
    const answer = await ask(method, query.size ? `${wanted}${wanted.includes('?') ? '&' : '?'}${query}` : wanted, body);
    address = answer.page.url;
    dispatchEvent(new CustomEvent('prototype:moved', { detail: address }));

    return { data: answer.page, status: 200, statusText: 'OK', headers: { 'x-inertia': 'true' }, config, request: {} };
};
const realFetch = window.fetch.bind(window);
window.fetch = async (url, options = {}) => {
    if (typeof url !== 'string' || !url.startsWith('/')) {
        return realFetch(url, options);
    }

    const answer = await ask(options.method ?? 'GET', url, plain(options.body));

    return answer.errors
        ? Response.json({ errors: Object.fromEntries(Object.entries(answer.errors).map(([key, text]) => [key, [text]])) }, { status: 422 })
        : Response.json(answer.json ?? null, { status: answer.status ?? 200 });
};
router.reload = (options = {}) => router.visit(HERE, { ...options, preserveScroll: true, preserveState: true, replace: true });

// The page lives at one address, so only the history entries change, never the address bar.
for (const name of ['pushState', 'replaceState']) {
    const real = history[name].bind(history);
    history[name] = (state) => real(state, '');
}
addEventListener('popstate', (event) => {
    if (event.state?.page?.url) {
        address = event.state.page.url;
        ask('GET', address);
        dispatchEvent(new CustomEvent('prototype:moved', { detail: address }));
    }
});

// Pictures have addresses on the real server. Here they come from beside this page or from memory.
const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
Object.defineProperty(HTMLImageElement.prototype, 'src', {
    ...src,
    set: function (value) {
        src.set.call(this, source(value));
    },
});
const setAttribute = HTMLImageElement.prototype.setAttribute;
HTMLImageElement.prototype.setAttribute = function (name, value) {
    setAttribute.call(this, name, name === 'src' ? source(String(value)) : value);
};

// Downloads are not possible in a shared page, so the lists open on the screen.
addEventListener(
    'click',
    (event) => {
        const link = event.target.closest?.('a[href]');
        const href = link?.getAttribute('href');

        const detail = href && table(href);

        if (detail) {
            event.preventDefault();
            event.stopPropagation();
            dispatchEvent(new CustomEvent('prototype:table', { detail }));
        }
    },
    true,
);

const pages = import.meta.glob('../resources/js/pages/**/*.tsx', { eager: true });
void ask('GET', '/').then((first) =>
    createInertiaApp({
        page: first.page,
        resolve: (name) => pages[`../resources/js/pages/${name}.tsx`].default,
        setup: ({ el, App, props }) => createRoot(el).render(<App {...props} />),
        progress: false,
    }),
);
createRoot(document.getElementById('bar')).render(<Bar visit={(to) => router.visit(to)} />);
