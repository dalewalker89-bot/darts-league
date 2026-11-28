# Murrayfield Wanderers Darts League: front end

Static site (no build step) that replaces the `script.google.com` pages. The Google Sheet and Apps Script stay as the database and API. The grey "This application was created by a Google Apps Script user" banner only appears on pages served from script.google.com, so it disappears here.

| Page | Who | Opens at |
|---|---|---|
| `app.html` | players (installable app) | `/app.html` |
| `admin.html` | committee | `/admin.html` |
| `dashboard.html` | TV | `/dashboard.html` |
| `index.html` | picks app or TV by device, keeps old `?page=` links working | `/` |

## How it talks to the sheet

`js/gas-bridge.js` re-creates `google.script.run`, so the three pages are the same code as before. Each call becomes a JSON POST to the Apps Script web app (`doPost` in `Code.js`, with an allow-list of functions). The address lives in `config.js`, one line.

## Test setup (does not touch live)

1. In Google Sheets: File > Make a copy of "Darts League (LIVE)". The script comes with it.
2. In the copy: Extensions > Apps Script. Replace its code with the current `Code.js` (must include `doPost`), then Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone. Copy the `/exec` URL.
3. Put that URL in `config.js` as `apiUrl`.
4. Serve this folder over HTTPS (GitHub Pages, below) and open it on a phone.

## Publish on GitHub Pages

```
git init
git add .
git commit -m "Darts league front end"
git branch -M main
git remote add origin https://github.com/dalewalker89-bot/darts-league.git
git push -u origin main
```

Then on GitHub: Settings > Pages > Deploy from a branch > `main` / root. Site: `https://dalewalker89-bot.github.io/darts-league/`.

## Go live

1. `clasp push` the backend, then Deploy > Manage deployments > edit > New version (keeps the same `/exec` URL).
2. Change `apiUrl` in `config.js` to the live `/exec` URL.
3. Bump `VERSION` in `sw.js` (for example `darts-v2`), commit, push.
4. Players open the new link and use Add to Home Screen once. Sign-ins are stored per web address, so each player logs in once on the new site.

## Updating later

Edit, bump `VERSION` in `sw.js`, push. Phones show the new version on the next open after the first one. The TV dashboard reloads itself.

## Security note

The repo is public (free GitHub Pages). It contains only page code and the web app address, no PINs or sheet data. PINs are checked on the server.
