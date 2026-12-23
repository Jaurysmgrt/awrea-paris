"use client";
/**
 * Espace « Mon compte » (refait le 23/12 : « pas intuitif », « on ne sait pas vraiment quand on crée
 * un compte »). L'entrée (LoginPanel) dit si l'on se connecte ou si l'on crée son compte ; un compte
 * neuf passe par une dernière étape qui le crée (Conditions) ; il s'ouvre alors sur « Votre compte
 * est créé ». Ensuite, cinq rubriques, chacune avec son état d'aujourd'hui.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Tabs } from "@/components/ui/Tabs";
import { useWishlist } from "@/components/commerce/WishlistProvider";
import { accountCopy as t } from "@/content/fr/account";
import { oublierTaillesDuCompte } from "@/lib/commerce/tailles-compte";
import { noterCompte } from "@/lib/customers/compte-ouvert";
import { compteAMontrer } from "@/lib/customers/compte-montre";
import type { Address, CustomerProfile } from "@/lib/customers/types";
import { Conditions } from "./Conditions";
import { montrer } from "./montrer";
import { LoginPanel } from "./LoginPanel";
import { InfosPanel, OrdersPanel, PreferencesPanel, SizesPanel, WishPanel, type AccountOrder } from "./panels";
import type { PublicCertificate } from "@/lib/certificates";
import type { Fournisseur } from "@/lib/auth/fournisseurs";

type AccountData = {
  mode: "supabase" | "demo";
  user: { id: string; email: string } | null;
  /** Google et Apple, seulement s'ils sont activés */
  fournisseurs?: Fournisseur[];
  /** faux tant que le code de connexion ne peut pas arriver chez une cliente (pas de nom de domaine) */
  codeParEmail?: boolean;
  profile?: CustomerProfile | null;
  /** compte ouvert il y a moins d'une heure */
  nouveau?: boolean;
  needsTerms?: boolean;
  orders?: AccountOrder[];
  addresses?: Address[];
  wishlist?: string[];
  certificates?: PublicCertificate[];
};

type Rubrique = keyof typeof t.tabs;

const notices: Record<string, string> = {
  echec: t.login.failed,
  "google-indisponible": t.login.oauthUnavailable,
  "apple-indisponible": t.login.oauthUnavailable,
};

/** parties d'une rubrique, atteintes par leur propre lien (e-mail des certificats, page Confidentialité) */
const PARTIES: Record<string, Rubrique> = { certificats: "commandes", adresses: "informations", profil: "informations", donnees: "preferences" };

const fetchAccount = () =>
  fetch("/api/account", { cache: "no-store" }).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json() as Promise<AccountData>;
  });

/** retour de connexion (?connexion=…) et rubrique demandée (#tailles…) : lus une fois, à l'ouverture */
function initialNotice(): string | null {
  if (typeof window === "undefined") return null;
  const q = new URLSearchParams(window.location.search).get("connexion");
  return q && notices[q] ? notices[q] : null;
}
const ancre = () => (typeof window === "undefined" ? "" : window.location.hash.slice(1));
const rubriqueDe = (a: string): Rubrique | null => (a in t.tabs ? (a as Rubrique) : (PARTIES[a] ?? null));

/** « Votre compte est créé » se dit une fois : la première ouverture est notée sur l'appareil. */
const VU = "awrea_compte_vu";
function premiereOuverture(id: string): boolean {
  try {
    if (localStorage.getItem(VU) === id) return false;
    localStorage.setItem(VU, id);
    return true;
  } catch {
    return false;
  }
}

export function AccountApp() {
  const [data, setData] = useState<AccountData | null>(null);
  const [panne, setPanne] = useState(false);
  const [deleted, setDeleted] = useState(false);
  /** compte créé à l'instant : dit tant que la page reste ouverte */
  const [creation, setCreation] = useState(false);
  /** l'espace s'ouvre à la suite d'un geste dans la page : son titre vient à l'écran, avec le curseur */
  const [arrivee, setArrivee] = useState(false);
  const { sync } = useWishlist();
  const [notice] = useState<string | null>(initialNotice);

  const recevoir = useCallback(
    (j: AccountData, cree = false) => {
      if (j.user && !j.needsTerms && (cree || j.nouveau) && premiereOuverture(j.user.id)) setCreation(true);
      setData(j);
      // l'en-tête montre aussitôt le compte ouvert, ou refermé
      noterCompte(j.user ? compteAMontrer(j.profile) : null);
      if (j.user) void sync();
    },
    [sync],
  );

  /** après une connexion, une création (`cree`) ou une déconnexion : l'état du compte est relu en entier */
  const relire = useCallback(
    async (cree = false) => {
      oublierTaillesDuCompte();
      setArrivee(true);
      await fetchAccount()
        .then((j) => recevoir(j, cree))
        .catch(() => setPanne(true));
    },
    [recevoir],
  );

  useEffect(() => {
    let alive = true;
    fetchAccount()
      .then((j) => alive && recevoir(j))
      .catch(() => alive && setPanne(true));
    return () => {
      alive = false;
    };
  }, [recevoir]);

  const sortir = async () => {
    await fetch("/api/account/logout", { method: "POST" }).catch(() => {});
    setCreation(false);
    await relire();
  };

  if (deleted) return <p className="t-lead t-center">{t.data.deleted}</p>;
  if (panne) return <p className="t-body t-center">{t.panne}</p>;
  if (!data) return <p className="t-note t-center">{t.chargement}</p>;
  if (!data.user) return <LoginPanel fournisseurs={data.fournisseurs ?? []} codeParEmail={data.codeParEmail !== false} notice={notice} onSignedIn={() => relire()} />;
  const aCreer = !data.profile?.termsAcceptedAt;
  if (data.needsTerms) return <Conditions creation={aCreer} email={data.user.email} onAccepted={() => relire(aCreer)} onAutre={sortir} />;
  return <Espace data={data} setData={setData} creation={creation} arrivee={arrivee} onSortir={sortir} onDeleted={() => {
        noterCompte(null);
        setDeleted(true);
      }} />;
}

