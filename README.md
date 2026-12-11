# BLOCKQUEST: MATH ADVENTURE

**Cada operación abre un nuevo mundo.** · _Every calculation unlocks a new world._

**▶ Jugar en línea:** https://kruvl.github.io/blockquest-math-adventure/ (sitio público de GitHub Pages; el progreso se guarda solo en el navegador de cada dispositivo).

BLOCKQUEST es un videojuego educativo para el navegador, pensado para niños de 7 a 9 años (tercero de primaria). El jugador explora islas de bloques en 3D, abre cofres, repara puentes y activa portales resolviendo retos de matemáticas: sumas, restas, tablas de multiplicar, multiplicación de dos cifras por una, descomposición de números y problemas cortos.

La actividad central es **el portal de los tres códigos**: para abrir el _PORTAL 48_ hay que encontrar una suma, una resta y una multiplicación que den 48. Se acepta **cualquier** respuesta correcta (24 + 24, 30 + 18, 50 − 2, 6 × 8, 8 × 6, 12 × 4…).

![Menú principal](docs/screenshots/01-menu.png)

| Mundo 1                                      | Reto del portal                                        | Panel para adultos                              |
| -------------------------------------------- | ------------------------------------------------------ | ----------------------------------------------- |
| ![Mundo 1](docs/screenshots/10-mundo-w1.png) | ![Portal](docs/screenshots/05-portal-tres-codigos.png) | ![Panel](docs/screenshots/20-panel-adultos.png) |

Todas las imágenes son capturas reales del juego (ver `docs/screenshots/`).

---

## 1. Cómo funciona

1. **Explora** la isla con tu personaje.
2. **Descubre una misión** (habla con Bloki, el robot guía, o sigue el rombo brillante que señala el objetivo).
3. **Resuelve el reto** matemático del cofre, la caja de herramientas o el portal.
4. **Gana recompensas**: monedas, gemas, estrellas, logros y personajes.
5. **Desbloquea** el puente, el portal y el siguiente mundo.

Hay cinco mundos: Isla de los Exploradores, Isla del Tesoro Pirata, Ciudad de los Constructores, Aventura Espacial y Reino de los Maestros Matemáticos. Cada uno tiene tres misiones.

Reglas pedagógicas: no hay tiempo límite, no se pierden vidas ni monedas por equivocarse, cada casilla correcta queda fija y solo se corrige la equivocada, hay tres pistas graduales y una solución explicada (después llega un ejercicio parecido para practicar).

## 2. Qué se necesita

- Un computador con **Node.js 22** (versión LTS). Descárgalo en <https://nodejs.org> e instálalo con las opciones por defecto.
- Un navegador moderno (Chrome, Edge, Firefox o Safari).

Para comprobar que Node está instalado, abre una terminal (en Windows: «Símbolo del sistema» o «PowerShell»; en Mac: «Terminal») y escribe:

```bash
node --version
```

Debe mostrar algo como `v22.x.x`.

## 3. Instalar y ejecutar en tu computador

Abre una terminal **dentro de la carpeta del proyecto** y escribe:

```bash
npm ci          # instala las dependencias exactas (solo la primera vez o tras actualizar)
npm run dev     # inicia el juego en modo desarrollo
```

La terminal mostrará una dirección como `http://localhost:5173/`. Ábrela en el navegador. Para detener el juego, vuelve a la terminal y pulsa `Ctrl + C`.

### Todos los comandos

| Comando             | Qué hace                                                                                                                          |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`            | Instala las dependencias exactas registradas en `package-lock.json`.                                                              |
| `npm run dev`       | Abre el juego en modo desarrollo (se recarga solo al cambiar el código).                                                          |
| `npm run typecheck` | Revisa los tipos de TypeScript.                                                                                                   |
| `npm run lint`      | Revisa el estilo y errores comunes del código (ESLint).                                                                           |
| `npm run test`      | Ejecuta las pruebas unitarias del motor matemático, guardado, recompensas, etc.                                                   |
| `npm run test:e2e`  | Ejecuta las pruebas en un navegador real (Playwright). La primera vez instala el navegador con `npx playwright install chromium`. |
| `npm run build`     | Compila la versión final en la carpeta `dist/`.                                                                                   |
| `npm run preview`   | Muestra la versión compilada en `http://localhost:4173/`.                                                                         |
| `npm run format`    | Ordena el formato del código (Prettier).                                                                                          |

