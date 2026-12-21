/**
 * Catalogue de l'Atelier : toutes les pièces de la boutique de la Maison, en ligne, en brouillon ou
 * archivées, et les gestes de la page Produits : changer les textes, mettre en brouillon, publier,
 * archiver, dupliquer, gérer les photos. Les pièces vivent dans la base de la Maison (catalogue de
 * départ de la collection, lib/commerce/catalog-demo.ts, et ce que l'Atelier y change).
 *
 * Le site public ne voit jamais une pièce en brouillon ou archivée (lib/commerce/catalog-demo.ts).
 */
import "server-only";
import { revalidatePath } from "next/cache";
import { kv } from "@/lib/store";
import type { StoredMedia } from "@/lib/agents/team/catalogue";
import { DEMO_KEYS, demoHandlesPris, demoProducts } from "./catalog-demo";
import { aCompleter, adresseDeCopie, erreurComposition, FICHE_MAX, LIBELLE_STATUT, nomDeCopie, PHOTOS_MAX, realignerParCle, type StatutPiece } from "./statut-pieces";
import { CATALOGUE_TRANSLATIONS_DOC, type CatalogueTranslations } from "./translations";
import { DEFAULT_LOCALE, LOCALES } from "@/lib/edition/config";
import { draftOf, publishContent, publishedDoc, saveDraftContent } from "@/lib/edition/store";
import type { Category, CouleurPiece, Image, LeadTime, Material, Product, Size } from "./types";
import { COULEURS_MAX, NOM_TEINTE } from "./couleurs";

export type { StatutPiece };

/** Photo d'une pièce et sa clé : son adresse. */
export type PhotoPiece = Image & { cle: string };

/** Pièce complète, pour sa fiche dans l'Atelier. */
export interface PieceAtelier {
  handle: string;
  title: string;
  tagline: string;
  category: Category;
  collection: string;
  /** centimes ; le plus bas quand les tailles n'ont pas le même prix */
  price: number;
  priceVaries: boolean;
  priceProvisional: boolean;
  leadTime: LeadTime;
  leadTimeProvisional: boolean;
  isNew: boolean;
  sizes: Size[];
  images: PhotoPiece[];
  description: string[];
  /** rubriques de la fiche : détails, composition, doublure, entretien, coupe, taille de la mannequin */
  details: string[];
  materials: Material[];
  lining: string;
  care: string[];
  fit: string;
  model: string;
  seo: { title: string; description: string };
  /** couleurs proposées sur la fiche (pastilles), avec les photos de chacune */
  couleurs: CouleurPiece[];
  statut: StatutPiece;
}

/** Ligne de la liste Produits. */
export interface PieceResume {
  handle: string;
  title: string;
  image: Image | null;
  price: number;
  priceVaries: boolean;
  priceProvisional: boolean;
  leadTimeProvisional: boolean;
  nombreTailles: number;
  collection: string;
  statut: StatutPiece;
}

export class CatalogueError extends Error {}

const titreGoogle = (title: string) => `${title} | Awrea Paris`;

function depuisProduit(p: Product, statut: StatutPiece): PieceAtelier {
  return {
    handle: p.handle,
    title: p.title,
    tagline: p.tagline,
    category: p.category,
    collection: p.collection,
    price: p.price,
    priceVaries: Boolean(p.priceVaries),
    priceProvisional: Boolean(p.priceProvisional),
    leadTime: p.leadTime,
    leadTimeProvisional: Boolean(p.leadTimeProvisional),
    isNew: Boolean(p.isNew),
    sizes: p.variants.map((v) => v.size),
    images: p.images.map((im) => ({ ...im, cle: im.src })),
    description: p.description,
    details: p.details,
    materials: p.materials,
    lining: p.lining ?? "",
    care: p.care,
    fit: p.fit,
    model: p.model,
    seo: p.seo,
    couleurs: p.couleurs ?? [],
    statut,
  };
}