/** Ce que contient chaque rubrique aujourd'hui, en quelques mots, sous son nom. */
function etats(data: AccountData, profile: CustomerProfile, envies: number): Record<Rubrique, string> {
  const { sizes: s } = profile;
  const tailles = [s?.haut ? `${t.etats.haut} ${s.haut}` : null, s?.bas ? `${t.etats.bas} ${s.bas}` : null, s?.robe ? `${t.etats.robe} ${s.robe}` : null].filter(Boolean).join(", ");
  const commandes = data.orders?.length ?? 0;
  const certificats = data.certificates?.length ?? 0;
  return {
    commandes: commandes ? t.etats.commandes(commandes) : certificats ? t.etats.certificats(certificats) : t.etats.vide,
    informations: !profile.firstName || !profile.lastName ? t.etats.aCompleter : data.addresses?.length ? t.etats.complet : t.etats.adresse,
    tailles: tailles ? tailles.charAt(0).toUpperCase() + tailles.slice(1) : t.etats.aCompleter,
    envies: envies ? t.etats.envies(envies) : t.etats.vide,
    preferences: t.etats.preferences,
  };
}

function Espace({
  data,
  setData,
  creation,
  arrivee,
  onSortir,
  onDeleted,
}: {
  data: AccountData;
  setData: React.Dispatch<React.SetStateAction<AccountData | null>>;
  creation: boolean;
  arrivee: boolean;
  onSortir: () => void;
  onDeleted: () => void;
}) {
  const { handles } = useWishlist();
  const accueil = useRef<HTMLDivElement>(null);
  const profile = data.profile!;
  // sans commande, la première chose à faire est de compléter ses informations
  const [tab, setTab] = useState<Rubrique>(() => rubriqueDe(ancre()) ?? (data.orders?.length ? "commandes" : "informations"));

  useEffect(() => {
    if (arrivee) return montrer(accueil.current);
    // lien vers une partie précise (« Voir mes certificats ») : le contenu vient d'arriver, l'écran y va
    const a = ancre();
    if (a in PARTIES) document.getElementById(a)?.scrollIntoView({ block: "start" });
  }, [arrivee]);

  const surProfil = (p: CustomerProfile) => {
    oublierTaillesDuCompte();
    noterCompte(compteAMontrer(p));
    setData((d) => (d ? { ...d, profile: p } : d));
  };
  const etat = etats(data, profile, handles.length);
  const rubriques = (Object.keys(t.tabs) as Rubrique[]).map((id) => ({ id, label: t.tabs[id], etat: etat[id] }));

  return (
    <div className="account stack-l">
      <div ref={accueil} className="account__head">
        <h2 tabIndex={-1} className="t-h2 t-center">
          {creation ? t.bienvenue.titre : t.hello(profile.firstName)}
        </h2>
        {creation ? <p className="t-body t-center">{t.bienvenue.texte(profile.firstName)}</p> : null}
        <div className="account__session">
          <span className="account__email">{data.user!.email}</span>
          <button type="button" className="link link--quiet" onClick={onSortir}>
            {t.logout}
          </button>
        </div>
      </div>
      <Tabs
        label={t.rubriques}
        items={rubriques}
        value={tab}
        onChange={(id) => {
          setTab(id);
          history.replaceState(null, "", `#${id}`);
        }}
      >
        {tab === "commandes" ? <OrdersPanel orders={data.orders ?? []} certificates={data.certificates ?? []} /> : null}
        {tab === "informations" ? (
          <InfosPanel profile={profile} onSaved={surProfil} addresses={data.addresses ?? []} onAddresses={(addresses) => setData((d) => (d ? { ...d, addresses } : d))} />
        ) : null}
        {tab === "tailles" ? <SizesPanel profile={profile} onSaved={surProfil} /> : null}
        {tab === "envies" ? <WishPanel /> : null}
        {tab === "preferences" ? <PreferencesPanel profile={profile} onSaved={surProfil} onDeleted={onDeleted} /> : null}
      </Tabs>
    </div>
  );
}
