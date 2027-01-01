import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// npx vite build -c prototype/vite.config.js
export default defineConfig({
    root: import.meta.dirname,
    base: './',
    publicDir: resolve(import.meta.dirname, '../public'),
    plugins: [
        react(),
        {
            // The strip above the page takes 48 pixels from every full-height screen.
            name: 'room-for-the-strip',
            enforce: 'pre',
            transform: (code, file) => (file.endsWith('resources/css/app.css') ? code.replace(/100(d?)vh/g, 'calc(100$1vh - 48px)') : null),
        },
        {
            // A plain script works in every frame, also where modules are refused.
            name: 'plain-script',
            transformIndexHtml: {
                order: 'post',
                handler: (html) => html.replace(/<script type="module" crossorigin/, '<script defer').replace(/ crossorigin/g, ''),
            },
        },
    ],
    build: {
        // The main font travels inside the style sheet, because some frames refuse font files.
        assetsInlineLimit: (file) => (file.includes('anek-bangla') ? true : undefined),
        rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } },
        outDir: process.env.PROTOTYPE_OUT ?? resolve(import.meta.dirname, '../storage/prototype'),
        emptyOutDir: true,
        copyPublicDir: false,
        target: 'es2022',
        chunkSizeWarningLimit: 2000,
    },
});