## 4. Cómo iniciar una partida

1. Pulsa **Jugar**. La primera vez aparece un tutorial corto (se puede omitir).
2. Controles en computador: **W A S D** o flechas para moverte, **Espacio** para saltar, **E** para interactuar, **arrastrar con el ratón** para girar la cámara y **Esc** para pausar.
3. En tablet o celular aparecen un joystick, un botón de salto (⤒) y un botón de interacción (✋).
4. Si el niño no puede o no quiere caminar por el mundo, activa **Configuración → Modo sentado**: las misiones se resuelven directamente desde una lista.
5. Si el navegador no tiene WebGL (3D), el juego entra automáticamente en el modo de retos sin 3D, con las mismas misiones.

## 5. Cómo modificar la dificultad

Desde el juego: **Panel para adultos → Configuración**. Para entrar se resuelve una multiplicación (o el PIN, si lo configuraste). Allí puedes:

- Elegir el nivel inicial y el nivel máximo (1 Explorador · 2 Aventurero · 3 Constructor · 4 Experto · 5 Maestro).
- Activar o desactivar la dificultad adaptativa.
- Limitar el número máximo en sumas y restas, y la tabla de multiplicar más alta.
- Activar las multiplicaciones de 3 cifras × 1 cifra (solo nivel 5; desactivado por defecto).
- Activar o desactivar contenidos y mundos.

El niño también puede marcar **Retos más fáciles** en la pantalla de mundos. Usar un nivel más fácil nunca quita monedas, estrellas ni mundos.

Desde el código: los rangos de cada nivel están en `src/mathematics/levels.ts` (tabla `LEVELS`). Las reglas de adaptación (bloques de 5 ejercicios, 80 % y 60 %) están en `src/progression/adaptive.ts` (`ADAPTIVE_RULES`).

## 6. Cómo añadir ejercicios

Los ejercicios **no** están escritos uno por uno: se generan con un motor que respeta los rangos del nivel. Para añadir variedad:

- **Nuevos problemas con historia**: añade una plantilla en `src/mathematics/problems.ts` (por ejemplo `{ id: 'pirate_parrots', theme: 'pirate', op: 'mul' }`) y su texto en `src/i18n/es-CO.ts` y `src/i18n/en-GB.ts` con la clave `problem.pirate_parrots`. Usa `{a}` y `{b}` donde van los números.
- **Números objetivo de un mundo**: cambia la lista `targets` del mundo en `src/worlds/definitions.ts`. El motor descarta automáticamente los que no sirven para el nivel actual.
- **Qué reto tiene cada cofre**: en `src/worlds/definitions.ts`, cada mundo indica la habilidad y el tipo de reto de sus cofres y de su reparación.

Después de cualquier cambio ejecuta `npm run test` para comprobar que todo sigue funcionando.

## 7. Cómo modificar las traducciones

Los textos están en `src/i18n/es-CO.ts` (español) y `src/i18n/en-GB.ts` (inglés). Cambia solo el texto entre comillas, no la clave de la izquierda. Si añades una clave en un archivo, añádela también en el otro (TypeScript y las pruebas avisan si falta).

En **Configuración → Idioma de los retos** se pueden poner los retos en inglés aunque el menú esté en español, para practicar vocabulario.

## 8. Cómo configurar las recompensas

- Monedas por ejercicio, portal, misión y mundo: `REWARDS` en `src/game/catalog.ts` (10 / 30 / 50 / 100).
- Precios y objetos de la tienda: `SHOP_ITEMS` en el mismo archivo.
- Personajes y cómo se desbloquean: `CHARACTERS` en el mismo archivo.
- Logros: `src/rewards/achievements.ts`.

Las recompensas se entregan una sola vez por ejercicio o hito, aunque se pulse dos veces o se recargue la página. Usar pistas nunca descuenta monedas. No hay compras reales, publicidad ni premios al azar.

## 9. Cómo consultar el progreso

**Panel para adultos → Resumen / Habilidades**: actividades realizadas, aciertos en primer intento, completados tras varios intentos, completados con ayuda, pistas, mundos, nivel por habilidad, evolución de los últimos días, tiempo activo aproximado y recomendaciones sencillas. Son indicadores descriptivos, no diagnósticos ni calificaciones.

**Panel para adultos → Datos → Exportar informe CSV** genera un archivo que se abre con Excel o Google Sheets.

