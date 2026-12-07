# MANDINGA — Documento de diseño

> Roguelike de dados cargados. Una noche de luna llena, en una pulpería perdida en el campo,
> te sentás a jugar a la generala con Mandinga. Si le ganás todas las noches, recuperás tu alma.

## Pilares
1. **Se juega, no se reza.** La suerte da el material; las decisiones arman la jugada.
2. **Criollo y de campo.** Pulpería, fogón, mate, facón, folklore litoraleño y del norte.
3. **Partidas cortas.** 20–30 minutos por partida.
4. **Pixel art.** Tipografía Tiny5 (números claros; en Pixelify el 5 parecía una S), Pixelify Sans sólo en títulos. Paleta cálida y nocturna: madera, fuego de vela, luna, verde de campo.

## Glosario
| Concepto | Nombre en el juego |
|---|---|
| Comodines (pasivos) | **Amuletos** (máx. 5) |
| Consumibles que manipulan dados | **Cábalas** (máx. 2 en mano) |
| Suben de nivel una combinación | **Promesas** |
| Efectos raros y poderosos | **Pactos con Mandinga** *(pendiente)* |
| Jefes | **Apariciones** |
| Dinero | **Mangos** |

## Estructura de la partida
- **8 noches.** Objetivos base: 300, 700, 1800, 4500, 11000, 25000, 55000, 120000 (×1, ×1.5, ×2 según la mano). Cada noche tiene 3 **manos**: *Primera*, *Segunda* y la *Aparición* (jefe).
- Cada mano tiene un **puntaje objetivo** que hay que alcanzar.
- Se puede saltear la *Primera* o la *Segunda* a cambio de un trago (ver Tragos).
- Entre manos: **la pulpería** (tienda).
- **Modo infinito:** al ganarle a Mandinga podés seguir. Desde la noche 9 el objetivo crece ×1.8 por noche, las apariciones se sortean y Mandinga vuelve cada 8 noches.
- Balance: los objetivos de las últimas noches suben fuerte porque los multiplicadores se apilan (cuchillo ×3, sombrero ×3, servida ×2). Simulado: una bolsa de todos 6 con buen armado le gana a una aparición común en la noche 8, pero pierde contra El Duende, El Basilisco, La Salamanca y Mandinga.

## Apuestas (dificultades, como las de Balatro)
Antes de empezar elegís la apuesta. Son **acumulativas** (cada una suma su regla a las anteriores) y se destraban de a una **ganándole a Mandinga** en la anterior. Se guardan en el navegador junto con el almanaque.
| # | Apuesta | Regla nueva |
|---|---|---|
| 0 | A los porotos | Partida normal |
| 1 | Envido | La Primera mano no da premio |
| 2 | Real envido | Objetivos +20% |
| 3 | Falta envido | 30% de los amuletos salen **clavados** (no se venden) |
| 4 | Truco | −1 cambio por mano |
| 5 | Retruco | Objetivos +20% otra vez (×1.44 en total) |
| 6 | Quiero vale cuatro | 30% salen **fiados** (dejan de andar después de 5 manos) |
| 7 | Contraflor al resto | 30% salen **alquilados** (cuestan $1, cobran $3 por mano ganada) |

Un amuleto tiene como mucho una de esas marcas. En la apuesta 7, ~65% de los amuletos salen con alguna.

