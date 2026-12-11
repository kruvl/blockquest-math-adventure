# Arquitectura

Aplicación web estática: Vite + TypeScript estricto + Three.js. Sin servidor, sin claves de API, sin servicios de pago. Todo se guarda en el navegador (LocalStorage).

## Módulos (`src/`)

| Carpeta                            | Responsabilidad                                                                                       | Depende de Three.js / DOM |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------- |
| `core/`                            | Números aleatorios con semilla, eventos, interfaz común de módulos educativos                         | No                        |
| `mathematics/`                     | Tipos, aritmética explícita, niveles, generador, validación, pistas, problemas, adaptador `module.ts` | No                        |
| `progression/`                     | Sistema adaptativo por habilidad                                                                      | No                        |
| `rewards/`                         | Economía (premios una sola vez, compras) y logros                                                     | No                        |
| `storage/`                         | Esquema versionado, migraciones, guardado, copia de seguridad, importar/exportar                      | Solo LocalStorage         |
| `analytics/`                       | Estadísticas locales, recomendaciones, exportación CSV                                                | No                        |
| `i18n/`                            | Textos es-CO y en-GB (el inglés está tipado contra el español para no olvidar claves)                 | No                        |
| `game/`                            | `GameStore` (estado y reglas), sesión de reto, catálogo, controlador de aventura 3D                   | Sí (adventure)            |
| `missions/`                        | Lógica de estaciones compartida entre el modo 3D y el modo sentado                                    | DOM                       |
| `worlds/`                          | Definición de los 5 mundos (mapa, estaciones, misiones, paletas, objetivos)                           | No                        |
| `engine/`, `world/`, `characters/` | Renderizador, física AABB, construcción del mundo con instancias, avatares                            | Three.js                  |
| `controls/`                        | Teclado, ratón, joystick táctil                                                                       | DOM                       |
| `ui/`                              | Pantallas, HUD, vista de retos, panel de adultos, gráficas SVG                                        | DOM                       |
| `audio/`                           | Efectos sintetizados con Web Audio (no se reproduce nada antes de la primera interacción)             | Web Audio                 |

La lógica pedagógica no depende del motor gráfico, así que se prueba con Vitest sin navegador, y el modo sin WebGL reutiliza exactamente las mismas reglas.

## Rendimiento

- Todos los bloques estáticos de un mundo se dibujan con un único `InstancedMesh` con colores por instancia (más uno para los objetos brillantes).
- Calidad automática (sombras y resolución) según el dispositivo; pausa al ocultar la pestaña; liberación de geometrías al salir de un mundo.
- El juego mide FPS internamente, pero no se ha medido en hardware real (ver `TESTING.md`).

## Extensión a otros módulos educativos

`src/core/educationalChallenge.ts` define `EducationalModule` (generar, generar parecido, validar, pistas, solución). `src/mathematics/module.ts` expone el motor matemático con esa interfaz. Un futuro módulo de vocabulario en inglés o lectura implementaría la misma interfaz y podría reutilizar estaciones, pistas y recompensas.

## Guardado

- Clave `blockquest.save`, con copia en `blockquest.backup`. Si la partida está dañada se recupera la copia y la dañada se aparta en `blockquest.corrupt`.
- `schemaVersion` = 3, con migraciones 1 → 2 → 3 (la 3 añade Number Talks sin perder progreso; ver `NUMBER_TALKS.md`).
- Todo lo cargado o importado pasa por `sanitizeSave`, que valida tipo y rango de cada campo; lo desconocido se descarta.
- Guardado automático con retardo corto, y también al cerrar u ocultar la pestaña.

## Seguridad y privacidad

- **Sin `eval`** ni `new Function`: las respuestas se leen con una expresión regular de solo dígitos (`/^\d+$/`, máximo 5 cifras) y se comprueban con aritmética explícita. ESLint prohíbe `eval`.
- **Sin `innerHTML`** con datos: la interfaz se construye con `textContent`.
- **Política de seguridad de contenido (CSP)** en `index.html`: solo scripts propios, sin conexiones externas.
- **Sin datos externos:** no hay chat, multijugador, cuentas, correo, anuncios, analítica ni rastreadores. Nada sale del navegador.
- **Datos personales:** solo un apodo opcional (máx. 16 caracteres, se eliminan símbolos). El código no contiene datos de ningún menor.
- **Importación:** tamaño máximo, JSON válido, identificador de la app, versión no más nueva y validación campo por campo.
- **PIN de adultos:** opcional y explicado como una barrera para niños, **no** como seguridad real (se guarda en el propio navegador).
- **Sin secretos** en el código ni en el flujo de publicación.
