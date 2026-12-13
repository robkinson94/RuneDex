# RuneDex

**Discover more. Train smarter. Progress further.**

RuneDex is a mobile-first second-screen companion for Old School RuneScape: a living encyclopaedia of your character that helps you discover content, understand your account and plan progression. It never automates gameplay.

> RuneDex is an independent fan project. It is not affiliated with, endorsed by or sponsored by Jagex Ltd, RuneLite or the Old School RuneScape Wiki. Old School RuneScape is a trademark of Jagex Ltd.

## Prerequisites

- Node.js 22.12 or later (see `.nvmrc`) and npm 11
- Java 21 or later for the Firebase emulators (firebase-tools recommends Java 25; see `docs/STATUS.md`)
- Xcode / Android Studio, or a development build on a device, to run the app

## Setup

```sh
npm install
cp .env.example .env.local   # fill in placeholders; never commit real values
```

## Commands

| Task                  | Command                                       |
| --------------------- | --------------------------------------------- |
| Install               | `npm install`                                 |
| Lint                  | `npm run lint`                                |
| Format                | `npm run format` / `npm run format:check`     |
| Typecheck             | `npm run typecheck`                           |
| Unit tests            | `npm test`                                    |
| Emulator tests        | `npm run test:emulators`                      |
| Start emulators       | `npm run emulators`                           |
| Mobile dev server     | `npm run mobile`                              |
| Expo dependency check | `npx expo install --check` (in `apps/mobile`) |

Emulators run against the local-only project ID `demo-runedex`, so they never touch a real Firebase project.

## Repository layout

```text
apps/mobile/             Expo Router app (routes in app/, feature code in src/)
functions/               Firebase Functions v2 (europe-west2), bundled with esbuild
packages/contracts/      Zod schemas, shared types, protocol versions
packages/domain/         Pure XP, gear, unlock and valuation calculations (no I/O)
packages/providers/      Server-side adapters: Hiscores, Wiki, GE prices, Wise Old Man
integrations/runelite/   RuneLite plugin (local spike first, then sync plugin)
firebase/                Rules, indexes, rules tests, synthetic fixtures
docs/                    SPEC, STATUS, ADRs, policy review
```

See `docs/SPEC.md` for the specification and `docs/STATUS.md` for current progress.
