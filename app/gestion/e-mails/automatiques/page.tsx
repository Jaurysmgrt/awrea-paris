import { emailIds, emailDoc, emailCommon } from "@/lib/email/documents";
import { EmailCommonForm } from "@/components/admin/EmailCommonForm";
import { draftOf, historyOf } from "@/lib/edition/store";
import { atelierHref } from "@/lib/admin/path";
import { When } from "@/components/admin/Status";
import Link from "@/components/ui/Link";
import { EmailsTabs } from "@/components/admin/EmailsTabs";
import { LETTRE_DOC } from "@/lib/email/lettre";
import { PREFIXE as PARCOURS } from "@/lib/marketing/parcours/emails";

/**
 * Les e-mails automatiques rangés par moment, dans l'ordre où une cliente les reçoit (demande du
 * 21/12 : « rends ça plus logique »). Un e-mail qui n'est dans aucun moment va dans « Autres ».
 */
const MOMENTS = [
  {
    id: "commande",
    titre: "La commande, étape par étape",
    intro: "Ils partent quand le paiement est confirmé, puis à chaque étape que vous donnez à la commande.",
    emails: ["email-commande-recue", "email-commande-en-confection", "email-retard-confection", "email-commande-prete", "email-commande-expediee", "email-commande-livree"],
  },
  {
    id: "apres",
    titre: "Après la livraison",
    intro: "Un retour à déposer, l’entrée d’une cliente fidèle dans le Cercle.",
    emails: ["email-relance-retour", "email-bienvenue-cercle"],
  },
  {
    id: "demandes",
    titre: "Inscriptions et demandes",
    intro: "La lettre, le privilège de bienvenue et les demandes de sur mesure.",
    emails: ["email-confirmation-lettre", "email-privilege-appareil", "email-accuse-sur-mesure"],
  },
] as const;
/** La prise de rendez-vous est retirée du site public : ses e-mails restent, repliés, en fin de page. */
const RENDEZ_VOUS = ["email-confirmation-rendez-vous", "email-rappel-rendez-vous", "email-annulation-rendez-vous", "email-nouveau-rendez-vous"];

type Ligne = { id: string; label: string; quand: string; draft: boolean; publishedAt: string | null };

function Liste({ lignes }: { lignes: Ligne[] }) {
  return (
    <ul className="liste-simple">
      {lignes.map((m) => (
        <li key={m.id}>
          <Link className="liste-simple__ligne" href={atelierHref(`/e-mails/${m.id}`)}>
            <h3 className="liste-simple__titre t-h4">{m.label}</h3>
            <span className="t-note t-left">{m.quand}</span>
            <span className="liste-simple__montant t-label t-soft">
              {m.draft ? "Modifié, pas encore publié" : m.publishedAt ? <>Publié le <When iso={m.publishedAt} /></> : "Version d’origine"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * E-mails automatiques : une ligne par e-mail (son nom, quand il part, son état), rangés par moment ;
 * chacun s'ouvre dans l'éditeur, qui le montre tel qu'il arrive. La lettre s'écrit et part depuis
 * l'onglet « La lettre » ; les e-mails des parcours de vente vivent dans l'onglet « Parcours ».
 */
export default async function EmailsAutomatiquesPage() {
  const [ids, commun] = await Promise.all([emailIds().then((l) => l.filter((x) => x.id !== LETTRE_DOC && !x.id.startsWith(PARCOURS))), emailCommon("fr", true)]);
  const list: Ligne[] = (
    await Promise.all(
      ids.map(async ({ id, label }) => {
        const doc = await emailDoc(id, "fr");
        if (!doc) return null;
        const [draft, history] = await Promise.all([draftOf(id, "fr"), historyOf(id, "fr")]);
        return { id, label, quand: doc.quand, draft: Boolean(draft), publishedAt: history[0]?.at || null };
      }),
    )
  ).filter((x) => x !== null);
  const de = (ordre: readonly string[]) => ordre.map((id) => list.find((m) => m.id === id)).filter((m): m is Ligne => Boolean(m));
  const ranges = new Set<string>([...MOMENTS.flatMap((m) => m.emails), ...RENDEZ_VOUS]);
  const autres = list.filter((m) => !ranges.has(m.id));
  const rendezVous = de(RENDEZ_VOUS);

  return (
    <div className="admin-page stack-l">
      <header className="admin-page__head">
        <h1 className="t-h1">E-mails</h1>
        <EmailsTabs actif="/e-mails/automatiques" />
        <p className="t-lead">Ceux qui partent seuls, à chaque étape. Rien ne change avant « Publier ».</p>
      </header>
      {MOMENTS.map((m) => {
        const lignes = de(m.emails);
        if (!lignes.length) return null;
        return (
          <section key={m.id} className="panel stack" aria-labelledby={`moment-${m.id}`}>
            <h2 id={`moment-${m.id}`} className="t-h3">{m.titre}</h2>
            <p className="t-note t-left">{m.intro}</p>
            <Liste lignes={lignes} />
          </section>
        );
      })}
      {autres.length ? (
        <section className="panel stack" aria-labelledby="moment-autres">
          <h2 id="moment-autres" className="t-h3">Autres</h2>
          <Liste lignes={autres} />
        </section>
      ) : null}
      {rendezVous.length ? (
        <section className="panel stack" aria-labelledby="moment-rendez-vous">
          <h2 id="moment-rendez-vous" className="t-h3">Rendez-vous</h2>
          <p className="t-note t-left">La prise de rendez-vous n’est plus proposée sur le site : ces e-mails restent ici, au cas où elle reviendrait.</p>
          <details className="replie">
            <summary className="t-label">Voir les e-mails de rendez-vous</summary>
            <Liste lignes={rendezVous} />
          </details>
        </section>
      ) : null}
      {!list.length ? <p className="t-note">Aucun e-mail pour l’instant.</p> : null}
      <section id="communs" className="panel stack" aria-labelledby="communs-titre">
        <h2 id="communs-titre" className="t-h3">Le bas de tous vos e-mails</h2>
        <p className="t-note t-left">Repris en bas de chaque e-mail : les automatiques, la lettre et les parcours.</p>
        <EmailCommonForm
          fields={[
            { key: "devise", label: "Devise", value: commun.devise },
            { key: "lignePied", label: "Ligne sous la devise", value: commun.lignePied },
            { key: "mentions", label: "Mentions (raison sociale, adresse)", value: commun.mentions },
            { key: "desinscription", label: "Lien de désinscription des lettres", value: commun.desinscription },
            { key: "voirPiece", label: "Lien sous une pièce", value: commun.voirPiece },
            { key: "total", label: "Dernière ligne d’une commande", value: commun.total },
          ]}
        />
      </section>
    </div>
  );
}