## La bolsa de dados cargados
- **Los dados son cargados: cada uno siempre cae en su número.** El azar está en qué dados salen de la bolsa, no en qué cara cae (como el mazo de Balatro). Así se puede construir: una bolsa de todos 6, de escaleras, etc.
- Cada partida arranca con **60 dados: 10 de cada número** (1 al 6). Con 30 era muy fácil sacarse de encima lo que no querías; con 60 armar una bolsa de un solo número lleva toda la partida. La puntuación de las primeras manos no cambia (simulado: ~800 vs ~760).
- Al empezar la mano se mezcla la bolsa y se sacan dados hasta llenar la mesa (6).
- Los dados jugados se van de la mesa y se reponen con dados nuevos de la bolsa. Si la bolsa se vacía, la mesa se achica; si no queda ningún dado, perdés la mano.
- Botón **Bolsa** en la mesa: cuántos de cada número quedan por salir, con sus mejoras (los que ya salieron se ven apagados).
- Botones **Ordenar: Número / Tipo** para acomodar la mesa.
- En la pulpería se compran dados (un número, a veces con mejora) y se puede **sacar cualquier dado de la bolsa** con un click ($1, mínimo 12).
- Simulación (bot que elige la mejor jugada, sin amuletos): ~760 puntos promedio en la primera mano, por eso los objetivos bajaron.

### Mejoras de dado
| Mejora | Efecto |
|---|---|
| Plata | ×1.5 multi si queda en la mesa cuando jugás (como el acero de Balatro) |
| Asta | +20 fichas cuando puntúa |
| Quebracho | +4 multi cuando puntúa |
| Damajuana (vidrio) | ×2 multi cuando puntúa; 1 en 4 de romperse para siempre |
| Oro | +$2 cuando puntúa |
| Mandinga | Comodín: vale lo que más convenga |
| Suerte | Al puntuar: 1 en 5 de +20 multi y 1 en 15 de +$20 (como la carta de la suerte) |

## Turno
- Tenés **6 dados en la mesa**, sacados de la bolsa (con 8 salía Full en la mitad de las tiradas: probado por simulación).
- Por mano: **4 jugadas** y **3 cambios**.
- **Cambiar:** los dados elegidos se descartan y se sacan otros de la bolsa (como los descartes de Balatro).
- **Jugar:** elegís **hasta 5 dados**, se detecta la mejor combinación y se puntúa.
  - Los dados jugados se van y la mesa se rellena desde la bolsa.
  - **Los no jugados quedan en la mesa** con su valor → se puede preparar la jugada siguiente.
- **El orden importa:** los dados se puntúan de izquierda a derecha en la jugada; se arrastran para ordenarlos y algunos amuletos dependen de la posición.

## Puntaje
`Puntaje = Fichas × Multi`
- Fichas = fichas base de la combinación + valor de cada dado que **forma parte** de la combinación.
- Multi = multi base de la combinación.
- Los amuletos suman fichas, suman multi o multiplican el multi.

### Combinaciones (basadas en la generala)
| Combinación | Requisito | Fichas | Multi |
|---|---|---|---|
| Dado suelto | 1 dado (el más alto) | 5 | 1 |
| Par | 2 iguales | 10 | 2 |
| Doble par | 2 pares | 20 | 2 |
| Trío | 3 iguales | 30 | 3 |
| Escalerita | 4 consecutivos | 30 | 4 |
| Escalera | 5 consecutivos | 40 | 4 |
| Full | trío + par | 40 | 4 |
| Póker | 4 iguales | 60 | 7 |
| Generala | 5 iguales | 100 | 10 |

- **Servida:** Escalera, Full, Póker o Generala jugada con 5 dados de la primera tirada de la mano (sin cambiar ni tocar con cábalas) → ×2 multi.
- Cada **Promesa** sube de nivel una combinación (+fichas, +multi).

## La pulpería (tienda)
- Ingreso al ganar una mano: base + 1 mango por jugada sobrante + interés (1 cada 5 mangos, máx. 5).
- Se ofrecen 2 amuletos, 2 dados, 2 consumibles (cábalas o promesas) y 2 **paquetes**. Se puede **refrescar** la oferta.

### Paquetes (como los sobres de Balatro)
Se abren y elegís uno de lo que traen (o ninguno).
| Paquete | Precio | Trae |
|---|---|---|
| Atado de amuletos | $6 | 1 de 3 amuletos |
| Sobre de cábalas | $4 | 1 de 3 cábalas |
| Ristra de velas | $4 | 1 de 3 promesas (se cumple al toque) |
| Cubilete de dados | $4 | 1 de 4 dados, casi todos con mejora |
- Vender amuleto = mitad de su precio.

