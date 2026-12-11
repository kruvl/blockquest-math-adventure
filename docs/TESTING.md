# Pruebas realizadas

Resultados reales de la última ejecución (11 de diciembre de 2026, versión Number Talks), en un contenedor Linux con Node 22.23.5, Playwright 1.65.2 y Google Chrome for Testing 158 **sin tarjeta gráfica** (WebGL por software, SwiftShader).

| Comprobación                     | Comando                  | Resultado                                    |
| -------------------------------- | ------------------------ | -------------------------------------------- |
| Tipos (TypeScript estricto)      | `npm run typecheck`      | Sin errores                                  |
| Estilo y reglas (ESLint)         | `npm run lint`           | Sin errores                                  |
| Formato (Prettier)               | `npx prettier --check .` | Todo con formato                             |
| Unitarias + integración (Vitest) | `npm test`               | **107 de 107 pasan** (8 archivos)            |
| Navegador (Playwright)           | `npm run test:e2e`       | **11 de 11 pasan** (10 escritorio + 1 móvil) |
| Compilación                      | `npm run build`          | Correcta (JS 809 kB, 219 kB comprimido)      |

## Qué cubren

**Unitarias e integración (`tests/unit`, `tests/integration`):**

- Lectura de respuestas: solo números enteros; se rechazan texto, signos, decimales, expresiones y números enormes. No se ejecuta nada como código.
- Portal de los tres códigos: acepta cualquier combinación válida (por ejemplo, todas las de 48), rechaza negativos, factores 1, números fuera de rango y operaciones equivocadas; corrige por casilla.
- Generador: unos 22 000 ejercicios de todos los niveles, habilidades y tipos; todos tienen solución y respetan los límites; todos los objetivos de los mundos son resolubles.
- Pistas en tres pasos, solución, ejercicio parecido, reglas de adaptación (subir, mantener, bajar, desactivada, nivel máximo).
- Guardado: valores por defecto, migración v1→v2, partida dañada → copia de seguridad, importación con errores, límites de tamaño, apodo limpio.
- Economía: premios una sola vez, compras sin saldo, equipar.
- Física: gravedad, escalones, caída y reaparición.
- Interfaz común de módulos educativos.
- Number Talks (`numbertalks.test.ts`): más de 5 000 retos nuevos por nivel y representación (válidos, resolubles, sin respuestas falsas aceptadas, pistas en los dos idiomas); descomposición, dígitos ocultos, reto abierto del ábaco, filas × columnas; detección de errores frecuentes y refuerzo; progresión concreto → visual → simbólico; misión diaria (una recompensa al día, racha); migración v2 → v3 sin pérdida; competencias del panel de adultos.
- Integración: un mundo completo sin 3D (cofres → reparación → portal → recompensas, repetir sin duplicar premios, recarga del guardado).

**Navegador (`tests/e2e`, servido bajo la subruta `/blockquest-math-adventure/` como en GitHub Pages):**

1. Arranque, recursos bajo subruta y cambio de idioma.
2. Personaje y apodo.
3. Movimiento, salto, tutorial y reaparición tras una caída.
4. Ciclo completo del mundo 1 en 3D: tres cofres, reparación del puente, portal, recompensas y guardado tras recargar.
5. Tienda: comprar y equipar.
6. Entrenamiento de 5 ejercicios y salir antes.
7. Panel de adultos: datos reales, exportar e importar.
8. Sin WebGL: modo HTML completo.
9. Pantalla de celular (Pixel 7 emulado): menú, controles táctiles y teclado numérico.
10. Number Talks: misión diaria completa (7 retos), ayuda en español, recompensa una vez al día y pestaña de competencias del panel de adultos.
11. Number Talks: recta numérica con saltos y pistas visuales, ábaco con ＋/−, cuadrícula de filas × columnas, pares e impares, estimación y descomposición.

## Lo que **no** se ha probado

- **Rendimiento en equipos reales.** Con WebGL por software se midieron unos 25 FPS; no representa un computador o tableta con tarjeta gráfica y **no se afirma** que el juego alcance 60 FPS. Pruébalo en el equipo del niño y, si va lento, baja la calidad o usa el modo sentado.
- **Safari, Firefox y Edge.** Solo se probó Chrome.
- **Tabletas y celulares reales** con pantalla táctil (solo emulación).
- **Lectores de pantalla** (se usaron etiquetas accesibles, pero no se probó con uno real).
- **Sonido** (no se puede escuchar en este entorno).
- **Publicación real en GitHub Pages** (pendiente de tu autorización).
- **Uso con el niño.** Los niveles y textos se basan en el currículo de tercero, pero conviene ajustarlos tras verlo jugar.

## Capturas

`docs/screenshots/` contiene capturas reales generadas con `npm run screenshots` (requiere el servidor de prueba `node tests/e2e/server.mjs`). Para la captura del portal se marcaron como hechas las misiones 1 y 2 directamente en el guardado, solo para llegar más rápido; el recorrido completo sí se juega en la prueba 4.
