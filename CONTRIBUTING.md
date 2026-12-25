# Cómo colaborar · Contributing

*English below.*

Gracias por querer mejorar el proyecto. Puedes abrir incidencias y *pull requests* en español o en inglés.

## Preparar el entorno

Sigue la [instalación del README](README.md#instalación): Node.js 22 o superior, Docker y tres comandos.

## Antes de abrir un *pull request*

```bash
npm run lint
npm run format        # o format:check para solo comprobar
npm run typecheck
npm test
```

Si tocas la base de datos o los permisos, con el Supabase local en marcha:

```bash
npm run env:test
npm run test:db
```

Si tocas pantallas o la sincronización:

```bash
npm run build:test
npm run test:e2e
```

Las pruebas de base de datos y las de navegador comparten el mismo Supabase local: ejecútalas de una en una.

## Criterios

- **Un cambio, un *pull request*.** Explica qué problema resuelve; si se ve, añade una captura con datos inventados.
- **Los permisos viven en la base de datos.** Una regla que solo está en la interfaz no protege nada: añade la política o la función SQL y una prueba que intente saltársela.
- **Migraciones nuevas**, nunca cambios en las que ya existen: hay instalaciones que ya las han aplicado.
- **Sin conexión primero.** Lo que se escribe pasa por la cola de `src/lib/sync.ts`.
- **Accesible.** Las pantallas nuevas se añaden a `tests/e2e/accesible.spec.ts`. Las animaciones respetan `prefers-reduced-motion`.
- **Ni un dato real.** Nada de nombres, teléfonos, direcciones, claves o capturas de una fiesta de verdad.
- **Recursos con licencia clara**, anotados en [ASSETS.md](ASSETS.md).

---

Thanks for wanting to improve the project. Issues and pull requests are welcome in Spanish or English.

**Setup:** follow the [README installation](README.en.md#installation): Node.js 22 or later, Docker and three commands.

**Before opening a pull request** run `npm run lint`, `npm run format`, `npm run typecheck` and `npm test`. If you touched the database or permissions, also `npm run env:test && npm run test:db`; if you touched screens or sync, `npm run build:test && npm run test:e2e`. Database and browser tests share the same local Supabase, so run them one at a time.

**Guidelines**

- One change per pull request. Explain the problem it solves and, if it's visible, add a screenshot with made-up data.
- Permissions live in the database: add the policy or SQL function, plus a test that tries to get around it.
- Add new migrations; never edit existing ones.
- Offline first: writes go through the queue in `src/lib/sync.ts`.
- Accessible: add new screens to `tests/e2e/accesible.spec.ts`; animations respect `prefers-reduced-motion`.
- No real data: no names, phone numbers, addresses, keys or screenshots from an actual party.
- Assets need a clear licence, recorded in [ASSETS.md](ASSETS.md).
