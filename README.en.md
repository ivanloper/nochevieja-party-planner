<p align="center">
  <img src="docs/assets/hero.webp" alt="Golden clock about to strike twelve among snowy fir trees, baubles and fireworks. Title: Nochevieja, Shared Party Planner" width="100%">
</p>

<h1 align="center">Nochevieja — Shared Party Planner</h1>

<p align="center">
  <strong>The last night of the year deserves a good plan.</strong><br>
  An app for organizing New Year's Eve with friends: who's coming, what to buy, who's bringing it and how long until midnight.
</p>

<p align="center">
  <a href="https://ivanloper.github.io/nochevieja-party-planner/"><img src="docs/assets/demo-button.svg" alt="Open the live demo" width="360"></a><br>
  <a href="https://ivanloper.github.io/nochevieja-party-planner/">ivanloper.github.io/nochevieja-party-planner</a><br>
  <sub>made-up data, nothing to install; whatever you touch stays in your browser (the app is in Spanish)</sub>
</p>

<p align="center">
  <a href="https://github.com/ivanloper/nochevieja-party-planner/actions/workflows/ci.yml"><img src="https://github.com/ivanloper/nochevieja-party-planner/actions/workflows/ci.yml/badge.svg" alt="Automated checks status"></a>
</p>

<p align="center">
  <a href="README.md">Español</a> · <strong>English</strong> &nbsp;|&nbsp;
  <a href="#installation">Install</a> · <a href="docs/quick-start-en.md">Quick start</a> · <a href="docs/arquitectura.md">Architecture (Spanish)</a> · <a href="#customization">Customize</a>
</p>

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/inicio.webp" alt="Mobile home screen with the countdown and the 3D clock"></td>
    <td width="33%"><img src="docs/screenshots/lista.webp" alt="Shopping list with ticked products"></td>
    <td width="33%"><img src="docs/screenshots/reloj.webp" alt="Full-screen midnight clock with fireworks and a Happy 2027 message"></td>
  </tr>
</table>

## What it solves

Planning a New Year's Eve dinner in the group chat always ends the same way: three people buy ice, nobody buys the grapes, and at seven in the evening someone asks who was bringing the speaker.

Here everyone joins with a link, says what they want and what they're bringing, and the app adds it up, shares it out and keeps people posted. It opens in the browser, installs like a regular app and **keeps working without a signal**.

You make it yours with a fork: your data lives in your own database and there is no central server.

> *Nochevieja* is Spanish for New Year's Eve. The tradition there is to eat twelve grapes, one with each stroke of midnight, so expect a lot of grapes.

## What it does

<table>
<tr>
<td width="96"><img src="docs/assets/icon-clock.webp" width="72" alt=""></td>
<td><b>3D countdown.</b> A clock showing your party's local time, snow, and fireworks at twelve. Plus a button to rehearse midnight.</td>
</tr>
<tr>
<td width="96"><img src="docs/assets/icon-bauble.webp" width="72" alt=""></td>
<td><b>Shared shopping.</b> Eight starter lists, a group catalogue with "I want it" or "Pass", totals broken down per person, and claims: once someone is buying it, nobody buys it twice.</td>
</tr>
<tr>
<td width="96"><img src="docs/assets/icon-star.webp" width="72" alt=""></td>
<td><b>A place for each person.</b> What they want, what they're bringing and what they still have to do. Everyone edits their own entries, and the database enforces it.</td>
</tr>
<tr>
<td width="96"><img src="docs/assets/icon-fir.webp" width="72" alt=""></td>
<td><b>The whole night.</b> Recipes and a menu based on what you've bought, outfit ideas, music, dice games, photos with hats and antlers, polls and a schedule.</td>
</tr>
</table>

Also:

- **Easy to join**: link, nickname and password. No email or phone number. Single-use invitations with a QR code are available too.
- **Real time**: what one person adds shows up on everyone else's phone.
- **Offline**: everything is saved on the phone first and sent when the network is back.
- **Alerts**: a bell with what's going on in the group and, if you [enable them](docs/quick-start-en.md#6-turn-on-notifications-optional), notifications while the app is closed.
- **Receipt reader**: reads a photo of the receipt on the phone itself, without uploading it anywhere.
- **Export** the list to PDF, text or WhatsApp.

The interface and the code comments are in Spanish; tables, functions and variables use English names. There is no interface translation yet: it would make a great first contribution.

## Screenshots

These are real screens of the app with made-up data. Regenerate them with `npm run screenshots`.

![Home screen on a computer](docs/screenshots/escritorio-inicio.webp)

<table>
  <tr>
    <td width="33%"><img src="docs/screenshots/bienvenida.webp" alt="Welcome screen"><br><sub><b>Welcome</b></sub></td>
    <td width="33%"><img src="docs/screenshots/unirse.webp" alt="Accepting an invitation by choosing a nickname and password"><br><sub><b>Accepting an invitation</b></sub></td>
    <td width="33%"><img src="docs/screenshots/participantes.webp" alt="Summary of participants and what each one contributes"><br><sub><b>Participants</b></sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/avisos.webp" alt="Group notification centre"><br><sub><b>Group alerts</b></sub></td>
    <td><img src="docs/screenshots/ideas.webp" alt="Dinner recipes"><br><sub><b>Dinner ideas</b></sub></td>
    <td><img src="docs/screenshots/juegos.webp" alt="Games with 3D dice"><br><sub><b>Games and dares</b></sub></td>
  </tr>
</table>

## The midnight clock

<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/hero.webp">
    <img src="docs/assets/hero.gif" alt="The clock sways while snow falls and fireworks go off" width="720">
  </picture>
</p>