## Cábalas (consumibles)
Las que cambian un dado lo cambian **para siempre** (también en la bolsa).
- **Soplar los dados:** cambio gratis de los dados elegidos.
- **Pasar la mano:** +1 al dado elegido (6 → 1).
- **Bajar la mano:** −1 al dado elegido (1 → 6).
- **Dar vuelta:** el dado pasa a su cara opuesta (suman 7).
- **Espejo:** dos dados elegidos: el segundo se convierte en el primero (número y mejora).
- **Tocar madera:** +1 jugada en esta mano.
- **Tirar al pozo:** saca hasta 2 dados de la bolsa.
- **Mellizo:** agrega a la bolsa una copia del dado elegido.
- **Gualicho:** le pone una mejora al azar al dado elegido.

## Amuletos (prototipo)
| Amuleto | Efecto |
|---|---|
| Herradura | +4 multi |
| Ruda macho | +30 fichas si la jugada tiene un par o más |
| Cinta roja | +3 multi por cada 6 puntuado |
| Facón | ×2 multi si jugás exactamente 3 dados |
| Mate del abuelo | +1 cambio por mano |
| Poncho salteño | Los 1 puntúan como 7 |
| Boleadoras | El primer y último dado de la jugada puntúan doble |
| Guitarra criolla | +8 multi en Escalera o Escalerita |
| Pava | +10 fichas por cada cambio que te quede |
| Cuchillo de plata | ×3 multi en Generala o Póker |
| Alpargatas | +1 jugada por mano, −1 cambio |
| Payé | +1 multi por cada 5 mangos que tengas |
| Bombilla | Cada dado par puntuado da +1 multi |
| Guampa | +3 multi por cada jugada ya hecha en la mano |
| Espuelas | ×2 multi si los dados jugados van en orden creciente (mín. 3) |

### Amuletos nuevos
| Amuleto | Rareza | Efecto |
|---|---|---|
| Lazo | Raro | Suma a las fichas el valor de los dados que quedaron en la mesa |
| Ombú | Legendario | Crece: +2 multi para siempre por cada Full o Escalera jugada |
| Sombrero de Mandinga | Legendario | ×3 multi, pero −1 cambio por mano |

### Rarezas
- **Común** 62% · **Raro** 29% (borde azul) · **Épico** 8.6% (borde violeta) · **Legendario** 0.4% (borde dorado que brilla: casi nunca salen).
- Comunes (21): herradura, ruda, pava, payé, guampa, bombilla, guitarra, mate, alforja, chuspa, taba, siesta, helado, empanada, alcancía, mondongo, toro, rancho, garrapiñada, puño cerrado, adivina.
- Raros (28): cinta roja, facón, poncho, boleadoras, alpargatas, espuelas, lazo, cubilete, caracol, ñandú, tropilla, plazo fijo, pañuelo, choclo, cambalache, pata de conejo, volatinero, chamamé, estrella fugaz, tahúr, corral, bombachas de campo, coleccionista, gato negro, guiso de lentejas, sifón de soda, médano, curandera.
- Épicos (13): cuchillo de plata, ombú, sombrero de Mandinga, peña, payada, malambo, hora del alba, tapera, loro, figurita difícil, rateado, cuatrero, eco de la quebrada.
- Legendarios (4): La Contra, cuero de lobizón, cementerio de dados, Viejo Vizcacha.
- Total: 66 amuletos.

