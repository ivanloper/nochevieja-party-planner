# Arquitectura

La aplicación tiene dos piezas: una web estática y un proyecto de Supabase. No hay ningún servidor propio que mantener.

```mermaid
sequenceDiagram
  participant A as Móvil de A
  participant S as Supabase
  participant B as Móvil de B
  A->>A: Escribe en IndexedDB y pinta al momento
  A->>S: La cola envía el cambio
  S->>S: RLS y funciones SQL deciden si vale
  S-->>B: Tiempo real
  B->>B: Guarda y pinta
  S-->>B: Notificación push si la app está cerrada
```

## La web

| | |
|---|---|
| Marco | Next.js (App Router) con `output: 'export'`: cada ruta es un HTML y un puñado de JavaScript |
| Interfaz | React y Tailwind CSS 4; los colores son variables en `src/app/globals.css` |
| Datos en el móvil | IndexedDB con Dexie |
| 3D | three.js, cargado solo donde hace falta; los dados usan además cannon-es |
| Instalable | `src/app/manifest.ts` y un *service worker* que genera `scripts/build-sw.mjs` con la lista exacta de archivos de cada versión |

### Primero en el móvil

Nada espera a la red. Al marcar un producto:

1. `src/lib/db.ts` guarda el cambio en una bandeja de salida y lo superpone a lo que dice el servidor.
2. La pantalla, que lee de IndexedDB, se actualiza sola.
3. `src/lib/sync.ts` envía la bandeja cuando hay conexión y aplica lo que llega de los demás.
4. Si el servidor rechaza algo, se deshace y se explica.

Solo se envían los campos que cambian, así que dos personas pueden editar partes distintas del mismo producto sin pisarse.

## La base de datos

Las migraciones están en `supabase/migrations`, en orden. Lo que importa:

- **Los permisos viven aquí**, no en la interfaz. Todas las tablas del plan tienen RLS y las operaciones delicadas (crear el plan, aceptar una invitación, registrar una compra) son funciones SQL.
- **La identidad sale de la sesión.** El navegador nunca dice quién es; lo deduce `auth.uid()`.
- **Entrar sin correo.** Cada móvil tiene una sesión anónima de Supabase. Al apuntarse, esa sesión queda ligada a un participante; en otro móvil, el usuario y la contraseña ligan la sesión nueva. Las contraseñas se guardan con bcrypt en un esquema que la API no expone.
- **Cada plan guarda** su fecha, su zona horaria y sus plazas, que vienen de `src/party.config.ts` al crearlo.
- **Un plan por instalación.** Lo controla `app_config.single_event`; las pruebas lo desactivan para trabajar aisladas.

## Los avisos

1. Un disparador convierte cada actividad en avisos para quien corresponda, según sus preferencias.
2. La campana los recibe en tiempo real.
3. `pg_cron` llama cada minuto a la función `aviso-medianoche` si hay notificaciones en espera, y esta las envía con Web Push. Lo repetitivo se agrupa.
4. Diez minutos antes de la medianoche de la fiesta, manda el aviso de las uvas.

La función genera sus claves VAPID la primera vez. La base de datos se identifica ante ella con un secreto que también se genera solo.

## El reloj de medianoche

`src/components/midnight/`

| Archivo | Qué hace |
|---|---|
| `clock.ts` | El reloj: caja, números, agujas, cristal y lazo, todo geometría calculada |
| `world.ts` | Luz de estudio, abetos, bolas, cielo, nieve y fuegos |
| `scene.ts` | Reúne la escena y la cámara. No depende de React |
| `index.tsx` | El componente: decide si arrancar, cuándo parar y cuándo quedarse con la imagen fija |

Los fuegos y la nieve se calculan en la tarjeta gráfica a partir del tiempo, sin simular partículas en cada fotograma. Los reflejos salen de un pequeño plató que se construye al arrancar, no de una imagen HDR.

`scripts/render-cover.mjs` usa **la misma escena** a máxima calidad para la portada, el GIF, las imágenes fijas y los iconos: suma cientos de pasadas moviendo un poco la cámara y la luz, y así obtiene desenfoque y sombras suaves.

## Las pruebas

| Dónde | Qué comprueban |
|---|---|
| `tests/unit` | Fechas, cantidades, menús, textos y sincronización |
| `tests/db` | Reglas y permisos contra un PostgreSQL de verdad, incluidos intentos de saltárselos |
| `tests/e2e` | Varias personas en móviles distintos, sin conexión, accesibilidad con axe y el reloj |

En cada *pull request*, GitHub Actions ejecuta formato, lint, tipos, pruebas unitarias, compilación y pruebas de base de datos. Las de navegador se ejecutan en local.

## Mapa del repositorio

```
src/
  party.config.ts      lo que cambia de una fiesta a otra
  app/                 una carpeta por pantalla
  components/          piezas compartidas; midnight/ es la escena 3D
  content/             listas iniciales, recetas, looks, juegos y manual
  lib/                 base local, sincronización, avisos y utilidades
supabase/
  migrations/          tablas, permisos y funciones
  functions/           envío de notificaciones
scripts/               compilación, capturas y gráficos
tests/                 unit, db y e2e
deploy/                ejemplo para servidor propio
```
