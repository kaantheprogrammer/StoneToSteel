import { fileURLToPath } from 'node:url';
export default {
  server: { fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] } },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
};