### Tanda inspirada en los comodines de Balatro
Mecánicas parecidas a las de Balatro, adaptadas a dados, con nombres y temas criollos propios.
| Amuleto | Rareza | Efecto | Idea de Balatro |
|---|---|---|---|
| Chuspa | Común | Cada impar puntuado +15 fichas | Pares/impares |
| Taba | Común | Cada 1 puntuado +20 fichas y +4 multi | Bonus por rango |
| Siesta | Común | +15 multi si no te quedan cambios | Sin descartes |
| Helado de dulce de leche | Común | +100 fichas, pierde 5 por jugada (se derrite) | Comodín que se gasta |
| Empanada | Común | +15 multi; 1 en 6 de que te la comas al terminar la mano | Comodín que se puede destruir |
| Alcancía de chancho | Común | +$4 por mano ganada | Plata por ronda |
| Mondongo | Común | ×3 multi; tan feo que casi nadie se lo come: 1 en 1000. **Sólo aparece después de que te comiste la empanada**, y desde ahí la empanada no sale más | Cavendish (después del Gros Michel) |
| Pata de conejo | Raro | Todas las chances "1 en N" pasan a la mitad del número (1 en 6 → 1 en 3). Doble filo: el dado de la suerte salta más, pero la empanada se come más rápido. Varias patas se acumulan | Oops! All 6s |
| Caracol | Raro | Cada 1, 2, 3 o 5 puntuado +5 multi | Fibonacci |
| Ñandú | Raro | +1 multi por jugada, −1 por cambio (para siempre) | Crece con las manos |
| Tropilla | Raro | +2 fichas por dado que queda en la bolsa | Mazo restante |
| Plazo fijo | Raro | Interés máximo $10 | Más interés |
| Pañuelo colorado | Raro | Los 6 puntúan dos veces | Re-disparo de un rango |
| Choclo | Raro | ×3 multi; 1 en 6 de que se lo coman al terminar la mano | ×3 que se puede destruir |
| Peña folklórica | Épico | ×3 si hay trío | Mano que contiene trío |
| Payada | Épico | ×2 si hay par | Mano que contiene par |
| Malambo | Épico | ×3 en Escalera o Escalerita | Mano que contiene escalera |
| Hora del alba | Épico | En la última jugada, los dados puntúan dos veces | Re-disparo en la última mano |
| Tapera | Épico | ×1 multi por lugar de amuleto vacío (contándose) | Lugares vacíos |
| Loro barranquero | Épico | Repite al amuleto de su derecha | Copia a otro comodín |
| La Contra | Legendario | Las apariciones no tienen efecto | Anula al jefe |
| Cuero de lobizón | Legendario | Cada 6 puntuado ×1.5 multi | ×multi por rango |
| Cementerio de dados | Legendario | +×0.5 multi por cada dado que sacás de la bolsa | Crece al destruir cartas |

### Segunda tanda inspirada en Balatro
| Amuleto | Rareza | Efecto | Idea de Balatro |
|---|---|---|---|
| Toro | Común | +2 fichas por mango | Bull |
| Rancho | Común | +3 multi por amuleto | Abstract Joker |
| Garrapiñada | Común | +20 multi, pierde 4 por mano | Popcorn |
| Puño cerrado | Común | +multi = doble del dado más bajo que queda en la mesa | Raised Fist |
| Adivina | Común | +1 multi por cábala usada en la partida | Fortune Teller |
| Volatinero | Raro | ×3 en la última jugada de la mano | Acrobat |
| Chamamé | Raro | Los 2, 3, 4 y 5 puntúan dos veces | Hack |
| Estrella fugaz | Raro | 1 en 4 de subir de nivel la combinación jugada | Space Joker |
| Tahúr | Raro | ×3 si ya jugaste esa combinación en la mano | Card Sharp |
| Corral | Raro | Crece +4 fichas al jugar exactamente 4 dados | Square Joker |
| Bombachas de campo | Raro | Crece +2 multi al jugar Doble par | Spare Trousers |
| Coleccionista | Raro | +×0.25 multi por dado agregado a la bolsa | Hologram |
| Gato negro | Raro | +×0.25 multi cada vez que salta un dado de la suerte | Lucky Cat |
| Guiso de lentejas | Raro | ×2 multi, pierde ×0.05 por dado cambiado | Ramen |
| Sifón de soda | Raro | Los dados puntúan dos veces por 10 jugadas | Seltzer |
| Médano | Raro | +3 multi por dado de menos que la bolsa inicial | Erosion |
| Curandera | Raro | Te da una cábala al empezar cada mano | Cartomancer |
| Figurita difícil | Épico | ×1.5 multi por cada amuleto raro | Baseball Card |
| Rateado | Épico | ×0.25 multi extra por mano salteada | Throwback |
| Cuatrero | Épico | +multi = valor de venta de tus otros amuletos | Swashbuckler |
| Eco de la quebrada | Épico | Repite al amuleto de más a la izquierda | Brainstorm |
| Viejo Vizcacha | Legendario | ×1 multi por cada 20 dados cambiados | Yorick |
- Los amuletos se **arrastran** para cambiarlos de lugar (en la mesa y en la pulpería).
- **Sin repetidos:** no te pueden salir amuletos que ya tenés, ni en la pulpería ni en los paquetes (el atado tampoco ofrece lo que está a la venta en la vidriera), y no se puede comprar uno que ya tenés ("Ya lo tenés").
- **Cambalache** (raro, $5): permite repetidos en la pulpería y los paquetes. Cada copia funciona por separado (dos cintas rojas = +6 multi por cada 6).

