# Lyrics Offline App — app Vite para administrar letras de canciones, 100% offline

- Feature: `lyrics-offline-app`
- Stack: Vite + React + TypeScript, IndexedDB, PWA instalable (`vite-plugin-pwa`)
- Branch: `main` (repo nuevo, sin commits previos)

## Specs

S1. «vamos a crear una app que funcione sin conexion a internet, con vite para administrar mis letras de canciones»
    — App web construida con Vite que administra letras de canciones y funciona sin conexión a internet.

S2. «tengo un archivo en formtao html para inportarlas y verlas en la app»
    — Debe existir una importación desde un archivo HTML existente del usuario, y las letras importadas deben poder leerse dentro de la app.

S3. «lo mas importante es que sea eficiente el buscador»
    — El buscador es la prioridad número uno: búsqueda sobre título, artista, etiquetas y cuerpo de la letra; insensible a mayúsculas y acentos; multi-palabra; coincidencia por prefijo de la última palabra; respuesta percibida inmediata (índice invertido en memoria, sin recorrer textos en cada tecla).

S4. «pueda mirarlas sin conexion a interner»
    — Ver letras con la red apagada, incluso después de cerrar y reabrir la app (service worker con precache + datos en IndexedDB).

S5. «estar gueadando mas»
    — Poder seguir agregando y editando letras dentro de la app, no solo las importadas.

S6. Decisiones del dueño (respuestas del 2026-05-xx):
    - Uso diario: «Instalada como app (PWA)».
    - Persistencia: «IndexedDB + export/import JSON».
    - Fuente HTML: el usuario indicó `~/Downloads`; allí no hay ningún `.html`, la ruta exacta queda pendiente.

S7. «si etiqetar por cuadernos»
    — Al importar cuadernos, cada letra queda etiquetada con el nombre del cuaderno (`Misa`, `Mis Melodias`), detectado desde `meta.json` del cuaderno, sin duplicar etiquetas existentes.

S8. «y detectar los duplicados»
    — Además de título+artista, detectar duplicados por contenido: letras idénticas o casi idénticas (aunque el título cambie), tanto contra la biblioteca como entre los archivos del mismo lote.

S9. «Implement the design artboard design/lectura-movil/03-buscador-arriba.html» · «Patrón móvil conocido y más canciones a la vista; el buscador queda lejos del pulgar y se pierde la firma «buscador abajo».»
    — La biblioteca adopta la dirección 03 de `design/lectura-movil/`: el buscador y las etiquetas quedan pegados al borde superior, la lista corre por debajo con un desvanecido, y no hay barra de acciones permanente. Crear e importar viven en un botón flotante de 58px que se despliega en dos pastillas; exportar y tema pasan a un menú «⋯»; la selección múltiple reemplaza el encabezado (cuenta + Todas/Ninguna + Cancelar) y baja un dock con Borrar N. Colores, tipografía, espaciado, radios y sombras salen de `design/system.md`.

S10. «Ok deja el buscador de letra en la parte de abajo para que sea accesible para el pulgar, puedes degar solo un icono de barra y al preisonar aparece arriba con lo que se esta buscando para que no iterrumpa la vista cuando aparesca el teclado»
    — El buscador deja de estar siempre arriba: en reposo es una barra-pastilla de 50 px en el rincón del pulgar (lupa + «Buscar en las letras…», y el texto buscado cuando hay una búsqueda activa). Al tocarla, el campo real sube al borde superior con `Cancelar` al lado y el encabezado se retira, de modo que el teclado no tapa lo que se escribe ni mueve la lista. `Cancelar` cierra el campo y devuelve la barra al rincón conservando la búsqueda; la × limpia el texto. Mientras se busca no hay rincón del pulgar.

## Tasks

