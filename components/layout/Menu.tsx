"use client";
/**
 * Navigation du site, côté navigateur (maquette EN-TÊTE DU SITE).
 *
 * - HeaderBar : la barre de l'en-tête, rendue par Header.tsx qui lit le document « navigation ».
 *   Logo entier centré, puis les entrées centrées dans la police des textes : Accueil, La marque ⌄,
 *   Collections ⌄, Contact. Les menus déroulants sont des boutons de divulgation
 *   (aria-expanded) : ouverture au clic, au clavier (Entrée, Espace), au survol en confort ;
 *   Échap, un clic ailleurs ou le focus qui s'en va les referment. Ils s'ouvrent en une feuille
 *   blanche pleine largeur sous la navigation (« La vitrine », choix de la créatrice du 20/12) : les
 *   liens en colonne à gauche, puis une rangée de photos (les pièces, du plus petit prix au plus
 *   grand, ou les étapes de confection). Le haut de la page et la feuille apparaissent d'un même
 *   fondu, sans mouvement ; d'une entrée à l'autre, la feuille change seulement de hauteur et son
 *   contenu passe en fondu enchaîné ; tout s'efface ensemble à la fermeture. « Rechercher »
 *   reste à droite (la loupe seule jusqu'à 1440 px, faute de place, le mot au-delà), suivi de la
 *   petite icône de compte (demande du 07/12) ; sur téléphone, l'icône de compte et « Panier ». Au défilement, l'en-tête devient compact : le monogramme à gauche, la
 *   même navigation au centre, « Rechercher » à droite (styles/layout.css).
 * - Menu : le menu plein écran du téléphone, un dialogue modal (<dialog>) qui reprend les cinq
 *   entrées et leurs sous-entrées.
 * - Aucun sélecteur de langue (brief du 09/11) : le site suit la langue de l'appareil (proxy.ts,
 *   preferredLocale). Sous /en, la page en cours se repère sans le préfixe.
 * - CookiesButton : « Gérer mes cookies » du pied de page (rouvre les préférences).
 *
 * Aucun texte ici : entrées et liens dans content/site/fr/navigation.json, libellés de l'interface
 * dans content/site/fr/site.json (modifiables dans l'éditeur Édition).
 */
import Link from "@/components/ui/Link";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { flushSync } from "react-dom";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import { Chevron } from "@/components/ui/Chevron";
import { Icon } from "@/components/ui/Icon";
import { Media, srcSet } from "@/components/ui/Media";
import { Price } from "@/components/ui/Price";
import type { Image } from "@/lib/commerce/types";
import { useCart } from "@/components/commerce/CartProvider";
import { useWishlist } from "@/components/commerce/WishlistProvider";
import { useCompteOuvert } from "@/lib/customers/compte-ouvert";
import type { CompteOuvert } from "@/lib/customers/compte-montre";
import { useTexts } from "@/components/content/Texts";
import { loadSearchIndex } from "@/components/search/load";
import { deployer } from "@/lib/deploi";
import { fill } from "@/lib/edition/fill";
import { CONSENT_OPEN_EVENT } from "@/lib/consent";
import { stripLocale } from "@/lib/i18n/routing";
import { VOILE_PLEIN } from "@/lib/motion";

const loadSearch = () => import("@/components/search/SearchOverlay");
const SearchOverlay = dynamic(loadSearch, { ssr: false });

/* ----------------------------------------------------------------- documents */

/** Rôle d'un lien qui n'est pas une simple adresse : ouvre la recherche, le panier, les cookies… */
export type NavType = "recherche" | "panier" | "envies" | "cookies" | "instagram";

export interface NavLink {
  label: string;
  href?: string;
  type?: NavType;
}

/**
 * Rangée de photos d'un menu déroulant (ordinateur et tablette) : « pieces », les pièces de la
 * boutique ; « etapes », les étapes de confection de la page Savoir-faire (Header.tsx).
 */
