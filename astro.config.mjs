import { defineConfig } from 'astro/config';
import remarkBreaks from 'remark-breaks';

// https://astro.build/config
export default defineConfig({
  site: 'https://caderno-gray.vercel.app',
  output: 'static',
  vite: {
    ssr: { external: ['@resvg/resvg-js'] },
  },
  markdown: {
    remarkPlugins: [remarkBreaks],
    shikiConfig: {
      theme: 'github-light',
    },
  },
});
