# Design system — Letras

Tokens and component rules extracted from the app's only style source. Nothing
here is invented: every value below exists in the file named under each table.

Sources read:

- `src/styles.css` — all tokens, breakpoints and component rules (1455 lines).
- `index.html` — only `theme-color` (`#0d0f13`) and the viewport meta.

Shape of the product: one full-height shell with two panes on wide screens
(sidebar list + reader) that collapses to a single pane on phones. Everything
is thumb-reachable on touch, and the layout is built around the on-screen
keyboard (`--kb`) and the device safe areas.

## Colors

The default theme is dark (`:root`); `[data-theme='light']` swaps the palette.
`color-scheme` follows the theme, so native controls match.

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--bg` | `#0d0f13` | Page and reader background | `src/styles.css` |
| `--bg-elev` | `#14171d` | Sidebar, action bar, dialog, toast surface | `src/styles.css` |
| `--bg-elev-2` | `#1b1f27` | Inputs, pressed/hover fill, drop zone | `src/styles.css` |
| `--line` | `#262b35` | Borders, dividers, chip and tick outlines | `src/styles.css` |
| `--text` | `#e7e9f0` | Primary text | `src/styles.css` |
| `--text-dim` | `#9aa2b4` | Secondary text, inactive icon buttons | `src/styles.css` |
| `--text-faint` | `#6b7385` | Tertiary text, placeholders, metadata | `src/styles.css` |
| `--accent` | `#7c8cf8` | Primary action, selection, focus ring, links | `src/styles.css` |
| `--accent-soft` | `rgba(124, 140, 248, 0.16)` | Selected row fill, focus halo, `::selection` | `src/styles.css` |
| `--danger` | `#f0708a` | Delete action, duplicate marker | `src/styles.css` |
| `--ok` | `#63d2a4` | Offline/ready status dot | `src/styles.css` |
| `--stage-bg` | `#000` | Event mode sheet behind the lyric | `src/styles.css` |
| `--stage-text` | `#fff` | Event mode lyric colour | `src/styles.css` |

Light theme overrides (`[data-theme='light']`):

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--bg` | `#f7f7fa` | Page and reader background | `src/styles.css` |
| `--bg-elev` | `#ffffff` | Sidebar, action bar, dialog surface | `src/styles.css` |
| `--bg-elev-2` | `#eef0f5` | Inputs, pressed/hover fill | `src/styles.css` |
| `--line` | `#dcdfe8` | Borders and dividers | `src/styles.css` |
| `--text` | `#191c24` | Primary text | `src/styles.css` |
| `--text-dim` | `#545b6c` | Secondary text | `src/styles.css` |
| `--text-faint` | `#7b8293` | Tertiary text, placeholders | `src/styles.css` |
| `--accent` | `#4552c8` | Primary action, selection, focus | `src/styles.css` |
| `--accent-soft` | `rgba(69, 82, 200, 0.12)` | Selected row fill, focus halo | `src/styles.css` |

`--stage-bg` and `--stage-text` are deliberately not overridden in the light
theme: event mode is always white on black, whatever the shell palette is.

Derived fills always come from `color-mix`, never new hex values: text at 10/16/22
percent for chips and clear buttons, accent at 32 % for `<mark>`, accent at 45 %
for the selected-row border, danger at 16 % for a disabled danger action.

## Typography