The scene is geometry computed in code with [three.js](https://threejs.org): no downloaded models or textures. The same scene you see in the app produces the cover, the icons and the still images (`npm run render`).

It is built to stay out of the way:

- A still image shows first; the 3D scene is downloaded once the clock is on screen and the page has loaded.
- It stops when off screen or when the app is in the background, and never exceeds 30 frames per second.
- With `prefers-reduced-motion`, the calm mode in Settings, data saver, or a phone that can't keep up, the still image stays.

## How it works

1. **You create the plan** the first time you open your app.
2. **You share the link** or send QR invitations.
3. **Each person signs up** with a nickname and a password.
4. **Everyone adds** what they want, what they're bringing and what needs doing.
5. **Shopping is shared out**: "I'll buy it" and, later, "Bought".
6. **Alerts** tell you who joined, what was added and what's on you.
7. **At twelve**, clock, grapes and fireworks.

## Installation

You need [Node.js 22](https://nodejs.org) or later and [Docker](https://www.docker.com/products/docker-desktop/) running. That's enough to try everything on your computer without creating any account.

```bash
git clone https://github.com/ivanloper/nochevieja-party-planner.git
cd nochevieja-party-planner
npm install
npm run db:start     # local database; the first run downloads the Docker images
npm run env:local    # writes .env.local with that local database's details
npm run dev          # http://localhost:3027
```

Open `http://localhost:3027`, press **"Soy quien organiza: crear el plan"** (I'm the organizer: create the plan) and you're in. To stop the database: `npm run db:stop`.

### Environment variables

| Variable | What it is |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project's address |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Its public (publishable) key |

That's all. Both travel to the browser by design. The app never uses Supabase's secret key: don't put it in any `.env` file.

### Publish your own

A summary of the [quick start guide](docs/quick-start-en.md), which goes step by step:

1. Create a [Supabase](https://supabase.com) project and turn on **Allow anonymous sign-ins**.
2. Push the database: `npx supabase login`, `npx supabase link --project-ref YOUR-REF` and `npx supabase db push`.
3. Copy `.env.example` to `.env.local` and fill in your address and public key.
4. `npm run build` leaves the site in `out/`: static files that work on Vercel, Netlify, Cloudflare Pages or your own server with the [nginx example](deploy/).
5. Get in before anyone else: whoever creates the plan is its organizer.
6. Optional: `npx supabase functions deploy aviso-medianoche` for notifications.

### Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Development on port 3027 |
| `npm run build` | Production version in `out/`, with its service worker |
| `npm run preview` | Serves `out/` with the real security headers |
| `npm run lint` · `npm run format:check` · `npm run typecheck` | Code quality |
| `npm test` | Logic tests |
| `npm run test:db` | Database permissions and rules (local Supabase running) |
| `npm run build:test && npm run test:e2e` | Browser tests with several people at once |
| `npm run screenshots` · `npm run render` | Regenerate the screenshots and the 3D graphics |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Next.js + React] --> DB[(IndexedDB)]
    DB <--> SYNC[Sync queue]
    SW[Service worker] -.-> UI
  end
  SYNC <-->|HTTPS + realtime| API[Supabase]
  API --> PG[(PostgreSQL + RLS)]
  PG -->|pg_cron| FN[Alerts function]
  FN -->|Web Push| SW
```

The site is a static Next.js export: there is no server of its own. Data is written to the phone first and a queue syncs it with PostgreSQL, where RLS policies decide who can see and change what. The full explanation, in Spanish, is in [docs/arquitectura.md](docs/arquitectura.md).

## Customization

Nearly everything is in a single file, [`src/party.config.ts`](src/party.config.ts):

```ts
const year = 2027

export const PARTY: PartyConfig = {
  year,                              // countdown, texts and lists adapt to it
  name: `Nochevieja ${year}`,
  shortName: `Fiesta ${year}`,       // under the phone icon
  tagline: 'Todo preparado. Nada olvidado. Una noche para disfrutar.',
  timeZone: 'Europe/Madrid',
  maxGuests: 20,                     // up to 60
  emergencyNumber: '112',
  // lodging, shops and clinics: optional
}
```

| I want to change… | Where |
|---|---|
| Year, name, time zone, seats | `src/party.config.ts` |
| Colours and typefaces | `src/app/globals.css` (`@theme` block) and `src/app/layout.tsx` |
| Starter lists, recipes, outfits, games and music | `src/content/` |
| The clock and its scene | `src/components/midnight/`, then `npm run render` |
| Navigation bar sections | `NAV` in `src/components/app.tsx` |

The palette: midnight navy `#10152D`, emerald `#087C59`, Christmas red `#B5283D`, champagne gold `#D9B66F`, warm ivory `#FFF8EC` and deep night `#080D1C`.

## Security and privacy

- Every table has RLS policies, and there are tests that try to get around them.
- Passwords and invitation codes are stored bcrypt-hashed or as digests, never in clear text.
- The site ships with a strict content policy and asks search engines not to index it.
- No analytics, ads or third-party services beyond your own Supabase.

Read [SECURITY.md](SECURITY.md) before sharing your instance. And remember: **a guest list is personal data**; don't push names, addresses or database backups to your fork.

## Good to know

- Notifications while the app is closed require deploying the Supabase function. On iPhone and iPad the app must also be installed to the home screen first. Sending is covered by automated tests, but not on a range of real phones: try yours with the "Enviar notificación de prueba" (send test notification) button.
- A website can't sound an alarm on a locked phone. For 23:50, also add the calendar reminder from Settings.
- Each deployment is meant for a single party.

## Contributing

Improvements are welcome: start with [CONTRIBUTING.md](CONTRIBUTING.md). Changes in each version are in [CHANGELOG.md](CHANGELOG.md).

## Licence

The code and original graphics are under the [MIT](LICENSE) licence. Third-party photographs, icons and typefaces keep their own: see [ASSETS.md](ASSETS.md).
