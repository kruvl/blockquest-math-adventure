# Number Talks (Innovamat, 3.º, Stretches 1 y 2) en BlockQuest

Referencia pedagógica: _Innovamat – Number Talks, Student Logbook 3 – Stretches 1 & 2_ (30 sesiones). El juego **no copia** páginas ni enunciados del cuaderno: toma su metodología (representaciones, estrategias y tipos de tarea) y la convierte en retos interactivos generados al azar y validados matemáticamente.

## 1. Qué trabaja el cuaderno

| Bloque del cuaderno                                                                                  | Sesiones             | Representación clave                   |
| ---------------------------------------------------------------------------------------------------- | -------------------- | -------------------------------------- |
| Conteo oral (anterior/siguiente, de 10 en 10, de 100 en 100, más allá de 1 000)                      | 1, 16                | Secuencias                             |
| Representación de números: ábaco de 3 y 4 columnas, bloques de base 10, "mismo número de cuentas"    | 2, 17, 25            | Ábaco, bloques                         |
| Saltos en la recta numérica (hasta 1 000 y hasta 10 000; hacia delante, hacia atrás, "cuánto falta") | 3, 18, 19            | Recta con saltos                       |
| Problemas de suma y resta (con datos que cambian, estimar si "alcanza")                              | 4, 10, 14            | Contexto                               |
| Pares e impares (vecinos de un número, suma de tres consecutivos)                                    | 8                    | Patrones                               |
| Sumas y restas por descomposición, con y sin reagrupación                                            | 9, 26–28             | Bloques + columnas de descomposición   |
| Tablas del 2, 5, 4, 8, 3 y 6 ("¿qué observas?", relaciones de doble)                                 | 6, 7, 12, 13, 22, 23 | Objetos agrupados, ábaco del resultado |
| Multiplicación como filas × columnas en una cuadrícula y disposiciones de puntos                     | 21                   | Cuadrícula                             |
| Estimación con manchas que tapan el resultado o algunos dígitos                                      | 20, 29               | Recta de colores por tramos, manchas   |
| Práctica productiva: dobles (dardos), tabla de sumar, "serpientes" y "gusanos" en la tabla del 100   | 5, 11, 15, 24, 30    | Exploración abierta                    |

Secuencia: concreto (ábaco, bloques, objetos) → visual (recta, cuadrícula, dibujos) → simbólico (solo números), con preguntas de "¿qué observas?" que buscan patrones en vez de memorizar.

## 2. Qué ya tenía el juego (se conserva)

- Sumas y restas hasta 200, tablas con grupos de objetos, multiplicación de 2 cifras × 1 cifra y por descomposición.
- **Portal de los tres códigos**: construir una suma, una resta y una multiplicación con el mismo resultado (competencia "distintas operaciones, mismo resultado").
- Problemas con palabras por temas, tres pistas progresivas antes de la solución, ejercicio parecido después de ver la solución.
- Adaptación por habilidad, panel para adultos, interfaz bilingüe, sin castigos ni tiempo en contra.

## 3. Qué se añadió

### Seis habilidades nuevas (8 tipos de reto)

| Habilidad    | Reto (`kind`)        | Representación concreta → visual → simbólica                                                                                      |
| ------------ | -------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `parity`     | `parity`             | Bloques en parejas → número de 2 cifras → números de 3–4 cifras; "¿par o impar sin calcular?" y suma de un número con sus vecinos |
| `placeValue` | `abacus`, `expand`   | Construir el número en el ábaco (＋/−) → leer el ábaco → reto abierto "usa exactamente N cuentas" (varias respuestas válidas)     |
| `bigAddSub`  | `partial` y otros    | Sumas y restas de 3 y 4 cifras por descomposición (por posiciones en la suma; restando por partes en la resta), con bloques       |
| `numberLine` | `jump`               | La rana salta con botones +1 000/+100/+10/+1 y la casilla sigue a la rana → recta para apoyarse → solo números o un problema      |
| `estimation` | `estimate`, `hidden` | Tocar el tramo de color donde cae el resultado (con "zoom" en niveles altos); manchas que tapan dígitos: menor y mayor resultado  |
| `arrays`     | `array`              | Colorear filas × columnas tocando la esquina en una cuadrícula 10 × 10 → contar una disposición de objetos → números más grandes  |

