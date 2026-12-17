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
| T1 | S3 | inline | Modo evento: ocultar chrome, panel al tocar, wake lock | pendiente |
| T2 | S2, S3 | inline | Auto-scroll con velocidad persistida, pausa al tocar y freno al final | pendiente |

## Log

L1. «Que podemso merjorar en la experiencia UI/UX para que en el evento sea facil y legible leer las letras de canciones??»
L2. «Y tu recomendación va a funcionar sin internt por ejemplo el auto-scroll??»
L3. «Sii» — aprueba crear el documento de tareas e implementar por partes el MVP: auto-scroll + wake lock + ocultar chrome.