One family, the system sans: the shell uses it to navigate and the lyrics use
it to read. The screen-tuned sans has a taller x-height and open counters, which
is what a lyric sheet needs at phone arm's length; a bundled webfont would add
to the offline precache for no legibility gain. Sizes that carry
meaning are tokens; the rest are fixed values inside component rules.

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--ui-font` | `-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif` | All shell text | `src/styles.css` |
| `--lyrics-font` | `system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif` | Reader lyrics, editor textarea | `src/styles.css` |
| `--ui-size` | `16.5px` | `body` base size | `src/styles.css` |
| `--list-size` | `18px` | Song title in a row (user-adjustable 14–26 px) | `src/styles.css` |
| `--lyrics-size` | `19px` | Lyrics body (user-adjustable 16–40 px) | `src/styles.css` |

Fixed sizes in component rules, all from `src/styles.css`:

| Role | Size / weight | Source |
| --- | --- | --- |
| Brand | `17px` / `660`, tracking `-0.01em` | `src/styles.css` |
| Brand counter | `13px` / `500`, tabular numbers | `src/styles.css` |
| Reader title | `1.65rem` / default, tracking `-0.02em`, line-height `1.22` | `src/styles.css` |
| Reader artist | `15px`, `--text-dim` | `src/styles.css` |
| Row title | `--list-size` / `560`, line-height `1.3` | `src/styles.css` |
| Row artist (inline) | `calc(--list-size - 3px)` / `450`, `--text-faint` | `src/styles.css` |
| Row snippet | `15px`, line-height `1.45`, clamped to 2 lines | `src/styles.css` |
| Row tags snippet | `13px`, `--text-faint`, 2 lines | `src/styles.css` |
| Search input | `17px` (never below 16 px: iOS zoom) | `src/styles.css` |
| Search meta | `13.5px`, tabular numbers | `src/styles.css` |
| Chip | `14.5px`, `--text-dim` | `src/styles.css` |
| Action bar label | `13px` / `520`, tracking `0.01em` | `src/styles.css` |
| Button | `16.5px` / `540` | `src/styles.css` |
| Dialog title | `17.5px` / `620`, tracking `-0.01em` | `src/styles.css` |
| Field label | `12.5px`, uppercase, tracking `0.02em` | `src/styles.css` |
| Hint / metadata | `13.5px`, line-height `1.5` | `src/styles.css` |
| Lyrics body | `--lyrics-size`, line-height `1.95`, tracking `0.01em`, `pre-wrap` | `src/styles.css` |

## Spacing

No spacing scale exists: paddings are literal values on each component. The two
tokens that do exist are sized to the device, not to rhythm.

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--tap` | `52px` | Minimum touch target for icon buttons and buttons | `src/styles.css` |
| `--radius` | `12px` | Declared base radius (components use 9–16 px) | `src/styles.css` |
| `--safe-top` | `env(safe-area-inset-top, 0px)` | Status bar / notch inset | `src/styles.css` |
| `--safe-bottom` | `env(safe-area-inset-bottom, 0px)` | Home indicator inset | `src/styles.css` |
| `--safe-left` | `env(safe-area-inset-left, 0px)` | Landscape inset | `src/styles.css` |
| `--safe-right` | `env(safe-area-inset-right, 0px)` | Landscape inset | `src/styles.css` |

Observed spacing values (`src/styles.css`): page gutters `10–18px` plus the safe
area; component gap `2–12px`; row padding `14px 16px`; sidebar header
`10px` top; reader block `20px 18px 28px` (event mode `28px 18px 36px`, both
plus the safe areas); dialog body `14px`; list bottom reserve `20px` plus safe
area.

Radius in use: `7px` kbd, `8px` tick and mark, `9px` small buttons, `11px`
fields, `12px` font and speed controls, `13px` buttons and search field, `14px`
rows and action bar buttons, `16px` desktop dialog and event panel, `999px`
chips.

## Shadows

Shadows are only for surfaces that float over the app; nothing in the list or
the reader is elevated.

| Role | Value | Source |
| --- | --- | --- |
| Desktop dialog | `0 24px 64px rgba(0, 0, 0, 0.45)` | `src/styles.css` |
| Toast | `0 12px 32px rgba(0, 0, 0, 0.4)` | `src/styles.css` |
| Overlay backdrop | `rgba(6, 7, 10, 0.62)` + `backdrop-filter: blur(3px)` | `src/styles.css` |
| Focus halo | `0 0 0 3px var(--accent-soft)` | `src/styles.css` |
| Reader bar | `backdrop-filter: blur(8px)` over `color-mix(--bg 88 %)` | `src/styles.css` |
| Floating action | `0 12px 32px rgba(0, 0, 0, 0.4)` | `src/styles.css` |
| Floating pill / corner menu | `0 10px 26px` / `0 18px 44px rgba(0, 0, 0, 0.4)` | `src/styles.css` |

## Motion

Short, colour-and-fill only. No keyframe animations and no transform movement
anywhere in the app today.

| Role | Value | Source |
| --- | --- | --- |
| Row / action press | `background 0.12s` (+ `color 0.12s` on actions) | `src/styles.css` |
| Icon button | `color 0.15s, border-color 0.15s, background 0.15s` | `src/styles.css` |
| Search field focus | `border-color 0.15s, box-shadow 0.15s` | `src/styles.css` |
| Clear button | `background 0.12s, color 0.12s` | `src/styles.css` |

Easing is the browser default (`ease`); no custom curves exist. There is no
`prefers-reduced-motion` block in `src/styles.css`, because nothing animates
beyond these colour transitions. The auto-scroll moves the scroll position from
`requestAnimationFrame` in `src/components/Reader.tsx`, with no CSS transition.

## Components

