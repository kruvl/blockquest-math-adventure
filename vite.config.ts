import { defineConfig } from 'vitest/config';

// base './' hace que todos los recursos usen rutas relativas, de modo que el juego
// funciona igual en http://localhost:5173/ y en https://USUARIO.github.io/REPOSITORIO/
// sin tener que conocer el nombre del repositorio. El juego no usa rutas de servidor
// (todo ocurre en una sola página), por lo que recargar nunca produce un error 404.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2022',
    chunkSizeWarningLimit: 900,
  },
  test: {
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'],
    environment: 'node',
  },
});
