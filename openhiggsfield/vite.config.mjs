import { defineConfig } from 'vite';

// Served by the site at /open/ (scripts/build-open.mjs), behind its login.
export default defineConfig({
    base: process.env.OPEN_BASE || '/open/',
    build: { chunkSizeWarningLimit: 1500 },
});