### Más lugar en la mesa
| Amuleto | Rareza | Efecto |
|---|---|---|
| Cubilete de cuero | Raro | +1 dado en la mesa |
| Alforja | Común | +1 dado en la mesa, −1 cambio |

### Ediciones (como las de Balatro)
Al aparecer en la pulpería, un amuleto puede salir con edición (suma al precio). Se activa siempre, aunque el efecto del amuleto no aplique.
| Edición | Chance | Efecto |
|---|---|---|
| Plateado | 8% | +50 fichas |
| Con guarda pampa | 5% | +10 multi |
| Fileteado | 3% | ×1.5 multi |
| Embrujado | 2% | +1 lugar de amuleto (el "negativo") |

## Tragos
No se compran: se consiguen **salteando** la Primera o la Segunda mano. Cada mano salteable muestra qué trago da.
Saltear = no cobrás ni pasás por la pulpería, pero el trago **dura toda la partida**. Cada uno se toma una vez, salvo el porrón, que se acumula.
| Trago | Efecto (para siempre) |
|---|---|
| Fernet con coca | +3 multi en todas las jugadas |
| Vino en pingüino | +15 fichas en todas las jugadas |
| Vino con pomelo | +1 cambio por mano |
| Caña | +1 jugada por mano |
| Gancia con limón | La primera jugada de cada mano ×1.5 multi |
| Ginebra | Los dados que sacás al cambiar también cuentan para la servida |
| Clericó | La pulpería ofrece un amuleto más |
| Licor de chañar | +1 lugar para cábalas |
| Porrón de cerveza | +$1 por mano ganada (se acumula) |

## Apariciones (jefes)
| Aparición | Regla |
|---|---|
| El Pombero | Esconde un dado de la mesa en cada tirada (no se puede usar) |
| La Luz Mala | Dos dados se muestran boca abajo hasta que los jugás |
| El Lobizón | Después de cada jugada, los dados que quedaron en la mesa se dan vuelta (cara opuesta), sólo por esa mano |
| La Viuda | Cada cambio cuesta 1 mango |
| El Familiar | Desactiva tu amuleto de más a la izquierda |
| El Duende | No podés repetir combinación: si la repetís, no puntúa |
| El Basilisco | Jugás 4 dados como mucho |
| La Salamanca | Se queda con la mitad de los dados del número que más tenés en la bolsa (no salen esa mano) |
| Mandinga | (Noche 8) Par y Doble par no puntúan y no podés repetir combinación |

Las tres nuevas castigan las bolsas de un solo número (por ejemplo, todos 6).

