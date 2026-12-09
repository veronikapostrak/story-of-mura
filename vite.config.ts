import { defineConfig } from 'vite-plus';

export default defineConfig({
  base: './',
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