Las tablas del **3 y del 6** aparecen con más frecuencia (en `tables` y en `arrays`), con objetos coherentes (vértices de triángulos, huevos) y pistas que relacionan tablas: ×6 es el doble de ×3, ×4 el doble de ×2, ×8 el doble de ×4, ×9 = ×10 − ×1, ×5 = mitad de ×10.

A partir del nivel 3, la mitad de los problemas de suma y resta usan números de 3 y 4 cifras.

### Progresión concreto → visual → simbólico (CPA)

Cada habilidad nueva guarda su **etapa** (0 concreta, 1 visual, 2 simbólica). Por bloques de 5 retos:

- ≥ 80 % a la primera: se avanza de etapa; en la simbólica, dos bloques así suben el nivel (y se vuelve a la etapa visual con los números nuevos).
- < 60 %: se vuelve a una etapa más concreta; si ya es concreta, baja el nivel.
- "Retos más fáciles" y los retos de refuerzo usan una etapa más concreta.

Las habilidades antiguas mantienen exactamente su regla anterior.

### Errores frecuentes y refuerzo

Cada respuesta equivocada se compara con patrones típicos de 3.º (`src/progression/misconceptions.ts`): olvidar la llevada o el préstamo, restar "el pequeño del grande" en cada columna (52 − 17 = 45), olvidar un cero intercalado (78 por 708), confundir filas y columnas, pares/impares, tamaño de los saltos, estimación, y hechos concretos de cada tabla. El niño recibe una explicación concreta y amable; si el error se repite, el juego propone actividades específicas (por ejemplo, descomposiciones que obligan a reagrupar, o cuadrículas de 6 filas) hasta que lo resuelve bien.

### Misión diaria "Number Talk"

7 retos cortos, uno a la vez (≈ 10–15 min): calentamiento → refuerzo de errores → contenidos menos practicados (orden del cuaderno) → tablas del 3 y del 6 → construir el mismo resultado de tres maneras. Premio una vez al día (+60 monedas) y racha de días, que nunca se "pierde" con castigos. A los 15 minutos de juego activo se sugiere (sin obligar) una pausa.

### Recompensas al razonamiento

+3 monedas por perseverar (resolver tras equivocarse, sin ver la solución) y 8 logros nuevos (detective de pares e impares, experto del ábaco, saltarín de la recta, súper estimador, constructor de filas, héroe de los números grandes, campeón del 3 y del 6, Number Talker).

### Inglés británico con ayuda en español

Los retos están en inglés británico (colegio bilingüe). El botón **🇪🇸 ES** de cada reto muestra el enunciado y la última pista en español. El adulto puede cambiar el idioma de los retos en Configuración.

### Panel para adultos → pestaña "Number Talks"

- Estado de las 10 competencias priorizadas (dominada, en progreso, necesita refuerzo, sin empezar), aciertos recientes, representación y nivel.
- Temas para reforzar y dificultades recurrentes, explicadas en lenguaje claro.
- Mapa de las tablas (2–10 × 1–10) con el 3 y el 6 resaltados.
- Evolución semanal por competencia.

### En los mundos

Las estaciones de los cinco mundos combinan ahora los retos de siempre con los nuevos, siguiendo el orden del cuaderno (Stretch 1 en los primeros mundos, Stretch 2 después).

## 4. Datos guardados

Esquema v3 (`src/storage/migrations.ts`, paso 2 → 3): se añade la etapa CPA de cada habilidad (las antiguas quedan en "simbólica"), los errores frecuentes, los hechos de las tablas y la misión diaria. Monedas, mundos, personajes, compras, historial y ajustes se conservan. Si el idioma de los retos era "el de la interfaz" y la interfaz está en español, pasa a inglés británico (con ayuda en español).
