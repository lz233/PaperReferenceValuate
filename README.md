# Paper Reference Evaluate (Electron + Next.js)

This project now runs as a desktop app using Electron, with Next.js as the renderer.

## Prerequisites

- Node.js 20+
- pnpm 9+

## Install

```bash
pnpm install
```

## Development

```bash
pnpm dev
```

`pnpm dev` will:

- start Next.js dev server at `http://localhost:3000`
- wait for the port to be ready
- launch Electron and load the app in a desktop window

## Production Mode (Local)

```bash
pnpm build
pnpm start
```

`pnpm start` runs `next start` and Electron together, so you can test desktop behavior against a production Next.js build.

## Scripts

- `pnpm dev`: run Next.js + Electron in development mode
- `pnpm build`: build Next.js
- `pnpm start`: run production Next.js server + Electron
- `pnpm dist`: build distributables for current platform
- `pnpm dist:mac`: build macOS `.dmg`
- `pnpm dist:win`: build Windows `NSIS` installer
- `pnpm lint`: run ESLint

## Build Installers

Use Electron Builder to generate installer packages:

```bash
pnpm dist:mac
pnpm dist:win
```

Output artifacts are written to the `release/` directory.

Notes:

- `dist:mac` must run on macOS to produce signed mac artifacts.
- `dist:win` can require additional tooling (for example Wine) when cross-building on macOS.
