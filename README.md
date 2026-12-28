<p align="center">
  <img src="docs/assets/hero.webp" alt="Reloj dorado a punto de dar las doce entre abetos nevados, bolas de Navidad y fuegos artificiales. Título: Nochevieja, Shared Party Planner" width="100%">
</p>

<h1 align="center">Nochevieja — Shared Party Planner</h1>

<p align="center">
  <strong>La última noche del año merece estar bien preparada.</strong><br>
  Una aplicación para organizar la Nochevieja entre amigos: quién va, qué se compra, quién lo lleva y cuánto falta para las uvas.
</p>

<p align="center">
  <a href="https://ivanloper.github.io/nochevieja-party-planner/"><img src="docs/assets/boton-demo.svg" alt="Abrir la demo en vivo" width="360"></a><br>
  <a href="https://ivanloper.github.io/nochevieja-party-planner/">ivanloper.github.io/nochevieja-party-planner</a><br>
  <sub>con datos inventados, sin instalar nada; lo que toques se queda en tu navegador</sub>
</p>

<p align="center">
  <a href="https://github.com/ivanloper/nochevieja-party-planner/actions/workflows/ci.yml"><img src="https://github.com/ivanloper/nochevieja-party-planner/actions/workflows/ci.yml/badge.svg" alt="Estado de las comprobaciones automáticas"></a>
</p>

<p align="center">
  <strong>Español</strong> · <a href="README.en.md">English</a> &nbsp;|&nbsp;
  <a href="#instalación">Instalar</a> · <a href="docs/guia-rapida.md">Guía rápida</a> · <a href="docs/arquitectura.md">Arquitectura</a> · <a href="#personalización">Personalizar</a>
</p>

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/inicio.webp" alt="Pantalla de inicio en el móvil, con la cuenta atrás y el reloj 3D"></td>
    <td width="33%"><img src="docs/screenshots/lista.webp" alt="Lista de la compra con productos marcados"></td>
    <td width="33%"><img src="docs/screenshots/reloj.webp" alt="Reloj de medianoche a pantalla completa con fuegos artificiales y el texto Feliz 2027"></td>
  </tr>
</table>

## Qué resuelve

Organizar una cena de fin de año por el chat del grupo acaba siempre igual: tres personas compran hielo, nadie compra uvas y a las siete de la tarde alguien pregunta quién llevaba el altavoz.

Aquí cada persona entra con un enlace, dice qué quiere y qué lleva, y la aplicación suma, reparte y avisa. Se abre en el navegador, se instala como una aplicación normal y **sigue funcionando sin cobertura**.

La haces tuya con un *fork*: tus datos viven en tu propia base de datos y no hay ningún servidor central.

## Qué hace

<table>
<tr>
<td width="96"><img src="docs/assets/icon-clock.webp" width="72" alt=""></td>
<td><b>Cuenta atrás en 3D.</b> Un reloj que marca la hora de vuestra fiesta, nieve y fuegos a las doce. Y un botón para ensayar las campanadas.</td>
</tr>
<tr>
<td width="96"><img src="docs/assets/icon-bauble.webp" width="72" alt=""></td>
<td><b>Compra compartida.</b> Ocho listas de partida, catálogo del grupo con «Lo quiero» o «Paso», cantidades sumadas con desglose por persona y encargos: si alguien lo compra, nadie más lo duplica.</td>
</tr>
<tr>
<td width="96"><img src="docs/assets/icon-star.webp" width="72" alt=""></td>
<td><b>Un sitio para cada persona.</b> Lo que quiere, lo que lleva y lo que tiene pendiente. Cada cual edita lo suyo, y la base de datos lo hace cumplir.</td>
</tr>
<tr>
<td width="96"><img src="docs/assets/icon-fir.webp" width="72" alt=""></td>
<td><b>La noche entera.</b> Recetas y menú según lo comprado, ideas de looks, música, juegos con dados, fotos con gorro y astas, votaciones y horario.</td>
</tr>
</table>

Además:

- **Entrar es fácil**: enlace, apodo y contraseña. Sin correo ni teléfono. También hay invitaciones de un solo uso con código QR.
- **En tiempo real**: lo que apunta una persona aparece en los móviles de las demás.
- **Sin conexión**: todo se guarda primero en el móvil y se envía al volver la red.
- **Avisos**: campana con lo que pasa en el grupo y, si [los activas](docs/guia-rapida.md#6-activa-las-notificaciones-opcional), notificaciones con la app cerrada.
- **Lector de tickets**: lee la foto del ticket dentro del propio móvil, sin enviarla a ningún sitio.
- **Exportar** la lista a PDF, texto o WhatsApp.

La interfaz y los comentarios del código están en español; las tablas, las funciones y las variables usan nombres en inglés. Todavía no hay traducción de la interfaz: es una buena primera colaboración.

## Capturas

Son pantallas reales de la aplicación con datos inventados. Se rehacen con `npm run screenshots`.

![Pantalla de inicio en el ordenador](docs/screenshots/escritorio-inicio.webp)

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/bienvenida.webp" alt="Pantalla de bienvenida"><br><sub><b>Bienvenida</b></sub></td>
    <td width="33%"><img src="docs/screenshots/unirse.webp" alt="Aceptar una invitación eligiendo apodo y contraseña"><br><sub><b>Aceptar una invitación</b></sub></td>
    <td width="33%"><img src="docs/screenshots/participantes.webp" alt="Resumen de participantes y lo que aporta cada persona"><br><sub><b>Participantes</b></sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/avisos.webp" alt="Centro de avisos del grupo"><br><sub><b>Avisos del grupo</b></sub></td>
    <td><img src="docs/screenshots/ideas.webp" alt="Recetas para la cena"><br><sub><b>Ideas para la cena</b></sub></td>
    <td><img src="docs/screenshots/juegos.webp" alt="Juegos con dados en 3D"><br><sub><b>Juegos y retos</b></sub></td>
  </tr>
</table>

## El reloj de medianoche

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/hero.webp">
    <img src="docs/assets/hero.gif" alt="El reloj se mece mientras nieva y estallan los fuegos artificiales" width="720">
  </picture>
</p>

La escena es geometría calculada por código con [three.js](https://threejs.org): no hay modelos ni texturas descargadas. La misma escena que ves en la app genera la portada, los iconos y las imágenes fijas (`npm run render`).

Está pensada para no estorbar:

- Primero se ve una imagen fija; el 3D se descarga cuando el reloj está en pantalla y la página ya ha cargado.
- Se detiene fuera de pantalla o con la app en segundo plano, y no pasa de 30 imágenes por segundo.
- Con `prefers-reduced-motion`, el modo calma de Ajustes, el ahorro de datos o un móvil que no pueda con ella, se queda la imagen fija.

## Cómo funciona

1. **Creas el plan** al abrir tu aplicación por primera vez.
2. **Compartes el enlace** o mandas invitaciones con QR.
3. **Cada persona se apunta** con su apodo y su contraseña.
4. **Todo el mundo apunta** lo que quiere, lo que lleva y lo que hay que hacer.
5. **Se reparte la compra**: «Me encargo de comprarlo» y, después, «He comprado».
6. **Los avisos** cuentan quién se une, qué se añade y qué te toca.
7. **A las doce**, reloj, uvas y fuegos.

## Instalación

Necesitas [Node.js 22](https://nodejs.org) o superior y [Docker](https://www.docker.com/products/docker-desktop/) en marcha. Con eso lo pruebas todo en tu ordenador, sin crear ninguna cuenta.

```bash
git clone https://github.com/ivanloper/nochevieja-party-planner.git
cd nochevieja-party-planner
npm install
npm run db:start     # base de datos local; la primera vez descarga las imágenes de Docker
npm run env:local    # escribe .env.local con los datos de esa base local
npm run dev          # http://localhost:3027
```

Abre `http://localhost:3027`, pulsa **«Soy quien organiza: crear el plan»** y ya estás dentro. Para parar la base de datos: `npm run db:stop`.

### Variables de entorno

| Variable | Qué es |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Dirección de tu proyecto de Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Su clave pública (*publishable*) |

No hay más. Las dos viajan al navegador por diseño. La clave secreta de Supabase no se usa nunca en la aplicación: no la pongas en ningún archivo `.env`.

### Publicar la tuya

Resumen de la [guía rápida](docs/guia-rapida.md), que lo explica paso a paso:

1. Crea un proyecto en [Supabase](https://supabase.com) y activa los **accesos anónimos** (*Allow anonymous sign-ins*).
2. Sube la base de datos: `npx supabase login`, `npx supabase link --project-ref TU-REF` y `npx supabase db push`.
3. Copia `.env.example` como `.env.local` y pon tu dirección y tu clave pública.
4. `npm run build` deja la web en `out/`: son archivos estáticos que sirven en Vercel, Netlify, Cloudflare Pages o tu propio servidor con el [ejemplo de nginx](deploy/).
5. Entra tú antes que nadie: quien crea el plan es quien lo organiza.
6. Opcional: `npx supabase functions deploy aviso-medianoche` para las notificaciones.

### Comandos

| Comando | Para qué |
|---|---|
| `npm run dev` | Desarrollo en el puerto 3027 |
| `npm run build` | Versión de producción en `out/`, con su *service worker* |
| `npm run preview` | Sirve `out/` con las cabeceras de seguridad reales |
| `npm run lint` · `npm run format:check` · `npm run typecheck` | Calidad del código |
| `npm test` | Pruebas de la lógica |
| `npm run test:db` | Permisos y reglas de la base de datos (Supabase local en marcha) |
| `npm run build:test && npm run test:e2e` | Pruebas en navegador con varias personas a la vez |
| `npm run screenshots` · `npm run render` | Rehace las capturas y los gráficos 3D |

## Arquitectura

```mermaid
flowchart LR
  subgraph Navegador
    UI[Next.js + React] --> DB[(IndexedDB)]
    DB <--> SYNC[Cola de sincronización]
    SW[Service worker] -.-> UI
  end
  SYNC <-->|HTTPS + tiempo real| API[Supabase]
  API --> PG[(PostgreSQL + RLS)]
  PG -->|pg_cron| FN[Función de avisos]
  FN -->|Web Push| SW
```

La web es una exportación estática de Next.js: no hay servidor propio. Los datos se escriben primero en el móvil y una cola los sincroniza con PostgreSQL, donde las políticas RLS deciden quién puede ver y tocar qué. Está contado con detalle en [docs/arquitectura.md](docs/arquitectura.md).

## Personalización

Casi todo está en un solo archivo, [`src/party.config.ts`](src/party.config.ts):

```ts
const year = 2027

export const PARTY: PartyConfig = {
  year,                              // la cuenta atrás, los textos y las listas se adaptan
  name: `Nochevieja ${year}`,
  shortName: `Fiesta ${year}`,       // bajo el icono del móvil
  tagline: 'Todo preparado. Nada olvidado. Una noche para disfrutar.',
  timeZone: 'Europe/Madrid',
  maxGuests: 20,                     // hasta 60
  emergencyNumber: '112',
  // alojamiento, comercios y centros sanitarios: opcionales
}
```

| Quiero cambiar… | Dónde |
|---|---|
| Año, nombre, zona horaria, plazas | `src/party.config.ts` |
| Colores y tipografías | `src/app/globals.css` (bloque `@theme`) y `src/app/layout.tsx` |
| Listas iniciales, recetas, looks, juegos y música | `src/content/` |
| El reloj y su escena | `src/components/midnight/`, y después `npm run render` |
| Secciones de la barra de navegación | `NAV` en `src/components/app.tsx` |

La paleta: azul medianoche `#10152D`, esmeralda `#087C59`, rojo Navidad `#B5283D`, oro champán `#D9B66F`, marfil `#FFF8EC` y noche profunda `#080D1C`.

## Seguridad y privacidad

- Cada tabla tiene políticas RLS y hay pruebas que intentan saltárselas.
- Las contraseñas y los códigos de invitación se guardan cifrados con bcrypt o como resumen; nunca en claro.
- La web se publica con política de contenido estricta y pide a los buscadores que no la indexen.
- No hay analítica, publicidad ni servicios de terceros más allá de tu Supabase.

Antes de compartir tu instancia, lee [SECURITY.md](SECURITY.md). Y recuerda: **una lista de invitados son datos personales**; no subas a tu *fork* nombres, direcciones ni copias de tu base de datos.

## Lo que conviene saber

- Las notificaciones con la app cerrada necesitan desplegar la función de Supabase. En iPhone y iPad, además, hay que instalar antes la app en la pantalla de inicio. El envío está probado de forma automática, pero no en un catálogo de móviles reales: pruébalo en los vuestros con el botón «Enviar notificación de prueba».
- Una web no puede hacer sonar una alarma con el móvil bloqueado. Para las 23:50, añade también el recordatorio al calendario desde Ajustes.
- Cada despliegue está pensado para una sola fiesta.

## Colaborar

Las mejoras son bienvenidas: empieza por [CONTRIBUTING.md](CONTRIBUTING.md). Los cambios de cada versión están en [CHANGELOG.md](CHANGELOG.md).

## Licencia

El código y los gráficos propios tienen licencia [MIT](LICENSE). Las fotografías, los iconos y las tipografías de terceros conservan la suya: están en [ASSETS.md](ASSETS.md).
