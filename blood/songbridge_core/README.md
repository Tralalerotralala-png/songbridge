# SongBridge in Blood (evaluation + rewrite)

Blood v0.0.23 evaluation of which parts of SongBridge can reasonably be rewritten in Blood.

## Rewritten in Blood

The pure data layer of the app — the parts with no DOM and no browser OAuth:

| Component | Blood | Notes |
|---|---|---|
| `formatDuration` (ms → `m:ss`) | `format_duration` | identical output to the JS |
| `csvEsc` + CSV row/sheet assembly | `csv_escape`, `csv_row`, `build_csv` | RFC 4180 quoting + formula-injection guard |
| Batch slicing for `PUT /v1/me/tracks` (50 per request) | `chunk_ids` | 103 ids → 50/50/3 |
| Track-id validity (22 base-62 chars) | `is_track_id` | skips null/removed ids |
| Library duration total | `total_duration_ms` | |
| Offline JSON → CSV export CLI | `main` (entry `sb_core.main`) | reads a JSON array of track objects from a file or stdin, prints CSV, prints a batch summary on stderr |

```sh
blood check
blood lint
blood test --engine vm
blood build --release --emit ir -o ir-out   # release codegen (VM-free IR)
blood build --release                        # native sb_core.exe (run from a VS developer environment, see below)
```

`sb_core.exe tracks.json > tracks.csv` prints the CSV on stdout (or reads JSON from stdin).

## Not worth rewriting in Blood (stays in `index.html`)

- **DOM rendering, events, styling** — Blood has no browser target for this app's HTML/CSS; the single-file browser app must stay JavaScript.
- **PKCE OAuth flows** (`crypto.subtle.digest`, `sessionStorage`, redirects) — browser platform APIs, no benefit in moving.
- **Spotify / YouTube API calls** — thin `fetch` wrappers in the page; would require an HTTP client and a server/CLI boundary the app deliberately does not have.

## Verification (2026-12-25, node G, Blood v0.0.23)

- `blood check` → `ok: check`
- `blood lint` → `ok: 0 lint findings`
- `blood test --engine vm` → `9 passed, 0 failed` (the VM lane is used because native linking needs the MSVC CRT libraries)
- `blood build --release --emit ir -o ir-out` → `emit-ir: 36 shards`
- `blood build --release` (native exe) → `ok: built sb_core.main -> sb_core.exe` (253 KB), run on G's VS Build Tools 2026 (MSVC 14.51.36231 + Windows SDK 10.0.26100.0). Blood discovers MSVC from the Visual Studio developer environment: from a plain shell it fails to find `legacy_stdio_definitions.lib` / `msvcrt.lib` / `vcruntime.lib`; run `call "C:\Program Files (x86)\Microsoft Visual Studio\18\BuildTools\Common7\Tools\VsDevCmd.bat" -arch=x64` first (or use the x64 Native Tools Command Prompt), which sets `VCToolsInstallDir` / `WindowsSdkDir` / `WindowsSDKVersion`.
