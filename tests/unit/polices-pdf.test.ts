/**
 * Polices des PDF (factures, avoirs, bordereaux de retour), assets/pdf. L'outil qui n'y garde que les
 * lettres utiles (@pdf-lib/fontkit) écrit leurs adresses en nombres pairs : une police dont les
 * lettres commencent à des adresses impaires perd ses lettres, sans erreur. Du 07/12 au 22/12, le
 * titre et le numéro des factures étaient ainsi illisibles (« ctu 6 » pour « Facture F-2026-0004 »).
 * Remède pour une nouvelle police : la réenregistrer avec fontTools, `font["glyf"].padding = 4`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { POLICE_PDF } from "@/lib/pdf-polices";

const dossier = path.resolve(import.meta.dirname, "..", "..", "assets", "pdf");
const polices = readdirSync(dossier).filter((f) => f.endsWith(".ttf"));

/** adresses des lettres (table « loca ») d'une police TrueType */
function adresses(b: Buffer): number[] {
  const tables = new Map<string, { debut: number; taille: number }>();
  for (let i = 0; i < b.readUInt16BE(4); i++) {
    const p = 12 + 16 * i;
    tables.set(b.toString("latin1", p, p + 4), { debut: b.readUInt32BE(p + 8), taille: b.readUInt32BE(p + 12) });
  }
  const loca = tables.get("loca")!;
  const long = b.readInt16BE(tables.get("head")!.debut + 50) === 1;
  const pas = long ? 4 : 2;
  return Array.from({ length: loca.taille / pas }, (_, i) => (long ? b.readUInt32BE(loca.debut + i * 4) : 2 * b.readUInt16BE(loca.debut + i * 2)));
}

test("les polices des PDF gardent leurs lettres une fois réduites", async () => {
  assert.ok(polices.length >= 2);
  for (const f of polices) {
    const octets = readFileSync(path.join(dossier, f));
    assert.equal(adresses(octets).filter((x) => x % 2).length, 0, `${f} : adresses impaires, à réenregistrer`);
    // l'enregistrement d'un document qui s'en sert ne lève pas d'erreur
    const doc = await PDFDocument.create();
    doc.registerFontkit(fontkit);
    const police = await doc.embedFont(new Uint8Array(octets), { subset: true });
    doc.addPage().drawText("Facture F-2026-0123456789", { font: police, size: 24 });
    assert.ok((await doc.save()).length > 1000);
  }
});

/** 22/12, sur « AW-1041 » : « cette typo pour les chiffres elle est pas lisible et pas belle ». */
test("les chiffres des PDF sont droits : même hauteur que les capitales, aucun ne descend", () => {
  for (const f of polices) {
    const police = fontkit.create(readFileSync(path.join(dossier, f)));
    const hauteurs = police.layout("0123456789", POLICE_PDF.features).glyphs.map((g) => ({ bas: g.bbox.minY, haut: g.bbox.maxY }));
    assert.equal(hauteurs.length, 10);
    for (const [i, h] of hauteurs.entries()) {
      assert.ok(h.bas > -40, `${f} : le ${i} descend sous la ligne`);
      assert.ok(h.haut > 580, `${f} : le ${i} est plus petit qu’une capitale`);
    }
  }
});
