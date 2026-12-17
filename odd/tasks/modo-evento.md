# Modo evento — lector a pantalla completa con auto-scroll y pantalla despierta

- Feature: `modo-evento`
- Stack: Vite + React + TypeScript, PWA offline (`src/components/Reader.tsx`, `src/lib/prefs.ts`)
- Branch: `feat/modo-evento`

## Specs

S1. «Que podemso merjorar en la experiencia UI/UX para que en el evento sea facil y legible leer las letras de canciones??»
    — Objetivo: leer las letras con comodidad durante un evento en vivo.

S2. «Y tu recomendación va a funcionar sin internt por ejemplo el auto-scroll??»
    — Todo el modo evento corre sin conexión: el auto-scroll avanza `scrollTop` con `requestAnimationFrame` (JS local) y el wake lock es una API del dispositivo; nada hace fetch ni agrega assets al precache.

S3. «Sii» — respuesta a «¿Querés que armemos el MVP del modo evento (auto-scroll + wake lock + ocultar chrome) como documento de tareas y lo implementamos por partes?». MVP del modo evento:
    - Ocultar chrome: «un modo escenario que oculte toda la barra y el encabezado, deje solo la letra a pantalla completa, y un tap ... vuelva a mostrar los controles»; en ese modo «letra en blanco puro sobre negro puro (OLED), sin chips ni badges» y el resaltado de términos de búsqueda se apaga.
    - Auto-scroll: «Botón de play/pausa, velocidad regulable (px/s ...), pausa automática al tocar la pantalla y reanuda al soltar»; «que frene al llegar al final» y la velocidad se guarda en preferencias.
    - Wake lock: «Con el lector abierto en modo evento, pedir `navigator.wakeLock.request('screen')` y soltarlo al salir o volver a la lista; hay que re-pedirlo al volver de segundo plano (`visibilitychange`)»; donde la API no existe, «degradar sin romper».

## Tasks

| ID | Spec | Ruta | Qué entrega | Commit |
| --- | --- | --- | --- | --- |
| T1 | S3 | inline | Modo evento: ocultar chrome, panel al tocar, wake lock | `3208c39` |
| T2 | S2, S3 | inline | Auto-scroll con velocidad persistida, pausa al tocar y freno al final | `a749317` |

Slice boundary: el trabajo completo suma 908 líneas autoradas en cuatro commits sobre la rama `feat/modo-evento`: `3208c39` (513 líneas: T1 + tests + CSS del modo evento), `a749317` (314: T2 + tests + docs), `42d7393` (doc de tareas) y `23127fa` (fix del tema claro + dos regresiones pedidas por el verificador). La forma de entrega (push de la rama, PR o merge a `main`) queda a decisión del dueño.

## Log

