# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

El creador del juego y sus amigos. Es un proyecto personal: se juega en la compu, en partidas cortas (20–30 minutos), y se comparte con conocidos. No hay público general ni comercial por ahora.

Son jugadores a los que les gustan los roguelikes tipo Balatro: quieren tomar decisiones en cada jugada, no "armar un buen mazo y rezar".

## Product Purpose

**Mandinga** es un roguelike de dados criollo: una noche de luna llena, en una pulpería perdida en el campo, jugás a la generala contra Mandinga (el diablo del folklore). Si le ganás las 8 noches, recuperás tu alma.

Existe para divertirse armando combos, como en Balatro, pero con identidad propia argentina. El éxito es que sea divertido de rejugar: que cada partida obligue a decidir y que valga la pena volver por las apuestas más difíciles, el modo infinito y el almanaque.

## Positioning

- **Dados cargados en una bolsa, no cartas.** Cada dado siempre cae en su número; el azar está en qué dados salen de la bolsa, y la bolsa se construye (comprar, sacar, transformar dados) como el mazo de Balatro.
- **Generala como base**: las combinaciones (par, trío, escalera, full, póker, generala, servida) son las que cualquier argentino ya conoce.
- **Todo es criollo**: amuletos, tragos, cábalas, apariciones del folklore (Pombero, Luz Mala, Lobizón...), apuestas con los cantos del truco, mangos como moneda.

## Operating Context

- Se juega en un navegador de escritorio, con mouse y teclado (atajos: 1–6, R, Enter, M, N, F).
- Corre localmente con `python serve.py` en http://localhost:8123 (servidor sin caché).
- Loop de partida: noche → 3 manos (Primera, Segunda, Aparición) → cobro → pulpería (tienda) → siguiente mano. Se pueden saltear manos a cambio de tragos.
- Progreso entre partidas guardado en el navegador: apuestas destrabadas y descubrimientos del almanaque.

## Capabilities and Constraints

- HTML/CSS/JS puro, sin build ni frameworks; pixel art dibujado por código (sprites como grillas de caracteres).
- Sonido y música sintetizados en el navegador (Web Audio), sin archivos de audio.
- **Sólo compu**: el celular no es prioridad; no hay que optimizar para pantallas táctiles.
- Al cambiar CSS/JS hay que subir el `?v=` de index.html (cache busting).
- Términos del juego: amuletos (comodines), cábalas (consumibles que manipulan dados), promesas (suben combinaciones), tragos (bonus permanentes por saltear manos), paquetes, apariciones (jefes), apuestas (dificultades), mangos (plata), mejoras de dado, ediciones de amuletos.
- El diseño completo de reglas y contenido está en `DISEÑO.md`.

## Brand Commitments

- **Nombre:** Mandinga. Antagonista: Mandinga, sentado del otro lado de la mesa, que reacciona a tus jugadas.
- **Idioma: sólo castellano rioplatense** (vos, che, mangos, paisano). El lunfardo y el tono gauchesco son parte de la identidad; no se neutraliza ni se traduce.
- **Ambientación:** adentro de una pulpería de campo, de noche. Elementos criollos y de campo; folklore argentino.
- **Pixel art** (decisión del creador). La tipografía tiene que mostrar los números claros (en una tipografía anterior el 5 parecía una S).
- Mecánicas inspiradas en Balatro, pero con nombres, arte y temas propios: no se copian nombres ni arte de otro juego.

## Evidence on Hand

- `DISEÑO.md`: reglas, contenido (66 amuletos, cábalas, tragos, apariciones, apuestas) y decisiones de balance con sus simulaciones.
- Modo demo para revisar pantallas: `index.html#demo=mesa`, `#demo=pulperia`, `#demo=paquete`, `#demo=noche`.
- No hay testers externos, métricas de uso ni reseñas: no inventarlas.

## Product Principles

1. **Se juega, no se reza.** La suerte da el material; las decisiones arman la jugada. Toda mecánica nueva tiene que sumar decisiones, no sólo azar.
2. **Criollo de punta a punta.** Cada elemento nuevo (nombre, efecto, texto) se piensa desde el campo, la pulpería y el folklore argentino.
3. **Partidas cortas y rejugables.** Una partida entra en 20–30 minutos; la profundidad viene de rejugar (apuestas, infinito, almanaque).
4. **La mesa siempre a la vista.** Nada puede tapar o empujar los dados y los botones de jugar: el layout se ajusta antes que esconder la mesa.
5. **Claridad de números.** Fichas, multi, objetivos y precios tienen que leerse de un vistazo.