export interface NavVitrine {
  type: "pieces" | "etapes";
  /** nombre de photos au plus (7 pièces, 5 étapes) ; les écrans plus étroits en montrent moins */
  nombre?: number;
  /** adresse des photos d'étapes (la page Savoir-faire) */
  href?: string;
}

export interface NavEntry extends NavLink {
  sousMenu?: NavLink[];
  vitrine?: NavVitrine;
}

/** Une entrée de la vitrine : une pièce (sa photo, son nom et son prix) ou une étape (son nom seul, 21/12). */
export interface VitrineCarte {
  href: string;
  nom: string;
  prix?: number;
  /** photo de la pièce ; les étapes n'en ont plus (20/12) */
  image?: Image;
}

/**
 * Le titre posé sur la rangée des pièces : le nom de leur collection (« Collection Hypnotic Lace »,
 * 21/12 : « on voit pas quelle est la collection »), lien vers sa page.
 */
export interface VitrineTitre {
  label: string;
  href: string;
}

/** content/site/fr/navigation.json */
export interface NavigationDoc {
  principal: NavEntry[];
  /** bas du menu du téléphone : quelques liens utiles, en petit, sous les grandes entrées */
  raccourcis?: NavLink[];
  pied: { titre: string; liens: NavLink[] }[];
}

type SiteTexts = typeof import("@/content/site/fr/site.json");

/* ------------------------------------------------------------------- outils */

/** préchargement à l'intention : le code et l'index de la recherche arrivent pendant que la main approche */
/**
 * Le menu a-t-il été ouvert au clavier (Entrée ou Espace : un clic de détail 0) ? Au clavier, le
 * focus entre sur la première entrée ; au doigt ou à la souris, il se pose sur le menu lui-même,
 * sans cadre de focus sur « Accueil » (demande du 07/12 : le cadre blanc faisait « bizarre » sur
 * iPhone). Tab mène ensuite aux entrées comme avant.
 */
let menuOuvertAuClavier = false;

function warmSearch() {
  void loadSearch();
  loadSearchIndex().catch(() => undefined);
}