| ID | Spec | Ruta | Qué entrega | Commit |
| --- | --- | --- | --- | --- |
| T1 | S1, S4 | inline | Scaffold Vite+React+TS, manifest/service worker PWA, shell mínimo | `7486a9f` |
| T2 | S1, S5 | inline | Modelo `Song`, capa IndexedDB (CRUD, bulk, backup JSON) | `34d99e5` |
| T3 | S3 | inline | Buscador: normalización, índice invertido, prefijo, frase, ranking + tests | `b9da1b6` |
| T4 | S3, S4 | inline | UI: lista + buscador + lector offline con tipografía y atajos | `6068a6a` |
| T5 | S5 | inline | Editor de letras (alta/edición/borrado) + preferencias persistidas | `148d0f6` |
| T6 | S2 | inline | Importador HTML con preview, dedupe e inserción masiva | `f55c5e8` |
| T7 | S4 | inline | Verificación offline (build + preview sin red), README | `4052344` |
| T9 | S7 | inline | Etiqueta de cuaderno en el importador (meta.json + carpeta relativa) | `1a887f8` |
| T10 | S8 | inline | `lib/duplicates.ts`: duplicados por título, letra idéntica y letra casi idéntica + índice y presupuesto de performance | (ver L10) |
| T8 | S2 | inline | Importador real: Znote (.znote = tar + Note.znel con HTML en CDATA), lectura de archivo, carpeta y multi-archivo | (ver L7) |
| T12 | S10 | inline | Barra de búsqueda en el rincón del pulgar que levanta el campo al borde superior | (ver L28) |
| T11 | S9 | inline | Dirección 03 del rediseño móvil: buscador arriba, FAB desplegable, menú «⋯», selección con dock inferior | (ver L27) |

## Log

L1. «vamos a crear una app que funcione sin conexion a internet, con vite para administrar mis letras de canciones, tengo un archivo en formtao html para inportarlas y verlas en la app. lo mas importante es que sea eficiente el buscador y pueda mirarlas sin conexion a interner y estar gueadando mas»

L2. Respuestas del dueño: «Está en ~/Downloads» · «Instalada como app (PWA)» · «IndexedDB + export/import JSON»

L3. Evidencia: `ls ~/Downloads` sin archivos `.html`/`.htm` (sólo `.atl`, `.DS_Store`, `.gitignore`, `.localized`, carpeta `718019083`). Ruta exacta del HTML pendiente de confirmación del dueño.

L4. Evidencia de cierre (branch `feat/lyrics-offline-app`):
    - `npx vitest run` → 5 archivos, 57 tests verdes (buscador 23, importer 8, db 8, backup 5, UI 12, perf 1).
    - `npm run build` → dist con 10 entradas precacheadas (273 KiB); `node scripts/check-offline.mjs` → ✓ shell offline completo.
    - `vite preview` → index.html, sw.js, manifest.webmanifest, icons e índice JS responden 200; el precache del service worker lista cada asset hasheado.
    - Performance: 4000 canciones → buildIndex ~1.05 s, consulta promedio 2.7 ms.
    - RDD: `gentle-ai review mode status` → off (global), no corresponde revisión nativa.
L5. Pendiente único: la ruta real del HTML del dueño (`~/Downloads` no contiene `.html`). El importador cubre contenedores, títulos con letra debajo, `<pre>` y página única; se ajusta cuando llegue el archivo.

L6. Evidencia: el «archivo HTML» resultado ser una exportación de Znote. `~/Downloads/718019083/` contiene 2 cuadernos (`Misa` 20 notas, `Mis Melodias` 191 notas); cada `*.znote` es un tar con un `Note.znel` (XML) cuyo `<ZContent><![CDATA[…]]>` trae el cuerpo en HTML. Verificado contra las 211 notas reales: 211/211 leídas, sin fugas de HTML en las letras, y el buscador devuelve los temas correctos («piedad» → 5, «ternura» → Madre Eres Ternura, «gabino» → Gabino…).
L7. Evidencia T8: `npx tsc --noEmit` limpio; `npx vitest run` → 8 archivos, 71 tests verdes (znote 8, importFiles 5, App 13 incluyendo la importación de un `.znote` por el selector de archivos); `npm run build` + `node scripts/check-offline.mjs` ✓.

