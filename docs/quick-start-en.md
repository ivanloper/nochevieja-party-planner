# Quick start

*[Versión en español](guia-rapida.md)*

From zero to a published app with your friends inside. You don't need to be a developer: copying and pasting the commands is enough. The services used have a free plan.

The app's interface is in Spanish, so buttons appear here in Spanish with their translation.

**Contents**

1. [Try it on your computer](#1-try-it-on-your-computer)
2. [Set your name and year](#2-set-your-name-and-year)
3. [Create your database](#3-create-your-database)
4. [Connect the app](#4-connect-the-app)
5. [Publish it](#5-publish-it)
6. [Turn on notifications (optional)](#6-turn-on-notifications-optional)
7. [Invite your friends](#7-invite-your-friends)
8. [Using it](#8-using-it)
9. [The night itself](#9-the-night-itself)
10. [Troubleshooting](#10-troubleshooting)

## 1. Try it on your computer

Install first:

- [Node.js](https://nodejs.org) 22 or later.
- [Docker Desktop](https://www.docker.com/products/docker-desktop/), and leave it open. It runs the database on your computer.
- [Git](https://git-scm.com/downloads).

Open a terminal and run, line by line:

```bash
git clone https://github.com/ivanloper/nochevieja-party-planner.git
cd nochevieja-party-planner
npm install
npm run db:start
npm run env:local
npm run dev
```

`npm run db:start` takes a few minutes the first time because it downloads the database. When everything is ready, open <http://localhost:3027>.

<img src="screenshots/bienvenida.webp" width="260" alt="Welcome screen">

Press **"Soy quien organiza: crear el plan"** (I'm the organizer: create the plan), type a nickname and you'll have eight lists ready to go.

To finish, press `Ctrl + C` in the terminal and run `npm run db:stop`. Your test data is kept.

## 2. Set your name and year

If you're going to publish it, fork it on GitHub first (**Fork** button) and work on your copy.

Open `src/party.config.ts`. It's commented in both languages and it's the only file you need to touch:

- `year`: the year that begins at midnight.
- `name`, `shortName` and `tagline`: the name, the one under the icon and the opening line.
- `timeZone`: the party's, for example `America/Mexico_City`. The countdown is the same for everyone.
- `maxGuests`: seats, including yours. Between 1 and 60.
- `emergencyNumber`, `shops`, `clinics` and `stay`: optional local help.

> If your repository is public, don't write the lodging's address or phone number there: add them later in the app, under **Mapa → Alojamiento** (Map → Lodging).

For colours, edit the `@theme` block in `src/app/globals.css`.

## 3. Create your database

1. Go to [supabase.com](https://supabase.com), create an account and a new project. Choose a nearby region and keep the database password in your password manager.
2. Under **Authentication → Sign In / Providers**, turn on **Allow anonymous sign-ins** and save. Nobody can get in without it. The app identifies each phone with an anonymous session and puts its own username and password on top, which is why it doesn't ask for an email.
3. Copy the project reference: the `abcdefgh` part of `https://supabase.com/dashboard/project/abcdefgh`.
4. In the terminal, inside the project folder:

```bash
npx supabase login
npx supabase link --project-ref YOUR-REFERENCE
npx supabase db push
```

The last command creates the tables, permissions and scheduled jobs.

## 4. Connect the app

In Supabase, open **Project Settings → API Keys** and copy the project URL and the **publishable** key.

Copy `.env.example` as `.env.local` (if it already exists from testing, replace its contents) and fill it in:

```ini
NEXT_PUBLIC_SUPABASE_URL=https://your-reference.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

`.env.local` is never pushed to GitHub. **Don't copy the `secret` or `service_role` key**: the app doesn't use them.

Check that it builds and see it as it will be published:

```bash
npm run build
npm run preview
```

## 5. Publish it

Any static hosting with HTTPS works. Without HTTPS it can't be installed on phones.

**Vercel** (the easiest). At [vercel.com](https://vercel.com), *Add New → Project*, choose your fork, add the two variables from step 4 under *Environment Variables* and press *Deploy*. The `vercel.json` file already covers the rest.

**Netlify or Cloudflare Pages.** Build command `npm run build`, folder `out`, plus the two variables. Security headers come from `public/_headers`.

**Your own server**, with Docker:

```bash
npm run build
node deploy/headers.mjs
docker compose -f deploy/compose.yaml up -d
```

It listens on port 8080; put your HTTPS proxy in front.

> The variables are embedded at build time. If you change them, build and publish again.

**Get in first** and create the plan. Whoever creates it is the organizer, and there can only be one.

## 6. Turn on notifications (optional)

The in-app alerts bell works out of the box. For alerts to arrive while the app is closed, deploy the function:

```bash
npx supabase functions deploy aviso-medianoche
```

There are no keys to copy: the function generates its own the first time and stores them in your database.

Then, **on each phone**: Ajustes → Notificaciones → **Activar notificaciones** (turn on notifications), and **Enviar notificación de prueba** (send test notification).

- **iPhone and iPad**: first add the app to the home screen from Safari and open it from there.
- **Android**: if they don't arrive, check that battery saving isn't holding the browser back.

## 7. Invite your friends

Under **Ajustes → Organizar e invitar** (Settings → Organize and invite) there are two ways:

- **One link for everyone.** Each person signs up with a nickname and password until the seats are full. Once everyone is in, turn off "Admitir nuevas inscripciones" (accept new sign-ups).
- **One invitation per person**, with a single-use code and QR. Handy for reserving a seat.

<img src="screenshots/unirse.webp" width="260" alt="Accepting an invitation"> <img src="screenshots/participantes.webp" width="260" alt="Plan participants">

To get in from another phone: **"Ya me apunté: entrar"** (I've already signed up: log in), with username and password. If someone forgets theirs, revoke their access from the pencil next to their name and send a new invitation: they keep everything they had.

## 8. Using it

The **+** button is on almost every screen:

| Option | When |
|---|---|
| **Quiero / necesito** (I want / need) | Something you'd like there to be. If someone already asked for it, it adds up |
| **Yo lo llevo** (I'll bring it) | Something you contribute. You can say whether it's shared |
| **Compra en común** (Shared purchase) | Something several people pay for |
| **Añadir una tarea** (Add a task) | Anything that isn't a product: picking up the keys, setting the table |

<img src="screenshots/lista.webp" width="260" alt="Shopping list"> <img src="screenshots/mi-actividad.webp" width="260" alt="My activity"> <img src="screenshots/avisos.webp" width="260" alt="Group alerts">

For the shopping, open **Mis listas → Compra común**. **"Me encargo de comprarlo"** (I'll buy it) avoids duplicates and **"He comprado"** (Bought) records how much and at what price. What's left can be exported to PDF, text or WhatsApp.

**Ideas** has recipes, outfits and music, and **Menú con lo comprado** suggests dinner from what you already have. **Inicio** (Home) has the games, photos, polls and schedule.

It works the same without a signal: changes stay as "Pendiente de sincronizar" (waiting to sync) and send themselves. The full manual, in Spanish, is inside the app.

## 9. The night itself

- Open the **full-screen clock** from the countdown on the home screen. "Ensayar las campanadas" (rehearse midnight) shows you what it'll be like.
- Under **Ajustes → Aviso de medianoche**, turn it on: with the app open, a bell rings at 23:50.
- On a locked phone a website can't ring like an alarm. Add the calendar reminder from that same screen too.
- Anyone who prefers less movement can turn on calm mode in Settings.

## 10. Troubleshooting

| What happens | What to check |
|---|---|
| `npm run db:start` fails | Docker Desktop must be open |
| "No está conectada a ningún servidor" (not connected to any server) | The two variables in `.env.local`. Then build again |
| `npm run preview` can't reach the local database | That's intended: the publishable version only talks to `*.supabase.co`. Use `npm run dev` locally |
| Nobody can get in | **Allow anonymous sign-ins** in Supabase |
| "Demasiados intentos seguidos" (too many attempts) when signing up together | Supabase limits sign-ups per connection. Have part of the group use mobile data, or wait a while |
| "Crear el plan" doesn't show up | There's one already. Log in with your username or start with a new Supabase project |
| The site loads but shows no data, and you use a custom Supabase domain | Add it to `connect-src` in `public/_headers` and `vercel.json` |
| It stopped responding after weeks without use | Supabase pauses inactive free projects. Resume it from its dashboard |
| Notifications don't arrive | Go over [step 6](#6-turn-on-notifications-optional) on that phone |

Still stuck? [Open an issue](https://github.com/ivanloper/nochevieja-party-planner/issues) without including keys or personal data.
