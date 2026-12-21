import Link from "@/components/ui/Link";
import { POLICY } from "@/lib/agents/policy";
import { AUTONOMIES, LISTE_AUTONOMIES, autonomies } from "@/lib/agents/autonomie";
import { AutonomieSwitch } from "@/components/admin/AutonomieSwitch";
import { FaceIdManager } from "@/components/admin/FaceId";
import { getAllProducts } from "@/lib/commerce";
import { DEFAULT_LEAD_TIME } from "@/lib/commerce/availability";
import { delaiText, type CatalogueTexts } from "@/lib/commerce/texts";
import type { Category } from "@/lib/commerce/types";
import { getDoc } from "@/lib/edition/read";
import { MODEL } from "@/lib/ai/client";
import { boutiqueReelle, paiementEnLigne, raisonPaiementFerme, stripeEnTest } from "@/lib/config/boutique";
import { services as providers } from "@/lib/config/providers";
import { connexionsAtelier, lienGuideActivation } from "@/lib/admin/connexions";
import { turnstileEnabled } from "@/lib/security/turnstile";
import { currentAdmin, usingDemoPassword } from "@/lib/auth/admin";
import { ACCOUNT_GUARD, emailKey, hasTotp, listAccounts, recoveryLeft } from "@/lib/auth/accounts";
import { personnesAjoutees } from "@/lib/auth/personnes";
import { AjouterPersonne, GestePersonne } from "@/components/admin/PersonnesAtelier";
import { loginGuard } from "@/lib/security/rate-limit";
import { atelierApi, atelierHref, atelierPathIsSecret } from "@/lib/admin/path";
import { cspMode } from "@/lib/security/headers";
import { headers } from "next/headers";
import { PREVIEW_PARAM, previewKey, sitePrive } from "@/lib/security/private-site";
import { securityDigest, securityEvents, type SecurityEventType } from "@/lib/security/audit";
import { compte } from "@/lib/admin/dashboard";
import { isSupabaseConfigured } from "@/lib/db/supabase";
import { ActionButton } from "@/components/admin/ActionButton";
import { When } from "@/components/admin/Status";
import { pushConfig } from "@/lib/admin/push";
import { envoiBranche, modeEssai } from "@/lib/email/send";

const EVENT_LABELS: Record<SecurityEventType, string> = {
  admin_password_ok: "Mot de passe accepté",
  admin_password_fail: "Mot de passe refusé",
  admin_code_fail: "Code de double authentification refusé",
  admin_login_ok: "Connexion réussie",
  admin_login_blocked: "Connexion bloquée après trop d’essais",
  admin_login_unusual: "Connexion inhabituelle, alerte envoyée",
  admin_enrolled: "Double authentification configurée",
  admin_password_set: "Mot de passe personnel choisi",
  admin_account_locked: "Compte bloqué une demi-heure, alerte envoyée",
  admin_revoked: "Sessions fermées par le lien « ce n’était pas moi »",
  admin_passkey_added: "Face ID ou empreinte ajouté sur un appareil",
  admin_passkey_removed: "Face ID ou empreinte retiré d’un appareil",
  admin_passkey_fail: "Face ID ou empreinte refusé",
  admin_person_added: "Accès ajouté à l’Atelier",
  admin_person_removed: "Accès retiré de l’Atelier",
  admin_person_invited: "Nouveau code d’invitation donné",
  admin_account_reset: "Compte remis à zéro",
  admin_invitation_used: "Invitation utilisée pour une première entrée",
};

/** Une invitation est-elle encore valable ? (hors du rendu : l’heure change à chaque appel) */
const encoreValable = (expire: string) => Date.parse(expire) > Date.now();

/** Ordre des catégories dans le tableau des délais par défaut. */
const CATEGORIES: Category[] = ["body", "top", "robe", "jupe", "accessoire"];

