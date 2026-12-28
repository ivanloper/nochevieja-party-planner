# Cambios · Changelog

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y las versiones, [SemVer](https://semver.org/lang/es/).

## [1.2.0] — 2026-12-28

### Añadido

- Demo pública en GitHub Pages con una fiesta inventada: se compila sin servidor con `node scripts/build-demo.mjs` · *A public demo with made-up data, built without a server.*

## [1.1.0] — 2026-12-25

### Añadido

- La versión nueva se carga sola en la web y en la app instalada, al volver a ella o cada pocos minutos; espera si hay algo escrito sin enviar, una ventana abierta o un ticket sin guardar · *New versions now load by themselves, without interrupting what you are doing.*

## [1.0.1] — 2026-12-25

### Corregido

- La pantalla de fotos se guardaba como una imagen más y, tras publicar una versión, se quedaba en «Encendiendo las luces…» · *The photo screen stayed frozen after an update.*
- Otra pestaña congelada podía dejar un móvil sin recibir cambios ni ver a quien se apuntaba · *A frozen tab could stop a phone from syncing.*
- Cerrar sesión borraba las notificaciones de ese móvil y no volvían al entrar de nuevo · *Notifications now come back after signing in again.*

### Añadido

- Aviso en Inicio para activar las notificaciones y, en Participantes, quien acaba de entrar aparece primero.

## [1.0.0] — 2026-12-25

Primera versión pública · *First public release*.

### Añadido

- Plan compartido con registro por enlace, invitaciones de un solo uso y acceso con apodo y contraseña.
- Listas, catálogo del grupo, compra en común, encargos e historial de compras.
- Funcionamiento sin conexión, sincronización en tiempo real e instalación como PWA.
- Avisos del grupo y notificaciones push con una función de Supabase.
- Recetas, menú, looks, música, juegos con dados 3D, fotos, votaciones, horario y lector de tickets.
- Reloj de medianoche en 3D, con ensayo de las campanadas e imagen fija alternativa.
- Configuración de la fiesta en un solo archivo: `src/party.config.ts`.
- Guías en español y en inglés, capturas y gráficos que se regeneran con un comando.