## Almanaque
- Como la Colección de Balatro: pestañas de amuletos, ediciones, dados, cábalas, combinaciones, tragos, paquetes y apariciones.
- Se abre desde el título, la mesa y la pulpería.
- **Se descubre jugando**: lo que no conseguiste todavía se ve como silueta con "???". Se descubre al conseguirlo (comprarlo o elegirlo de un paquete), al tomar un trago, al abrir un paquete o al enfrentar una aparición. El dado común se conoce desde el principio.
- El progreso se guarda en el navegador (`localStorage`, clave `mandinga-descubiertos`, en `js/progress.js`) y dura entre partidas.
- Cada descubrimiento avisa "📖 Nuevo en el almanaque"; los avisos se encolan.

## Estética
- Todo pasa **adentro de una pulpería de noche**: pared de tablones, estantes con botellas, luz cálida de candil que titila, polvito flotando y viñeta oscura en los bordes.
- Paneles de madera con veta y clavos de bronce; botones de madera lustrada (los de acción, colorado y azul).
- La mesa es un paño verde con textura, borde de madera y la inscripción "Pulpería La Salamanca" en el fieltro.
- Título con letras de fileteado (dorado, contorno oscuro, sombra colorada), cartel de madera colgando, ventana con la luna, candil, vela y dados sobre el mostrador.
- Dados a escala 5 (90 px) para que los píxeles no se deformen.
- **Mandinga sentado frente a vos** del otro lado de la mesa: el cuerpo queda detrás del borde y las manos apoyadas arriba. Respira, brilla en rojo en las apariciones y reacciona con cara y globito de diálogo:
  - al empezar la mano o cuando entra una aparición;
  - se **ríe** si la jugada fue floja (menos del 12% del objetivo) o no puntuó, y cuando perdés;
  - se **enoja** si le hiciste una buena (35% o más del objetivo) y cuando ganás la mano;
  - a veces comenta cuando cambiás dados.
- **Modo demo para revisar el diseño:** abrir `index.html#demo=mesa`, `#demo=pulperia`, `#demo=paquete` o `#demo=noche` arma una partida de muestra sin guardar nada.

## Sonido y animación
- Todo el sonido es sintetizado (Web Audio, `js/audio.js`), sin archivos. Se silencia con el botón o la tecla **M**.
- Guitarra criolla con Karplus-Strong: rasguido en Mi mayor al ganar, Mi menor que se apaga al perder, tritono para las apariciones.
- Tirada: cubilete (clacks de ruido filtrado), cada dado cae con un golpe seco en la madera y la mesa tiembla.
- Puntaje: cada ficha suena un semitono más agudo (como en Balatro); el multi y el ×multi tienen su sonido; damajuana rota = vidrio.
- Los dados saltan, giran cambiando de cara, caen con aplastón, rebotan y levantan polvito. Los que salen de la bolsa caen desde más alto.

## Pantalla y controles
- **Pantalla completa:** botón ⛶ (en el inicio y en la partida) o tecla **F**.
- Teclas: 1–6 elegir dados · R cambiar · Enter jugar · M efectos · N música · F pantalla completa.
- La fila de arriba (amuletos, tragos, cábalas) no se parte en dos: con más de 2 tragos se muestran como íconos chicos en dos filas.
- Si a la mesa no le alcanza el alto, scrollea adentro: los dados nunca quedan escondidos.

## Cómo correrlo
- `python serve.py` → http://localhost:8123 (servidor sin caché).
- En `index.html` los CSS/JS llevan `?v=AAAAMMDDhhmm`. **Al cambiar cualquier archivo, subir ese número**: si no, el navegador puede mezclar archivos viejos con nuevos y los botones dejan de andar (pasó una vez con el servidor viejo `python -m http.server`).

## Pendiente / ideas futuras
- Más mejoras de dado (cuero, hueso tallado).
- **Pactos con Mandinga.**
- Arte final: Mandinga detrás del mostrador, pulpero, fogón.