/** Les dernières 24 heures en une phrase : seulement ce qui s'est passé, au bon nombre (retour du 09/11 : « trop de texte »). */
function resumeSecurite(d: Awaited<ReturnType<typeof securityDigest>>): string {
  const suspectes = d.csrfBlocked + d.rateLimited;
  const faits = [
    d.adminLogins ? compte(d.adminLogins, "connexion", "connexions") : "",
    d.unusualLogins ? compte(d.unusualLogins, "connexion inhabituelle", "connexions inhabituelles") : "",
    d.adminFailures ? compte(d.adminFailures, "essai manqué", "essais manqués") : "",
    d.adminBlocked ? compte(d.adminBlocked, "blocage", "blocages") : "",
    suspectes ? compte(suspectes, "requête suspecte refusée", "requêtes suspectes refusées") : "",
  ].filter(Boolean);
  if (!faits.length) return "Rien à signaler ces dernières 24 heures.";
  const liste = faits.length > 1 ? `${faits.slice(0, -1).join(", ")} et ${faits.at(-1)}` : faits[0];
  return `Ces dernières 24 heures : ${liste}.`;
}

/** Lien privé du site (SITE_PRIVE_CLE), à l'adresse où l'Atelier est ouvert. */
async function privateLink(): Promise<string | null> {
  const key = previewKey();
  if (!key) return null;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return host ? `${proto}://${host}/?${PREVIEW_PARAM}=${encodeURIComponent(key)}` : null;
}

