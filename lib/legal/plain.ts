import { legalFields, type LegalField, type LegalFieldKey } from "@/content/legal/fields";

/** Version texte d'un texte juridique (métadonnées, llms.txt, e-mails) : les champs vides restent signalés. */
export function legalPlain(text: string): string {
  return text
    .replace(/\{\{([a-zA-Z]+)\}\}/g, (_, k: string) => legalFields[k as LegalFieldKey]?.value || `[À COMPLÉTER : ${legalFields[k as LegalFieldKey]?.short ?? k}]`)
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1");
}

/** Une ligne faite d'un seul champ facultatif encore vide ne paraît pas (identifiants Refashion et Citeo). */
export function ligneVisible(valeur: string): boolean {
  const champ = valeur.match(/^\{\{([a-zA-Z]+)\}\}$/)?.[1];
  const f = champ ? (legalFields as Record<string, LegalField>)[champ] : undefined;
  return !f?.masqueSiVide || Boolean(f.value.trim());
}
