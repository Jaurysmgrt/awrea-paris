/**
 * En-tête du site (maquette EN-TÊTE DU SITE) : logo entier centré, navigation centrée dessous,
 * cinq entrées au plus (Accueil, Savoir-faire, Collections, Contact, Mon Panier), aucune bannière.
 * Composant serveur : il lit les entrées dans le document « navigation »
 * (content/site/fr/navigation.json, modifiable dans l'éditeur Édition) et les confie à la barre
 * interactive (HeaderBar, components/layout/Menu.tsx).
 *
 * Vitrine des menus déroulants (« La vitrine », choix de la créatrice du 20/12) : une entrée dont le
 * menu porte `vitrine` montre, à côté de ses liens, une rangée. « pieces » : les photos des pièces de
 * la boutique, du plus petit prix au plus grand, comme les listes (15/12) ; « etapes » : les étapes de
 * confection de la page Savoir-faire (document « sur-commande », etapes.frise), sans photo depuis le
 * 20/12 (« les photos n'ont pas de sens pour le savoir-faire ») : le nom de chaque étape et sa courte
 * phrase. Les photos et les mots viennent donc du catalogue et des documents d'Édition, jamais du
 * composant.
 */
import { getDoc } from "@/lib/edition/read";
import { getProducts } from "@/lib/commerce";
import { byPrice } from "@/components/commerce/piece-filters";
import type { EtapeFrise } from "@/app/(site)/sur-commande/Frise";
import { HeaderBar, type NavigationDoc, type VitrineCarte } from "./Menu";

export async function Header() {
  const nav = await getDoc<NavigationDoc>("navigation");
  const types = new Set(nav.principal.map((e) => e.vitrine?.type).filter(Boolean));
  const [pieces, surCommande] = await Promise.all([
    types.has("pieces") ? getProducts() : Promise.resolve([]),
    types.has("etapes") ? getDoc<{ etapes?: { frise?: EtapeFrise[] } }>("sur-commande") : Promise.resolve(null),
  ]);

  const vitrines: (VitrineCarte[] | null)[] = nav.principal.map((entry) => {
    const v = entry.vitrine;
    if (!v || !entry.sousMenu) return null;
    if (v.type === "pieces") {
      return byPrice(pieces)
        .filter((p) => p.images[0])
        .slice(0, v.nombre ?? 7)
        .map((p) => ({ href: `/boutique/${p.handle}`, nom: p.title, prix: p.price, image: p.images[0] }));
    }
    const etapes = surCommande?.etapes?.frise ?? [];
    const href = v.href ?? entry.sousMenu.find((s) => s.href)?.href ?? "/";
    return etapes.map((e) => ({ href, nom: e.nom, phrase: e.titre })).slice(0, v.nombre ?? 5);
  });

  return <HeaderBar nav={nav} vitrines={vitrines} />;
}
