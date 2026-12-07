# Zed Rush

The Zambian party word-guessing game. Teams race to describe as many words as possible in 30 seconds — without using the forbidden words on the card.

Built as a Progressive Web App (PWA) installable on Android and iOS, with full offline support. Everything runs on the device: there is no backend, no account, and nothing is sent to a server.

## How to Play

1. Split into two or more teams
2. One player describes the main word — teammates guess
3. You cannot say the word, rhyme it, spell it, or use "sounds like" clues
4. Each correct guess earns one point; skipping a card costs one point
5. Most points after all rounds wins

## Features

- **30-second rounds** with urgent countdown animation
- **2–5 teams** with custom team names and player lists
- **Configurable rounds** (1, 5, 10, 15, or 20)
- **256 Zambia-relatable cards** — people, places, culture, food, and more
- **Dark / light / system theme** toggle (available on the menu screen)
- **Confetti celebration** when the game ends, with ties handled
- **Resume** a game after a refresh or closing the app
- **Offline support** — works without internet once installed
- **Installable PWA** — add to home screen on Android and iOS

## Tech Stack

- React 19 + TypeScript + Vite
- Tailwind CSS v4
- canvas-confetti
- next-themes
- Custom Service Worker (PWA)

## Development

```bash
# Install dependencies
pnpm install

# Start development server
pnpm dev

# Build for production
pnpm build
```

## Editing the cards

The master copy of the deck is the spreadsheet `cards/Zed-Rush-Cards.xlsx`. Its *Read me* sheet has the buzz word rules.

1. Edit cards in the **Cards** sheet: the word to guess and 4 or 5 buzz words. To take a card out, set its Status to *Removed*.
2. Run `pnpm cards`. It rebuilds `src/utils/cards.ts` from the sheet and lists problems: errors that must be fixed, and warnings about weak buzz words.
3. Commit both the spreadsheet and `src/utils/cards.ts`.

`pnpm build` refuses to build if the sheet has errors or `cards.ts` doesn't match the sheet, so don't edit `cards.ts` by hand.

## Project Structure

```
/
├── cards/
│   └── Zed-Rush-Cards.xlsx         # Master card deck (edit this)
├── scripts/
│   └── build-cards.mjs             # Turns the spreadsheet into src/utils/cards.ts
├── public/
│   ├── zed-rush-logo.png           # App logo
│   ├── manifest.json               # PWA manifest
│   ├── sw.js                       # Service worker
│   └── .well-known/
│       └── assetlinks.json         # Android TWA verification
├── src/
│   ├── components/
│   │   └── ThemeToggle.tsx         # Dark/light/system theme switcher
│   ├── pages/
│   │   ├── Index.tsx               # Main game (all screens)
│   │   └── Rules.tsx               # Full rules page
│   └── utils/
│       └── cards.ts                # Card deck, generated from the spreadsheet
└── index.html
```

## Android / Google Play

This app is packaged as a Trusted Web Activity (TWA) for Google Play using [PWABuilder](https://pwabuilder.com).

- Package name: `app.vercel.zed_rush_app.twa` (from `assetlinks.json`)
- After uploading to Play Console, update `public/.well-known/assetlinks.json` with the SHA-256 fingerprint from **Setup → App integrity**.

## Deployment

### Cloudflare Pages (unlimited free traffic for static sites)

Connect the GitHub repository in Cloudflare (**Workers & Pages → Create → Pages → Connect to Git**) with these settings:

| Setting | Value |
|---|---|
| Production branch | `main` |
| Framework preset | None |
| Build command | `npx pnpm@10.33.0 install --frozen-lockfile && npx pnpm@10.33.0 build` |
| Build output directory | `dist` |
| Environment variables | `SKIP_DEPENDENCY_INSTALL` = `1`, `NODE_VERSION` = `22` |

`public/_headers` sets the caching rules. Pages serves `index.html` for routes like `/rules` automatically, because the build has no `404.html`. Every push to `main` redeploys.

### Render

Also hosted on [Render](https://render.com) as a free static site, configured by `render.yaml`.

1. Push this repository to GitHub.
2. In Render, choose **New → Blueprint** and select the repository. Render reads `render.yaml` and builds with `pnpm build`.
3. Every push to `main` redeploys automatically.

The app is served at `https://zed-rush.onrender.com` (or similar, depending on the name Render assigns). Free static sites on Render do not sleep.