L8. «si etiqetar por cuadernos y detectar los duplicados»
L9. Evidencia T9: `readImportFiles` sobre el export real (213 archivos = 211 notas + 2 `meta.json`) → 211 letras, 0 problemas, etiquetas `Misa=20` y `Mis Melodias=191`. 77 tests verdes antes de T10.
L10. Evidencia T10: `lib/duplicates.ts` (índice con mapas de título, letra y tokens; shortlist por tokens poco frecuentes). Tests: 10 (título, letra idéntica, letra parecida, falso positivo con palabra común, lote, índice vacío, performance 4000 canciones → índice ~0,9 s y 211 búsquedas ~1 ms). Integrado en la vista previa del importador; `npx vitest run` → 89 tests verdes, `tsc` limpio, build + `check-offline` ✓. Sobre el export real marca 15 duplicados (8 por título, letras idénticas con título mal escrito, 2 parecidas).
L11. Publicación: repo `github.com/Hilary97/notas` (rama `main`) y deploy en Vercel `https://notas-five-omega.vercel.app`. Decisión del dueño (L12): repo público y sin login.
L12. «si haz el repo publico y que no se necesite login en vercel» — repo convertido a público (`gh repo edit --visibility public`), Deployment Protection del proyecto desactivada (`ssoProtection: null`, `passwordProtection: null` vía API). Verificado sin credenciales: `/`, `/sw.js`, `/manifest.webmanifest`, el bundle JS y `github.com/Hilary97/notas` responden 200 anónimos. El repo no contiene letras del dueño ni archivos sensibles (`git log --all` sin `.env`/tokens; 0 trackeados).
L13. «a ver necesito que sea totalmente resposive la interfaz para que de adapte a mi iphone, que pieda cambiar el tamño de letra para ver mejor las letras y pueda ussr la interfaz facilmente que sea visible de ver de buen tamaño»
L14. Evidencia responsive: CSS reescrito mobile-first (una columna ≤820px, dos paneles arriba), `100dvh`, safe areas, objetivos táctiles de 44px, inputs de 16px (sin auto-zoom de iOS), diálogos full-screen con acciones al pie, control A−/A+ de 16 a 40px con clamp y valor visible. Verificado con capturas reales a 320x568, 390x844, 430x932 y 844x390 (Brave headless vía CDP, `Emulation.setDeviceMetricsOverride` + DPR 3, datos sembrados en IndexedDB): lista, lector, lector con letra más grande, editor, importador y dos paneles en horizontal. 90 tests verdes (nuevo test de clamp del tamaño), `tsc` limpio, build + `check-offline` ✓.
L15. «los botones de importar notas crrar nueva y tdoo lo que tienes arriba dejalas aabjo que sean facil de acceder desde el pulgar» → acciones del header movidas a una barra inferior (`.action-bar`, Nueva/Importar/Exportar/Tema, 54px de alto + safe area) y la barra del lector reordenada al pie (volver, A−/A+, editar). Verificado con capturas a 320x568, 390x844 y 844x390; 91 tests verdes (nuevo test que fija la barra inferior y la ausencia de botones en el header).
L16. «haz mas grande la interfaz fe los botones» → escala táctil subida: `--tap` 44→52, botones de la barra inferior a 68px con íconos de 24 y etiquetas de 13px, filas 14/16 con título 17,5px, chips 40px, buscador 54px con 17px, campos de diálogo 17px, checkboxes 24px y control A−/A+ de 44px. Placeholder del buscador acortado a «Buscar en las letras…» porque a 320px se cortaba. Verificado con capturas a 320x568, 390x844 y 844x390; 91 tests verdes, build + `check-offline` ✓.
L17. «como puedo elimiar las notas me equivoque de importacion, o si quiero eliminar notas que no necesito??» → decisión del dueño: «Borrado masivo + por cuaderno». Implementado: modo selección (Seleccionar en la fila de conteo), ticks por fila, barra inferior que pasa a Cancelar / Todas (N) / Borrar N, confirmación con el conteo y el cuaderno activo, `bulkDelete` en una transacción y aviso **Deshacer** (9 s) que reinserta las borradas. Filtrar por chip + Todas permite vaciar un cuaderno entero. El set de selección se limpia al cambiar búsqueda o filtro. 94 tests verdes (3 nuevos: borrado múltiple con deshacer, cancelar, borrar por cuaderno), captura real a 390x844 del modo selección.
L18. «ahora recorre la barra de los botones … mas aabjo que este cotrespondoente con la pantalla de mi iphone 16 pro max, y cambias la lupa del buscador por el boton de tema obscuro» → la barra inferior se apoya en el borde con `padding-bottom: max(8px, var(--safe-bottom))` (fondo propio cubriendo el área del indicador de inicio) y el botón de tema se movió dentro del buscador, ocupando el lugar de la lupa; la barra quedó con tres acciones (Nueva, Importar, Exportar). Verificado con capturas a 440x956 (iPhone 16 Pro Max, insets 59/34 aplicados a mano) y 320x568; 94 tests verdes (el test de la barra ahora espera tres acciones y exige el botón de tema dentro de `.search`).
L19. «osea necestio que el buscador este accesible abajo cmania el tema arriba y que el busquedaro este abajo que sea mas facil acceder a el» → el buscador pasó a un dock inferior (`.dock`: buscador + barra de acciones) con la lupa de vuelta, el botón de tema volvió al encabezado (52px, arriba a la derecha) y se agregó manejo de teclado: `--kb` desde `visualViewport` resta altura al `.app` para que el campo no quede debajo del teclado. Verificado con capturas a 440x956 (iPhone 16 Pro Max) en reposo y con teclado simulado de 336px; 94 tests verdes (el test del dock exige buscador en `.dock` y tema en el encabezado).
L20. «no dejala en la parte de arriba como estaba y el y el boton de tema como estaba tambien, nada mas deja la barra de abajo mas abajo al raz de la parte inferior» → revertido el dock: el buscador volvió arriba con el botón de tema en el lugar de la lupa y la barra de acciones quedó sola abajo, con `padding-bottom: max(4px, calc(var(--safe-bottom) - 24px))` (~10px en iPhone con indicador de inicio, antes 34px). Se mantiene el ajuste por `visualViewport` para los diálogos con teclado. 94 tests verdes; captura a 440x956 con insets reales.
L21. «el boton de tema dejalo en la parte de abajo y deja la lupa de buscador en su barra de busqueda, y la x para linpiar el buscador de letra dejala mas facil de clikear» → el tema vuelve a la barra inferior (4 acciones: Nueva, Importar, Exportar, Tema), la lupa vuelve al buscador, y la × pasa a 44x44 con ícono de 18 y fondo propio (antes 32x32 con ícono de 14). Verificado a 440x956 y 320x568 con una búsqueda escrita por CDP; `getBoundingClientRect` del botón confirma 44x44. 94 tests verdes (el test de la barra vuelve a exigir 4 acciones y lupa en `.search`).
L22. «am entrar ala nota deja la barra de abajo al raz inferiro tambien responsive para que sea facil clikear lls botones de atras y cambiar tamño de letra» → la barra del lector usa el mismo `max(4px, calc(var(--safe-bottom) - 24px))` que la biblioteca (~11px del borde medidos), y los controles crecieron: A−/A+ 44→48 de alto y 52 de ancho con la letra a 19px, valor a 14px; volver y editar en 52x52. Medido con `getBoundingClientRect` a 440x956 (back 52x52 a 11px del borde, A+/A− 52x48 a 13px) y captura a 320x568 donde todo sigue entrando.
L23. «la x centrala en la barra de busqueda para que sea facil de clikear … y me gustaria que al clikear busqueda desapareciera la barra de abajo para que de espacio a ver las letras que se estan buscando» → la × pasó a un círculo de 44x44 centrado vertical y horizontalmente dentro del campo (fondo propio, ícono 20px) y se ocultan las decoraciones nativas de `input[type=search]` de WebKit, que dibujan una × chiquita aparte. Además, mientras el campo tiene foco en pantallas ≤820px la barra de acciones se oculta (`.action-bar.is-search-open { display: none }`) y vuelve al perder el foco. Verificado a 440x956 con foco y teclado simulado: `display: none` en la barra y la lista con todo el alto. 95 tests verdes (nuevo test de foco/blur de la barra).
L24. «porqir la barra se recorre para arriba al hacer budquedas y al entrar en una cancion?» + «no queda en el raz» → causa: `.app` tenía `height: calc(100dvh - var(--kb))` y `--kb` se calculaba con `innerHeight - visualViewport.height - offsetTop`, que cambia con la animación del teclado y con el scroll elástico; por eso toda la app (y sus barras) subía. Arreglo: `.app` vuelve a `100dvh` fijo y `--kb` se usa solo en los diálogos, calculado únicamente cuando el foco está en un input/textarea dentro de `.overlay` y sin `offsetTop`. Además las dos barras quedan con `padding-bottom: 0` (el aire lo dan los botones), o sea al ras. Medido con `getBoundingClientRect` a 440x956: barra de biblioteca `bottomGap 0` (alto 81), oculta mientras se busca, `bottomGap 0` otra vez al salir del campo, y barra del lector `bottomGap 0` (alto 61). 95 tests verdes.
L25. «si agrega 8 pixeles para que no este 100% al raz igual en la barra al entrar a una cancion» → `padding-bottom: 8px` en `.action-bar` y en `.reader-bar` (antes 0), y el botón de acción vuelve a 68px de alto con padding simétrico. Medido a 440x956: hueco del contenido 8px en la barra de la biblioteca y 9px en la del lector (el control A−/A+ es 4px más bajo que los botones), caja a 0 del borde, y la barra sigue ocultándose al buscar sin mover el layout. 95 tests verdes.
L26. «Implement the design artboard design/lectura-movil/03-buscador-arriba.html» (handoff del canvas, «Implement it in the project's real stack … do not copy the artboard HTML verbatim»). El sistema de diseño quedó capturado antes en `design/system.md` y `design/system.html` (tokens leídos sólo de `src/styles.css`); las tres direcciones móviles están en `design/lectura-movil/01..03`. Dirección elegida: 03, buscador arriba + FAB.
L27. Evidencia T11: la dirección 03 quedó implementada en el stack real (React + `src/styles.css`), sin copiar el HTML del artboard.
    - Shell: `.top-block` fija encabezado + buscador + chips + línea de resultados; la lista corre por debajo con un desvanecido de 26 px (`.list-wrap::before`). Ya no hay barra permanente, así que la lista gana el alto de la barra.
    - Encabezado: «Letras» con su contador a la izquierda; A−/A+ y el menú «⋯» a la derecha. El menú lleva Seleccionar / Exportar / Cambiar tema y se cierra al tocar afuera o con Esc.
    - Acción flotante de 58 px en la esquina del pulgar: se despliega en las pastillas Nueva e Importar; se retira cuando el buscador tiene foco y en modo selección.
    - Selección: el encabezado pasa a «N seleccionadas» + Todas (N) + Cancelar y baja un dock con Ninguna / Borrar N. La lista reserva 96 px + área segura al pie para que el botón flotante no tape la última fila.
    - CSS: se borraron `.action-bar` y `.action` (y los `order` del dock más `is-search-open`); se sumaron `.top-block`, `.sidebar-head`/`.sel-head`, `.head-tools`, `.ghost`, `.menu-wrap`, `.more`, `.menu`, `.menu-item`, `.fab-dock`, `.fab`, `.fab-pill`, `.danger-dock`, `.danger-btn`, `.list-wrap`, `.results-meta`. El campo ya vive arriba, así que enfocarlo no mueve nada y solo se retira el encabezado.
    - `src/components/Icons.tsx`: nuevo `MoreIcon`. `src/App.tsx`: estado `menuOpen`/`fabOpen` con cierre por toque afuera y Esc; desaparece `allPicked` y los íconos de la barra.
    - Verificación: `npx vitest run` → 9 archivos, 113 tests verdes. En `App.test.tsx` (28) hay pruebas nuevas: la acción flotante se despliega en Nueva/Importar y el menú tiene los tres ítems; la línea de resultados cuenta al buscar; el botón flotante se retira con el foco; el buscador queda en el bloque de arriba y `data-searching` sigue el foco. Las tres de selección ahora abren el menú y usan el dock. `npx tsc --noEmit` limpio; `npm run build` + `node scripts/check-offline.mjs` ✓ (14 entradas precacheadas, 322 KiB; shell offline completo).
    - Capturas reales (Chrome for Testing headless por CDP con `Emulation.setDeviceMetricsOverride` DPR 3 y `setSafeAreaInsetsOverride` 59/34): 440×956 con el botón desplegado, buscando «cdl» (1 letra, encabezado oculto), menú «⋯» abierto, selección con «Borrar 2», 320×568 lista y botón, y 1280×860 a dos paneles. Medido a 440×956: botón 58×58 a 52 px del borde inferior (18 + área segura 34), buscador a 109 px del top, y al llegar al final la última fila queda 130 px por encima del pie de la lista.
    - Desvíos conscientes del artboard: el botón flotante se despliega en Nueva e Importar (el artboard dibuja Exportar ahí pero su propio texto y S9 la mandan al menú), y el buscador sigue visible en modo selección para poder acotar la selección escribiendo.
    - Sin commit: el dueño pidió no commitear y revisar de a poco.

L28. Evidencia T12 (S10): el campo de búsqueda ya no vive siempre arriba. En reposo, el rincón del pulgar tiene una barra-pastilla de 50 px (lupa + «Buscar en las letras…», o el texto de la búsqueda activa en color pleno vía `data-active`) y el botón flotante de 58 px; al tocar la barra se abre el campo real en el borde superior con `Cancelar` al lado, se oculta el encabezado y el foco va al input por efecto de React. `Cancelar` cierra el campo y devuelve la barra conservando la búsqueda; `Esc` limpia y, si ya estaba vacío, cierra; la × limpia. Elegir un resultado también cierra el campo (el query queda aplicado) y `/` abre y enfoca desde cualquier lado.
    - CSS: `.search` pasó a fila flex con `.search-field` interno (la lupa y la × se posicionan dentro del campo, no del contenedor), se sumaron `.search-cancel`, `.bottom-dock` y `.search-trigger`, y `.fab-dock` dejó de ser absoluto porque ahora es el extremo derecho del dock inferior. `searchFocused` desapareció: `data-searching` sigue a `searchOpen`.
    - Verificación: RED observado (con `git stash` del código previo, la suite de App falla 8 de 28), luego `npx vitest run` → 9 archivos, 113 tests verdes (28 en App, con dos pruebas nuevas: la barra del rincón levanta el campo al borde superior y `Cancelar` la devuelve; la barra muestra el query vivo junto a la cuenta de resultados), `npx tsc --noEmit` limpio, `npm run build` + `node scripts/check-offline.mjs` ✓ (14 entradas, 324 KiB).
    - Capturas reales a 440×956 (insets 59/34): inicio con la barra y el botón, búsqueda «cdl» con el campo arriba y el teclado simulado (encabezado fuera, «1 letra»), barra mostrando «cdl» tras `Cancelar` (data-active, meta «1 letra»), botón desplegado sobre la barra (pastillas a 738–784 px, barra y botón a 850–908), selección con dock de borrado, y 320×568. Medido: barra 348×50 y botón 58×58 con 48 px hasta el borde inferior (14 + área segura 34); la última fila queda 130 px por encima del pie de la lista.
    - Sin commit todavía: queda a la espera de que el dueño lo pruebe en el teléfono.

L29. «Poruqe no dejas mas abajo el mas el la barra de busqueda que quede al raz inferior» → el rincón del pulgar dejó de sumar el área segura al aire: `.bottom-dock` pasa a `bottom: 8px` medido desde el borde (antes `14px + env(safe-area-inset-bottom)` = 48 px en iPhone), o sea la barra y el botón quedan al ras, dentro de la franja que el área segura reservaba. La lista reserva ahora 84 px + área segura para el rincón flotante, y en modo selección 20 px, porque ahí el dock de borrado ocupa el lugar (`.sidebar[data-selecting='true'] .list`).
L30. «Y deja la x en la barra de abajo para limpiar la busqueda» → la barra del rincón suma una × de 44×44 cuando hay una búsqueda puesta: limpia el filtro sin abrir el campo ni levantar el teclado. Para no anidar botones, `.search-trigger` pasó a ser la pastilla contenedora con dos blancos adentro: `.search-open` (abre el campo y ocupa el resto del ancho) y `.search-clear` (la ×). Sin query la barra queda como antes.
    - Verificación: RED observado (la prueba nueva falla contra el código previo: 1 de 29), luego `npx vitest run` → 9 archivos, 114 tests verdes (29 en App, con «clears the search from the bar without opening the field»: escribe «ciudad», cierra con Cancelar y quedan 1 fila, toca la × de la barra y vuelven las 2 filas, con el campo cerrado y sin línea de resultados). `npx tsc --noEmit` limpio, `npm run build` + `node scripts/check-offline.mjs` ✓.
    - El dueño pidió sumarlo al commit anterior; como `a38c9c1` ya estaba publicada y la política bloquea reescribir `main`, quedó en un commit propio encima (misma decisión, historia lineal).

