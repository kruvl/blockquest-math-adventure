# Diseño del juego — BlockQuest: Math Adventure

## Idea central

Aventura 3D original con estética de bloques: islas flotantes, puentes, cofres y portales. El jugador avanza resolviendo retos matemáticos que forman parte del mundo (abrir cofres, reparar puentes, activar portales). No se usan recursos, nombres ni personajes de ninguna marca comercial; todos los modelos se construyen con cubos y colores propios en código.

## Ciclo de juego de cada mundo

1. **Llegada y guía.** Bloki, el guía, explica la misión. El primer mundo tiene un tutorial de 4 pasos (moverse, cámara, saltar, interactuar).
2. **Misión 1 — tres cofres.** Tres estaciones repartidas por las islas oeste, este y alta. Cada una tiene un reto.
3. **Misión 2 — reparación.** Una caja de herramientas con 3 retos seguidos. Cada reto completado coloca tablas del puente.
4. **Misión 3 — portal de los tres códigos.** Al otro lado del puente, el portal pide una suma, una resta y una multiplicación cuyo resultado sea el número objetivo.
5. **Mundo completado.** Recompensa, desbloqueo del siguiente mundo y, a veces, un personaje nuevo.

Las gemas repartidas por el mapa dan una moneda extra cada una y animan a explorar sin presión.

## El portal de los tres códigos

Ejemplo con objetivo 48: valen 24+24, 30+18, 50−2, 60−12, 24×2, 2×24, 12×4, 6×8 y cualquier otra combinación correcta. La validación revisa cada código por separado: si uno está mal, solo se corrige ese y los correctos quedan bloqueados en verde. Restricciones según el nivel: sin negativos, sin números mayores que el límite del nivel, factores de al menos 2 (para que 48×1 no sea un atajo).

## Los cinco mundos

| Mundo                             | Ambiente                          | Nivel sugerido                 | Números objetivo |
| --------------------------------- | --------------------------------- | ------------------------------ | ---------------- |
| Isla de los Exploradores          | Islas, árboles, molino            | 1                              | 12–24            |
| Isla del Tesoro Pirata            | Playa, palmeras, barco            | 2                              | 24–42            |
| Ciudad de los Constructores       | Edificios, grúa                   | 3                              | 44–72            |
| Aventura Espacial                 | Planetas, cohete (menos gravedad) | 4                              | 72–100           |
| Reino de los Maestros Matemáticos | Castillo, cristales               | 4 (5 si el adulto lo habilita) | 100–150          |

Todos comparten la misma estructura de mapa para que el niño reconozca el recorrido; cambian la paleta, los objetos decorativos, el monumento, las misiones y los números.

## Tipos de reto (modalidades A–G)

- **A. Resultado:** 7 + 5 = ?
- **B. Número que falta:** 6 × ? = 24
- **C. Elegir la operación:** 8 ? 3 = 24 (+, − o ×)
- **D. Construcción libre:** los tres códigos del portal.
- **E. Multiplicación visual:** grupos de bloques iguales.
- **F. Descomposición:** 47 = 40 + 7, centenas/decenas/unidades.
- **G. Problemas con palabras:** 15 plantillas por temas (piratas, espacio, construcción…).

## Recompensas

| Acción                              | Monedas |
| ----------------------------------- | ------- |
| Reto resuelto (sin ver la solución) | 10      |
| Portal abierto                      | +30     |
| Misión completada                   | +50     |
| Mundo completado                    | +100    |
| Gema                                | 1       |

Cada premio de portal, misión o mundo se entrega una sola vez (registro interno), aunque se repita el mundo. Si el niño pide ver la solución, el ejercicio se registra para el seguimiento pero no da monedas; luego se propone uno parecido.

**Tienda:** 17 objetos cosméticos (sombreros, mochila, jetpack, capa, traje de robot y colores). No hay compras con dinero real, cajas sorpresa ni temporizadores de presión.

**Personajes:** Exploradora/explorador (inicial), pirata (completar mundo 1), constructor (mundo 2), astronauta (mundo 3), robot (40 ejercicios resueltos).

**Logros:** 12 logros (primera misión, maestro de sumas y restas, experto en multiplicar, explorador de portales, perseverancia, aprendiz valiente que usa pistas, cazador de gemas, todos los mundos, etc.).

## Modos adicionales

- **Entrenamiento:** 5, 10 o 15 ejercicios de la habilidad elegida, sin mundo 3D; se puede salir cuando se quiera.
- **Modo sentado / sin 3D:** las mismas misiones como lista de estaciones. Se activa en ajustes o automáticamente si el equipo no tiene WebGL.

## Tono

Mensajes siempre positivos ("¡Casi! Revisa el segundo código"). Nunca se usa "mal" ni "incorrecto" de forma dura, no hay vidas ni castigos, y el tiempo nunca corre en contra.
