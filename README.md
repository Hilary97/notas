# Letras

**En vivo**: https://notas-five-omega.vercel.app · **Repo**: https://github.com/Hilary97/notas

Cancionero personal que funciona **sin conexión a internet**. Las letras viven en tu dispositivo (IndexedDB), se leen con un lector cómodo y se buscan al instante por cualquier palabra.

## Arrancar

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # tsc + build de producción en dist/
npm run preview      # sirve dist/ para probarlo como app instalada
npm test             # 112 tests (buscador, almacenamiento, importadores, duplicados, borrado, UI)
```

## Usarla como app (PWA)

1. `npm run build` y serví `dist/` con cualquier servidor estático (`npm run preview` sirve).
2. En Chrome/Edge: ícono **Instalar** en la barra de direcciones. En Safari iOS: **Compartir → Agregar a pantalla de inicio**. El ícono de inicio es una hoja de letras: corchea doble y una página con tres líneas de letra, la del medio resaltada, todo sobre negro (`icons/apple-touch-icon-v2.png`, 180×180 RGB sin transparencia, que es lo que iOS toma; Android usa `icons/icon-512-maskable-v2.png`). Se regeneran con `node scripts/make-icons.mjs`. Los nombres llevan versión (`v2`) a propósito: iOS copia el ícono al crear el acceso y no lo vuelve a pedir, y Vercel suma siete días de caché, así que un dibujo nuevo bajo el mismo nombre nunca llega a una pantalla de inicio que ya existe; al cambiar el dibujo, subí la versión en `scripts/make-icons.mjs`, `index.html`, `vite.config.ts` y `scripts/check-offline.mjs`. Igual hay que borrar el acceso y volver a agregarlo a mano.
3. Después de la primera visita la app abre sin red: el service worker precachea el shell y las letras están en IndexedDB.

Verificación del build offline:

```bash
npm run build && node scripts/check-offline.mjs
```

## Importar tus letras

Botón **+** del rincón → **Importar** (o arrastrá los archivos). Acepta:

- **Cuadernos Znote** (`.znote`): cada archivo es un tar con un `Note.znel` adentro; el título sale de `<ZTitle>` y el cuerpo en HTML del bloque `CDATA` se convierte en líneas de letra (una estrofa por bloque, líneas separadas donde había `<br>`). Podés seleccionar los 211 archivos de una vez con “Elegir archivos”, o la carpeta entera del cuaderno con “Elegir carpeta”. Las notas vacías o sin título se nombran con su primera línea y se pueden renombrar después.
- **HTML**: detecta contenedores de canción (`div.song`, `.cancion`, `.letra`, `[data-song]`…), títulos con su letra debajo, bloques `<pre>` y páginas de una sola letra.
- **Backup JSON**: restaura una exportación previa (merge por `id`, gana la copia más nueva).

Siempre muestra una vista previa antes de guardar y marca lo que ya tenés, con lo duplicado desmarcado. Si tu HTML no entra en esos moldes, pegá el contenido en el cuadro de texto del diálogo.

### Duplicados

Antes de guardar, cada letra se compara con la biblioteca y con el resto del lote:

| Motivo | Cuándo |
| --- | --- |
| mismo título | título igual y artista igual (o vacío en alguno) |
| misma letra | letra idéntica, sin importar acentos, mayúsculas, puntuación ni saltos de línea |
| letra parecida | Jaccard de palabras ≥ 0,75, o título muy parecido con letra ≥ 0,40 |

Lo detectado se muestra con el motivo y el tema con el que choca (*«misma letra que “Cuarenra Cartas”»*), y queda desmarcado. Sobre el export real de 211 notas detecta 15 repeticiones, incluidas las que tienen el título mal escrito en una de las dos copias.

### Etiqueta de cuaderno

Cuando seleccionás una carpeta, el importador lee el `meta.json` de cada cuaderno y etiqueta cada letra con su nombre (`Misa`, `Mis Melodias`). Si elegís archivos sueltos sin su carpeta, el campo **Etiqueta de cuaderno** del diálogo se aplica a todas las letras que no tengan una detectada.

## Buscador

- Índice invertido en memoria: cada consulta son unos pocos lookups, no un recorrido de todas las letras (4000 canciones: ~0,2 s para indexar, < 1 ms por consulta).
- Insensible a mayúsculas, acentos y puntuación (`cancion` encuentra `Canción`).
- Multi-palabra: primero exige todas las palabras; si no hay resultados, afloja a coincidencias parciales.
- La última palabra se busca por prefijo mientras escribís (`canc` → `canción`), salvo que termines con espacio.
- Siglas del título: una sola palabra con las iniciales de sus palabras encuentra la canción (`cdl` → `Corazón de Luna`, `cd` mientras tipeás). Después de un espacio dejan de aplicar.
- Las siglas toleran títulos sucios: valen desde cualquier palabra (`01 - Corazón de Luna` y `Los Marcianos - Corazón de Luna` también responden a `cdl`) y pueden saltear conectores (`cl` → `Corazón de Luna`, `clv` → `Corazón de Luna (en vivo)`).
- `"frase entre comillas"` busca texto contiguo.
- Ranking por campo: título > siglas del título > artista > etiquetas > letra (un título que coincide por prefijo pesa menos que una sigla completa).

## Borrar letras

- **Una**: abrí la letra → lápiz (✎) → **Editar datos** → **Borrar letra**.
- **Varias**: en la lista tocá **Seleccionar**, marcá las que sobran y dale **Borrar N**. Después de borrar queda un aviso **Deshacer** por unos segundos.
- **Todo un cuaderno**: tocá el chip del cuaderno (por ejemplo `Misa`), después **Seleccionar** → **Todas (N)** → **Borrar N**. Solo se borran las que están filtradas a la vista.
- **Todo**: no hay botón; se hace borrando los datos del sitio (abajo) y volviendo a importar.

Ojo: restaurar un backup JSON **no** deshace una importación de más, porque solo agrega y actualiza; nunca borra.

## En el teléfono

La interfaz es una sola columna en el teléfono (lista → lector con botón **‹** para volver) y dos paneles en pantalla ancha. Detalles pensados para iOS:

- Alturas con `100dvh` y `env(safe-area-inset-*)`: nada queda debajo del notch, la barra de estado ni el indicador de inicio.
- Controles grandes: botones de 52 px, filas y chips más altos, buscador de 54 px con texto de 17 px, y un botón flotante de 58 px. Sin `:hover` en pantallas táctiles, así no queda estado colgado al tocar.
- El buscador y los campos usan 16 px de tipografía: iOS no hace zoom al enfocar.
- En el lector, el control **A− / A+** mueve el tamaño de la letra entre 16 y 40 px y lo recuerda; el número del medio muestra el valor actual.
- **El editor** (lápiz ✎ del lector) abre con la letra a pantalla completa y la misma tipografía del lector; **Cancelar** y **Guardar** viven en la barra superior y los datos de la canción se pliegan en una línea que se abre con **Editar datos**: título, artista, etiquetas como chips tocables (las de la biblioteca y **+ Nueva**) y **Borrar letra**. El pie muestra las palabras y el estado: lo que escribís queda como **borrador local** aunque cierres sin guardar, y se recupera al volver a abrir el editor; guardar lo consume.
- **Modo evento** (botón «Modo evento» en la barra del pie, al alcance del pulgar; en pantallas de hasta 560 px queda solo el ícono): oculta la barra, el título, el artista y las etiquetas y deja solo la letra a pantalla completa sobre negro puro con letra blanca (también en tema claro; la lista se retira en pantalla ancha), sin resaltar los términos de la búsqueda. Mantiene la pantalla despierta con el Screen Wake Lock mientras está abierto y, donde el navegador no lo tiene, sigue funcionando igual. Un toque en la letra muestra u oculta el panel flotante con **A− / A+**, **play/pausa** del desplazamiento automático, la **velocidad** (− / +, 10–120 px/s, 30 por defecto) y **Salir**. El auto-scroll arranca solo al entrar en modo evento (no hace falta tocar play), avanza la letra con `requestAnimationFrame`, frena al llegar a la última línea, se detiene mientras apoyás el dedo y retoma al soltar; la velocidad se guarda con las preferencias. Todo es local: no pide red.
- Arriba a la izquierda de la lista, junto a **Letras**, otro **A− / A+** mueve el tamaño de los títulos entre 14 y 26 px (18 px por defecto) y lo recuerda: sirve para achicar los títulos y ver más filas o agrandarlos sin abrir el lector.
- Los diálogos ocupan la pantalla completa con acciones al pie (Cancelar / Guardar a lo ancho), y el footer respeta el área segura.
- **En el rincón del pulgar viven dos cosas**: una **barra de búsqueda** de 50 px que solo dice «Buscar en las letras…», y el **botón flotante de 58 px** que se despliega en **Nueva** / **Importar**. Cuando una búsqueda queda activa, la barra muestra lo que estás buscando y una **×** de 44 px la limpia sin abrir el teclado. **Seleccionar**, **Exportar** y **Tema** están en el menú **⋯** del encabezado. Los controles del lector (volver, **Modo evento**, A−/A+, editar) siguen en una barra al pie, con botones de 52 px y A−/A+ de 52×48 px con la letra a 19 px.
- **Al tocar la barra, el campo sube al borde superior** con el texto que estás escribiendo (y el encabezado se retira), así el teclado nunca tapa lo que buscás ni mueve la lista. Al lado hay **Cancelar**, y la **×** para limpiar es un círculo de 44×44 px centrado en el campo (la × nativa de iOS, chiquita, se esconde): se acierta sin apuntar.
- **Mientras buscás** desaparecen el encabezado y el rincón del pulgar: los resultados ganan todo el alto y debajo de las etiquetas aparece la cuenta. Al salir con **Cancelar** la barra vuelve al rincón con la búsqueda todavía puesta.
- **Seleccionar** reemplaza el encabezado por la cuenta y **Todas / Cancelar**, y baja un dock con **Ninguna** y **Borrar N** al borde inferior.
- La altura del layout es fija (`100dvh`): las barras no se mueven. Solo los diálogos descuentan el teclado (`--kb` desde `visualViewport`, y únicamente cuando el foco está en un campo dentro del diálogo).

## Atajos

| Tecla | Acción |
| --- | --- |
| `/` | enfocar el buscador |
| `↑` `↓` o `k` `j` | recorrer resultados |
| `Enter` | abrir el primero |
| `Esc` | limpiar la búsqueda / cerrar diálogo |
| `n` | nueva letra |
| `e` | editar la letra abierta |
| `⌘/Ctrl + Enter` | guardar en el editor |

## Datos y respaldo

Las letras están en IndexedDB, dentro de este navegador y este perfil. **Borrar los datos del sitio borra la biblioteca**: usá **Exportar** (descarga `letras-AAAA-MM-DD.json`) antes de limpiar el navegador o cambiar de equipo. Preferencias (tema, tamaño de letra, tamaño de los títulos, última canción y velocidad del desplazamiento) quedan en `localStorage`.

## Estructura

```
src/
  App.tsx              composición: lista + lector + diálogos + atajos
  components/          Reader, SongList, Editor, ImportDialog, Highlighted, Icons
  hooks/useSongs.ts    estado de la biblioteca sobre IndexedDB
  hooks/useWakeLock.ts mantiene la pantalla despierta en modo evento
  lib/db.ts            store de canciones (list/get/put/del/bulkMerge/count/clear)
  lib/search.ts        índice invertido y ranking
  lib/normalize.ts     normalización (acentos, mayúsculas, puntuación)
  lib/highlight.ts     rangos de coincidencia sobre el texto original
  lib/importHtml.ts    parser de HTML de letras
  lib/znote.ts         lector de cuadernos Znote (.znote)
  lib/tar.ts           lector mínimo de tar
  lib/importFiles.ts   clasifica y lee archivos (.znote / .html / .json) y etiqueta cuadernos
  lib/duplicates.ts    índice de duplicados por título, letra idéntica y letra parecida
  lib/backup.ts        export/parseo JSON validado
  lib/prefs.ts         preferencias
  lib/editorDraft.ts   borrador local del editor por canción
scripts/               íconos PWA y chequeo del build offline
```

## Límites conocidos

- Los cuadernos Znote se leen uno por archivo (no se importa un `.znb` comprimido de cuaderno completo).
- El HTML se importa con heurísticas (sin configuración manual de selectores todavía).
- Sin sincronización entre dispositivos: el respaldo JSON es el puente.
- La búsqueda no tolera errores de tipeo (sí prefijos y acentos).
