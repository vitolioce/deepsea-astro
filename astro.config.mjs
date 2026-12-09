import {defineConfig} from 'astro/config';
import react from '@astrojs/react';
export default defineConfig({
    site: process.env.SITE_URL || "https://deepsea-astro.vercel.app/",
    output: "static",
    integrations:[react()],
    vite: {
        define: {'import.meta.env.DEEPSEA_PREVIEW': JSON.stringify(String(process.env.VERCEL_ENV === 'preview'))},
    },
    server: {
        port: 4321,
        host: true,
    },
});
