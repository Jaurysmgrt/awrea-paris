import type { Metadata } from "next";
import { getDoc } from "@/lib/edition/read";
import { fromDoc, type LegalDocContent } from "@/lib/legal/doc";
import { LegalView, legalDocMetadata } from "@/components/ui/LegalView";

/**
 * Garantie légale, écrite par la Maison dans le même gabarit que les mentions légales (demande du
 * 23/12 : « juste écris bien, pas une photo bizarre, que ça reste dans la DA du site »). La notice en
 * couleur de l'Union européenne, exigée de tout vendeur depuis le 27/09/2026 (règlement d'exécution
 * (UE) 2025/1960), s'ouvre d'un clic dans son fichier officiel (public/legal, jamais modifié).
 * Contenu : content/site/<langue>/garantie-legale.json.
 */
export async function generateMetadata(): Promise<Metadata> {
  return legalDocMetadata("garantie-legale", "/garantie-legale");
}

export default async function Page() {
  const doc = await getDoc<LegalDocContent>("garantie-legale");
  return <LegalView page={fromDoc(doc, "/garantie-legale")} />;
}
