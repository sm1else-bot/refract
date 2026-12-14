import { defineConfig, loadEnv } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', 'VITE_');
  return {
  plugins: [svelte()],
  base: env.VITE_SITE_BASE || '/',
  publicDir: env.VITE_STATIC_ARCHIVE === 'true' ? false : 'public',
  server: { proxy: { '/api': 'http://127.0.0.1:8000', '/execution': 'http://127.0.0.1:8000', '/runtime': 'http://127.0.0.1:8000' } },
  build: { target: 'es2022' },
  worker: { format: 'es' },
  };
});
