import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ConsentProvider } from "@/components/consent/ConsentProvider";
import { SmoothScroll } from "@/components/providers/SmoothScroll";
import { PageTransition } from "@/components/signature/PageTransition";
import { CartProvider } from "@/components/commerce/CartProvider";
import { CartDrawerLazy } from "@/components/commerce/CartDrawerLazy";
import { WishlistProvider } from "@/components/commerce/WishlistProvider";
import { Assistant } from "@/components/assistant/Assistant";
import { Privilege } from "@/components/marketing/Privilege";
import { JsonLd } from "@/components/seo/JsonLd";
import { Trackers } from "@/components/analytics/Trackers";
import { Suspense } from "react";
import { organizationSchema, websiteSchema } from "@/lib/seo/schema";
import { getDoc, isEditing } from "@/lib/edition/read";
import { Justification } from "@/components/ui/Justification";
import { Ambiance } from "@/components/signature/Ambiance";
import { CouleurNavigateur } from "@/components/signature/CouleurNavigateur";
import { ApparitionPhotos } from "@/components/signature/ApparitionPhotos";
import { PhotosPretes } from "@/components/ui/PhotosPretes";

type SiteTexts = typeof import("@/content/site/fr/site.json");

/**
 * Gabarit du site public. Animations discrètes : le fondu entre les pages (PageTransition), la
 * sortie du film d'ouverture de l'accueil, des survols rapides et, depuis la refonte du 05/12
 * (cahier de la créatrice), le fond qui glisse du blanc cassé au noir aux moments du soir
 * (Ambiance) et l'apparition lente des photos. Toujours ni rebond, ni bouton attiré par le curseur.
 */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [site, editing] = await Promise.all([getDoc<SiteTexts>("site"), isEditing()]);
  return (
    <ConsentProvider>
      <CartProvider>
        <WishlistProvider>
          <SmoothScroll>
            <PageTransition>
              <a href="#contenu" className="skip-link">
                {site.evitement}
              </a>
              <Header />
              <main id="contenu" tabIndex={-1}>
                {children}
              </main>
              <Footer />
              <CartDrawerLazy />
              <Assistant />
              {/* fenêtre « Profitez de votre privilège » : jamais en mode Édition */}
              {editing ? null : <Privilege />}
              <Justification active={!editing} />
              <Ambiance active={!editing} />
              <CouleurNavigateur />
              <ApparitionPhotos active={!editing} />
              <PhotosPretes />
              <Suspense fallback={null}>
                {/* mode Édition et aperçu des brouillons : aucune mesure d'audience (pièces non dévoilées) */}
                {editing ? null : <Trackers />}
              </Suspense>
              <JsonLd data={[organizationSchema(), websiteSchema()]} />
            </PageTransition>
          </SmoothScroll>
        </WishlistProvider>
      </CartProvider>
    </ConsentProvider>
  );
}
