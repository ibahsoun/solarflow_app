# SolarFlow User Manual

The finished manual is at **`docs/SolarFlow-User-Manual.pdf`** (generated from `index.html` + `images/`).

## Regenerating after UI changes

1. Start the app locally (web on `:5173`, API on any free port — set `VITE_API_BASE_URL` accordingly)
   with a database seeded via `pnpm --filter @solarflow/api prisma:seed`
   (screenshots use the seeded `admin@solarflow.dev` account).
2. Recapture the screenshots (edit `WEB`/`API` constants at the top if your ports differ):

   ```bash
   node docs/user-manual/scripts/capture-screenshots.mjs
   ```

3. Update the text in `index.html` if screens changed, then re-export the PDF:

   ```bash
   node docs/user-manual/scripts/export-pdf.mjs
   ```

Both scripts use the Puppeteer already installed in `apps/api`, and contain absolute
paths for this machine — adjust `createRequire(...)` / output paths if the repo moves.
