import { notFound } from "next/navigation";
import { documentInfo } from "@/lib/edition/documents";
import { draftOf, historyOf, isDocId, publishedDoc } from "@/lib/edition/store";
import { getProducts } from "@/lib/commerce";
import { atelierHref } from "@/lib/admin/path";
import { EmailEditor } from "@/components/admin/EmailEditor";
import Link from "@/components/ui/Link";
import type { EmailDoc } from "@/lib/email/blocks";
import { LETTRE_DOC } from "@/lib/email/lettre";
import { PREFIXE as PARCOURS } from "@/lib/marketing/parcours/emails";

/** Le retour mène à l'onglet d'où vient l'e-mail (demande du 21/12 : une rubrique plus logique). */
const retour = (id: string) =>
  id === LETTRE_DOC ? { href: "/e-mails", label: "E-mails › La lettre" } : id.startsWith(PARCOURS) ? { href: "/e-mails/parcours", label: "E-mails › Parcours" } : { href: "/e-mails/automatiques", label: "E-mails › Automatiques" };

export default async function EmailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isDocId(id) || (await documentInfo(id))?.kind !== "email") notFound();
  const [draft, published, history, products] = await Promise.all([draftOf(id, "fr"), publishedDoc(id, "fr"), historyOf(id, "fr"), getProducts().catch(() => [])]);
  const doc = (draft?.content ?? published) as EmailDoc | null;
  if (!doc) notFound();
  return (
    <div className="admin-page stack-l">
      <header className="admin-page__head">
        <p className="t-label">
          <Link href={atelierHref(retour(id).href)} className="btn btn--link">{retour(id).label}</Link>
        </p>
        <h1 className="t-h1">{doc.nom}</h1>
        <p className="t-lead">{doc.quand}</p>
      </header>
      <EmailEditor id={id} initial={doc} draftAt={draft?.updatedAt ?? null} publishedAt={history[0]?.at || null} products={products.map((p) => ({ handle: p.handle, title: p.title }))} />
    </div>
  );
}
