// vite.config.js — Configuración de Vite para Planetrum

import { defineConfig } from 'vite';

export default defineConfig({

  // './' = rutas relativas. Necesario porque el juego no estará en la raíz

  // de la web, sino en https://suirnodor.github.io/planetrum/

  base: './',

  build: {

    // GitHub Pages puede publicar la carpeta "docs" de la rama principal.

    // Por eso el juego compilado se guarda en "docs" y no en "dist".

    outDir: 'docs'

  }

});