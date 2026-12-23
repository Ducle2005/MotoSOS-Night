import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  const geoapifyKey =
    process.env.NEXT_PUBLIC_GEOAPIFY_KEY || process.env.VITE_GEOAPIFY_KEY || '';

  return {
    plugins: [react(), tailwindcss()],
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    define: {
      'process.env.NEXT_PUBLIC_GEOAPIFY_KEY': JSON.stringify(geoapifyKey),
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      // Bỏ qua các thư mục tạm sinh ra khi ghi file để watcher không bị EBUSY trên Windows.
      watch:
        process.env.DISABLE_HMR === 'true'
          ? null
          : { ignored: ['**/.*.tmpdir/**', '**/*.tmp', '**/.git/**'] },
    },
  };
});
