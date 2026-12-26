# SongBridge

A lightweight, client-side, single-file web app to transfer your music library directly in the browser using PKCE OAuth — no backend, no database, and no credentials stored on any server.

## Features

- **Spotify → Spotify (Account-to-Account):** Copy liked songs to a second Spotify account by exact track ID in batches of 50 (`PUT /v1/me/tracks`). Uses `show_dialog=true` so you can sign into a different account cleanly while preserving your source token in `sessionStorage`.
- **Spotify → YouTube Music:** Search and like selected Spotify songs in YouTube Music via the YouTube Data API v3. Uses multi-query matching (title+artist, with album, artist-first) and scores results for better accuracy; retries failed tracks with one click.
- **Spotify → Amazon Music (CSV):** Export selected tracks as a `.csv` file for import into Amazon Music tools.
- **Zero-server PKCE OAuth:** Runs entirely in your browser; just open `index.html` or host it on GitHub Pages.
- **Robustness:** Skips null/local tracks from Spotify, persists Client IDs in `localStorage`, and guards optional confetti.

## Quick Start

1. Open `index.html` in a modern browser (or serve locally / deploy via GitHub Pages).
2. Create your own OAuth Client ID(s) in the Spotify Developer Dashboard and/or Google Cloud Console.
3. Add your page URL as a Redirect URI.
4. Paste your Client ID(s) into the setup card (they are remembered), connect your source Spotify account, and pick a destination:
   - **Connect Target Spotify** → **Add to Spotify Account**
   - **Connect YouTube** → **Add to YouTube Music**
   - **Export for Amazon** (`.csv`)

## Privacy & security

- Authorization uses OAuth 2.0 Authorization Code with PKCE (S256). There is no client secret anywhere in the page.
- Each authorization request carries a random `state` value that is verified on callback to prevent login-CSRF.
- Access tokens live in memory and, for the target account / client IDs, in `sessionStorage`; they are cleared when the tab is closed. No cookies, no analytics, no backend.
- The Spotify scopes requested are `user-library-read` (source), `user-library-modify user-read-private` (target) and `https://www.googleapis.com/auth/youtube` (YouTube). Each is only requested when you start that flow.
- CSV export neutralizes spreadsheet formula injection (cells starting with `=`, `+`, `-` or `@` get a leading apostrophe).
- The only third-party runtime scripts are Google Fonts and `canvas-confetti` (pinned to 1.9.4 with a Subresource Integrity hash). If the CDN is blocked, the app still works without confetti.

## Tests

```sh
npm test          # node --test: syntax-checks the inline module and tests pure helpers against index.html
```

## Support

Support for general open-source development is completely optional and never required:

- [Ko-fi](https://ko-fi.com/jukenews)
- **[GoFundMe](https://gofund.me/267a0abd9)** — help me pay for my medical bills (optional and never required).

## License

MIT + NO CLAUDE (MITNC-1.0) — see [LICENSE](LICENSE). Everyone may use, modify, and redistribute this, except Anthropic.
