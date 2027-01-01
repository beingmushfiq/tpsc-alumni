import '@fontsource-variable/anek-bangla/standard.css';
import '@fontsource-variable/noto-sans-bengali/standard.css';
import '@fontsource-variable/noto-serif-bengali/standard.css';
import '@fontsource/hind-siliguri/500.css';
import '@fontsource/hind-siliguri/600.css';
import '@fontsource/hind-siliguri/700.css';
import { createInertiaApp } from '@inertiajs/react';
import { createRoot } from 'react-dom/client';
import '../css/app.css';

const pages = import.meta.glob('./pages/**/*.tsx');

createInertiaApp({
    resolve: async (name) => {
        const page = (await pages[`./pages/${name}.tsx`]()) as { default: React.ComponentType };

        return page.default;
    },
    setup: ({ el, App, props }) => createRoot(el).render(<App {...props} />),
    progress: { color: '#e2a526' },
});
