/**
 * En-tête du site (maquette EN-TÊTE DU SITE) : logo entier centré, navigation centrée dessous,
 * cinq entrées au plus (Accueil, La marque, Collections, Contact), aucune bannière. « La marque »
 * réunit depuis le 22/12 À propos, Étapes de confection et Le détail du savoir-faire.
 * Composant serveur : il lit les entrées dans le document « navigation »
 * (content/site/fr/navigation.json, modifiable dans l'éditeur Édition) et les confie à la barre
 * interactive (HeaderBar, components/layout/Menu.tsx).
 *
 * Vitrine des menus déroulants (« La vitrine », choix de la créatrice du 20/12) : une entrée dont le
 * menu porte `vitrine` montre, à côté de ses liens, une rangée. « pieces » : les photos des pièces de
 * la collection en cours, du plus petit prix au plus grand, comme les listes (15/12), sous le nom de
 * la collection (21/12 : « on voit pas quelle est la collection ») ; « etapes » : les étapes de
 * confection de la page Savoir-faire (document « sur-commande », etapes.frise), sans photo depuis le
 * 20/12 et par leur seul nom depuis le 21/12 (« juste les gros titres »). Les photos et les mots
 * viennent donc du catalogue et des documents d'Édition, jamais du composant.
 */
import { getDoc } from "@/lib/edition/read";
import { getCurrentCollection, getProducts } from "@/lib/commerce";
import { fill } from "@/lib/edition/fill";
import { byPrice } from "@/components/commerce/piece-filters";
import type { EtapeFrise } from "@/app/(site)/sur-commande/Frise";
import { HeaderBar, type NavigationDoc, type VitrineCarte, type VitrineTitre } from "./Menu";

export async function Header() {
  const nav = await getDoc<NavigationDoc>("navigation");
  const types = new Set(nav.principal.map((e) => e.vitrine?.type).filter(Boolean));
  const [pieces, surCommande, collection, textes] = await Promise.all([
    types.has("pieces") ? getProducts() : Promise.resolve([]),
    types.has("etapes") ? getDoc<{ etapes?: { frise?: EtapeFrise[] } }>("sur-commande") : Promise.resolve(null),
    types.has("pieces") ? getCurrentCollection() : Promise.resolve(null),
    types.has("pieces") ? getDoc<{ collection: { titre: string } }>("collections") : Promise.resolve(null),
  ]);
  // les pièces de la collection en cours, sous son nom ; sans collection en cours, toutes les pièces, sans titre
  const deLaCollection = collection ? pieces.filter((p) => p.collection === collection.handle && p.images[0]) : [];
  const titre: VitrineTitre | null =
    collection && textes && deLaCollection.length ? { label: fill(textes.collection.titre, { collection: collection.title }), href: `/collections/${collection.handle}` } : null;

  const titres: (VitrineTitre | null)[] = nav.principal.map((entry) => (entry.vitrine?.type === "pieces" ? titre : null));
  const vitrines: (VitrineCarte[] | null)[] = nav.principal.map((entry) => {
    const v = entry.vitrine;
    if (!v || !entry.sousMenu) return null;
    if (v.type === "pieces") {
      return byPrice(titre ? deLaCollection : pieces)
        .filter((p) => p.images[0])
        .slice(0, v.nombre ?? 7)
        .map((p) => ({ href: `/boutique/${p.handle}`, nom: p.title, prix: p.price, image: p.images[0] }));
    }
    const etapes = surCommande?.etapes?.frise ?? [];
    const href = v.href ?? entry.sousMenu.find((s) => s.href)?.href ?? "/";
    return etapes.map((e) => ({ href, nom: e.nom })).slice(0, v.nombre ?? 5);
  });

  return <HeaderBar nav={nav} vitrines={vitrines} titres={titres} />;
}
