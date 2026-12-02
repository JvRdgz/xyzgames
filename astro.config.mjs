// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://xyzgamesonline.com',
  base: '/',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  server: { host: '127.0.0.1', port: 4321 },
  prefetch: false,
});
