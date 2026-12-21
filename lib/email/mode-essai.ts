/**
 * Mode essai des e-mails, sans dépendance au stockage pour rester vérifiable seul
 * (tests/unit/mode-essai.test.ts).
 */
import { providerOf } from "@/lib/config/providers";

/** Les e-mails d'essai, que la créatrice s'envoie depuis l'Atelier (éditeur, lettre, parcours). */
export const ESSAIS = new Set(["essai", "lettre-essai", "parcours-essai"]);

/**
 * Mode essai (demande du 21/12 : « on peut pas déjà connecter tout ça pour faire des tests »). Tant que
 * la Maison n'a pas de nom de domaine vérifié chez Resend, l'expéditeur est l'adresse d'essai de Resend
 * (EMAIL_FROM en …@resend.dev) et Resend n'accepte qu'une adresse de destination : celle du compte
 * Resend. Seuls les essais partent alors vraiment ; tout le reste (clientes, alertes, lettre aux
 * inscrites) est gardé dans E-mails › Envoyés, comme sans service d'envoi.
 */
export const modeEssai = () => providerOf("email") === "resend" && Boolean(process.env.RESEND_API_KEY) && /@resend\.dev>?\s*$/i.test(process.env.EMAIL_FROM ?? "");

/** Ce que l'Atelier dit d'un essai refusé par Resend en mode essai (adresse autre que celle du compte). */
export const ESSAI_REFUSE = "Resend n’a pas accepté l’essai\u00a0: tant que la Maison n’a pas de nom de domaine, il n’envoie qu’à l’adresse de votre compte Resend. Entrez dans l’Atelier avec cette adresse, ou attendez le nom de domaine.";

/** Vrai si cet e-mail part vraiment chez Resend : tous, ou seulement les essais en mode essai. */
export const partVraiment = (tag: string | undefined) => !modeEssai() || ESSAIS.has(tag ?? "");