const resumer = (p: PieceAtelier): PieceResume => ({
  handle: p.handle,
  title: p.title,
  image: p.images[0] ?? null,
  price: p.price,
  priceVaries: p.priceVaries,
  priceProvisional: p.priceProvisional,
  leadTimeProvisional: p.leadTimeProvisional,
  nombreTailles: p.sizes.length,
  collection: p.collection,
  statut: p.statut,
});

const ORDRE: Record<StatutPiece, number> = { "en-ligne": 0, brouillon: 1, archivee: 2 };

/** Toutes les pièces, en ligne d'abord puis brouillons et archives, chacune par ordre alphabétique. */
export async function listerPieces(): Promise<{ pieces: PieceResume[] }> {
  const pieces = (await demoProducts({ tous: true })).map((p) => resumer(depuisProduit(p, p.statut)));
  pieces.sort((a, b) => ORDRE[a.statut] - ORDRE[b.statut] || a.title.localeCompare(b.title, "fr"));
  return { pieces };
}

export async function lirePiece(handle: string): Promise<PieceAtelier | null> {
  const p = (await demoProducts({ tous: true })).find((x) => x.handle === handle);
  return p ? depuisProduit(p, p.statut) : null;
}

/** Pages du site qui montrent les pièces. */
export function rafraichirCatalogue(handle?: string) {
  try {
    revalidatePath("/", "layout");
    if (handle) revalidatePath(`/boutique/${handle}`);
  } catch {
    /* hors contexte de requête (script, test) */
  }
}

export interface TextesPiece {
  title?: string;
  tagline?: string;
  description?: string[];
  seo?: { title: string; description: string };
  details?: string[];
  materials?: Material[];
  lining?: string;
  care?: string[];
  fit?: string;
  model?: string;
}

/** Rubriques de la fiche traduites dans l'Édition (document « catalogue-pieces »). */
const RUBRIQUES_TRADUITES = ["details", "care", "fit", "model"] as const;
type RubriqueTraduite = (typeof RUBRIQUES_TRADUITES)[number];

const estACompleter = (v: unknown) => (Array.isArray(v) ? v.some((x) => typeof x === "string" && aCompleter(x)) : typeof v === "string" && aCompleter(v));

/**
 * Après un changement d'une rubrique en français : une traduction encore « à compléter » est
 * retirée, la version anglaise reprend le nouveau texte français en attendant sa traduction ; une
 * vraie traduction est gardée et signalée à relire. Renvoie vrai quand une traduction est à relire.
 */
async function suivreTraductions(handle: string, rubriques: RubriqueTraduite[], titre: string): Promise<boolean> {
  let aRelire = false;
  for (const locale of LOCALES.filter((l) => l !== DEFAULT_LOCALE)) {
    const nettoyer = (doc: unknown): CatalogueTranslations | null => {
      const d = doc as CatalogueTranslations | null;
      const t = d?.pieces?.[handle];
      if (!d || !t) return null;
      const retirees = rubriques.filter((r) => estACompleter(t[r]));
      if (rubriques.some((r) => t[r] !== undefined && !estACompleter(t[r]) && String(t[r]).trim())) aRelire = true;
      if (!retirees.length) return null;
      const reste = { ...t };
      for (const r of retirees) delete reste[r];
      return { ...d, pieces: { ...d.pieces, [handle]: reste } };
    };
    const publie = nettoyer(await publishedDoc(CATALOGUE_TRANSLATIONS_DOC, locale));
    if (publie) await publishContent(CATALOGUE_TRANSLATIONS_DOC, locale, publie, "atelier", `Fiche de ${titre} : texte anglais « à compléter » retiré, le texte français le remplace`);
    const brouillon = await draftOf(CATALOGUE_TRANSLATIONS_DOC, locale);
    const brouillonNettoye = brouillon ? nettoyer(brouillon.content) : null;
    if (brouillonNettoye) await saveDraftContent(CATALOGUE_TRANSLATIONS_DOC, locale, brouillonNettoye, "atelier");
  }
  return aRelire;
}

