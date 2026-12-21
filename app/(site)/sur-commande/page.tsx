import type { Metadata } from "next";
import { getDoc } from "@/lib/edition/read";
import { getProducts } from "@/lib/commerce";
import type { CatalogueTexts } from "@/lib/commerce/texts";
import { pageMetadata } from "@/lib/seo/metadata";
import { PageHeader } from "@/components/ui/PageHeader";
import Link from "@/components/ui/Link";
import { Section } from "@/components/ui/Section";
import styles from "./sur-commande.module.css";
import { Frise } from "./Frise";
import { DureeConfection, DureeExpedition } from "./Delais";
import { Espaces } from "./Espaces";

/**
 * Les étapes de confection (« Savoir-faire » dans le menu ; briefs de la créatrice du 02/11 et du
 * 09/11, cahier du 23/11 « Made to Order », refonte du 07/12, puis carnet d'atelier du 21/12 :
 * « qu'elle fasse moins IA ») : le titre seul (le chapeau retiré le 21/12 : « retire cette phrase ») ; puis, sous l'ancre #etapes (lien « Voir
 * comment votre pièce est faite » des fiches), « Le parcours d'une création singulière » centré
 * (09/12), sans petit sur-titre, et les cinq étapes en frise chronologique (Frise.tsx, 21/12 :
 * « refait une frise chronologique » ; les photos, puis la ligne et un point par étape, le nom, la
 * phrase et le texte, mots officiels, ni numéro ni icône) ; juste dessous, les délais côte à côte
 * (Delais.tsx : le temps de confection, puis la livraison après l'expédition ; plus de section à part
 * depuis le 14/12, « Le temps de la création » faisait doublon) ; puis l'engagement, le suivi et le
 * conseil, sous leur titre, côte à côte (Espaces.tsx), et pour finir « Choisir ma pièce ». Rien ne bouge au défilement. Les
 * sections suivent le mode Jour ou Nuit, comme tout le site. Cohérente avec les conditions générales
 * de vente. Textes : content/site/<langue>/sur-commande.json.
 */
type SurCommande = typeof import("@/content/site/fr/sur-commande.json");

export async function generateMetadata(): Promise<Metadata> {
  const t = await getDoc<SurCommande>("sur-commande", { plain: true });
  return pageMetadata({ title: t.seo.title, description: t.seo.description, path: "/sur-commande" });
}

export default async function SurCommandePage() {
  const [t, catalogue, pieces] = await Promise.all([getDoc<SurCommande>("sur-commande"), getDoc<CatalogueTexts>("catalogue"), getProducts()]);

  return (
    <>
      <PageHeader title={t.titre} lead={t.chapeau} leadCentre crumbs={[{ name: t.nom, path: "/sur-commande" }]} />

      {/* ------------------------------------------------ LES ÉTAPES DE CONFECTION, EN GRANDES LIGNES */}
      <Section id="etapes" theme="ivory" className={`section section--flush-top ${styles.ancre}`} labelledBy="commande-etapes">
        <div className="container">
          <header className={`${styles.tete} t-center`}>
            <h2 id="commande-etapes" className="t-h2">
              {t.etapes.titre}
            </h2>
            <p className="t-body t-center">{t.parcours.intro}</p>
          </header>
          <Frise etapes={t.etapes.frise} officiel={t.etapes.officiel} />
          {/* les délais, juste sous la frise, côte à côte (21/12) */}
          <div className={styles.delais}>
            <DureeConfection t={t.delais} catalogue={catalogue} pieces={pieces} />
            <DureeExpedition t={t.delais} />
          </div>
        </div>
      </Section>

      {/* ------------------------------------------------ L'ENGAGEMENT, LE SUIVI, LE CONSEIL */}
      <Section theme="ivory" className="section" labelledBy="commande-espaces">
        <div className="container">
          <header className={`${styles.tete} t-center`} data-officiel={t.espaces.officiel ? "" : undefined}>
            <h2 id="commande-espaces" className="t-h2">
              {t.espaces.titre}
            </h2>
          </header>
          <Espaces liste={t.espaces.liste} officiel={t.espaces.officiel} titre={t.espaces.titre} />
          {/* la page se termine sur les pièces (visite du 07/12 : aucun bouton n'y menait) */}
          <div className={styles.fin}>
            <Link href={t.fin.href} className="btn">
              {t.fin.label}
            </Link>
          </div>
        </div>
      </Section>
    </>
  );
}
