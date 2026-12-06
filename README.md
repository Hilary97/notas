# Letras

Cancionero personal que funciona **sin conexión a internet**. Las letras viven en tu dispositivo (IndexedDB), se leen con un lector cómodo y se buscan al instante por cualquier palabra.

## Arrancar

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # tsc + build de producción en dist/
npm run preview      # sirve dist/ para probarlo como app instalada
npm test             # 57 tests (buscador, almacenamiento, importador, UI)
```

## Usarla como app (PWA)

1. `npm run build` y serví `dist/` con cualquier servidor estático (`npm run preview` sirve).
2. En Chrome/Edge: ícono **Instalar** en la barra de direcciones. En Safari iOS: **Compartir → Agregar a pantalla de inicio**.
3. Después de la primera visita la app abre sin red: el service worker precachea el shell y las letras están en IndexedDB.

Verificación del build offline:

```bash
npm run build && node scripts/check-offline.mjs
```

## Importar tu archivo HTML

Botón **Importar** (o arrastrá el archivo). Acepta:

- **HTML**: detecta contenedores de canción (`div.song`, `.cancion`, `.letra`, `[data-song]`…), títulos con su letra debajo, bloques `<pre>` y páginas de una sola letra. Siempre muestra una vista previa antes de guardar y marca lo que ya tenés (comparando título + artista).
- **Backup JSON**: restaura una exportación previa (merge por `id`, gana la copia más nueva).

Si tu HTML no entra en ninguno de esos moldes, pegá el contenido en el cuadro de texto del diálogo y avisame cómo está armado: se ajusta el parser.

## Buscador

- Índice invertido en memoria: cada consulta son unos pocos lookups, no un recorrido de todas las letras (4000 canciones: ~0,2 s para indexar, < 1 ms por consulta).
- Insensible a mayúsculas, acentos y puntuación (`cancion` encuentra `Canción`).
- Multi-palabra: primero exige todas las palabras; si no hay resultados, afloja a coincidencias parciales.
- La última palabra se busca por prefijo mientras escribís (`canc` → `canción`), salvo que termines con espacio.
- `"frase entre comillas"` busca texto contiguo.
- Ranking: título > artista > etiquetas > letra.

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

Las letras están en IndexedDB, dentro de este navegador y este perfil. **Borrar los datos del sitio borra la biblioteca**: usá **Exportar** (descarga `letras-AAAA-MM-DD.json`) antes de limpiar el navegador o cambiar de equipo. Preferencias (tema, tamaño de letra, última canción) quedan en `localStorage`.

## Estructura

```
src/
  App.tsx              composición: lista + lector + diálogos + atajos
  components/          Reader, SongList, Editor, ImportDialog, Highlighted, Icons
  hooks/useSongs.ts    estado de la biblioteca sobre IndexedDB
  lib/db.ts            store de canciones (list/get/put/del/bulkMerge/count/clear)
  lib/search.ts        índice invertido y ranking
  lib/normalize.ts     normalización (acentos, mayúsculas, puntuación)
  lib/highlight.ts     rangos de coincidencia sobre el texto original
  lib/importHtml.ts    parser del HTML y del backup
  lib/backup.ts        export/parseo JSON validado
  lib/prefs.ts         preferencias
scripts/               íconos PWA y chequeo del build offline
```

## Límites conocidos

- El HTML se importa con heurísticas (sin configuración manual de selectores todavía).
- Sin sincronización entre dispositivos: el respaldo JSON es el puente.
- La búsqueda no tolera errores de tipeo (sí prefijos y acentos).