/** Une liste de la fiche (détails, entretien) : assez courte pour être lue. */
function verifierListe(liste: string[] | undefined, max: number, quoi: string) {
  if (!liste) return;
  if (liste.length > max) throw new CatalogueError(`${max} lignes au plus pour ${quoi}.`);
  if (liste.some((l) => l.length > FICHE_MAX.ligne)) throw new CatalogueError(`Une ligne de ${quoi} dépasse ${FICHE_MAX.ligne} caractères : coupez-la en deux.`);
}

const memeListe = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Textes de la fiche : nom, accroche, description, référencement, et depuis le 19/12 les autres
 * rubriques de la fiche publique (détails, composition, doublure, entretien, coupe, taille portée
 * par la mannequin). Seuls les textes qui changent sont écrits. Une pièce renommée garde un titre
 * Google à son nouveau nom, si ce titre reprenait l'ancien.
 */
export async function modifierTextes(handle: string, t: TextesPiece): Promise<{ title: string; summary: string }> {
  const p = await lirePiece(handle);
  if (!p) throw new CatalogueError("Cette pièce n’existe pas.");
  if (t.description && !t.description.length) throw new CatalogueError("La description ne peut pas être vide : la fiche de la pièce l’affiche sur le site.");
  verifierListe(t.details, FICHE_MAX.details, "les détails");
  verifierListe(t.care, FICHE_MAX.care, "l’entretien");
  // plus de pourcentage de la matière (21/12) : seul le détail en fibres en garde
  const materials = t.materials?.map((m) => ({
    name: m.name.trim(),
    ...(m.fibres?.length ? { fibres: m.fibres.map((f) => ({ name: f.name.trim(), percent: f.percent })) } : {}),
  }));
  const erreur = materials ? erreurComposition(materials) : null;
  if (erreur) throw new CatalogueError(erreur);
  const title = t.title?.trim();
  let seo = t.seo && (t.seo.title !== p.seo.title || t.seo.description !== p.seo.description) ? t.seo : undefined;
  if (title && title !== p.title && !seo && p.seo.title.includes(p.title)) seo = { title: p.seo.title.replace(p.title, title), description: p.seo.description };
  const lining = t.lining?.trim();
  const fit = t.fit?.trim();
  const model = t.model?.trim();
  const change: TextesPiece = {
    ...(title && title !== p.title ? { title } : {}),
    ...(t.tagline !== undefined && t.tagline.trim() !== p.tagline ? { tagline: t.tagline.trim() } : {}),
    ...(t.description && !memeListe(t.description, p.description) ? { description: t.description } : {}),
    ...(seo ? { seo } : {}),
    ...(t.details && !memeListe(t.details, p.details) ? { details: t.details } : {}),
    ...(materials && !memeListe(materials, p.materials) ? { materials } : {}),
    ...(lining !== undefined && lining !== p.lining ? { lining } : {}),
    ...(t.care && !memeListe(t.care, p.care) ? { care: t.care } : {}),
    ...(fit !== undefined && fit !== p.fit ? { fit } : {}),
    ...(model !== undefined && model !== p.model ? { model } : {}),
  };
  if (!Object.keys(change).length) return { title: p.title, summary: `${p.title} : aucun changement` };
  const patches = (await kv.get<Record<string, Partial<Product>>>(DEMO_KEYS.patches)) ?? {};
  await kv.set(DEMO_KEYS.patches, { ...patches, [handle]: { ...(patches[handle] ?? {}), ...change } });
  const rubriques = RUBRIQUES_TRADUITES.filter((r) => change[r] !== undefined);
  let aRelire = false;
  let traductions = true;
  if (rubriques.length)
    aRelire = await suivreTraductions(handle, rubriques, change.title ?? p.title).catch((e) => {
      traductions = false;
      console.error("[atelier/fiche] textes traduits", e);
      return false;
    });
  rafraichirCatalogue(handle);
  const quoi = [
    change.title && "nom",
    change.tagline !== undefined && "accroche",
    change.description && "description",
    change.seo && "référencement",
    change.details && "détails",
    change.materials && "composition",
    change.lining !== undefined && "doublure",
    change.care && "entretien",
    change.fit !== undefined && "coupe",
    change.model !== undefined && "taille de la mannequin",
  ]
    .filter(Boolean)
    .join(", ");
  const summary = `${change.title ?? p.title} : ${quoi} mis à jour`;
  return { title: change.title ?? p.title, summary: aRelire || !traductions ? `${summary}. La version anglaise de la fiche est à relire dans l’Édition.` : summary };
}

