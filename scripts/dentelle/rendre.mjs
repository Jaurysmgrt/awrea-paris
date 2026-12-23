/**
 * Dessine les trois pans de l'enveloppe en dentelle dans un navigateur, en PNG :
 *   node scripts/dentelle/rendre.mjs <dossier> && python3 scripts/dentelle/tissu.py <dossier>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";

const dossier = process.argv[2];
if (!dossier) throw new Error("Indiquer le dossier de travail.");
const dessin = readFileSync(new URL("./dentelle.js", import.meta.url), "utf8");
const navigateur = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
await Promise.all(
  ["dos", "rabat", "devant"].map(async (pan) => {
    const page = await navigateur.newPage();
    await page.setContent("<body></body>");
    await page.addScriptTag({ content: dessin });
    const url = await page.evaluate(`${pan}().toDataURL("image/png")`);
    writeFileSync(join(dossier, `brut-${pan}.png`), Buffer.from(url.split(",")[1], "base64"));
  }),
);
await navigateur.close();
