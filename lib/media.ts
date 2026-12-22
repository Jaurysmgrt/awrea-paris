/**
 * Résolution unique des URL d'images :
 * - visuels locaux préparés par scripts/build-media.py : /media/img/<nom>(-480|-960).webp
 * - photos déposées par l'atelier : /api/media/<id>, et depuis le 21/12 une copie légère de 960 px
 *   (/api/media/<id>?l=960 ; la photo entière pour les plus anciennes)
 * - photos de l'éditeur : /media/edition/<id> ou Supabase Storage (…/public/medias/edition/<id>),
 *   déclinées comme les visuels locaux
 * - toute autre adresse complète : servie telle quelle
 */
export type ImageWidth = 480 | 960 | 1200;

/** Photo de l'éditeur rangée dans Supabase Storage : mêmes déclinaisons que les visuels locaux. */
export const isStoredEdition = (src: string) => /^https:\/\/[^/]+\/storage\/v1\/object\/public\/medias\/edition\/[a-z0-9-]+$/.test(src);

export function isSized(src: string): boolean {
  if (isStoredEdition(src)) return true;
  return !src.startsWith("http") && !src.startsWith("/api/") && !/\.(webp|jpe?g|png|svg|gif)$/i.test(src);
}

export function imageAt(src: string, width: ImageWidth = 960): string {
  if (!src) return "";
  if (src.startsWith("http") && !isStoredEdition(src)) return src;
  if (!isSized(src)) return src;
  return width === 1200 ? `${src}.webp` : `${src}-${width}.webp`;
}

/** Photo de pièce déposée dans l'Atelier, servie par /api/media/<id>. */
export const isAtelierMedia = (src: string) => /^\/api\/media\/[a-z0-9]{6,40}$/.test(src);

/**
 * Adresse d'une photo redemandée après un échec (components/ui/ReprisePhotos.tsx) : un numéro d'essai la
 * rend nouvelle pour le navigateur, qui garderait sinon l'échec en mémoire. Une photo d'un autre site
 * garde son adresse exacte : elle est parfois signée.
 */
export function adresseReprise(src: string, essai: number): string {
  if (!src.startsWith("/") || src.startsWith("//")) return src;
  const [chemin, requete = ""] = src.split("?");
  const params = new URLSearchParams(requete);
  params.set("essai", String(essai));
  return `${chemin}?${params}`;
}

/** Même chose pour toutes les tailles d'un `srcset`. */
export const srcSetReprise = (set: string, essai: number): string =>
  set
    .split(/,\s+/)
    .map((c) => {
      const [src, ...taille] = c.trim().split(/\s+/);
      return [adresseReprise(src, essai), ...taille].join(" ");
    })
    .join(", ");