/** En ligne, brouillon ou archivée. */
export async function changerStatut(handle: string, statut: StatutPiece): Promise<{ title: string; summary: string }> {
  const p = await lirePiece(handle);
  if (!p) throw new CatalogueError("Cette pièce n’existe pas.");
  if (p.statut === statut) return { title: p.title, summary: `${p.title} est déjà ${LIBELLE_STATUT[statut].toLowerCase()}` };
  if (statut === "en-ligne" && !p.sizes.length) throw new CatalogueError("Cette pièce n’a aucune taille : elle ne peut pas être mise en ligne.");
  const statuts = (await kv.get<Record<string, StatutPiece>>(DEMO_KEYS.statut)) ?? {};
  const autres = Object.fromEntries(Object.entries(statuts).filter(([h]) => h !== handle));
  await kv.set(DEMO_KEYS.statut, statut === "en-ligne" ? autres : { ...autres, [handle]: statut });
  rafraichirCatalogue(handle);
  const phrase = statut === "en-ligne" ? "remise en ligne" : statut === "brouillon" ? "en brouillon, elle n’est pas visible sur le site" : "archivée, elle n’est pas visible sur le site";
  return { title: p.title, summary: `${p.title} : ${phrase}` };
}

/** Copie en brouillon, avec ses photos et ses textes, sous une nouvelle adresse et son propre titre Google. */
export async function dupliquerPiece(handle: string): Promise<{ handle: string; title: string }> {
  const p = await lirePiece(handle);
  if (!p) throw new CatalogueError("Cette pièce n’existe pas.");
  const title = nomDeCopie(p.title);
  const [toutes, prises, extra, statuts] = await Promise.all([demoProducts({ tous: true }), demoHandlesPris(), kv.get<Product[]>(DEMO_KEYS.extra), kv.get<Record<string, StatutPiece>>(DEMO_KEYS.statut)]);
  const source = toutes.find((x) => x.handle === handle)!;
  const nouvelle = adresseDeCopie(handle, prises);
  const { statut: _s, ...produit } = source;
  void _s;
  const copie: Product = {
    ...produit,
    id: `copie-${nouvelle}`,
    handle: nouvelle,
    title,
    seo: { title: titreGoogle(title), description: produit.seo.description },
    variants: produit.variants.map((v) => ({ ...v, id: `${nouvelle}-${v.size.toLowerCase()}` })),
    isNew: false,
    publishedAt: new Date().toISOString().slice(0, 10),
  };
  // le statut d'abord : la copie n'est jamais un instant en ligne
  await kv.set(DEMO_KEYS.statut, { ...(statuts ?? {}), [nouvelle]: "brouillon" });
  await kv.set(DEMO_KEYS.extra, [...(extra ?? []), copie]);
  rafraichirCatalogue();
  return { handle: nouvelle, title };
}

export { PHOTOS_MAX };

/**
 * Les textes alternatifs traduits (document « catalogue-pieces », rangés par position) suivent
 * leurs photos quand l'ordre change : sans cela, la version anglaise décrirait une photo par le
 * texte d'une autre. La version publiée et le brouillon éventuel sont réalignés ensemble.
 */
async function realignerTextesTraduits(handle: string, avant: string[], apres: string[], titre: string) {
  for (const locale of LOCALES.filter((l) => l !== DEFAULT_LOCALE)) {
    const realigner = (doc: unknown): CatalogueTranslations | null => {
      const d = doc as CatalogueTranslations | null;
      const t = d?.pieces?.[handle];
      if (!d || !t?.images?.length) return null;
      return { ...d, pieces: { ...d.pieces, [handle]: { ...t, images: realignerParCle(avant, apres, t.images) } } };
    };
    const publie = realigner(await publishedDoc(CATALOGUE_TRANSLATIONS_DOC, locale));
    if (publie) await publishContent(CATALOGUE_TRANSLATIONS_DOC, locale, publie, "atelier", `Photos de ${titre} : textes traduits remis en face de leurs photos`);
    const brouillon = await draftOf(CATALOGUE_TRANSLATIONS_DOC, locale);
    const brouillonRealigne = brouillon ? realigner(brouillon.content) : null;
    if (brouillonRealigne) await saveDraftContent(CATALOGUE_TRANSLATIONS_DOC, locale, brouillonRealigne, "atelier");
  }
}

