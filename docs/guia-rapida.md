# Guía rápida

*[English version](quick-start-en.md)*

De cero a tener la aplicación publicada y a tus amigos dentro. No hace falta saber programar: basta con copiar y pegar los comandos. Los servicios que se usan tienen plan gratuito.

**Índice**

1. [Pruébala en tu ordenador](#1-pruébala-en-tu-ordenador)
2. [Ponle tu nombre y tu año](#2-ponle-tu-nombre-y-tu-año)
3. [Crea tu base de datos](#3-crea-tu-base-de-datos)
4. [Conecta la aplicación](#4-conecta-la-aplicación)
5. [Publícala](#5-publícala)
6. [Activa las notificaciones (opcional)](#6-activa-las-notificaciones-opcional)
7. [Invita a tus amigos](#7-invita-a-tus-amigos)
8. [Usarla](#8-usarla)
9. [La noche del 31](#9-la-noche-del-31)
10. [Si algo no va](#10-si-algo-no-va)

## 1. Pruébala en tu ordenador

Instala antes:

- [Node.js](https://nodejs.org) 22 o superior.
- [Docker Desktop](https://www.docker.com/products/docker-desktop/), y déjalo abierto. Sirve para tener la base de datos en tu ordenador.
- [Git](https://git-scm.com/downloads).

Abre una terminal y ejecuta, línea a línea:

```bash
git clone https://github.com/ivanloper/nochevieja-party-planner.git
cd nochevieja-party-planner
npm install
npm run db:start
npm run env:local
npm run dev
```

`npm run db:start` tarda unos minutos la primera vez, porque descarga la base de datos. Cuando termine todo, abre <http://localhost:3027>.

<img src="screenshots/bienvenida.webp" width="260" alt="Pantalla de bienvenida">

Pulsa **«Soy quien organiza: crear el plan»**, pon tu apodo y ya tienes ocho listas preparadas.

Para acabar, `Ctrl + C` en la terminal y `npm run db:stop`. Tus datos de prueba se conservan.

## 2. Ponle tu nombre y tu año

Si vas a publicarla, haz primero un *fork* en GitHub (botón **Fork**) y trabaja sobre tu copia.

Abre `src/party.config.ts`. Está comentado y es lo único que hay que tocar:

- `year`: el año que empieza con las campanadas.
- `name`, `shortName` y `tagline`: el nombre, el que sale bajo el icono y la frase de presentación.
- `timeZone`: la de la fiesta, por ejemplo `America/Mexico_City`. La cuenta atrás será la misma para todos.
- `maxGuests`: plazas, contándote a ti. Entre 1 y 60.
- `emergencyNumber`, `shops`, `clinics` y `stay`: ayuda local, opcional.

> Si tu repositorio es público, no escribas ahí la dirección ni el teléfono del alojamiento: añádelos después desde la app, en **Mapa → Alojamiento**.

Para los colores, edita el bloque `@theme` de `src/app/globals.css`.

## 3. Crea tu base de datos

1. Entra en [supabase.com](https://supabase.com), crea una cuenta y un proyecto nuevo. Elige una región cercana y guarda la contraseña de la base de datos en tu gestor de contraseñas.
2. En **Authentication → Sign In / Providers**, activa **Allow anonymous sign-ins** y guarda. Sin esto nadie puede entrar. La app identifica cada móvil con una sesión anónima y encima pone su propio usuario y contraseña, por eso no pide correo.
3. Copia el identificador del proyecto: es la parte `abcdefgh` de `https://supabase.com/dashboard/project/abcdefgh`.
4. En la terminal, dentro de la carpeta del proyecto:

```bash
npx supabase login
npx supabase link --project-ref TU-IDENTIFICADOR
npx supabase db push
```

El último comando crea las tablas, los permisos y las tareas programadas.

## 4. Conecta la aplicación

En Supabase, abre **Project Settings → API Keys** y copia la dirección del proyecto y la clave **publishable**.

Copia `.env.example` con el nombre `.env.local` (si ya existe de las pruebas, sustituye su contenido) y rellénalo:

```ini
NEXT_PUBLIC_SUPABASE_URL=https://tu-identificador.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=tu-clave-publishable
```

`.env.local` no se sube nunca a GitHub. **No copies la clave `secret` ni la `service_role`**: la aplicación no las usa.

Comprueba que compila y mírala como quedará publicada:

```bash
npm run build
npm run preview
```

## 5. Publícala

Cualquier alojamiento de archivos estáticos con HTTPS sirve. Sin HTTPS no se puede instalar en el móvil.

**Vercel** (el más sencillo). En [vercel.com](https://vercel.com), *Add New → Project*, elige tu *fork*, añade las dos variables del paso 4 en *Environment Variables* y pulsa *Deploy*. El archivo `vercel.json` ya lleva lo demás.

**Netlify o Cloudflare Pages.** Comando de compilación `npm run build`, carpeta `out`, y las dos variables. Las cabeceras de seguridad salen de `public/_headers`.

**Tu propio servidor**, con Docker:

```bash
npm run build
node deploy/headers.mjs
docker compose -f deploy/compose.yaml up -d
```

La sirve en el puerto 8080; pon delante tu proxy con HTTPS.

> Las variables se incrustan al compilar. Si las cambias, vuelve a compilar y a publicar.

**Entra tú primero** y crea el plan. Quien lo crea es quien organiza, y solo puede haber uno.

## 6. Activa las notificaciones (opcional)

La campana de avisos dentro de la app funciona sin hacer nada. Para que lleguen con la app cerrada, despliega la función:

```bash
npx supabase functions deploy aviso-medianoche
```

No hay claves que copiar: la función genera las suyas la primera vez y las guarda en tu base de datos.

Después, **en cada móvil**: Ajustes → Notificaciones → **Activar notificaciones**, y **Enviar notificación de prueba**.

- **iPhone y iPad**: hay que añadir antes la app a la pantalla de inicio desde Safari y abrirla desde ahí.
- **Android**: si no llegan, revisa que el ahorro de batería no esté frenando el navegador.

## 7. Invita a tus amigos

En **Ajustes → Organizar e invitar** tienes dos formas:

- **Un enlace para todos.** Cada persona se apunta con su apodo y una contraseña hasta llenar las plazas. Cuando estéis todos, apaga «Admitir nuevas inscripciones».
- **Una invitación por persona**, con código y QR de un solo uso. Va bien para reservar plaza.

<img src="screenshots/unirse.webp" width="260" alt="Aceptar una invitación"> <img src="screenshots/participantes.webp" width="260" alt="Participantes del plan">

Para entrar desde otro móvil: **«Ya me apunté: entrar»**, con usuario y contraseña. Si alguien la olvida, revoca su acceso desde el lápiz de su nombre y mándale una invitación nueva: conserva todo lo suyo.

## 8. Usarla

El botón **+** está en casi todas las pantallas:

| Opción | Cuándo |
|---|---|
| **Quiero / necesito** | Algo que quieres que haya. Si ya lo pidió otra persona, se suma |
| **Yo lo llevo** | Algo que aportas tú. Puedes decir si se comparte |
| **Compra en común** | Algo que se paga entre varios |
| **Añadir una tarea** | Lo que no es un producto: recoger las llaves, poner la mesa |

<img src="screenshots/lista.webp" width="260" alt="Lista de la compra"> <img src="screenshots/mi-actividad.webp" width="260" alt="Mi actividad"> <img src="screenshots/avisos.webp" width="260" alt="Avisos del grupo">

Para la compra, abre **Mis listas → Compra común**. **«Me encargo de comprarlo»** evita duplicados y **«He comprado»** apunta cuánto y a qué precio. La lista de lo que falta se exporta a PDF, texto o WhatsApp.

En **Ideas** hay recetas, looks y música, y **Menú con lo comprado** propone la cena con lo que ya tenéis. En **Inicio** están los juegos, las fotos, las votaciones y el horario.

Sin cobertura se sigue usando igual: los cambios quedan como «Pendiente de sincronizar» y se envían solos. El manual completo está dentro de la app.

## 9. La noche del 31

- Abre el **reloj a pantalla completa** desde la cuenta atrás de Inicio. «Ensayar las campanadas» enseña cómo será.
- En **Ajustes → Aviso de medianoche**, actívalo: con la app abierta suena una campana a las 23:50.
- Con el móvil bloqueado una web no puede sonar como una alarma. Añade también el recordatorio al calendario desde esa misma pantalla.
- Quien prefiera menos movimiento puede activar el modo calma en Ajustes.

## 10. Si algo no va

| Qué pasa | Qué mirar |
|---|---|
| `npm run db:start` falla | Docker Desktop tiene que estar abierto |
| «No está conectada a ningún servidor» | Las dos variables de `.env.local`. Después, vuelve a compilar |
| `npm run preview` no conecta con la base de datos local | Es a propósito: la versión publicable solo habla con `*.supabase.co`. En local usa `npm run dev` |
| Nadie puede entrar | **Allow anonymous sign-ins** en Supabase |
| «Demasiados intentos seguidos» al apuntaros a la vez | Supabase limita las altas por conexión. Que parte del grupo use los datos del móvil o espera un rato |
| No aparece «crear el plan» | Ya hay uno. Entra con tu usuario o empieza con un proyecto de Supabase nuevo |
| La web se ve pero no carga datos y usas un dominio propio en Supabase | Añádelo a `connect-src` en `public/_headers` y en `vercel.json` |
| Dejó de responder tras semanas sin uso | Supabase pausa los proyectos gratuitos inactivos. Reactívalo en su panel |
| No llegan notificaciones | Repasa el [paso 6](#6-activa-las-notificaciones-opcional) en ese móvil |

¿Sigue sin ir? [Abre una incidencia](https://github.com/ivanloper/nochevieja-party-planner/issues) sin incluir claves ni datos personales.
