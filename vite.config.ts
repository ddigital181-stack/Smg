import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Le site est publié sur GitHub Pages sous /Smg/. En développement, la racine
// est utilisée pour que les aperçus locaux fonctionnent sans préfixe.
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === 'build' ? '/Smg/' : '/',
}));
