"use client";
import { useTexts } from "@/components/content/Texts";
import type { Image } from "@/lib/commerce/types";
import type { CatalogueTexts } from "@/lib/commerce/texts";

type Marque = Pick<Image, "provisoire"> | null | undefined;

/**
 * Mention discrète « visuel provisoire » (image générée en attendant les photographies de la
 * Maison) : transparence envers la cliente, jamais en surimpression. Texte visible seulement (aucune
 * bulle au survol, inaccessible au toucher et au clavier).
 *
 * Une seule mention par groupe (décision du 29/11) : une grille, une galerie, une section ou une
 * liste passe toutes ses images dans `groupe` et la mention s'écrit une fois, sous le groupe, au
 * pluriel dès que deux photos sont provisoires (« Visuels provisoires, en attendant les photos de la
 * Maison. »). Aucune photo provisoire ne reste sans mention dans son groupe. `image` : une photo
 * seule.
 */
export function ProvisionalNote({ image, groupe, className }: { image?: Marque; groupe?: Marque[]; className?: string }) {
  const t = useTexts<CatalogueTexts>("catalogue");
  const n = groupe ? groupe.filter((i) => i?.provisoire).length : image?.provisoire ? 1 : 0;
  if (!n) return null;
  return (
    <span className={`visuel-provisoire t-note ${groupe ? "visuel-provisoire--groupe " : ""}${className ?? ""}`}>
      {n > 1 ? t.visuelsProvisoires : t.visuelProvisoire}
    </span>
  );
}
