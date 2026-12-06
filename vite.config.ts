import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  // singlefile: gera um único index.html (JS+CSS embutidos) fácil de hospedar/compartilhar
  plugins: [react(), tailwindcss(), viteSingleFile()],
  base: './',
});