L1. «Que podemso merjorar en la experiencia UI/UX para que en el evento sea facil y legible leer las letras de canciones??»
L2. «Y tu recomendación va a funcionar sin internt por ejemplo el auto-scroll??»
L3. «Sii» — aprueba crear el documento de tareas e implementar por partes el MVP: auto-scroll + wake lock + ocultar chrome.
L4. Evidencia T1 (`3208c39`): RED observado con las 3 pruebas nuevas de `src/App.test.tsx` (fallaban con «no button containing Modo evento»); luego `npx tsc --noEmit` limpio y `npx vitest run` → 9 archivos, 119 tests verdes. `npm run build` + `node scripts/check-offline.mjs` ✓ (9 entradas precacheadas, 11 archivos, mismo precache que antes: no se agregaron assets).
    - `src/components/Reader.tsx`: botón «Modo evento» bajo el encabezado; en modo evento no renderiza `.reader-bar` ni `h1`/artista/etiquetas, pasa `data-event` al `.reader-scroll`, apaga el resaltado de búsqueda (`terms={[]}`) y el toque con menos de 8 px de movimiento muestra/oculta el panel flotante (un arrastre no lo dispara). `salir` devuelve el lector normal.
    - `src/App.tsx`: estado `eventMode` y `data-event` en `.app` (oculta la lista también en dos paneles); se sale del modo evento al cambiar de canción o volver a la lista.
    - `src/hooks/useWakeLock.ts`: pide `screen` mientras el modo evento está abierto, re-pide en `visibilitychange` cuando la pestaña vuelve visible, suelta al salir y no hace nada si `navigator.wakeLock` no existe. Probado con un stub de `wakeLock` en App.test.tsx y por los demás tests que corren en jsdom sin la API.
    - `src/styles.css`: tokens `--stage-bg` (#000) y `--stage-text` (#fff) con variante clara, `.app[data-event]` (1fr, sin sidebar), `.reader-scroll[data-event]` (fondo/color de escenario y padding con área segura), `.event-enter`, `.event-panel` flotante (blur 10 px, radio 16 px) y `.event-exit`. `design/system.md` y `README.md` actualizados.
L5. Evidencia T2 (`a749317`): RED observado con 4 pruebas nuevas (3 de `src/App.test.tsx` y 1 de `src/lib/prefs.test.ts`); luego `npx tsc --noEmit` limpio y `npx vitest run` → 10 archivos, 123 tests verdes. `npm run build` + `node scripts/check-offline.mjs` ✓ y el CSS compilado contiene `.event-enter`, `.event-panel`, `.scroll-toggle` y `.speed-control`.
    - `src/lib/prefs.ts`: `scrollSpeed` en `Prefs` (10–120 px/s, paso 5, default 30) con clamp al cargar y guardar; `src/lib/prefs.test.ts` cubre clamp y default.
    - `src/components/Reader.tsx`: play/pausa y stepper de velocidad en el panel; el bucle `requestAnimationFrame` avanza `scrollTop` a `scrollSpeed` px/s (timestamp entre frames), frena en la última línea y, si se vuelve a reproducir desde el final, arranca desde arriba; `pointerdown` pausa mientras el dedo está apoyado y `pointerup`/`pointercancel` retoman (un arrastre no toca el panel).
    - `src/styles.css`: el stepper de velocidad comparte reglas con `.font-control` y `.scroll-toggle` con `.event-exit`. `design/system.md` (fila Auto-scroll, Motion) y `README.md` actualizados.
    - Todo local: sin fetch ni assets nuevos; offline verificado con el build y `check-offline`.
L6. Verificación independiente (`gentle-ai-verify`, Risk: item 3): S1 y S2 cumplidos; S3 incumplido en tema claro porque `[data-theme='light']` pisaba `--stage-bg`/`--stage-text` con la paleta de página. Arreglado en `23127fa` (los tokens de escenario valen en ambos temas; `design/system.md` y `README.md` alineados) y se agregaron dos regresiones pedidas: un arrastre no abre el panel de controles (`tap` con `dy: 20`), y cambiar la canción abierta por teclado suelta el wake lock. Evidencia final: `npx tsc --noEmit` limpio; `npx vitest run` → 10 archivos, 125 tests verdes; `npm run build` + `node scripts/check-offline.mjs` ✓ (9 entradas, 11 archivos); el CSS compilado no tiene tokens de escenario en el bloque del tema claro. Advisories del verificador aceptados sin cambio: el número de velocidad no muestra «px/s» (igual que el tamaño de letra, que muestra «19» sin «px») y el clamp redondea sin ajustar al paso de 5 (la UI solo mueve de a 5).
L7. Revisión nativa RDD (`review-2c3011f8808dfc26`, tier medium): el refuter marcó R3-001 (CRITICAL, reliability) — el delta entre frames del auto-scroll no estaba acotado y al volver de segundo plano saltaba al final; corregido en `cdfe1e5` (`MAX_FRAME_MS = 100` y test de frame tras 30 s de pausa; 39 líneas de diff del plan de corrección), validador dirigido aprobó y acknowledgement quemado. Advisories no bloqueantes: R3-002/R4-002 (`pointercancel` reanuda el auto-scroll durante un paneo táctil nativo) y R4-001 (duplicado del delta, ya corregido).
L8. «Veo que en la numeraión de 50 para abajo no hace ningun tipo de scrooll porque?» → causa: `scrollTop` se leía y escribía cada frame; los navegadores lo reportan truncado a píxeles enteros, así que a 60 fps cualquier velocidad < 60 px/s suma < 1 px por frame y se pierde en cada escritura (los tests en jsdom no lo veían porque jsdom conserva decimales). Arreglado con una posición acumulada en coma flotante (`let position = el.scrollTop`, `position = Math.min(max, position + speed * elapsed / 1000)`, `el.scrollTop = position`); RED observado con un test que define `scrollTop` con setter `Math.floor` a 30 px/s en frames de 25 ms (`expected +0 to be 30`), luego `npx tsc --noEmit` limpio y `npx vitest run` → 10 archivos, 127 tests verdes.
L9. Advisories R3-002/R4-002 («ha vaos con esa mejora aplicala la opcion 1»): en `e054fbf` (rama `fix/pointercancel-pause`) `onPointerCancel` ya no pone `touchPaused` en false: cuando el navegador toma el gesto para el paneo nativo, el stream de punteros termina sin `pointerup` y el dedo sigue apoyado; el auto-scroll queda pausado hasta que un listener de `touchend`/`touchcancel` en `window` ve que no quedan dedos (`touches.length === 0`) y entonces retoma. Test nuevo: `stays paused after a cancelled pointer until the finger lifts` (RED observado: 18 en vez de 15 tras `pointercancel`), luego `npx tsc --noEmit` limpio, `npx vitest run` → 10 archivos, 128 tests verdes y `npm run build` + `node scripts/check-offline.mjs` ✓ (9 entradas, 11 archivos).