export type ChangementPhotos =
  | { action: "ajouter"; mediaIds: string[] }
  | { action: "retirer"; cle: string }
  | { action: "principale"; cle: string }
  | { action: "texte"; cle: string; alt: string };

/**
 * Photos d'une pièce : en ajouter (déposées dans l'Atelier), en retirer, choisir la principale (la
 * première, celle des listes), écrire le texte alternatif lu aux personnes aveugles. Une pièce
 * garde toujours au moins une photo, 8 au plus.
 */
export async function changerPhotos(handle: string, c: ChangementPhotos): Promise<{ title: string; summary: string }> {
  const p = await lirePiece(handle);
  if (!p) throw new CatalogueError("Cette pièce n’existe pas.");
  const mediaIds = c.action === "ajouter" ? [...new Set(c.mediaIds)] : [];
  const i = c.action === "ajouter" ? -1 : p.images.findIndex((im) => im.cle === c.cle);
  if (c.action !== "ajouter" && i < 0) throw new CatalogueError("Cette photo n’est plus sur la pièce : rechargez la page.");
  if (c.action === "retirer" && p.images.length <= 1) throw new CatalogueError("Une pièce garde au moins une photo : ajoutez-en une autre avant de retirer celle-ci.");
  if (c.action === "ajouter" && p.images.length + mediaIds.length > PHOTOS_MAX) throw new CatalogueError(`${PHOTOS_MAX} photos au plus par pièce : retirez-en une avant d’en ajouter.`);
  if (c.action === "principale" && i === 0) return { title: p.title, summary: `${p.title} : c’est déjà la photo principale` };

  let nouvelles: Image[] = [];
  if (c.action === "ajouter") {
    const medias = await Promise.all(mediaIds.map((id) => kv.get<StoredMedia>(`media:${id}`)));
    if (medias.some((m) => !m)) throw new CatalogueError("Une photo n’a pas été retrouvée : déposez-la de nouveau.");
    nouvelles = (medias as StoredMedia[]).map((m, k) => ({ src: `/api/media/${m.id}`, alt: `${p.title}, photographie ${p.images.length + k + 1}`, width: m.width, height: m.height }));
  }
  // ordre des photos avant et après, par clé : les textes traduits suivent leurs photos
  const avant = p.images.map((im) => im.cle);
  const apres = c.action === "retirer" ? avant.filter((k) => k !== c.cle) : c.action === "principale" ? [c.cle, ...avant.filter((k) => k !== c.cle)] : avant;

  {
    const images: Image[] = p.images.map(({ cle: _cle, ...im }) => im);
    const suivantes =
      c.action === "ajouter"
        ? [...images, ...nouvelles]
        : c.action === "retirer"
          ? images.filter((_, k) => k !== i)
          : c.action === "principale"
            ? [images[i], ...images.filter((_, k) => k !== i)]
            : images.map((im, k) => (k === i ? { ...im, alt: c.alt } : im));
    // la photo de détail (la loupe de la fiche) : une photo de détail à part reste en place ; celle qui
    // était une photo de la galerie et vient d'être retirée laisse la loupe à la dernière photo (la
    // galerie pose alors la loupe sur cette photo, sans la montrer deux fois). Avant le 21/12, chaque
    // ajout remplaçait la photo de détail par la dernière photo, qui apparaissait en double.
    const source = (await demoProducts({ tous: true })).find((x) => x.handle === handle);
    const ancienne = source?.detailImage;
    const retiree = ancienne && images.some((im) => im.src === ancienne.src) && !suivantes.some((im) => im.src === ancienne.src);
    const detail = retiree ? { detailImage: suivantes[suivantes.length - 1] } : {};
    const patches = (await kv.get<Record<string, Partial<Product>>>(DEMO_KEYS.patches)) ?? {};
    await kv.set(DEMO_KEYS.patches, { ...patches, [handle]: { ...(patches[handle] ?? {}), images: suivantes, ...detail } });
  }
  let traductions = true;
  if (apres !== avant)
    await realignerTextesTraduits(handle, avant, apres, p.title).catch((e) => {
      traductions = false;
      console.error("[atelier/photos] textes traduits", e);
    });
  rafraichirCatalogue(handle);
  const n = mediaIds.length;
  const summary =
    c.action === "ajouter"
      ? `${p.title} : ${n} photo${n > 1 ? "s" : ""} ajoutée${n > 1 ? "s" : ""}`
      : c.action === "retirer"
        ? `${p.title} : photo retirée`
        : c.action === "principale"
          ? `${p.title} : nouvelle photo principale`
          : `${p.title} : texte de la photo enregistré`;
  return { title: p.title, summary: traductions ? summary : `${summary}. Les textes anglais des photos sont à relire dans l’Édition.` };
}