| Component | Rule | Source |
| --- | --- | --- |
| Shell | `grid`, one column ≤ 820 px, `minmax(300px, 380px) 1fr` above 821 px | `src/styles.css` |
| Top block | header, tags and result line stay pinned while the list scrolls under a 26 px fade | `src/styles.css` |
| Bottom dock | thumb corner: the 50 px search bar (pill, `--bg-elev-2`, floating shadow) with a 44 px clear button when a query is live, plus the 58 px floating action, `8px` off the bottom edge, over the safe-area strip | `src/styles.css` |
| Sidebar head | brand and its counter on the left, title-size stepper and the `⋯` menu on the right | `src/styles.css` |
| Search field | exists only while the search is open: 54 px tall, `17px` text, magnifier 14 px inside the field, 44 px clear button, `Cancelar` beside it; it takes the top edge so the keyboard never covers it | `src/styles.css` |
| Results line | count above the list only while a query or a tag narrows it, `13.5px`, tabular numbers | `src/styles.css` |
| Corner menu | `⋯` (42 × 34) opens a 190 px card with *Seleccionar*, *Exportar*, *Cambiar tema*; items 46 px tall | `src/styles.css` |
| Floating action | 58 px accent circle at the right end of the bottom dock, opens *Nueva* / *Importar* pills stacked upwards | `src/styles.css` |
| Danger dock | selection mode only: *Ninguna* + *Borrar N* (54 px, `--danger`) at the bottom edge | `src/styles.css` |
| Tag chips | horizontally scrolling row, 40 px tall pill, `aria-pressed="true"` = accent border + soft fill | `src/styles.css` |
| Song row | full-width button, `14px 16px`, `14px` radius, 26 px custom tick on the left | `src/styles.css` |
| Selection | `aria-selected="true"` = `--accent-soft` fill + accent border at 45 %; the header becomes count + *Todas* / *Cancelar* and the floating action steps aside | `src/styles.css` |
| Font steppers | 48 px buttons inside a bordered pill; 40 px only at ≥ 821 px with a fine pointer | `src/styles.css` |
| Speed stepper | same pill and button rules as the font stepper; 10–120 px/s in 5 px/s steps, value `14px` `--text-faint` tabular | `src/styles.css` |
| Reader bar | bottom bar with back control on phones, the *Modo evento* pill, text size control, edit control and status dot | `src/styles.css` |
| Event entry | *Modo evento* pill in the reader bar: 48 px tall, radius 999 px, `--bg-elev` surface; icon only below 560 px (52 px pill, `aria-label` keeps the name) | `src/styles.css` |
| Event mode | `data-event="true"` on the app and the scroll pane: the sidebar, reader bar and title/artist/tags hide, the sheet turns `--stage-bg` with `--stage-text` and search highlights drop | `src/styles.css` |
| Event panel | floating card at the bottom edge, revealed by tapping the lyrics: font stepper, auto-scroll play/pause, speed stepper and *Salir*; radius 16 px, blur 10 px, 8 px grid | `src/styles.css` |
| Auto-scroll | 48 px play/pause button plus a speed stepper (10–120 px/s in 5 px/s steps, 30 px/s default, saved as `scrollSpeed`); it starts as soon as event mode opens, pauses while a finger rests on the lyrics, resumes on lift and stops at the last line | `src/styles.css`, `src/components/Reader.tsx` |
| Dialog | full screen on phones, centred card ≤ 760 px and ≤ 86 vh above 821 px | `src/styles.css` |
| Editor | `.dialog.editor` fills the height (`100dvh - --kb` on phones, `min(86vh, 900px)` above 821 px): header with 44 px Cancelar / title / 44 px Guardar, 54 px foldable data summary, full-height lyric textarea (`--lyrics-size`, line-height `1.95`, tracking `0.01em`) and a footer with word count and draft state | `src/styles.css` |
| Editor data panel | summary button (`aria-expanded`) reveals title, artist, tag chips (44 px, `aria-pressed` = accent border + soft fill) with *+ Nueva*, and *Borrar letra* in `--danger` (44 px) | `src/styles.css` |
| Editor footer | word count plus «Borrador guardado» / «Sin cambios» with a 7 px dot (`--ok` / `--text-faint`); a save error swaps in a `--danger` line with a 44 px *Reintentar* button | `src/styles.css` |
| Toast | fixed above the bottom safe area, centred, one accent action | `src/styles.css` |
| Status dot | 7 px dot, `--ok` ready / `--text-faint` offline, hidden below 560 px (the bar needs the room for the event pill) | `src/styles.css` |
| Focus | every field swaps border to `--accent` plus a 3 px haloing ring | `src/styles.css` |

Breakpoints in use: `560px` (dialog footer and two-column field rows; reader bar
drops the status dot and the event pill label, and tightens the font stepper),
`820/821px` (single pane vs two panes), and `@media (hover: hover)` for every
hover style.
