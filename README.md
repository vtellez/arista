# Arista by vtellez

Juego de descenso en bici de montaña, en primera persona y para el navegador. Tres pistas, a contrarreloj, con tabla de mejores tiempos. Está hecho con Three.js y WebGPU.

**Jugar: https://vtellez.github.io/arista/**

Hace falta un ordenador con teclado o mando. Donde no hay WebGPU funciona con WebGL 2, aunque la primera carga tarda más. Cada pista descarga entre 45 y 65 MB.

## Pistas

| Pista | Terreno | Longitud | Desnivel | Tres estrellas |
|---|---|---|---|---|
| White Mountain | Nieve pisada, roca y hielo, con una garganta y un puente colgante | 2,20 km | 563 m | 01:52 |
| Umbría | Bosque con niebla, barro, raíces y pasarelas de madera | 2,35 km | 526 m | 02:00 |
| Barlovento | Cresta volcánica de tierra roja sobre un mar de nubes | 2,60 km | 568 m | 02:02 |

Cada suelo suena distinto, y cada pista tiene su propio tema de drum & bass.

## Controles

| Acción | Teclado | Mando |
|---|---|---|
| Inclinarse | ← → | Stick izquierdo |
| Pedalear | ↑ | Gatillo derecho |
| Frenar | ↓ | Gatillo izquierdo |
| Acoplarse para correr más | Mayús | B o RB |
| Saltar (mantener y soltar) | Espacio | A |
| Repetir la bajada | R | Y |
| Pausa | Esc | Start |
| Silenciar todo | M | |
| Pantalla completa | F | |

El volumen de la música, el de la bici y la calidad gráfica se cambian en Ajustes.

## Compilar

Hace falta Node.

1. `npm install`
2. `npm run build` (o `npm run dev`, sin minificar)
3. Abrir `dist/index.html`. No necesita servidor.

`npm run publicar` prepara la versión para internet en `web/`, con los recursos sin convertir, y la sube a la rama `gh-pages`.

Parámetros de la URL: `?pista=nev|umb|bar`, `?q=baja|alta|ultra` (calidad) y `?auto` (piloto automático, no guarda tiempos).

Los tiempos, el nombre y los ajustes se guardan en el navegador (`localStorage`, claves `arista.*`). La tabla está en `src/tabla.js`.

## Pruebas

- `npm run sim`: bajadas simuladas.
- `npm run fps`: fluidez.
- `npm run flow`: recorrido completo de la interfaz con teclado y ratón.

`T=umb npm run sim` elige la pista de la prueba (`nev`, `umb` o `bar`). Vale también para `fps`, `tools/shot.mjs` y `tools/sound.mjs`. Las capturas se guardan en `/tmp`, o en la carpeta que diga `OUT` (con la barra final).

## Cómo están hechas las pistas

Cada pista tiene su trazado y relieve en `tools/bake.c` (bloques `nev_`, `umb_` y `bar_`) y su luz, suelos, nombres de zona, tiempos de estrella y lista de recursos en `src/theme.js`. El reparto de plantas y piedras está en `src/flora.js`, el sombreado sin nieve en `src/land.js` y las fotos del menú en `public/p`.

## Rehacer los recursos

`raw/` no se guarda en git. La mano y la música originales se descargan a mano (ver más abajo). El resto se regenera así:

1. `node tools/fetch.mjs` y `node tools/fetch2.mjs` descargan modelos y texturas de Poly Haven (CC0).
2. `clang -O3 -ffast-math -march=native -o raw/bake tools/bake.c -lm` y después `./raw/bake raw/bake_nev nev`, y lo mismo con `umb` y `bar`, generan el terreno.
3. `node tools/sky.mjs <hdri> <pista> <color del suelo>` (`rustig_koppie_puresky nev .62,.68,.78`, `kloofendal_misty_morning_puresky umb .10,.12,.07`, `kloofendal_48d_partly_cloudy_puresky bar .42,.44,.42`), `node tools/hand.mjs`, `node tools/twig.mjs` y `node tools/assets.mjs` preparan cielo, guantes, ramas y el resto en `public/a`.
4. `npm run build`.

## Música

Un tema de drum & bass atmosférico por pista, el mismo en el menú y en la bajada:

- White Mountain: «The Elemental», de Eschaton (*Evolution EP*, Omni Music), CC0.
- Umbría: «From the Shadows», de Eschaton y J Digital (*Evolution EP*, Omni Music), CC0.
- Barlovento: «Aeon Shift», de Vulturius, CC BY 3.0. La licencia exige mantener el crédito de Ajustes.

Los originales están en `raw/musica` (archive.org). `node tools/music.mjs` recorta cada uno en un bucle de compases exactos que empieza donde entra la batería y lo normaliza a −11 LUFS. Para cambiar un tema, edita allí el tramo y copia la duración del bucle a `SONGS` en `src/music.js`.

## Manos y mangas

`node tools/hand.mjs` cierra una mano articulada (`raw/mano_right.glb`, WebXR Input Profiles, licencia de software del W3C) sobre el puño y la convierte en guante. `node tools/arm.mjs` simula la tela de la manga sobre el brazo flexionado. Si cambian las medidas del brazo, hay que cambiarlas también en `src/arms.js`.

## Portada

La portada baja sola White Mountain en primera persona, por los tramos de `src/portada.js`. `node tools/planos.mjs` captura cada tramo.

Las curvas de nivel son las del terreno real de la pista: `node tools/curvas.mjs` las calcula y escribe `src/curvas.js`. Los navegadores no dejan sonar nada hasta la primera pulsación, así que hasta entonces se ve el mapa; con ella arrancan a la vez la canción y la bajada, y la siguiente lleva a la elección de pista.

## Créditos y licencias de los recursos

- Música: Eschaton y J Digital (CC0) y Vulturius (CC BY 3.0), detallada arriba.
- Rocas, plantas, texturas y cielos: Poly Haven (CC0).
- Mano de base: WebXR Input Profiles, licencia de software del W3C.
- Tipografía: Archivo (SIL Open Font License).