export default async function ReglagesPage() {
  const lien = sitePrive() ? await privateLink() : null;
  const [events, digest, accounts, me, products, catalogue, boutique, autonomes, ajoutees] = await Promise.all([
    securityEvents(30),
    securityDigest(24),
    listAccounts(),
    currentAdmin(),
    getAllProducts().catch(() => []),
    getDoc<CatalogueTexts>("catalogue", "fr", { plain: true }),
    getDoc<{ categories: Partial<Record<Category, string>> }>("boutique", "fr", { plain: true }),
    autonomies(),
    personnesAjoutees(),
  ]);
  const ajoutee = (email: string) => ajoutees.find((p) => p.email === email);
  const jour = (iso: string) => new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" }).format(new Date(iso));
  const toConfirm = [
    { label: "Délais de fabrication provisoires", pieces: products.filter((p) => p.leadTimeProvisional).map((p) => p.title) },
    { label: "Prix provisoires", pieces: products.filter((p) => p.priceProvisional).map((p) => p.title) },
    { label: "Visuels provisoires", pieces: products.filter((p) => p.images.some((i) => i.provisoire)).map((p) => p.title) },
  ].filter((x) => x.pieces.length);
  const locked = await Promise.all(accounts.map((a) => loginGuard.blocked("admin-compte", emailKey(a.email), ACCOUNT_GUARD)));
  const security = [
    { name: "Adresse secrète de l’Atelier", ok: atelierPathIsSecret(), hint: "ADMIN_PATH, de la forme /prive- suivie d’au moins douze lettres ou chiffres" },
    { name: "Double authentification de chaque compte", ok: accounts.every((a) => hasTotp(a)), hint: "Obligatoire. ATELIER_ACCOUNTS liste les adresses autorisées" },
    { name: "Protection anti-robots des formulaires (Turnstile)", ok: turnstileEnabled, hint: "NEXT_PUBLIC_TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY" },
    { name: `Politique de sécurité du contenu (${cspMode === "strict" ? "stricte, nonce par page" : "statique"})`, ok: process.env.NODE_ENV === "production", hint: "CSP_MODE" },
    { name: "Base clientes avec sécurité par ligne (Supabase)", ok: isSupabaseConfigured, hint: "NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY" },
    { name: "Clé de signature des sessions", ok: Boolean(process.env.SESSION_SECRET), hint: "SESSION_SECRET (64 caractères aléatoires)" },
    { name: "Alertes de sécurité par e-mail", ok: envoiBranche(), hint: "RESEND_API_KEY, SECURITY_ALERT_EMAIL et un nom de domaine vérifié chez Resend" },
  ];
  // un interrupteur par service (lib/config/providers.ts), dit en mots simples (lib/admin/connexions.ts)
  const services = connexionsAtelier({
    services: providers,
    paiement: { enLigne: paiementEnLigne(), enTest: stripeEnTest(), boutiqueReelle: boutiqueReelle(), raison: raisonPaiementFerme() },
    notifications: pushConfig().actif,
    tachesPlanifiees: Boolean(process.env.CRON_SECRET),
    motDePassePersonnel: !usingDemoPassword(),
    modele: MODEL,
    emailEssai: modeEssai(),
  });
  const branches = services.filter((x) => x.branche).length;
  const guide = lienGuideActivation();
  return (
    <div className="admin-page stack-l">
      <header className="admin-page__head">
        <h1 className="t-h1">Réglages</h1>
        <p className="t-lead">Ce que les agents font seuls, délais, connexions et sécurité.</p>
      </header>
      <section className="panel" aria-labelledby="autonomie-title">
        <h2 id="autonomie-title" className="t-h3">Ce que les agents font seuls</h2>
        <ul className="autonomies">
          {LISTE_AUTONOMIES.map((a) => (
            <li key={a} className="autonomie">
              <div className="autonomie__texte">
                <p className="t-h4">{AUTONOMIES[a].titre}</p>
                <p className="t-note t-left">{AUTONOMIES[a].regle}</p>
                <p className="t-label t-soft">{AUTONOMIES[a].agents}</p>
              </div>
              <AutonomieSwitch autonomie={a} titre={AUTONOMIES[a].titre} actif={autonomes[a]} />
            </li>
          ))}
        </ul>
        <p className="t-note t-left">
          Toujours votre décision : {Object.values(POLICY).filter((x) => x.approval).map((x) => x.label.toLowerCase()).join(", ")}.
        </p>
      </section>
      <section className="panel" aria-labelledby="delais-title">
        <h2 id="delais-title" className="t-h3">Délais de fabrication</h2>
        <p className="t-note">Il se règle pièce par pièce dans Produits.</p>
        <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="delais-title"><table className="table">
          <thead><tr><th scope="col">Catégorie</th><th scope="col">Délai par défaut</th><th scope="col">Pièces</th></tr></thead>
          <tbody>
            {CATEGORIES.map((c) => {
              const pieces = products.filter((p) => p.category === c);
              return (
                <tr key={c}>
                  <th scope="row">{boutique.categories?.[c] ?? c}</th>
                  <td>{delaiText(catalogue, DEFAULT_LEAD_TIME[c])}</td>
                  <td>{pieces.length ? pieces.map((p) => `${p.title} (${delaiText(catalogue, p.leadTime)})`).join(", ") : "Aucune pour l’instant"}</td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
        <h3 className="t-label">À confirmer</h3>
        {toConfirm.length ? (
          <ul className="stack-s">
            {toConfirm.map((x) => (
              <li key={x.label} className="t-body">
                {x.label} : {x.pieces.join(", ")}.
              </li>
            ))}
          </ul>
        ) : (
          <p className="t-body">Aucun prix, délai ni visuel provisoire : tout est confirmé.</p>
        )}
        <div>
          <Link href={atelierHref("/catalogue")} className="btn btn--outline">
            Confirmer dans Produits
          </Link>
        </div>
      </section>
      <section className="panel" aria-labelledby="svc-title">
        <h2 id="svc-title" className="t-h3">Connexions</h2>
        <p className="t-body t-left">
          {branches} service{branches > 1 ? "s" : ""} branché{branches > 1 ? "s" : ""} sur {services.length}. Tant qu’un service n’est pas branché, le site s’en passe ou le simule, sans rien casser.
        </p>
        <details className="replie">
          <summary className="t-label">Voir chaque service</summary>
          <ul className="connexions">
            {services.map((s) => (
              <li key={s.id} className="connexion">
                <div className="connexion__tete">
                  <p className="t-h4">{s.nom}</p>
                  <span className={`status status--${s.branche ? "done" : "info"}`}>{s.etat}</span>
                </div>
                <p className="t-note t-left">{s.apporte}</p>
                {s.precision ? <p className="t-note t-left">{s.precision}</p> : null}
              </li>
            ))}
          </ul>
        </details>
        <div className="connexions__a-faire stack-s">
          <h3 className="t-label">À faire par la personne qui s’occupe du site</h3>
          <p className="t-note t-left">
            Brancher un service demande un compte chez le prestataire et des clés à ranger dans l’hébergement du site. Transmettez-lui cette page : le guide d’activation donne
            chaque étape, dans l’ordre.
          </p>
          {guide ? (
            <p>
              <a href={guide} className="text-link" target="_blank" rel="noopener noreferrer">
                Ouvrir le guide d’activation
              </a>
            </p>
          ) : null}
          <details className="replie">
            <summary className="t-label">Détail technique</summary>
            <dl className="connexions__technique">
              {services.map((s) => (
                <div key={s.id}>
                  <dt>{s.nom}</dt>
                  <dd>
                    <code>{s.technique}</code>
                  </dd>
                </div>
              ))}
            </dl>
          </details>
        </div>
      </section>
      <section className="panel" id="face-id" aria-labelledby="faceid-title">
        <h2 id="faceid-title" className="t-h3">Face ID et empreinte</h2>
        <p className="t-note t-left">Vos appareils qui ouvrent l’Atelier d’un geste : Face ID sur iPhone, l’empreinte sur Android, l’un ou l’autre sur une tablette ou un ordinateur.</p>
        <FaceIdManager cles={(accounts.find((a) => a.email === me)?.passkeys ?? []).map(({ id, label, createdAt, lastUsedAt }) => ({ id, label, createdAt, lastUsedAt }))} />
      </section>
      <section className="panel" aria-labelledby="sec-title">
        <h2 id="sec-title" className="t-h3">Sécurité</h2>
        <p className="t-body">
          {resumeSecurite(digest)}
        </p>
        <details className="replie">
          <summary className="t-label">Les protections du site</summary>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Les protections du site"><table className="table">
          <thead><tr><th scope="col">Protection</th><th scope="col">État</th></tr></thead>
          <tbody>
            {security.map((s) => (
              <tr key={s.name}><th scope="row">{s.name}</th><td><span className={`status status--${s.ok ? "done" : "info"}`}>{s.ok ? "Active" : "À régler par la personne qui s’occupe du site"}</span></td></tr>
            ))}
          </tbody>
        </table></div>
          <details className="replie">
            <summary className="t-label">Détail technique</summary>
            <dl className="connexions__technique">
              {security.map((s) => (
                <div key={s.name}>
                  <dt>{s.name}</dt>
                  <dd>
                    <code>{s.hint}</code>
                  </dd>
                </div>
              ))}
            </dl>
          </details>
        </details>
        <h3 className="t-label" id="personnes">Accès à l’Atelier</h3>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Accès à l’Atelier"><table className="table">
          <thead><tr><th scope="col">Adresse</th><th scope="col">Accès</th><th scope="col">État</th><th scope="col">Dernière connexion</th><th scope="col">Actions</th></tr></thead>
          <tbody>
            {accounts.map((a, i) => {
              const p = ajoutee(a.email);
              const invitationValable = Boolean(p?.invitation && encoreValable(p.invitation.expire));
              return (
                <tr key={a.email}>
                  <th scope="row">{a.email}{a.email === me ? " (vous)" : ""}</th>
                  <td className="t-note">{p ? `Ajouté le ${jour(p.ajouteeLe)}` : "Prévu dès l’installation"}</td>
                  <td>
                    <span className={`status status--${a.passwordHash && hasTotp(a) && !locked[i] ? "done" : "info"}`}>
                      {locked[i]
                        ? "Bloqué une demi-heure"
                        : !a.passwordHash
                          ? p
                            ? invitationValable
                              ? `Invitation valable jusqu’au ${jour(p.invitation!.expire)}`
                              : "Invitation expirée ou déjà servie : donnez un nouveau code"
                            : "Première connexion à faire"
                          : !hasTotp(a)
                            ? "Double authentification à configurer"
                            : `Prêt, ${recoveryLeft(a)} code${recoveryLeft(a) > 1 ? "s" : ""} de secours`}
                    </span>
                  </td>
                  <td>{a.lastLoginAt ? <When iso={a.lastLoginAt} /> : "Jamais"}</td>
                  <td className="proposal__actions">
                    {locked[i] ? <ActionButton endpoint={atelierApi("/comptes")} body={{ action: "debloquer", email: a.email }} label="Débloquer" variant="quiet" /> : null}
                    {a.email !== me && p ? (
                      <>
                        <GestePersonne email={a.email} action="nouveau-code" />
                        <GestePersonne email={a.email} action="retirer" />
                      </>
                    ) : null}
                    {a.email !== me && !p ? <GestePersonne email={a.email} action="remettre-a-zero" /> : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table></div>
        <AjouterPersonne />
        <p className="t-note">Chaque personne ajoutée peut tout faire, comme vous, avec son propre accès.</p>
        {sitePrive() ? (
          <>
            <h3 className="t-label">Lien privé du site</h3>
            {lien ? (
              <>
                <p className="t-note">Il ouvre tout le site pendant 30 jours, jamais l’Atelier. À ne donner qu’aux personnes de confiance.</p>
                <p className="t-note">
                  <code className="lien-prive">{lien}</code>
                </p>
              </>
            ) : (
              <>
                <p className="t-note">Pour obtenir un lien privé, demandez-le à la personne qui s’occupe du site.</p>
                <details className="replie">
                  <summary className="t-label">Détail technique</summary>
                  <p className="t-note">
                    <code>SITE_PRIVE_CLE</code>, 24 caractères au moins tirés au hasard, puis un nouveau déploiement.
                  </p>
                </details>
              </>
            )}
          </>
        ) : null}
        <details className="replie">
          <summary className="t-label">Journal des connexions</summary>
        {events.length ? (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Journal des connexions"><table className="table">
            <thead><tr><th scope="col">Date</th><th scope="col">Évènement</th><th scope="col">Appareil</th><th scope="col">Réseau</th></tr></thead>
            <tbody>
              {events.map((e, i) => (
                <tr key={`${e.at}-${i}`}><td><When iso={e.at} /></td><th scope="row">{EVENT_LABELS[e.type] ?? e.type}{e.detail ? ` (${e.detail})` : ""}</th><td>{e.device}</td><td className="t-note">{e.network}</td></tr>
              ))}
            </tbody>
          </table></div>
        ) : (
          <p className="t-note">Aucune connexion enregistrée pour l’instant.</p>
        )}
        </details>
        <div className="proposal__actions">
          <ActionButton endpoint={atelierApi("/securite/sessions")} label="Déconnecter tous les appareils" variant="outline" confirm="Fermer toutes les sessions de l’Atelier, y compris celle-ci ?" />
          <ActionButton endpoint={atelierApi("/securite/totp")} label="Réinitialiser la double authentification" variant="quiet" confirm="Réinitialiser la double authentification ? Vous devrez scanner un nouveau QR code à la prochaine connexion." />
        </div>
      </section>
      {!boutiqueReelle() ? (
        <section className="panel" aria-labelledby="reset-title">
          <h2 id="reset-title" className="t-h3">Données de démonstration</h2>
          <p className="t-body">Efface les commandes de test, messages, propositions, journaux, factures, certificats et contenus générés, et rétablit les pièces d’origine (prix, délais de fabrication, indicateurs provisoires). Les numéros de création déjà attribués ne reviennent jamais.</p>
          <ActionButton endpoint={atelierApi("/reset")} label="Réinitialiser la démonstration" variant="outline" confirm="Effacer toutes les données de démonstration ?" />
        </section>
      ) : null}
    </div>
  );
}
