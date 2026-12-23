/**
 * Réglages de la boutique : livraison, taxes, cadeaux. Ces valeurs servent à l'affichage, au
 * panier, à la commande, à l'assistant et aux agents. Montants en centimes.
 */
export const shop = {
  currency: "EUR",
  freeShippingThreshold: 25000,
  giftWrapPrice: 1000,
  returnDays: 14,
  /**
   * Frais de retour : à la charge de la cliente, comme le prévoit l'article 7 des CGV officielles
   * (décision de la créatrice du 25/10/2026). Elle reçoit un bordereau avec l'adresse de l'atelier.
   * Passer à true pour offrir l'étiquette Colissimo prépayée depuis la France (LABELS_PROVIDER),
   * après avoir modifié l'article 7.
   */
  returnLabelPrepaid: false,
  dispatchDays: "2 à 5 jours ouvrés",
  /**
   * Livraison en France métropolitaine seulement, comme le prévoit l'article 5 des CGV officielles
   * (5 à 10 jours ouvrés après la confection). Les zones « EU » et « WORLD » et le retrait sur
   * rendez-vous restent prévus par le code : ils se rajoutent ici le jour où la Maison étend ses CGV
   * (LEGAL-A-COMPLETER.md), avec les pays dans `countries`.
   */
  shippingRates: [
    { id: "fr-colissimo", zone: "FR", label: "Colissimo suivi en France", price: 900, delay: "2 à 3 jours ouvrés après expédition", freeAboveThreshold: true },
    { id: "fr-relay", zone: "FR", label: "Point relais Mondial Relay en France", price: 600, delay: "3 à 5 jours ouvrés après expédition", freeAboveThreshold: true, relay: true },
    { id: "fr-express", zone: "FR", label: "Chronopost express en France", price: 1800, delay: "24 h après expédition", freeAboveThreshold: false },
  ] as { id: string; zone: "FR" | "EU" | "WORLD"; label: string; price: number; delay: string; freeAboveThreshold: boolean; relay?: boolean; pickup?: boolean; countries?: string[] }[],
  /**
   * Livraisons hors Union européenne, prévues pour le jour où la Maison étendra ses CGV (aucun pays
   * hors de France n'est livré aujourd'hui) : la pièce partirait hors TVA française, et les droits de
   * douane et la TVA du pays d'arrivée seraient calculés et payés à la commande.
   * Taux INDICATIFS pour des vêtements fabriqués en France (accords de l'Union européenne), à faire
   * confirmer (ACTIVATION.md, droits et taxes).
   */
  importRates: {
    GB: { duty: 0, vat: 0.2, vatLabel: "TVA britannique" },
    CH: { duty: 0, vat: 0.081, vatLabel: "TVA suisse" },
    US: { duty: 0.15, vat: 0, vatLabel: "taxes de vente" },
    CA: { duty: 0, vat: 0.05, vatLabel: "TPS canadienne" },
    JP: { duty: 0, vat: 0.1, vatLabel: "taxe de consommation japonaise" },
  } as Record<string, { duty: number; vat: number; vatLabel: string }>,
  /**
   * Régime de TVA de la Maison : RÉGLAGE UNIQUE, lu par le récapitulatif de commande, les factures,
   * l'e-mail de confirmation, l'assistante et l'agent de comptabilité (lib/commerce/tva.ts).
   * - "franchise" : franchise en base (micro-entreprise, confirmée par la Maison le 10/11/2026).
   *   Aucune TVA facturée, prix affichés = prix payés, mention « TVA non applicable, article 293 B
   *   du Code général des impôts. » au récapitulatif, sur chaque facture et dans l'e-mail.
   * - "tva20" : TVA française au taux `vatRate`, incluse dans les prix affichés et détaillée sur
   *   les factures. Si la Maison dépasse un jour les seuils de la franchise : passer ici à "tva20",
   *   renseigner le numéro de TVA intracommunautaire (champ `tva` de content/legal/fields.ts),
   *   récrire la rubrique « TVA » des mentions légales (Édition), et faire relire l'article 2 des CGV.
   */
  vatRegime: "franchise" as "franchise" | "tva20",
  /** taux de la TVA française, appliqué seulement avec le régime "tva20" */
  vatRate: 0.2,
  /**
   * Seuil de chiffre d'affaires annuel de la franchise en base pour des ventes de pièces (article
   * 293 B du CGI), en centimes : 85 000 € (seuil majoré de 93 500 €), valeurs connues pour 2026,
   * À FAIRE CONFIRMER chaque année par l'expert-comptable. L'agent de comptabilité prévient la
   * créatrice à 80 % du seuil ; il ne change jamais le régime lui-même.
   */
  franchiseThreshold: 8_500_000,
  /** délai minimal avant une date de livraison souhaitée (jours), pour une pièce disponible */
  giftDateMinDays: 7,
  /** pays de livraison : la France métropolitaine (article 5 des CGV officielles) */
  countries: [{ code: "FR", name: "France", zone: "FR" }] as { code: string; name: string; zone: "FR" | "EU" | "WORLD" }[],
  /** moyens de paiement de l'article 4 des CGV officielles (Stripe est le prestataire de la carte) */
  paymentMethods: ["Carte bancaire", "Apple Pay", "Google Pay", "PayPal"],
  /** Codes de réduction et cartes cadeaux d'essai (démonstration) */
  demoDiscounts: [
    { code: "BIENVENUE", type: "percent" as const, value: 10, label: "Bienvenue, 10 %" },
    { code: "ATELIER", type: "fixed" as const, value: 3000, label: "Atelier, 30 €" },
  ],
  demoGiftCards: [{ code: "CADEAU-AWREA-100", balance: 10000 }],
  /**
   * Guide des tailles (page /guide-des-tailles, fiche de chaque pièce, « Trouver ma taille »,
   * assistante). Mesures du corps en centimètres : des repères courants, PAS encore fournis par la
   * Maison. Tant que `confirme` vaut false, la page affiche « à confirmer par la Maison » ; passer
   * à true une fois le tableau validé par la créatrice (ACTIVATION.md).
   */
  sizeGuide: {
    confirme: false,
    headers: ["Taille", "FR", "Tour de poitrine", "Tour de taille", "Tour de hanches"],
    rows: [
      ["XS", "34", "80 cm", "62 cm", "88 cm"],
      ["S", "36", "84 cm", "66 cm", "92 cm"],
      ["M", "38", "88 cm", "70 cm", "96 cm"],
      ["L", "40", "92 cm", "74 cm", "100 cm"],
      ["XL", "42", "96 cm", "78 cm", "104 cm"],
      ["XXL", "44", "100 cm", "82 cm", "108 cm"],
    ],
    note: "Mesures du corps, en centimètres. Votre pièce est confectionnée dans la taille choisie ; entre deux tailles, « Trouver ma taille » vous conseille selon la coupe de la pièce, et la créatrice répond à vos questions par e-mail.",
  },
} as const;

/**
 * Segments de la base clientes (tableau de bord, lettres ciblées, Cercle Awrea).
 * Une cliente est VIP au-delà de l'un des deux seuils ; fidèle à partir de deux commandes ;
 * nouvelle sinon. Montants en centimes.
 */
export const segments = {
  vipMinSpent: 150000,
  vipMinOrders: 3,
  loyalMinOrders: 2,
} as const;

