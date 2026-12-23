/**
 * Quand le téléphone ou l'ordinateur refuse les notifications de l'Atelier (23/12, le Redmi de la
 * créatrice : « Les notifications n'ont pas été autorisées », sans dire où aller) : les gestes à
 * faire, un par ligne, avec les mots de l'appareil. Toucher de nouveau le bouton ne suffit pas, le
 * système ne repose pas la question. Testé seul (tests/unit/atelier-application.test.ts).
 */
export type Plateforme = "serveur" | "ios" | "android" | "ordinateur";

export function gestesPourAutoriser(plateforme: Plateforme, installee: boolean): string[] {
  if (plateforme === "android")
    return installee
      ? [
          "Gardez le doigt appuyé sur l’icône de l’Atelier, puis touchez « Infos sur l’application ».",
          "Touchez Notifications et activez tout.",
          "Fermez l’Atelier, rouvrez-le depuis son icône, puis touchez « Recevoir les notifications ».",
        ]
      : [
          "Dans les paramètres du téléphone, ouvrez Applications, Chrome, Notifications, et activez tout.",
          "Dans Chrome, touchez l’icône à gauche de l’adresse, puis Autorisations, et autorisez les notifications.",
          "Rechargez cette page, puis touchez « Recevoir les notifications ».",
        ];
  if (plateforme === "ios")
    return [
      "Ouvrez les Réglages de l’iPhone, puis Notifications, puis Atelier.",
      "Activez « Autoriser les notifications ».",
      "Revenez dans l’Atelier, puis touchez « Réessayer ».",
    ];
  return [
    "Dans Chrome ou Edge, cliquez sur l’icône à gauche de l’adresse, puis autorisez les notifications.",
    "Dans Safari, ouvrez Safari, Réglages, Sites web, Notifications, puis choisissez « Autoriser » pour ce site.",
    "Rechargez cette page, puis cliquez sur « Recevoir les notifications ».",
  ];
}

/** Xiaomi, Redmi et Poco coupent d'eux-mêmes les applications fermées : dit sur Android seulement. */
export const NOTE_XIAOMI = "Sur un Xiaomi, un Redmi ou un Poco, mettez aussi la batterie sur « Aucune restriction » et activez le démarrage automatique, pour l’Atelier et pour Chrome.";
