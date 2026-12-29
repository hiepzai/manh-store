import react from '@vitejs/plugin-react';
import { join } from 'node:path';
import { defineConfig } from 'vite';
import { createStoreApi, dataDirectory } from './server/api.mjs';

export default defineConfig(({ mode }) => {
  const demo = mode === 'demo';
  const directory = demo ? join(dataDirectory, 'demo') : dataDirectory;

  return {
    base: './',
    server: {
      fs: {
        deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.store-data/**', `${dataDirectory}/**`],
      },
    },
    plugins: [
      react(),
      {
        name: 'manh-store-api',
        async configureServer(server) {
          const api = await createStoreApi(directory, { demo });
          server.middlewares.use(api.middleware);
          server.httpServer?.once('close', api.close);
        },
        async configurePreviewServer(server) {
          const api = await createStoreApi(directory, { demo });
          server.middlewares.use(api.middleware);
          server.httpServer.once('close', api.close);
        },
      },
    ],
  };
});
