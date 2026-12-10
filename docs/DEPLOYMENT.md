# Publicación en GitHub Pages

> **Importante:** un sitio de GitHub Pages es **público** para cualquiera que tenga el enlace, incluso si el repositorio es privado (en cuentas gratuitas, Pages solo funciona con repositorios públicos; con GitHub Pro/Team se puede publicar desde un repositorio privado, pero el sitio sigue siendo público). El juego no contiene datos personales y el progreso queda en cada navegador, pero decide tú si quieres publicarlo.

## Opción A — Publicación automática (recomendada)

El repositorio ya incluye `.github/workflows/deploy.yml`. Cada vez que se sube un cambio a la rama `main`, GitHub:

1. instala las dependencias (`npm ci`),
2. revisa los tipos (`npm run typecheck`),
3. ejecuta las pruebas unitarias (`npm test`),
4. construye el juego (`npm run build`) y
5. publica la carpeta `dist/` en Pages.

Para activarlo, una sola vez:

1. En GitHub, abre el repositorio → **Settings** → **Pages**.
2. En **Build and deployment → Source**, elige **GitHub Actions**.
3. Sube un cambio a `main` o, en la pestaña **Actions**, abre "Deploy to GitHub Pages" y pulsa **Run workflow**.
4. Cuando termine (círculo verde), la dirección aparece en **Settings → Pages**. Normalmente es `https://<tu-usuario>.github.io/<nombre-del-repositorio>/`.

El juego usa rutas relativas (`base: './'` en `vite.config.ts`), así que funciona con cualquier nombre de repositorio sin cambiar nada.

## Opción B — Probarlo en tu computador sin publicar

```bash
npm ci
npm run build
npm run preview
```

Abre la dirección que aparece (por ejemplo `http://localhost:4173`).

## Opción C — Otro hosting estático

La carpeta `dist/` es un sitio estático: se puede subir tal cual a cualquier hosting de archivos estáticos.

## Quitar la publicación

**Settings → Pages →** desactivar, o borrar el entorno _github-pages_. También puedes desactivar el flujo en la pestaña **Actions**.

## Lo que no se ha probado

La publicación real en GitHub Pages no se ejecutó desde este trabajo (requiere tu autorización y tu cuenta). El flujo se basa en la plantilla oficial de GitHub para sitios estáticos.
