import { defineConfig } from 'vite-plus';

export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'preload-primary-font',
      transformIndexHtml: {
        order: 'post',
        handler(html, ctx) {
          const bundle = ctx.bundle;
          if (!bundle) return html;
          const fontFile = Object.keys(bundle).find(
            (name) => name.includes('geist') && name.endsWith('.woff'),
          );
          if (!fontFile) return html;
          return {
            html,
            tags: [
              {
                tag: 'link',
                attrs: {
                  rel: 'preload',
                  href: `./${fontFile}`,
                  as: 'font',
                  type: 'font/woff',
                  crossorigin: '',
                },
                injectTo: 'head-prepend',
              },
            ],
          };
        },
      },
    },
  ],
  build: {
    target: 'es2022',
    outDir: 'dist',
    assetsDir: 'bundle',
    sourcemap: false,
  },
  fmt: {
    singleQuote: true,
    semi: true,
    printWidth: 100,
  },
  lint: {
    options: {
      typeAware: true,
      typeCheck: true,
    },
    ignorePatterns: ['dist/**', 'public/**'],
  },
});
