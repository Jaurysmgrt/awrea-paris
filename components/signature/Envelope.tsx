/**
 * SIGNATURE 8 : l'enveloppe en dentelle.
 * À la confirmation d'une commande, une enveloppe de dentelle noire (Chantilly, bord festonné et ses
 * cils) s'ouvre, la carte de remerciement en sort puis se pose devant (demande du 23/12, d'après le
 * modèle envoyé). Une seule fois, en CSS seulement : sans script, à l'impression et en animations
 * apaisées, la carte est tout de suite posée devant l'enveloppe ouverte. La carte porte le titre de
 * la page. Dentelle dessinée pour la Maison : scripts/dentelle (RESSOURCES.md).
 */
const TAILLES = { sizes: "(min-width: 48rem) 34rem, 100vw" } as const;

/** Les trois pans : largeurs servies et taille du plus grand fichier (le dos, presque caché, reste léger). */
const PANS = {
  rabat: { largeurs: [640, 960], width: 960, height: 501 },
  dos: { largeurs: [640], width: 640, height: 554 },
  devant: { largeurs: [640, 960], width: 960, height: 831 },
} as const;

function Dentelle({ pan }: { pan: keyof typeof PANS }) {
  const { largeurs, width, height } = PANS[pan];
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={`envelope__dentelle envelope__${pan}`}
      src={`/media/lettre/${pan}-${width}.webp`}
      srcSet={largeurs.map((l) => `/media/lettre/${pan}-${l}.webp ${l}w`).join(", ")}
      sizes={TAILLES.sizes}
      width={width}
      height={height}
      alt=""
      loading="eager"
      fetchPriority="high"
    />
  );
}

export function Envelope({ titre, mot, signature }: { titre: string; mot: string; signature: string }) {
  return (
    <div className="envelope" data-state="open">
      <span className="envelope__ombre" aria-hidden="true" />
      <Dentelle pan="rabat" />
      <Dentelle pan="dos" />
      <div className="envelope__letter">
        <h1 className="envelope__greeting">{titre}</h1>
        <p className="envelope__note">{mot}</p>
        <p className="envelope__sign">{signature}</p>
      </div>
      <Dentelle pan="devant" />
    </div>
  );
}