## 10. Cómo pasar el progreso a otro computador

El progreso se guarda **solo en el navegador** de cada computador (no hay servidor). Para llevarlo a otra casa:

1. En el computador A: **Panel para adultos → Datos → Exportar progreso (JSON)**. Se descarga un archivo `blockquest-progreso-AAAA-MM-DD.json`.
2. Lleva el archivo al computador B (correo, USB, nube).
3. En el computador B: **Panel para adultos → Datos → Importar progreso (JSON)** y confirma.

El juego valida el archivo antes de aceptarlo y pide confirmación antes de reemplazar el progreso existente. Consejo: exporta al terminar cada sesión e importa al empezar en la otra casa.

## 11. Compilar la aplicación

```bash
npm run build
```

El resultado queda en `dist/`. Es una aplicación estática: funciona en cualquier servidor web, incluso dentro de una subcarpeta (por ejemplo `https://usuario.github.io/blockquest-math-adventure/`).

## 12. Publicar en GitHub Pages

Instrucciones paso a paso en [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). Resumen:

1. Sube el proyecto a un repositorio de GitHub (rama `main`).
2. En el repositorio: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. El workflow `.github/workflows/deploy.yml` revisa tipos, ejecuta las pruebas, compila y publica.
4. La dirección será `https://TU-USUARIO.github.io/NOMBRE-DEL-REPOSITORIO/`.

**Importante:** en una cuenta gratuita, GitHub Pages publica el sitio de forma pública aunque el repositorio sea privado. El juego no contiene datos personales y el progreso del niño nunca sale del navegador, pero cualquiera que tenga el enlace podrá abrir el juego.

## 13. Actualizar la versión publicada

Cada vez que subas cambios a la rama `main`, el workflow vuelve a publicar automáticamente (tarda 1–3 minutos; puedes verlo en la pestaña **Actions**). También puedes lanzarlo a mano: **Actions → Publicar en GitHub Pages → Run workflow**. El progreso guardado de los jugadores no se pierde al actualizar.

## 14. Errores frecuentes

| Problema                                        | Solución                                                                                                                                                                                    |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm: command not found` / `npm no se reconoce` | Node.js no está instalado o hay que reiniciar la terminal después de instalarlo.                                                                                                            |
| `npm ci` falla                                  | Revisa que estés en la carpeta del proyecto (debe existir `package.json`). Borra la carpeta `node_modules` y repite.                                                                        |
| La página sale en blanco en GitHub Pages        | Revisa que _Source_ sea **GitHub Actions** y que el workflow terminó en verde en la pestaña _Actions_.                                                                                      |
| El juego va lento                               | Configuración → Calidad gráfica → **Baja**. También ayuda cerrar otras pestañas.                                                                                                            |
| No se ve el mundo 3D                            | El navegador no tiene WebGL activo: el juego usa el modo de retos sin 3D. Actualiza el navegador o activa la aceleración por hardware.                                                      |
| Se perdió el progreso                           | El progreso vive en el navegador: si se borran los datos de navegación, se pierde. Exporta el progreso con frecuencia. Si el navegador está en modo incógnito, no se guarda nada al cerrar. |
| No suena                                        | Los sonidos empiezan después del primer clic o tecla. Revisa Configuración → volumen y «Silenciar todo».                                                                                    |
| `npm run test:e2e` falla al iniciar             | Instala el navegador de pruebas con `npx playwright install chromium`.                                                                                                                      |

## 15. Privacidad y seguridad

No hay chat, multijugador, cuentas, correo, publicidad, rastreadores, analítica externa, redes sociales ni compras. El apodo es opcional y se limpia de símbolos. Los archivos importados se validan campo por campo. Las respuestas se comprueban con aritmética explícita (nunca se ejecuta texto como código). Más detalles en [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Documentación

- [Guía de uso](docs/USER_GUIDE.md)
- [Diseño del juego](docs/GAME_DESIGN.md)
- [Pedagogía](docs/PEDAGOGY.md)
- [Number Talks (Innovamat)](docs/NUMBER_TALKS.md)
- [Arquitectura](docs/ARCHITECTURE.md)
- [Publicación](docs/DEPLOYMENT.md)
- [Pruebas realizadas](docs/TESTING.md)

Licencia MIT. Ver [LICENSE](LICENSE) y [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
