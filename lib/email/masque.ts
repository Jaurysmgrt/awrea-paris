/**
 * Ce que l'historique des e-mails de l'Atelier garde d'un e-mail réellement envoyé (07/12) : le message,
 * sans les secrets qu'il portait. Les jetons des liens (suivi d'une commande, désinscription,
 * confirmation…) et le code de connexion d'une cliente n'y restent jamais en clair ; l'e-mail envoyé,
 * lui, est inchangé. En démonstration (aucun envoi réel), l'historique reste entier : c'est la seule
 * façon de lire ces e-mails.
 */
export function masquerSecrets(texte: string, tag?: string): string {
  let r = texte.replace(/((?:[?&]|&amp;)[\w-]+=)[\w.~%-]{16,}/g, "$1…");
  if (tag === "login-code") r = r.replace(/\b\d{6}\b/g, "••••••");
  return r;
}
