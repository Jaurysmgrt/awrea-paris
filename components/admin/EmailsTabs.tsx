import Link from "@/components/ui/Link";
import { atelierHref } from "@/lib/admin/path";
import { envoiBranche, modeEssai } from "@/lib/email/send";

/**
 * Onglets de la rubrique E-mails (demande de la créatrice du 02/11, remis dans l'ordre le 21/12 :
 * « rends ça plus logique avec les mêmes fonctionnalités ») : d'abord ce qu'elle écrit (la lettre,
 * les e-mails automatiques, les parcours), puis à qui (les inscrites) et ce qui est parti (Envoyés).
 * Sous les onglets, la même ligne partout : les e-mails partent-ils vraiment ?
 */
const ONGLETS = [
  { href: "/e-mails", label: "La lettre" },
  { href: "/e-mails/automatiques", label: "Automatiques" },
  { href: "/e-mails/parcours", label: "Parcours" },
  { href: "/e-mails/inscrites", label: "Inscrites" },
  { href: "/e-mails/envoyes", label: "Envoyés" },
] as const;

function EtatEnvoi() {
  const etat = envoiBranche()
    ? { classe: "status status--done", nom: "Envoi branché", phrase: "Les e-mails partent vraiment." }
    : modeEssai()
      ? { classe: "status status--info", nom: "Mode essai", phrase: "Seuls vos essais partent, à l’adresse de votre compte Resend. Les autres sont gardés dans Envoyés." }
      : { classe: "status status--info", nom: "Pas encore branché", phrase: "Les e-mails sont gardés dans Envoyés, sans partir." };
  return (
    <p className="t-note t-left">
      <span className={etat.classe}>{etat.nom}</span> {etat.phrase}
    </p>
  );
}

export function EmailsTabs({ actif }: { actif: (typeof ONGLETS)[number]["href"] }) {
  return (
    <>
      <nav aria-label="Rubriques des e-mails" className="segmented onglets">
        {ONGLETS.map((o) => (
          <Link key={o.href} href={atelierHref(o.href)} className="segmented__item" aria-current={o.href === actif ? "page" : undefined}>
            {o.label}
          </Link>
        ))}
      </nav>
      <EtatEnvoi />
    </>
  );
}