const isCurrent = (pathname: string, href?: string) => (href ? (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`)) : false);

type Lenis = { stop: () => void; start: () => void };
const lenis = () => (window as unknown as { __lenis?: Lenis }).__lenis;

/** « 2 pièces », « 0 pièce » */
function usePieces() {
  const t = useTexts<SiteTexts>("site").entete;
  return {
    /** nom accessible d'un bouton suivi de son compteur : « Mon Panier : 2 pièces » */
    nom: (libelle: string, n: number) => fill(t.compteur, { libelle, nombre: fill(n > 1 ? t.pieces.plusieurs : t.pieces.une, { n }) }),
  };
}

/**
 * Compteur discret à côté d'un libellé, « (2) », ou seul à côté d'une icône, « 2 » (masqué aux
 * lecteurs d'écran : le nom du bouton le dit).
 */
const Compteur = ({ n, nu = false }: { n: number; nu?: boolean }) =>
  n > 0 ? (
    <span className={`site-header__count${nu ? " site-header__count--icone" : ""}`} aria-hidden="true">
      {nu ? n : `(${n})`}
    </span>
  ) : null;

interface Actions {
  pathname: string;
  compte: CompteOuvert | null;
  panier: number;
  envies: number;
  onSearch: () => void;
  onCart: () => void;
  /** appelé après le choix d'une sous-entrée (refermer le menu) */
  onDone: () => void;
}

/** Une sous-entrée : lien, ou bouton qui ouvre la recherche ou le panier. */
function SousEntree({ item, a, className }: { item: NavLink; a: Actions; className: string }) {
  const t = useTexts<SiteTexts>("site").entete;
  const pieces = usePieces();
  if (item.type === "recherche") {
    return (
      <button
        type="button"
        className={className}
        aria-haspopup="dialog"
        aria-keyshortcuts="/"
        onClick={() => {
          a.onDone();
          a.onSearch();
        }}
        onPointerEnter={warmSearch}
        onFocus={warmSearch}
      >
        {item.label}
      </button>
    );
  }
  if (item.type === "panier") {
    return (
      <button
        type="button"
        className={className}
        aria-haspopup="dialog"
        aria-label={pieces.nom(item.label, a.panier)}
        onClick={() => {
          a.onDone();
          a.onCart();
        }}
      >
        {item.label}
        <Compteur n={a.panier} />
      </button>
    );
  }
  if (!item.href) return null;
  const envies = item.type === "envies";
  // cliente connectée : « Mon compte » la salue par son prénom (menu du téléphone)
  if (a.compte && item.href === "/compte") {
    return (
      <Link href={item.href} className={className} aria-current={isCurrent(a.pathname, item.href) ? "page" : undefined} aria-label={a.compte.prenom ? fill(t.compteDe, { prenom: a.compte.prenom }) : t.compteOuvert} onClick={a.onDone}>
        <Icon name="user" plein className="icone" />
        {a.compte.prenom ? fill(t.bonjour, { prenom: a.compte.prenom }) : item.label}
      </Link>
    );
  }
  return (
    <Link href={item.href} className={className} aria-current={isCurrent(a.pathname, item.href) ? "page" : undefined} aria-label={envies ? pieces.nom(item.label, a.envies) : undefined} onClick={a.onDone}>
      {item.label}
      {envies ? <Compteur n={a.envies} /> : null}
    </Link>
  );
}

/* ------------------------------------------------------------- en-tête */

type Ouverture = { i: number; par: "clic" | "survol" } | null;

/**
 * Un court temps d'attente avant d'ouvrir au survol : le menu ne surgit pas quand la souris ne fait
 * que traverser la navigation. Le même temps vaut pour passer d'une entrée à l'autre ou refermer en
 * passant sur « Accueil » ou « Contact » : la main qui descend en diagonale vers les liens de gauche
 * traverse d'autres entrées sans changer le menu, et pour quitter l'en-tête : une souris qui frôle le
 * bord de la feuille ne la referme pas pour la rouvrir (28/12).
 */
const INTENTION_MS = 120;
/** après la fermeture, le temps du fondu de sortie (--dur-vif, 0,32 s), avec de la marge */
const FERMETURE_MS = 600;

/**
 * La page change sous le voile (PageTransition) : le menu reste en place tant qu'il n'a pas tout
 * couvert. Refermé dès le clic, il rallumait la page quittée en pleine lumière avant qu'elle ne
 * disparaisse (vidéo du 28/12).
 */
const pageQuiChange = () => document.documentElement.dataset.voile !== undefined;

/** largeur des photos de la vitrine : sept par rangée dès 1440 px, cinq au plus en dessous */
const VITRINE = { sizes: "(min-width: 90rem) 12vw, 20vw" } as const;

/**
 * La rangée d'un menu déroulant : les photos des pièces sous le nom de leur collection, ou les
 * étapes de confection par leur seul nom (21/12 : « juste les gros titres »). Elle n'est dans la page
 * que pendant que son menu est ouvert (et le temps de son fondu de sortie) ; les photos sont
 * préchargées une fois la page prête, pour apparaître avec la feuille.
 */
function Vitrine({ cartes, etapes, titre, onDone }: { cartes: VitrineCarte[]; etapes: boolean; titre?: VitrineTitre | null; onDone: () => void }) {
  if (etapes) {
    return (
      <ul className="site-nav__etapes">
        {cartes.map((c) => (
          <li key={c.href + c.nom}>
            <Link href={c.href} className="site-nav__etape" onClick={onDone}>
              {c.nom}
            </Link>
          </li>
        ))}
      </ul>
    );
  }
  const rangee = (
    <ul className="site-nav__vitrine">
      {cartes.map((c) => (
        <li key={c.href + c.nom}>
          <Link href={c.href} className="site-nav__carte" onClick={onDone}>
            {c.image ? <Media image={c.image} ratio="portrait" sizes={VITRINE.sizes} eager dejaLa decorative className="site-nav__photo" /> : null}
            <span className="site-nav__nom">{c.nom}</span>
            {c.prix !== undefined ? <Price amount={c.prix} className="site-nav__prix" /> : null}
          </Link>
        </li>
      ))}
    </ul>
  );
  if (!titre) return rangee;
  return (
    <div className="site-nav__collection">
      <Link href={titre.href} className="site-nav__titre" onClick={onDone}>
        {titre.label}
      </Link>
      {rangee}
    </div>
  );
}

export function HeaderBar({ nav, vitrines = [], titres = [] }: { nav: NavigationDoc; vitrines?: (VitrineCarte[] | null)[]; titres?: (VitrineTitre | null)[] }) {
  const t = useTexts<SiteTexts>("site").entete;
  const pieces = usePieces();
  // chemin sans préfixe de langue : « /en/boutique » se repère comme « /boutique »
  const pathname = stripLocale(usePathname());
  const uid = useId();
  const { cart, open: openCart } = useCart();
  const { handles } = useWishlist();
  const compte = useCompteOuvert();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchMounted, setSearchMounted] = useState(false);
  const [compact, setCompact] = useState(false);
  const [ouvert, setOuvert] = useState<Ouverture>(null);
  // passage d'une entrée à une autre (la feuille change seulement de hauteur), puis fondu de sortie
  const actif = ouvert?.i ?? null;
  const [precedent, setPrecedent] = useState<number | null>(null);
  const [passage, setPassage] = useState(false);
  const [fermeture, setFermeture] = useState(false);
  // photos de la vitrine préchargées une fois la page prête (jamais sur téléphone : la navigation y est masquée)
  const [vitrinePrete, setVitrinePrete] = useState(false);
  // menus dont le contenu est dans la page : celui qui est ouvert, et ceux qui finissent de s'effacer
  const [montes, setMontes] = useState<number[]>([]);
  if (actif !== precedent) {
    setPrecedent(actif);
    setPassage(actif !== null && precedent !== null);
    setFermeture(actif === null);
    if (actif !== null && !vitrinePrete) setVitrinePrete(true);
    if (actif !== null && !montes.includes(actif)) setMontes([...montes, actif]);
  }
  const intention = useRef<number | undefined>(undefined);
  const topRef = useRef<HTMLDivElement>(null);
  const bandRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);

  const count = cart?.totalQuantity ?? 0;
  const subId = (i: number) => `${uid}-sous-menu-${i}`;

  const openSearch = useCallback(() => {
    setSearchMounted(true);
    setMenuOpen(false);
    setSearchOpen(true);
  }, []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const fermer = useCallback(() => {
    if (!pageQuiChange()) setOuvert(null);
  }, []);

  // une nouvelle page referme le menu, la recherche et les menus déroulants (ajustement pendant le rendu)
  const [shownPath, setShownPath] = useState(pathname);
  if (pathname !== shownPath) {
    setShownPath(pathname);
    setMenuOpen(false);
    setSearchOpen(false);
    fermer();
  }
  // le voile couvre tout : le menu se referme dessous, d'un coup (styles/layout.css, data-voile)
  useEffect(() => {
    const plein = () => flushSync(() => setOuvert(null));
    window.addEventListener(VOILE_PLEIN, plein);
    return () => window.removeEventListener(VOILE_PLEIN, plein);
  }, []);

  // « / » ouvre la recherche, comme dans une application
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true'], dialog[open]")) return;
      e.preventDefault();
      setOuvert(null);
      openSearch();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openSearch]);

  // compact dès que la partie haute (logo entier) a défilé : seule la bande de navigation reste.
  // La hauteur est mesurée à l'arrivée sur une page puis à chaque redimensionnement : la lire à
  // chaque défilement forçait le navigateur à recalculer la page pendant le mouvement. Sur
  // téléphone, seul l'accueil montre le logo entier (data-accueil) : la mesure change avec la page.
  useEffect(() => {
    let seuil = 0;
    const onScroll = () => setCompact(window.scrollY > seuil);
    const measure = () => {
      seuil = topRef.current?.offsetHeight || bandRef.current?.offsetHeight || 0;
      onScroll();
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
    };
  }, [pathname]);

  // la feuille prend la hauteur du menu ouvert (et la suit si la fenêtre change de taille)
  useLayoutEffect(() => {
    if (actif === null) return;
    const band = bandRef.current;
    const panneau = document.getElementById(`${uid}-sous-menu-${actif}`);
    if (!band || !panneau) return;
    const poser = () => band.style.setProperty("--feuille-h", `${panneau.offsetHeight}px`);
    poser();
    const suivi = new ResizeObserver(poser);
    suivi.observe(panneau);
    return () => suivi.disconnect();
  }, [actif, uid]);

  // un menu refermé a fini de s'effacer : son contenu quitte la page
  useEffect(() => {
    if (montes.every((i) => i === actif)) return;
    const id = window.setTimeout(() => setMontes((m) => m.filter((i) => i === actif)), FERMETURE_MS);
    return () => window.clearTimeout(id);
  }, [montes, actif]);

  // photos de la vitrine en cache avant la première ouverture : elles apparaissent avec la feuille
  useEffect(() => {
    if (!vitrinePrete) return;
    for (const cartes of vitrines) {
      for (const c of cartes ?? []) {
        if (!c.image) continue;
        const { src, srcSet: set } = srcSet(c.image.src, c.image.width);
        const img = new window.Image();
        img.decoding = "async";
        if (set) {
          img.sizes = VITRINE.sizes;
          img.srcset = set;
        }
        img.src = src;
      }
    }
  }, [vitrinePrete, vitrines]);

  // la fermeture a fini son fondu : les durées de l'en-tête redeviennent les siennes
  useEffect(() => {
    if (!fermeture) return;
    const id = window.setTimeout(() => setFermeture(false), FERMETURE_MS);
    return () => window.clearTimeout(id);
  }, [fermeture]);

  // photos de la vitrine : une fois la page chargée et le navigateur au repos, sur un écran à souris
  // ou dès que la main approche de la navigation
  useEffect(() => {
    if (!window.matchMedia("(min-width: 48rem)").matches) return;
    // Safari n'a pas toujours requestIdleCallback : un court délai le remplace
    const auRepos = typeof window.requestIdleCallback === "function";
    let attente: number | undefined;
    const pret = () => {
      attente = auRepos ? window.requestIdleCallback(() => setVitrinePrete(true), { timeout: 2000 }) : window.setTimeout(() => setVitrinePrete(true), 200);
    };
    if (document.readyState === "complete") pret();
    else window.addEventListener("load", pret, { once: true });
    return () => {
      window.removeEventListener("load", pret);
      if (attente === undefined) return;
      if (auRepos) window.cancelIdleCallback(attente);
      else window.clearTimeout(attente);
    };
  }, []);
  useEffect(() => () => window.clearTimeout(intention.current), []);

  // menu déroulant ouvert : Échap le referme (le focus revient sur son bouton), un clic ailleurs aussi
  useEffect(() => {
    if (!ouvert) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const bouton = navRef.current?.querySelector<HTMLButtonElement>(`[aria-controls="${uid}-sous-menu-${ouvert.i}"]`);
      setOuvert(null);
      if (navRef.current?.contains(document.activeElement)) bouton?.focus();
    };
    const onDown = (e: PointerEvent) => {
      if (!navRef.current?.contains(e.target as Node)) setOuvert(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [ouvert, uid]);

  const actions: Actions = { pathname, compte, panier: count, envies: handles.length, onSearch: openSearch, onCart: openCart, onDone: fermer };

  return (
    <>
      <header
        className="site-header"
        data-compact={compact}
        data-accueil={pathname === "/"}
        data-ouvert={actif !== null || undefined}
        data-passage={passage || undefined}
        data-fermeture={fermeture || undefined}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") window.clearTimeout(intention.current);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== "mouse") return;
          window.clearTimeout(intention.current);
          intention.current = window.setTimeout(() => {
            if (!pageQuiChange()) setOuvert((o) => (o?.par === "survol" ? null : o));
          }, INTENTION_MS);
        }}
      >
        {/* partie haute (tablette et ordinateur, et l'accueil sur téléphone) : le logo entier, centré ;
            inerte une fois compact */}
        <div ref={topRef} className="site-header__top" inert={compact}>
          <Link href="/" className="site-header__logo">
            <Logo decorative />
            <span className="sr-only">{t.accueil}</span>
          </Link>
        </div>

        <div ref={bandRef} className="site-header__band">
          {/* la feuille blanche des menus déroulants, commune à toutes les entrées : elle apparaît en
              fondu avec le haut de la page et prend la hauteur du menu ouvert */}
          <div className="site-header__feuille" aria-hidden="true" />
          <div className="site-header__inner container">
            <button type="button" className="site-header__menu link link--quiet" aria-haspopup="dialog" aria-expanded={menuOpen} aria-controls="site-menu" onClick={(e) => {
                menuOuvertAuClavier = e.detail === 0;
                setMenuOpen(true);
              }}>
              <span className="site-header__burger" aria-hidden="true" />
              {t.menu}
            </button>

            {/* téléphone : le logo au centre ; ordinateur : le monogramme, une fois compact */}
            <Link href="/" className="site-header__mark">
              <Logo className="site-header__mark-full" decorative />
              <Logo variant="monogram" className="site-header__mark-mini" decorative />
              <span className="sr-only">{t.accueil}</span>
            </Link>

            <nav
              ref={navRef}
              className="site-nav"
              aria-label={t.navigation}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse") setVitrinePrete(true);
              }}
            >
              <ul className="site-nav__list">
                {nav.principal.map((entry, i) => {
                  const open = ouvert?.i === i;
                  const panier = entry.type === "panier";
                  return (
                    <li
                      key={i}
                      className="site-nav__item"
                      onPointerEnter={(e) => {
                        if (e.pointerType !== "mouse" || ouvert?.par === "clic") return;
                        window.clearTimeout(intention.current);
                        // une entrée sans menu referme celui qui était ouvert au survol
                        if (!entry.sousMenu) {
                          if (ouvert) intention.current = window.setTimeout(() => setOuvert((o) => (o?.par === "survol" ? null : o)), INTENTION_MS);
                          return;
                        }
                        if (ouvert?.i === i) return;
                        intention.current = window.setTimeout(() => setOuvert((o) => (o?.par === "clic" ? o : { i, par: "survol" })), INTENTION_MS);
                      }}
                      onPointerLeave={(e) => {
                        if (e.pointerType === "mouse") window.clearTimeout(intention.current);
                      }}
                      onBlur={(e) => {
                        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOuvert((o) => (o?.i === i ? null : o));
                      }}
                    >
                      {entry.sousMenu ? (
                        <>
                          <button
                            type="button"
                            className="site-nav__trigger link link--quiet"
                            aria-expanded={open}
                            aria-controls={subId(i)}
                            aria-label={panier ? pieces.nom(entry.label, count) : undefined}
                            data-current={entry.sousMenu.some((s) => isCurrent(pathname, s.href)) || undefined}
                            onClick={() => {
                              // un clic l'emporte sur l'ouverture au survol qui attendait encore
                              window.clearTimeout(intention.current);
                              setOuvert((o) => (o?.i === i && o.par === "clic" ? null : { i, par: "clic" }));
                            }}
                          >
                            {entry.label}
                            {panier ? <Compteur n={count} /> : null}
                            <Chevron />
                          </button>
                          <div id={subId(i)} className="site-nav__panneau" data-open={open} data-seul={entry.vitrine ? undefined : ""}>
                            <ul className="site-nav__sub">
                              {entry.sousMenu.map((s, j) => (
                                <li key={j}>
                                  <SousEntree item={s} a={actions} className="link link--quiet" />
                                </li>
                              ))}
                            </ul>
                            {vitrines[i]?.length && montes.includes(i) ? <Vitrine cartes={vitrines[i]} etapes={entry.vitrine?.type === "etapes"} titre={titres[i]} onDone={fermer} /> : null}
                          </div>
                        </>
                      ) : entry.href ? (
                        <Link href={entry.href} className="link link--quiet" aria-current={isCurrent(pathname, entry.href) ? "page" : undefined}>
                          {entry.label}
                        </Link>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </nav>

            {/* à droite : « Rechercher » (tablette et ordinateur ; dans le menu sur téléphone), la petite
                icône de compte partout (demande du 07/12), « Panier » sur téléphone */}
            <div className="site-header__outils">
              {/* la loupe seule tant que la navigation laisse peu de place, le mot sur grand écran */}
              <button
                type="button"
                className="site-header__search link link--quiet"
                aria-label={t.rechercher}
                aria-haspopup="dialog"
                aria-keyshortcuts="/"
                onClick={() => {
                  setOuvert(null);
                  openSearch();
                }}
                onPointerEnter={warmSearch}
                onFocus={warmSearch}
              >
                <Icon name="search" className="icone site-header__loupe" />
                <span className="site-header__search-mot">{t.rechercher}</span>
              </button>

              {/* la petite icône de compte, seule ; son nom, « Compte », est lu par les lecteurs d'écran.
                  Cliente connectée (23/12 : « on ne se rend pas compte qu'on est connecté ») : l'icône se
                  remplit, et son prénom s'écrit à côté sur grand écran */}
              <Link
                href="/compte"
                className="site-header__account link link--quiet"
                aria-label={compte ? (compte.prenom ? fill(t.compteDe, { prenom: compte.prenom }) : t.compteOuvert) : t.compte}
                aria-current={isCurrent(pathname, "/compte") ? "page" : undefined}
              >
                <Icon name="user" plein={Boolean(compte)} className="icone" />
                {compte?.prenom ? <span className="site-header__prenom">{compte.prenom}</span> : null}
              </Link>

              {/* les envies et le panier en petites icônes, partout (demande du 14/12 : plus d'entrée
                  « Mon Panier » dans la navigation) ; leur nom et leur nombre sont lus par les
                  lecteurs d'écran */}
              <Link
                href="/liste-envies"
                className="site-header__envies link link--quiet"
                aria-label={pieces.nom(t.envies, handles.length)}
                aria-current={isCurrent(pathname, "/liste-envies") ? "page" : undefined}
              >
                <Icon name="coeur" className="icone" />
                <Compteur n={handles.length} nu />
              </Link>

              <button type="button" className="site-header__cart link link--quiet" aria-haspopup="dialog" aria-label={pieces.nom(t.panierCourt, count)} onClick={openCart}>
                <Icon name="bag" className="icone" />
                <Compteur n={count} nu />
              </button>
            </div>
          </div>
        </div>
      </header>
      <Menu open={menuOpen} onClose={closeMenu} nav={nav} actions={{ ...actions, onDone: closeMenu }} onSearch={openSearch} />
      {searchMounted ? <SearchOverlay open={searchOpen} onClose={closeSearch} /> : null}
    </>
  );
}

/* --------------------------------------------------- menu plein écran */

/**
 * Menu plein écran du téléphone : dialogue modal natif (focus gardé dans le menu, Échap le
 * referme, le focus revient au bouton Menu). Les entrées à sous-menu se déplient sur place.
 */
export function Menu({ open, onClose, nav, actions, onSearch }: { open: boolean; onClose: () => void; nav: NavigationDoc; actions: Actions; onSearch: () => void }) {
  const t = useTexts<SiteTexts>("site");
  const ref = useRef<HTMLDialogElement>(null);
  const uid = useId();
  const [deplie, setDeplie] = useState<number | null>(null);
  const verrou = useRef(false);

  // la page ne défile plus sous le menu ; elle est rendue telle quelle à sa fermeture
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open) {
      if (!d.open) d.showModal();
      document.documentElement.classList.add("is-locked");
      lenis()?.stop();
      verrou.current = true;
      if (menuOuvertAuClavier) d.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });
      else d.focus({ preventScroll: true });
    } else {
      if (d.open) d.close();
      if (verrou.current) {
        document.documentElement.classList.remove("is-locked");
        lenis()?.start();
        verrou.current = false;
      }
    }
  }, [open]);

  // l'écran s'élargit (tablette tournée) : la navigation de l'en-tête prend le relais
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 48rem)");
    const onChange = () => mq.matches && onClose();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [onClose]);

  const entree = (entry: NavEntry, i: number): ReactNode => {
    if (!entry.sousMenu) {
      return entry.href ? (
        <Link href={entry.href} className="site-menu__entry" aria-current={isCurrent(actions.pathname, entry.href) ? "page" : undefined} onClick={onClose}>
          {entry.label}
        </Link>
      ) : null;
    }
    const id = `${uid}-sous-menu-${i}`;
    return (
      <>
        <button
          type="button"
          className="site-menu__entry"
          aria-expanded={deplie === i}
          aria-controls={id}
          data-current={entry.sousMenu.some((s) => isCurrent(actions.pathname, s.href)) || undefined}
          onClick={() => {
            // le sous-menu ouvert se replie pendant que le nouveau se déplie
            const liste = (n: number | null) => (n === null ? null : document.getElementById(`${uid}-sous-menu-${n}`));
            const suivant = deplie === i ? null : i;
            deployer(
              [
                { bloc: liste(deplie), ouvre: false },
                { bloc: liste(suivant), ouvre: true },
              ],
              () => setDeplie(suivant),
            );
          }}
        >
          {entry.label}
          <Chevron />
        </button>
        <ul id={id} className="site-menu__sub" hidden={deplie !== i}>
          {entry.sousMenu.map((s, j) => (
            <li key={j}>
              <SousEntree item={s} a={actions} className="link link--quiet" />
            </li>
          ))}
        </ul>
      </>
    );
  };

  return (
    <dialog id="site-menu" ref={ref} className="site-menu" data-theme="ivory" data-open={open} aria-label={t.menu.titre} tabIndex={-1} onClose={onClose}>
      <div className="site-menu__inner container">
        <div className="site-menu__bar">
          <button type="button" className="site-menu__close link link--quiet" onClick={onClose}>
            <Icon name="close" />
            {t.menu.fermer}
          </button>
          <Logo className="site-menu__logo" decorative />
          <button type="button" className="site-menu__search link link--quiet" aria-haspopup="dialog" onClick={onSearch} onPointerEnter={warmSearch} onFocus={warmSearch}>
            {t.entete.rechercher}
          </button>
        </div>
        <nav aria-label={t.entete.navigation} className="site-menu__nav">
          <ul className="site-menu__list">
            {nav.principal.map((entry, i) => (
              <li key={i} style={{ "--i": i } as CSSProperties}>
                {entree(entry, i)}
              </li>
            ))}
          </ul>
        </nav>
        {nav.raccourcis?.length ? (
          <ul className="site-menu__raccourcis">
            {nav.raccourcis.map((l, i) => (
              <li key={i}>
                {l.href && /^https?:/.test(l.href) ? (
                  <a href={l.href} className="link link--quiet" target="_blank" rel="noopener noreferrer me" aria-label={fill(t.pied.lienExterne, { libelle: l.label })}>
                    {l.label}
                  </a>
                ) : (
                  <SousEntree item={l} a={actions} className="link link--quiet" />
                )}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </dialog>
  );
}

/* ------------------------------------------------------------ pied de page */

/** « Gérer mes cookies » : rouvre le gestionnaire de cookies (évènement de lib/consent). */
export function CookiesButton({ label, className }: { label: string; className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))}>
      {label}
    </button>
  );
}