/**
 * Supprimer une pièce en brouillon (demande du 20/12 : « quand on fait un brouillon il n'y a pas
 * l'option supprimer »). Seul un brouillon se supprime : une pièce en ligne ou archivée passe
 * d'abord en brouillon. La pièce quitte l'Atelier ; son adresse reste prise, pour qu'une nouvelle
 * pièce n'hérite jamais de ses réglages.
 */
export async function supprimerBrouillon(handle: string): Promise<{ title: string; summary: string }> {
  const p = await lirePiece(handle);
  if (!p) throw new CatalogueError("Cette pièce n’existe pas.");
  if (p.statut !== "brouillon") throw new CatalogueError("Seule une pièce en brouillon peut être supprimée : passez-la d’abord en brouillon.");
  const retirees = (await kv.get<string[]>(DEMO_KEYS.removed)) ?? [];
  if (!retirees.includes(handle)) await kv.set(DEMO_KEYS.removed, [...retirees, handle]);
  rafraichirCatalogue(handle);
  return { title: p.title, summary: `${p.title} : brouillon supprimé` };
}

/**
 * Couleurs d'une pièce, depuis sa fiche dans l'Atelier (20/12 : « qu'on puisse le mettre si on en
 * a envie sur des fiches dans l'Atelier »). Chaque couleur dit quelles photos la montrent ; la
 * première couleur garde les références des tailles. Moins de deux couleurs : aucune pastille.
 */
export async function changerCouleurs(handle: string, couleurs: CouleurPiece[]): Promise<{ title: string; summary: string }> {
  const p = await lirePiece(handle);
  if (!p) throw new CatalogueError("Cette pièce n’existe pas.");
  if (couleurs.length > COULEURS_MAX) throw new CatalogueError(`${COULEURS_MAX} couleurs au plus par pièce.`);
  if (new Set(couleurs.map((c) => c.teinte)).size !== couleurs.length) throw new CatalogueError("Chaque couleur ne peut être choisie qu’une fois.");
  const photos = new Set(p.images.map((im) => im.src));
  if (couleurs.some((c) => c.photos.some((src) => !photos.has(src)))) throw new CatalogueError("Une photo n’est plus sur la pièce : rechargez la page.");
  const propres = couleurs.map((c) => ({ teinte: c.teinte, photos: [...new Set(c.photos)] }));
  const patches = (await kv.get<Record<string, Partial<Product>>>(DEMO_KEYS.patches)) ?? {};
  await kv.set(DEMO_KEYS.patches, { ...patches, [handle]: { ...(patches[handle] ?? {}), couleurs: propres } });
  rafraichirCatalogue(handle);
  const summary = propres.length >= 2 ? `${p.title} : couleurs ${propres.map((c) => NOM_TEINTE[c.teinte].toLowerCase()).join(", ")}` : `${p.title} : une seule couleur, aucune pastille sur la fiche`;
  return { title: p.title, summary };
}
