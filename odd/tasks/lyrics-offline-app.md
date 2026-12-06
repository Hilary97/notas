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

## Tasks

| ID | Spec | Ruta | Qué entrega | Commit |
| --- | --- | --- | --- | --- |
| T1 | S1, S4 | inline | Scaffold Vite+React+TS, manifest/service worker PWA, shell mínimo | `chore: scaffold vite react pwa base` |
| T2 | S1, S5 | inline | Modelo `Song`, capa IndexedDB (CRUD, bulk, backup JSON) | `feat(db): indexeddb song store and json backup` |
| T3 | S3 | inline | Buscador: normalización, índice invertido, prefijo, frase, ranking + tests | `feat(search): inverted index search with tests` |
| T4 | S3, S4 | inline | UI: lista + buscador + lector offline con tipografía y atajos | `feat(ui): search-driven library and lyric reader` |
| T5 | S5 | inline | Editor de letras (alta/edición/borrado) + preferencias persistidas | `feat(ui): song editor` |
| T6 | S2 | inline | Importador HTML con preview, dedupe e inserción masiva | `feat(import): html importer` |
| T7 | S4 | inline | Verificación offline (build + preview sin red), README | `docs: offline usage and backup` |

## Log

L1. «vamos a crear una app que funcione sin conexion a internet, con vite para administrar mis letras de canciones, tengo un archivo en formtao html para inportarlas y verlas en la app. lo mas importante es que sea eficiente el buscador y pueda mirarlas sin conexion a interner y estar gueadando mas»

L2. Respuestas del dueño: «Está en ~/Downloads» · «Instalada como app (PWA)» · «IndexedDB + export/import JSON»

L3. Evidencia: `ls ~/Downloads` sin archivos `.html`/`.htm` (sólo `.atl`, `.DS_Store`, `.gitignore`, `.localized`, carpeta `718019083`). Ruta exacta del HTML pendiente de confirmación del dueño.
