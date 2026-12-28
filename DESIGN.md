# DESIGN — Awrea Paris

Référence visuelle du site pour les équipes (développement, design, contenu). `MARQUE.md` tranche en
cas de doute ; les valeurs exactes vivent dans `styles/tokens.css` (jamais de valeur en dur :
`npm run audit:tokens`) ; l'inventaire et les droits des fichiers de la Maison sont dans
`RESSOURCES.md`.

## Ressources officielles (octobre 2026)

Les ressources de la Maison (`ressources-awrea/`, jamais modifiées) priment sur toute consigne
antérieure. Le design system en tire ses polices, son logo et le langage de ses maquettes
(`ressources-awrea/DA PRÉSENTATION/` : EN-TÊTE DU SITE, BAS DE PAGE, PAGE PRODUIT, FORMULAIRE
CONTACT, NEWSLETTER), étendu à toutes les pages.

### Polices

| Rôle | Police | Fichier du site | Token CSS |
| --- | --- | --- | --- |
| Grands titres (h1 à h3, `.t-h3` à `.t-giant`, `.t-display`), 28 px et plus | Cormorant Garamond Light, 300, droite (demande du 07/12/2026, à la place de Fraunces 120pt Light) | `styles/fonts/cormorant-garamond-latin-300.woff2` | `--font-display`, `--font-style-title`, `--font-weight-title` |
| Petits titres (h4, `.t-h4`, questions de la FAQ, lettres, signatures), 25 px | Cormorant Garamond Italic, 400, en italique (07/12, à la place de Fraunces 72pt Italic) | `styles/fonts/cormorant-garamond-latin-400-italic.woff2` | `--font-display`, `--font-style-display` |
| Textes, navigation, menus, boutons, formulaires, prix, petits textes (choix de la créatrice du 28/11/2026 : Mulish partout, Avenir Next demandant une licence web payante) | Mulish Regular, 400, sur tous les appareils | `styles/fonts/mulish-latin-400.woff2` | `--font-body` : `var(--font-mulish)` (ancien nom gardé : `--font-sans`) |
| Entrées et sous-entrées du menu du téléphone (demande du 14/12/2026 : « même les petits titres sont en gras ») | Mulish Light, 300 | `styles/fonts/mulish-latin-300.woff2` | `--font-weight-light` |
| Liens dans une phrase (demande du 21/12/2026 : « je veux pas de trait, change plutôt la graisse ») | Mulish SemiBold, 600 | `styles/fonts/mulish-latin-600.woff2` | `--font-weight-lien` |

- Titres en Cormorant Garamond depuis le 07/12/2026 (demande : Fraunces « un peu manuscrite ça fait
  bizarre ») : deux faces statiques tirées de la police variable de Google Fonts (graisse 300 droite,
  graisse 400 italique), réduites aux alphabets latins, chiffres droits compris (`lnum`).
  Cormorant a des capitales plus petites que Fraunces (0,625 em contre 0,7) : `size-adjust: 112%`
  (`app/fonts.ts`) garde l'échelle des titres sans toucher aux tokens ; ses accents hauts sont
  dessinés ainsi. Approche `--tracking-display` à 0 (Cormorant est déjà serrée).
- **Chiffres droits partout** (demande du 22/12/2026, sur « AW-1041 » : « pas lisible et pas belle ») :
  tous à la hauteur des capitales, dans la même police. Ceux d'origine de Cormorant montent et
  descendent, le 1 s'y lit comme un I. Réglage unique du site dans `styles/base.css`
  (`font-variant-numeric: lining-nums` sur `body`), des PDF dans `lib/pdf-polices.ts`, des titres des
  e-mails dans `lib/email/render.ts` et `templates.ts`.
- Cormorant Garamond et Mulish chargées par `next/font/local` (`app/fonts.ts`) : les familles
  s'appellent `cormorant` et `mulish` dans le CSS ; aucun appel extérieur ; licences OFL jointes. Toutes deux
  préchargées : chaque page les emploie, sur tous les appareils. Mulish garde son sous-ensemble latin
  (`unicode-range`) ; après elle, le repli système sans empattement. Avenir Next, demandée le 23/11,
  n'est plus appelée (28/11 : licence web payante). Fraunces, police des titres jusqu'au 07/12, n'est
  plus téléchargée par aucune page (ses fichiers restent dans `public/fonts` pour les e-mails déjà
  envoyés).
- Deux faces de Cormorant Garamond dans une seule famille (le style et la graisse choisissent la face), une
  seule face pour les textes (Regular) : `font-synthesis: none` (`styles/base.css`) interdit au
  navigateur d'inventer un gras ou un italique. Une règle qui pose `--font-style-title`, `--font-weight-title` ou
  `--font-style-display` doit aussi poser `--font-display`, et une règle qui pose `--font-body`
  remet `font-style: normal` : sans cela, un titre composé en étiquette (`<h2 class="t-label">`)
  garderait le style des titres (vérifié par `npm run audit:tokens`).
- La police des titres n'est jamais employée sous 25 px (24 px dans les e-mails, 18 points dans les PDF) : en dessous, la police
  des textes. Les noms de pièces dans les cartes, les lignes du panier et des commandes se composent
  dans la police des textes, comme « Le body Aura » sur la maquette PAGE PRODUIT ; sur la fiche, le
  nom prend la taille d'un titre de bloc (28 puis 32 px) : plus grand, une police au grand œil
  prenait l'allure d'une affiche à côté des titres (23/11).
- La police du logo (Croisan, licence personnelle) n'est jamais chargée : le logo s'affiche à
  partir des fichiers officiels.
- PDF (factures, étiquettes de retour) : les TTF officiels dans `assets/pdf/`
  (`CormorantGaramond-Italic.ttf` pour les titres depuis le 07/12, `CormorantGaramond-Regular.ttf`), lus par pdf-lib et intégrés au PDF,
  avec le logo officiel (`public/brand/awrea-logo.png`) ; `next.config.ts` les joint aux fonctions
  serveur. Inchangés depuis le passage des textes à Mulish : le texte des PDF reste en Cormorant
  Garamond (à refaire en Mulish si la Maison le souhaite).
- E-mails : Cormorant Garamond et Mulish servies par `public/fonts/`, déclarées dans `lib/email/render.ts` et
  `lib/email/templates.ts` (Apple Mail et iOS les chargent), repli sur `Georgia, serif` et Helvetica
  (Gmail, Outlook). Même règle que le site
  (réponse de la créatrice du 12/11) : les titres (28 px et plus) en Cormorant Garamond droite fine (300) ;
  la signature, le nom d'une pièce et la devise du pied (24 px) en Cormorant Garamond italique (400). Le texte
  (28/11) : « Mulish », « Helvetica Neue », Helvetica, Arial, sans-serif (`fontStacks.text`), 18 px
  sur 32, capitales de 16 px à peine ouvertes. La police d'un bloc reste au choix dans l'éditeur
  (« Mulish » pour le texte, même aperçu).
  Outlook pour Windows ne voit pas la déclaration des polices (commentaire conditionnel) et reçoit
  Arial pour le texte et Georgia pour les textes en Cormorant Garamond (classe `e-serif`), sans quoi il
  composerait en Times New Roman. Le gabarit du code de connexion de Supabase suit la même règle.

### Échelle typographique

Mulish a un grand œil (hauteur d'x de 0,50 em, contre 0,39 pour Cormorant Garamond) : depuis le
23/11, le texte courant est à 18 px (à
peine plus grand à l'œil que les 20 px de Cormorant), rien ne descend sous 16 px. Taille choisie à
l'œil sur les captures de la page Livraison et retours, de la fiche et de l'accueil, de 360 à
1440 px, entre 17,5 / 28 px, 18 / 28,8 px, 18 / 32 px et 20 / 32 px.

| Token | Usage | Taille | Interlignage |
| --- | --- | --- | --- |
| `--text-step--2` | étiquettes en capitales, fil d'Ariane, pastilles | 16 px (minimum) | 24 px |
| `--text-step--1` | notes, aides et libellés des champs, tableaux, options | 16 px | 24 px (`--leading-note` ; `--leading-label` sur une seule ligne) |
| `--text-step-0` | texte courant, navigation, liens, boutons, champs, prix | 18 px | 32 px (`--leading-line`, 16/9) |
| `--text-lead` | chapeaux (`.t-lead`) | 20 px (18 px sous 480 px) | 32 px (1,6) |
| `--text-step-1` | petits titres en Cormorant Garamond italique (`.t-h4`, questions de la FAQ) | 25 px | 32 px (`--lh-step-1`) |
| `--text-step-2` à `--text-step-6` | titres en Cormorant Garamond (`.t-h3` à `.t-giant`) | 28 à 144 px selon l'écran | serré, multiples de 8 (`--lh-step-*`) |

| Titre | Téléphone | Tablette | Portable | Ordinateur (1440 px) |
| --- | --- | --- | --- | --- |
| `.t-display` (en-têtes de page) | 48 / 56 | 64 / 72 | 80 / 88 | 96 / 104 |
| `.t-giant` (pages éditoriales) | 56 / 64 | 80 / 88 | 112 / 120 | 144 / 152 |
| `.t-h1` | 40 / 48 | 56 / 64 | 72 / 80 | 88 / 96 |
| `.t-h2` | 32 / 40 | 40 / 48 | 48 / 56 | 56 / 64 |
| `.t-h3` | 28 / 32 | 32 / 40 | 32 / 40 | 32 / 40 |
| `.t-h4` | 25 / 32 | 25 / 32 | 25 / 32 | 25 / 32 |

- Interlignages toujours sur la grille de 8 px : 18 × 1,6 = 28,8 px en sortirait, le texte courant
  prend donc la ligne de 32 px (1,78), comme les notes de 18 px le faisaient avant lui ; le chapeau,
  20 px sur 32 px, tient le 1,6 exact ; les notes de 16 px, 24 px (1,5). À l'œil, 32 px laisse au
  texte l'air que demandent une police au grand œil et une ligne de 64 caractères ; 18 / 28,8 px,
  plus serré, sortait de la grille. `--leading-line` est un rapport sans unité (16/9) : un élément
  plus grand qui en hérite sans fixer le sien garde des lignes proportionnées. `--leading-tight` et `--leading-snug` (titres de taille
  libre, h1 à h4 sans classe) arrondissent leur rapport au multiple de 8 px supérieur ; les titres
  du design system utilisent les `--lh-step-*` de leur palier.

- Largeur des textes (22/12, demande de la créatrice : « supprimer une règle pour qu'à chaque fois le texte prenne
  toute la largeur de la page ») : `--measure: 100%`, aucune limite de caractères par ligne. Un texte va d'un bord à
  l'autre de sa colonne ou de la page ; à côté d'une photo ou d'un sommaire, il prend toute la place qui reste ; un texte
  centré se remplit d'un bord à l'autre dès la tablette (équilibré sur téléphone). Les formulaires gardent leur
  colonne. L'Atelier garde sa mesure (24,5 em). Corps de texte (`p.t-body`, textes des pages `.prose`) justifiés sur
  tablette et ordinateur, avec césure et dernière ligne au fer à gauche ; alignés à gauche sur téléphone (choix du
  27/10/2026). Chapeaux, notes, textes centrés et lignes courtes (`.t-left`) jamais justifiés.
- Articles du journal et pages légales (22/12, « c'est pas lisible ») : articles en 20 px sur 32 ; titres de rubrique
  de 28 à 32 px, plus près de leur texte que du précédent ; paragraphes de 520 caractères au plus dans les CGV, un petit
  titre par idée ; tableaux à trois colonnes, noms en bas de casse, le détail sous le nom ; sommaire réduit aux
  rubriques sur téléphone.
- Justification sans trou (`components/ui/Justification.tsx`, `lib/typo/cesure.ts`) : sur tablette
  et ordinateur, après l'affichage, les mots de 7 lettres et plus reçoivent leurs coupures possibles
  (motifs de césure du paquet `hyphen`, français ou anglais britannique, trois lettres au moins de
  chaque côté, jamais une majuscule, une adresse, un lien ou un chiffre) ; puis chaque paragraphe
  essaie de très légères variations d'interlettrage (±0,015 em) et d'espace entre les mots
  (−0,025 et −0,05 em depuis le 23/11, 80 % de l'espace au plus serré) tant que le plus grand espace
  dépasse 1,3 fois l'espace normal, et garde celle dont le plus grand espace est le plus petit. Une colonne de moins de 50 caractères
  par ligne, ou un paragraphe dont un espace dépasse encore 2 fois l'espace normal, passe au fer à
  gauche (`data-justif="gauche"`). Rien sur téléphone ni dans l'Édition. Mesure du 27/10 sur
  15 pages et 3 largeurs : plus grand espace médian 1,18 fois l'espace normal (1,68 avant), 90 %
  sous 1,5 (3,02 avant), aucun au-delà de 2 (11,6 avant). Mesure du 24/11 avec Mulish, sur 17 pages
  (textes légaux, Maison, Atelier, FAQ, journal, fiche) à 768, 1024 et 1440 px : 485 paragraphes
  justifiés, plus grand espace médian 1,33 fois l'espace normal (1,45 avec les réglages du 27/10),
  90 % sous 1,71, aucun au-delà de 2.
- Interlettrage (23/11 : aucun espacement artificiel) : titres `-0,01 em` ; textes, navigation,
  liens et boutons au dessin de la police (`--tracking-snug: 0`) ; capitales `0,04 em`
  (`--tracking-label`, la moitié d'avant : l'ouverture que leur dessin demande pour rester
  lisibles) ; `--tracking-wide` `0,08 em` (numéro d'un certificat).
- Chiffres : Mulish a des chiffres alignés ; les prix et les tableaux les demandent
  aussi explicitement (« 70 € », « 9,90 € » ; factures et paiements « 70,00 € »).

### Couleurs

Inchangées : noir `#0A0A0A`, blanc (blanc pur `#FFFFFF` depuis le 20/12, blanc cassé `#F7F6F3` auparavant), gris pierre `#E4E2DD`, gris taupe `#8C8780`.
La dorure fait partie de l'identité dans les mots, les photos et les bijoux, jamais comme couleur de
l'interface.

Noir et blanc depuis le 21/12 (« je veux plus de gris sur tout le site, je veux que ça soit noir et
blanc ») : sur le site public, les textes secondaires (notes, prix, fil d'Ariane, dates, indications)
prennent l'encre sur le blanc et le blanc sur le noir (`--color-ink-soft` et `--color-ivory-soft`
valent l'encre et le blanc) ; les sections gris pierre, le fond des photos et le noir à peine levé du
mode Nuit passent au blanc ou au noir. Pour savoir où l'on est, la façon d'avant (21/12 : « je préfère
le truc d'avant pour savoir où l'on est », un petit point noir essayé le même jour est retiré) : la
page en cours dans la navigation, le filtre, la rubrique ou le réglage choisi restent à l'encre, les
autres s'estompent (`--fg-estompe`). Ailleurs, le gris ne reste que le temps d'un survol, les autres liens s'estompant
comme avant, et dans les indications d'un champ vide. Les liens d'une phrase, qui se
reconnaissaient au gris, passent en Mulish demi-grasse (600, `--font-weight-lien`), sans trait
(« je veux pas de trait, change plutôt la graisse », 21/12) : la graisse les signale (WCAG 1.4.1).
L'Atelier, outil privé, garde ses gris (`styles/admin.css`).

### Refonte « luxe discret » du 05/12 (branche `claude/refonte-luxe`)

Validée par la créatrice le 06/12 ; prime sur les lignes ci-dessous quand elles diffèrent : ambiances qui glissent du blanc au noir au
défilement, photos aux angles droits qui se posent une fois, cartes réduites au nom et au prix,
« Rechercher » en toutes lettres, menus déroulants en vitrine (20/12), pied de page noir. Depuis le 19/12, plus
aucune mention « visuel provisoire » ; depuis le 20/12, blanc pur à la place du blanc cassé, menu blanc
sur le film de l'accueil et sous-menus toujours sur le blanc, bande de navigation comprise, même
au-dessus d'une section noire (mode Nuit inchangé). Depuis le 20/12 (« La vitrine », version A,
« fondu d'ensemble », choisie parmi plusieurs essais filmés), chaque menu déroulant est une feuille blanche
pleine largeur : les liens en colonne à gauche (`--container-card`), puis une rangée de photos, les pièces
de la boutique du plus petit prix au plus grand avec leur nom et leur prix (7 dès 1440 px, 5 dès 1024 px,
3 en dessous), sous le nom de leur collection en petit titre (« Collection Hypnotic Lace », lien vers sa
page, 21/12 : « on voit pas quelle est la collection »). Le menu « La marque » (« Savoir-faire »
jusqu'au 22/12, où il a gagné À propos) n'a plus de vitrine
depuis le 21/12 (« j'aurais juste mis les titres qui sont à gauche, en plein milieu ») : ses trois liens
seuls, côte à côte (« je les aurais mis l'un à côté de l'autre »), au milieu de la feuille (`data-seul`) ; les étapes de confection en mots
(`etapes`, le nom de chaque étape en petit titre) restent possibles dans l'Édition. Le mot survolé de la navigation sert de
titre, aucun titre répété. Ouverture après 120 ms de survol ; le haut de la page, la feuille et son contenu
apparaissent d'un même fondu, sans mouvement (`--dur-panneau`) ; d'une entrée à l'autre, la feuille change
seulement de hauteur et le contenu passe en fondu enchaîné ; tout s'efface ensemble (`--dur-vif`) ; un voile
du fond de la page (`--voile-menu`, 72 %) éclaircit le reste de l'écran. Survol (20/12, « qu'on voie vraiment
qu'on passe dessus ») : la photo sous la souris s'approche lentement (×1,05 en `--dur`), son nom et son prix
passent à l'encre, les autres photos pâlissent (40 %) et leurs noms s'estompent ; au survol d'un
lien ou du nom de la collection, toute la rangée pâlit un peu (60 %) et les autres liens s'estompent ;
une étape survolée reste à l'encre, les autres s'estompent ; animations apaisées : la photo
pâlit sans s'approcher. Réglage dans l'Édition : `vitrine` (`pieces` ou `etapes`, `nombre`) sur l'entrée de
`navigation.json` ; photos chargées une fois la page prête, jamais sur téléphone. Détail, références et écarts aux maquettes : `docs/DIRECTION-ARTISTIQUE-LUXE.md`.
Demande du 06/12 : vrai verre liquide transparent sur la bulle « Une question ? » (`--verre-liquide-*`,
ton selon ce qui passe dessous), et nulle part ailleurs ; le cœur des cartes seul sur la photo, sans
pastille ni voile, un liseré clair à peine visible (`--coeur-lisere`, seconde demande du 06/12 :
« juste le cœur en transparence avec l'image ») ; pilules qui s'enfoncent sous le doigt (`--appui`), cœur qui bat une
fois (`--battement`), barre de défilement fine à la couleur du texte.

Revue du 06/12 (codes des grandes maisons) : les grilles de pièces passent à deux colonnes dès le
téléphone (boutique, sélections, liste d'envies partagée ; la sélection de trois pièces de l'accueil
reste en grandes images) ; la bulle « Une question ? » s'efface pendant la lecture sur téléphone et
tablette (la page descend) et revient dès qu'elle remonte (`html[data-lecture]`) ; la taille portée
par la mannequin (`product.model`, donnée par la Maison) s'affiche sous le choix de la taille.

### Langage des maquettes : les primitives

| Maquette | Primitive | Détail |
| --- | --- | --- |
| Bouton « Submit » (contact, lettre) | `.btn` | capsule noire pleine, sans filet visible, texte blanc cassé 18 px ; au survol le fond s'adoucit à peine (14 %), sans aplat ni inversion (dossier du 02/11) ; mode Nuit et fond noir : capsule ivoire, texte noir. `.btn--capsule` : plus haute et plus longue, pour l'appel principal d'une page (« Prendre rendez-vous »). `.btn--block` pleine largeur, pour le bouton d’envoi de chaque formulaire du site (lettre, contact, connexion au compte : finitions du 06/12) ; sur téléphone (moins de 768 px), tous les boutons du contenu prennent toute la largeur de leur colonne, sauf les liens soulignés, `.btn--compact` et le bouton de la barre d'achat de la fiche, qui partage sa ligne avec le nom et le prix (choix de la créatrice du 07/12 : équilibrés sous le texte, sans casser son bord, plus faciles à toucher ; jamais dans l'Atelier) ; `.btn--outline` action secondaire (filet noir en pilule) ; `.btn--link` lien sans soulignement, qui passe au gris au survol (14/12/2026). `.btn--solid` : ancien nom, identique à `.btn`. Un seul bouton plein par groupe : avant les ressources officielles, `.btn` seul était l'action secondaire, ces usages passent en `.btn btn--outline`. |
| Champs « Prénom * », « E-mail * » | `.field`, `.field__label`, `.field__input`, `.field-row` | sans cadre, étiquette au-dessus en bas de casse, un filet dessous (taupe foncé, 3:1 au moins) ; focus : filet noir doublé, sans décalage, et un contour transparent qui devient l'anneau de focus en contraste forcé ; erreur : filet à l'encre et message `.field__error` écrit sous le champ, sans barre ni pointillés (revue du 06/12 ; l'Atelier garde les siens) ; `.field-row` met deux champs côte à côte dès 768 px |
| Case « Je souhaite m'inscrire » | `.check` | rond au filet de 20 px, comme les cases de l'Atelier (demande du 08/12 : plus de carré, la maquette montrait un carré coché) ; cochée, le rond se remplit d'encre et porte une coche fine à la couleur du fond ; bouton radio (`.check`, `.option`) : le même rond et son point ; anneau de focus de 2 px autour du rond ; la case prend la hauteur d'une ligne de son libellé, le rond tombe au milieu de la première ligne (06/12) |
| Bouton « Fermer » | `BoutonFermer`, `.fermer` | panier, assistante, guide des tailles, recherche et fenêtre d'offre : le mot puis une croix au fil, 16 px, souligné au survol ; le nom accessible commence par le mot visible (« Fermer le panier ») ; les croix posées sur une photo restent des icônes seules (06/12) |
| Interrupteur | `.switch` | pilule au filet de 40 × 24 px et pastille ronde qui glisse ; ouvert, la pilule se remplit d'encre (06/12, à la place du losange) |
| Bandeau cookies | `CookieBanner`, `.consent` | « carte discrète » choisie par la créatrice le 06/12 après la veille des maisons : sur ordinateur, une carte au filet en bas à gauche, « Tout refuser » et « Tout accepter » en deux pilules au filet identiques l'une sous l'autre, « Personnaliser » souligné ; le détail élargit la carte en deux colonnes, « Enregistrer mes choix » seule pilule pleine ; sur téléphone, le même contenu en panneau bas ; titre « Cookies » en petit titre ; là dès la première image de la page depuis le 23/12 (« faut qu'ils arrivent directement »), en fondu seulement quand on le rouvre |
| Pastille « Nouveau » | `.badge` | noire en pilule, texte blanc cassé 16 px ; `.badge--outline` filet seul |
| Logo du pied de page | `.site-footer__mark` | le logo simplifié « AW » (monogramme officiel, 27/10/2026), sans filet dessous depuis le 14/12/2026 (`.rule`, `.rule--ink` et `.rule--center` retirés) |
| Liens du pied de page | `.link.link--quiet` | sans soulignement ; au survol, le lien garde sa couleur et les autres s'estompent (`--fg-estompe`), sans filet (14/12/2026, « la 2 ») |
| Envies sur les photos | `WishlistButton`, `.wish__mark` | petit cœur au fil en haut à droite de la photo, plein une fois gardé (le cœur remplace le losange le 27/10/2026) |
| Panier latéral | `CartDrawer`, `.drawer`, `.cart-line` | photo, nom et prix ; taille et « Retirer » sur une ligne ; délai ; « Quantité » écrit en clair devant − 1 + ; détail des montants dans la zone qui défile, le pied ne garde que le total et « Commander » ; la pièce ajoutée est amenée à l'écran ; finitions du 06/12 : titre du panneau en petit titre (Cormorant Garamond italique), taille, « Quantité », moyens de paiement et total en bas de casse (le total se distingue par sa taille, 18 px), − 1 + dans une pilule au filet fin |
| Fondu entre les pages | `PageTransition`, `.page-fade` | voile blanc (noir de la nuit en mode Nuit) : couvre à la vitesse d'un geste (`--dur-vif`, 0,32 s), puis la page suivante se découvre lentement (`--dur`, 0,8 s ; 0,48 s jusqu'au 20/12, « un éclair blanc ») ; navigation immédiate en animations apaisées |
| Accueil : film d'ouverture et animations | `app/(site)/accueil.module.css` (§ OUVERTURE, § ANIMATIONS), `components/home/SortieFilm.tsx`, `VideoLazy` | film plein écran dès le haut de la page, en-tête posé dessus en blanc avec un voile sombre en haut, rien d'écrit, bouton pause en bas à gauche ; sur ordinateur, le film glisse plus lentement que la page et s'assombrit en la quittant, seule animation de la page ; rien en animations apaisées ni sur téléphone. L'histoire de la Maison montre une pièce en grand (7 colonnes sur 12) à côté du texte, sans le portrait de la créatrice (01/11/2026) |
| Animations au strict minimum | `app/(site)/layout.tsx`, `styles/base.css` | choix de la créatrice du 01/11/2026 (« kitsch, vu et revu », puis « le strict minimum ») : retirés les apparitions au défilement (`RevealObserver`), le fond qui glissait d'une couleur à l'autre (`ThemeShift` : chaque section porte sa couleur), les boutons magnétiques (`Magnetic`), le halo qui suivait le curseur (`LightHalo`), la pose du film, l'ouverture animée de l'enveloppe (revenue le 23/12, ligne suivante) et les points qui pulsaient sur les silhouettes. Restent : sortie du film d'ouverture, fondu blanc entre les pages, survols discrets |
| Page après paiement : enveloppe en dentelle | `Envelope`, `.envelope` (`styles/signature.css` § 8), `.confirmation` (`styles/pages.css`), `public/media/lettre`, `scripts/dentelle` | demande du 23/12, d'après un modèle envoyé (« plus réaliste », « pas un mélange de dentelle », « avec les poils, type Chantilly ») : une seule dentelle de Chantilly noire, trois pans (rabat, dos, devant), bord festonné et cils. Le rabat s'ouvre, la carte sort, passe devant et se pose : une fois, 4 s, en CSS (`--dur`, `--ease`) ; en animations apaisées, sans script et à l'impression, la carte est déjà posée. Seul endroit du site où un texte bouge, à la demande de la Maison. La carte porte le `h1` (« Merci, Alma ») ; en mode Nuit, dentelle blanche et carte noire. Page : l'enveloppe puis la photo de la pièce à gauche, sur la même colonne, les mots à droite ; étapes en colonne (`OrderStages colonne`) ; numéro de création sur le noir. Un paiement en attente ou refusé n'a pas d'enveloppe |
| Fiche d'une pièce | `app/(site)/boutique/[handle]/page.tsx`, `ProductForm`, `CreeePourVous`, `Traceability` | collection et pastille « Nouveau » sur une ligne, nom, prix, « Réalisée à l’unité, rien que pour vous » en demi-gras, accordé au nom de la pièce (`[data-unite]`, `lib/commerce/accord.ts`, 23/12 : « on s’en rend pas forcément compte que c’est des pièces uniques »), accroche, taille (« Trouver ma taille » avec sa règle), puis, pour une pièce en plusieurs couleurs, « Couleur : Noir » et une pastille ronde de 24 px par couleur (`ChoixCouleur`, `.pastille`, 20/12 : la couleur du tissu, `--teinte-*`, bordée d’un filet discret, la couleur choisie entourée d’un anneau à l’encre, cible de 48 px ; la galerie montre les photos de la couleur, qui se posent en fondu quand on en change, l’adresse la garde, `?couleur=noir`) et bouton ; juste dessous, le bloc « Créée pour vous » (cahier du 23/11/2026) entre deux filets : petit titre, une phrase, trois repères (confectionnée une à une, un numéro de création qui n’appartient qu’à elle, vérifiée avant son départ : la pièce unique, 14/12), chacun avec sa petite icône (ciseaux, étiquette, coche), le délai de confection dit une seule fois avec l’horloge (« Délai de confection : …, avant l’expédition. », `data-delai`) ; icônes au trait un peu plus appuyé que celui de l’en-tête (`--icone-trait-appuye`, 1,5 px), en face de la première ligne (20/12 : retirées un temps, remises à la demande de la créatrice, l’étiquette à la place du losange) et le lien « Découvrir la confection » (20/12) vers `/sur-commande#etapes` ; tout le reste dans des rubriques fermées (la pièce, matières, fabrication avec le certificat, livraison) ; la rubrique des matières s’ouvre sur le titre « Composition », puis « Entretien », leurs lignes sans puce (20/12). Le message de taille n'apparaît qu'une fois la taille choisie ou oubliée (retour « trop de texte, brouillon », 01/11/2026). Galerie (`ProductGallery`, `lib/commerce/galerie.ts`, 21/12) : toutes les photos en portrait 2:3 ; sur ordinateur, la première photo et la loupe sur toute la largeur, les autres par deux, et une photo sans voisine sur toute la largeur (jamais une petite photo à côté d’un vide) ; la loupe se pose sur la photo de détail là où elle est, sans la répéter. Les photos déposées dans l’Atelier sont préparées au dépôt (`lib/commerce/photos-pieces.ts`) : portrait 2:3 en prolongeant un fond uni, 2 400 px au plus et une copie de 960 px pour les téléphones |
| Prendre rendez-vous | `app/(site)/rendez-vous/`, `components/appointments/PriseDeRendezVous.tsx`, `BookingForm` | photo pleine largeur sous la navigation (64 % de la hauteur de l'écran, 78 % sur ordinateur), puis section noire centrée : titre, texte (648 px au plus), bouton `.btn--capsule` ivoire et sa petite phrase. La réservation s'ouvre à la place du bouton, en colonne de 46 rem alignée à gauche ; le rendez-vous, le jour et l'heure en pastilles. Section noire aussi en mode Nuit (`data-nuit="noir"`, dossier du 02/11/2026) |
| Chapeau centré | `PageHeader leadCentre`, `.page-head__lead--centre` | page « À la demande » : le chapeau se centre sur l'axe du titre sur tous les écrans, jamais justifié (dossier du 02/11/2026) ; depuis le 06/12, sur toute la largeur de la page (`--measure`), en lignes équilibrées |
| Textes courts centrés | `p.t-center`, `.page-head--center .page-head__lead`, têtes de section centrées | chapeaux, introductions et notes centrés : toute la largeur de la page, remplies d'un bord à l'autre dès la tablette, équilibrées sur téléphone (`--measure`, demandes du 06/12 et du 22/12 : « que le texte remplisse la largeur de la page ») ; les textes posés à côté d'une photo prennent toute leur colonne (22/12), et les longs textes de lecture (CGV, journal) remplissent la leur depuis le 14/12 ; un formulaire dans un bloc centré garde la largeur d'une colonne de texte |
| Rythme vertical | `--space-block`, `--space-section`, `.section`, `.section--tall` | resserré le 06/12 (« réduire tous les espaces vides, un site homogène ») : 32 → 48 → 64 px entre deux blocs ; chaque section en garde autant au-dessus et au-dessous, si bien que deux sections sont séparées par 64 → 96 → 128 px partout ; la grande section (`.section--tall`) suit le même rythme ; tête de page, pied de page, fiche produit, journal et grilles sur les mêmes mesures ; une section restée vide ne laisse aucun blanc |
| Étapes de confection (« Made to Order ») | `app/(site)/sur-commande/Frise.tsx`, `frise.module.css`, `Espaces.tsx`, `espaces.module.css`, `Delais.tsx`, `sur-commande.module.css` | cahier du 23/11/2026, refonte du 07/12 (« rajoute des photos pour éviter que ça fasse trop texte »), frise chronologique du 21/12 (« revoit la page savoir-faire qu'elle fasse moins IA », puis « refait une frise chronologique », le sens laissé au choix) : sous l'ancre `#etapes`, le titre et l'introduction centrés sur toute la largeur de la page, sans petit sur-titre (« le texte en haut ne fait pas toute la page »), puis la frise : sur ordinateur, les cinq étapes côte à côte, de gauche à droite, leurs photographies de l'atelier en noir et blanc en une rangée à la même hauteur (4:5), puis une ligne fine à l'encre qui court sur toute la largeur, un point de 8 px (`--size-repere`) au début de chaque étape, et dessous le nom de l'étape en petit titre italique et son texte, chacun sur la même ligne que ceux des autres étapes (sous-grille) ; version épurée du 21/12 (« trop chargé », « la version 2 ») : la grande phrase de chaque étape n'est plus montrée (elle reste dans le document), les textes de la frise au fer à gauche, sans césure ; sur téléphone et tablette, la ligne descend le long des étapes, un point devant chaque nom, la photo sous le nom. Ni numéro, ni icône, ni alternance gauche, droite. Juste sous la frise, les délais côte à côte : le temps de confection, puis la livraison après l'expédition (plus de section à part depuis le 14/12), en tableau depuis le 21/12 (« structure le texte avec pourquoi pas un tableau », « le A ») : titre en petit titre, une ligne par famille de pièces ou par mode de livraison, le nom à gauche et la durée à droite, un filet fin à l'encre entre les lignes, au-dessus de la première et sous la dernière, seuls filets du site public avec ceux des champs ; une note dessous, alignée d'un tableau à l'autre ; la note sur les commandes de plusieurs pièces est retirée. L'engagement, le suivi et le conseil sous leur titre, côte à côte sur le blanc, chacun son nom en petit titre, sa phrase, son texte et son lien (plus de cartes numérotées sur un fond gris, ni de carrousel, ni de flèches). Mots officiels inchangés. Rien ne bouge au défilement. La page L'Atelier (`app/(site)/atelier`) : le titre du chapitre, la phrase de la créatrice et le texte au milieu de la hauteur de la photo, alignés sur le bord du titre, la photo à droite, toujours du même côté |
| Sommaire des pages légales | `LegalView`, `.legal__toc` | deux niveaux (rubriques numérotées quand les titres ne le sont pas, intertitres en retrait) ; à gauche du texte et toujours visible sur ordinateur, au-dessus sur téléphone |
| Cartes de la page collection | `.media--card`, `.product-card__media` | photo aux angles arrondis (16 px) ; `.media--soft` pour les vignettes (8 px) |
| Carte « Le body Aura, 70 € » | `components/commerce/ProductCard.tsx`, `.product-card__body` | sous la photo, au fer à gauche : la pastille « Nouveau », le nom dans la police des textes, 18 px (`.t-body`), le prix à la ligne, puis le délai de fabrication (`.product-card__lead`) |
| Titres « Contact », « Collection Hypnotic Lace » | `PageHeader` (`.page-head--center`) | très grand titre en Cormorant Garamond Light, centré ; `align="left"` quand une photo ou un formulaire l'accompagne ; `giant` pour les pages éditoriales |
| Filtres « Catégorie + », « Prix + » | `.disclosure` | intitulé en bas de casse, sans filet (14/12/2026), « + » fermé, « − » ouvert ; le volet s'ouvre en glissant et son contenu se pose en fondu, et se referme de même (20/12 ; dans tous les navigateurs depuis le 22/12, « ça fait brusque » : `lib/deploi.ts`, 0,8 s pour s'ouvrir, 0,48 s pour se refermer, posé une fois pour tout le site par `VoletsDoux` ; les sous-menus du téléphone, le panneau « Filtrer », le récapitulatif de la commande, « Lire la suite », les champs du cadeau, les conditions du privilège et « Personnaliser » des cookies suivent la même règle) ; le choix à l'encre, les autres options estompées (`--fg-estompe`, 21/12 : « je préfère le truc d'avant pour savoir où l'on est ») ; les pièces de la collection et de la boutique toujours rangées du plus petit prix au plus grand, sans choix de tri (15/12/2026, « automatique […] pas besoin de filtre ») ; `.disclosure--question` (FAQ) : question en Cormorant Garamond italique 25 / 32 px |
| Questions fréquentes | `app/(site)/faq/page.tsx`, `ThemesFaq.tsx`, `faq.module.css` | modèle envoyé par la créatrice le 22/12/2026 (« des lignes fines entre chaque question », « garder le + et − au bout », « pas de photos ») : en haut, les trois thèmes en colonnes égales posés sur la première ligne (police des titres sur ordinateur, Mulish sur tablette et téléphone), le thème ouvert à l'encre avec un trait plus épais (3 px) qui glisse sous lui, les autres estompés ; dessous, les questions sur toute la largeur, une ligne fine entre chacune, « + » ou « − » au bout, sans aucune photo ; la réponse se déplie comme tous les volets du site ; une adresse peut viser une question (`/faq#livraison-frais`) ; la bulle « Une question ? » se retire tant que la liste occupe le bas de l'écran, pour ne pas couvrir les signes ; sans script, tous les thèmes l'un sous l'autre |
| Navigation « Accueil », « Collections ⌄ » | `.link`, `.t-nav` | police des textes, 18 px, en bas de casse, sans interlettrage ajouté ; la page en cours (ou celle qui contient la sous-page en cours) à l'encre, les autres estompées (`--fg-estompe`, 21/12/2026 : « je préfère le truc d'avant pour savoir où l'on est »), sans soulignement (14/12/2026, « plus de traits du tout ») ; au survol (souris seulement), l'entrée visée garde sa couleur et les autres liens de l'en-tête et du menu s'estompent (`--fg-estompe`), sans filet qui se dessine (14/12/2026, choix de la créatrice parmi quatre essais filmés) |
| En-tête du site | `components/layout/Header.tsx`, `Menu.tsx` (`HeaderBar`) | collant : le logo entier centré au-dessus des cinq entrées centrées, puis, au défilement, une bande compacte avec le monogramme et la même navigation ; navigation visible dès 768 px, menu plein écran (`<dialog>`) sur téléphone ; sur l'accueil (`data-accueil`, 01/11/2026), l'en-tête est posé en blanc sur le film d'ouverture et ne prend pas de place dans la page, et le téléphone montre aussi le logo entier (80 px) au-dessus de la bande ; entrées dans `content/site/fr/navigation.json` ; menus déroulants en vitrine depuis le 20/12 (feuille blanche, liens en colonne à l'encre, rangée de photos des pièces, ou les étapes de confection en mots, voir plus haut ; `Header.tsx` lit les pièces et les étapes, `HeaderBar` les montre) ; bas du menu du téléphone : sans filet (14/12/2026), « Prendre rendez-vous », « Mon compte » et « Instagram » en petit (`raccourcis` dans `navigation.json`) ; à droite (07/12) : la petite icône de compte (lien vers `/compte`, nommée « Compte » pour les lecteurs d’écran), après la loupe de « Rechercher » sur tablette et ordinateur (le mot seul dès 1440 px, où la place ne manque plus), avant « Panier » sur téléphone, où elle cède la place à « Panier (1) » dès qu'une pièce est au panier (moins de 480 px : sinon elle touchait le logo, qui garde ses 48 px ; le compte reste dans le menu) ; entrées du menu du téléphone en Mulish Light 25 / 32 px (07/12 : la police des titres y « faisait bizarre » ; Light depuis le 14/12 : « même les petits titres sont en gras »), toutes à l'encre (21/12), sans soulignement, sans cadre de focus quand le menu s’ouvre au doigt (le focus va au panneau ; au clavier, il va à la première entrée) |
| Fenêtre « Profitez de votre privilège » | `components/marketing/FenetrePrivilege.tsx`, `.privilege` | feuille au filet fin, centrée sur ordinateur, posée en bas de l’écran sur téléphone ; au-dessus du titre, l’avantage en très grand dans la police des titres (« 10 % », chiffres alignés, 56 puis 96 px) et la ligne qui le précise en chapeau, sans aplat ni couleur (07/12 : « pas assez marquant », puis « reste épuré ») ; mode Nuit sur un noir à peine levé (`--color-night-soft`) ; consentement à la taille des notes ; bouton sur toute la largeur au téléphone ; aucun cadre de focus à l’ouverture |
| Chevron « ⌄ » des menus | `components/ui/Chevron.tsx`, `.chevron` | le signe n'existe dans aucune des deux polices : trait fin en SVG, à la couleur du texte, décoratif (l'état est porté par `aria-expanded`) |
| Icônes au fil | `components/ui/Icon.tsx` (tracés : `components/ui/icones.ts`), `.icone` (20 px), `.icone--l` (24 px), `.link--icone` | un seul jeu, sans bibliothèque (cahier du 23/11/2026) : trait de 1 px quelle que soit la taille, sans remplissage, à la couleur du texte (mode Nuit automatique), décoratives (`aria-hidden`) ; famille de couture (ciseaux, horloge, colis, coche, étoffe, règle, enveloppe, cintre, aiguille, domicile, étiquette) employée seulement là où elle aide : les cinq étapes et les délais de Savoir-faire, les repères du bloc « Créée pour vous » de la fiche, la règle de « Trouver ma taille », le colis de la livraison dans le panier, l'enveloppe de l'e-mail sur Contact ; jamais une icône par ligne. `.link--icone` : le filet ne souligne que les mots et la zone sensible gagne 8 px en haut et en bas |
| Lettre « Suivez-nous » (maquette NEWSLETTER) | `NewsletterBlock`, `NewsletterForm` (`components/ui/NewsletterForm.tsx`) | surtitre, titre et formulaire complet (Nom, Prénom, E-mail, Téléphone facultatif, consentement, `.btn--block`) ; version compacte (`compact`) : e-mail et consentement, dans le pied de page, sur l'accueil et dans les blocs de l'éditeur (07/12 : une seule version visible, la courte ; le formulaire complet ne sert plus qu'à la page Bientôt) ; textes dans `content/site/fr/site.json` (clé `lettre`) |
| Intitulés « LA MARQUE », « SERVICE CLIENT » | `.t-label`, `.eyebrow` | capitales 16 px, interlettrage léger (0,04 em) |
| Tailles, options | `.chip`, `.segmented` | pilules au filet, pleines une fois choisies |
| Prix « 70 € » (« 9,90 € » avec des centimes) | `.price` | 18 px, chiffres alignés |
| Nom de pièce « Le body Aura » (cartes, lignes) | `.t-body` ou la classe de la carte | police des textes, 18 px, comme la maquette ; jamais la police des titres sous 25 px |
| Logo | `components/brand/Logo.tsx`, `.logo-mask` | fichier officiel en masque, couleur du texte ; proportions du fichier (708:293 pour le logo entier, 380:325 pour le monogramme) ; le conteneur fixe la hauteur (`--logo-h` : `--size-logo`, 48 px, dans l'Atelier, le bon de livraison et le pied de page ; jamais moins, sinon « PARIS » devient illisible) ; nom accessible « Awrea Paris » ; e-mails : le fichier PNG (`awrea-logo-blanc.png` sur la bande noire), jamais une police |

Chaque primitive suit le mode Nuit par les rôles de couleur (`--fg`, `--bg`, `--fg-soft`, `--line`)
et les animations apaisées par la durée unique (`--dur`). Trois vitesses en découlent (revue du 13/12) :
`--dur-vif` (0,32 s) pour la réponse d'un geste (survols, flèches, cases, fermeture d'un panneau),
`--dur-panneau` (0,48 s) pour l'ouverture du panier et de la recherche, `--dur` (0,8 s) pour les photos
et les fondus, `--dur-ambiance` (1 s) pour le fond qui passe au noir du soir ; une seule courbe, `--ease`,
qui part vite et se pose sans rebond.

Les photos arrivent en « fondu léger » (21/12 : choix de la créatrice parmi quatre façons filmées sur
téléphone, à la place du « tombé » qu'elle n'aimait pas) : une photo qui arrive à l'écran passe de
transparente à nette (1,2 s) pendant que l'image se pose dans son cadre (de 104 % à 100 %, 1,6 s), une
seule fois (`components/signature/ApparitionPhotos.tsx`, `.media[data-apparition]` dans
`styles/signature.css`). Les photos d'une même rangée arrivent à la fois. À l'arrivée sur le site, les
photos déjà à l'écran s'affichent aussitôt ; d'une page à l'autre, celles de la page qui arrive se
fondent quand le voile du fondu se lève (`VOILE_LEVE`, `lib/motion.ts`).
La seconde photo d'une carte (survol, `data-survol`) et les photos hors de l'écran sur le côté n'en ont pas.
Au survol d'une pièce, la seconde photo se pose et la photo s'approche
lentement (6 % en 1,6 s). Les textes ne bougent jamais ; rien en animations apaisées ; le
menu (« La vitrine », fondu d'ensemble) ne change pas.

Jamais de clignotement (28/12, « quand on passe vite, des fois ça clignote ») : une photo ou un lien ne pâlit
pas puis ne se rallume pas quand la souris traverse un intervalle. Trois règles à garder (contrôlées par
`tests/e2e/clignotement.spec.ts`) : les zones de survol voisines se touchent (`::after` à cheval sur
l'intervalle) ; un survol attend `--attente` (0,1 s) avant de changer le reste, et `--attente-retour` (0,2 s)
avant de revenir ; ce qui couvre l'écran est une vraie boîte à sa taille, jamais une bordure peinte
hors d'une boîte vide (Safari ne la montre qu'à la fin du fondu). Au clic sur une pièce, le menu reste en place
jusqu'à ce que le voile couvre tout (`VOILE_PLEIN`). La seconde photo d'une carte n'arrive que chargée
(`components/ui/PhotosPretes.tsx`). En revenant en arrière, les photos déjà vues sont là aussitôt, sans fondu.

Fiche d'une pièce (22/12, « alterne le noir et blanc en fond quand on défile la page ») : le fond est
blanc pour la pièce, passe au noir quand « Créée pour vous » arrive au milieu de l'écran, revient au
blanc pour « Pour l'accompagner » et finit dans le noir du pied de page ; tout s'inverse en mode Nuit. Le
seuil est l'élément marqué `data-soir` (`components/signature/Ambiance.tsx`). Pendant la seconde du
glissement, les boutons suivent exactement le fond (`data-ambiance-glisse`). Au survol d'une taille
(même demande), l'encre monte dans la pastille en 0,32 s et la lettre passe au clair ; elle reste
pour la taille choisie (`.size-picker .chip`, `styles/commerce.css`).

Page À propos (22/12, « la typo est trop grosse ») : la devise prend la taille d'un titre de section (32 à
56 px), le texte d'ouverture et la première phrase de chaque moment celle d'un titre de bloc (28 à 32 px).

### Contrôles automatiques

- `npm run audit:tokens` : valeurs en dur, italique hors de la police des titres, police des
  textes sans style droit, police des titres sous 25 px, polices retirées (Fraunces depuis le
  07/12, Instrument Serif, Inter Tight, General Sans) et police du logo (code, contenus, gabarits
  d'e-mails de Supabase), pile des textes (`var(--font-mulish)`), Mulish préchargée,
  Avenir ou Avenir Next appelée nulle part (piles, déclarations, code, gabarits d'e-mails), arrondis
  hors des tokens `--radius-*`, tailles de texte sous 16 px, interlignages des tokens hors de la
  grille, fichiers de `styles/fonts`.
- `tests/e2e/homogeneite.spec.ts` (avec `tests/e2e/design-audit.ts`) : sur téléphone, tablette et
  ordinateur, seulement deux piles de polices (Cormorant Garamond ; Mulish),
  l'italique réservé aux titres en Cormorant Garamond, aucun texte sous 16 px, interlignages des paragraphes dans la
  police des textes sur la grille de 8 px, entre 1,45 et 1,8 (1,6 pour les chapeaux), grille de 8 px, paragraphes alignés à gauche sur téléphone, justifiés au-delà
  seulement sans espace de plus de 2 fois l'espace normal et avec 50 caractères par ligne au moins,
  chaque paragraphe sur toute la largeur de sa colonne (22/12), et
  chaque texte aligné sur le bord de son titre (2 px près) ; et les polices téléchargées : Cormorant
  Garamond et Mulish préchargées, jamais Fraunces ni Avenir.

## Atelier : interface d'outil (09/11)

Statistiques (23/12, « des stats avec des courbes, pas sur tout ») : une seule courbe, les visites, à
l'encre sur des graduations discrètes (`CourbeVisites`, sans bibliothèque), un repère au survol, au doigt ou
au clavier, et tous les nombres dans un tableau replié. Les pièces se rangent par vues, paniers ou ventes
(`ClassementPieces`), avec une barre fine (`.barre`) pour le nombre choisi. La Vue d'ensemble reprend la courbe seule.
Période (23/12, « je le trouve pas intuitif, il manque un truc pour changer l'année ») : Semaine, Mois ou Année dans une
pilule, le choix en noir comme dans le menu ; à côté, deux flèches et des listes du navigateur (`ChoixPeriode`). Le choix
change sous le doigt, les anciens chiffres s'estompent, les nouveaux arrivent. Dessous, provenance et âge côte à côte.

Depuis le 23/12 (demande de la créatrice), l'Atelier n'a plus de soulignement ni de filet entre les lignes :
liens en demi-gras, une ligne de tableau sur deux à peine teintée, 24 px entre deux éléments d'une carte. Au survol,
le geste des menus du site (l'entrée survolée à l'encre, les autres estompées) ; tous les volets s'ouvrent en douceur
(`VoletsDoux`). Restent le cadre des cartes et des pastilles, la ligne des champs et les documents imprimés.

Demande de la créatrice : l'Atelier « trop compliqué, trop de texte, brouillon », « une bonne typo
bien lisible, du Arial, je parle que pour l'Atelier ». Le site public ne change pas. Dans l'Atelier
seulement (`.admin` et `.admin-login-shell`, bloc « INTERFACE SIMPLE ET LISIBLE » en tête de
`styles/admin.css`, dernier bloc du même fichier) :

- police système de l'appareil (`--font-ui` : San Francisco sur iPhone et Mac, Segoe sur Windows,
  Roboto sur Android, Arial en dernier recours), sans téléchargement ; titres en demi-gras droits ;
- tailles d'outil (`--ui-*` dans `styles/tokens.css`) : texte à 16 px sur 24 px, titres de 20, 24 et
  32 px ; 14 px pour les seuls mots de la barre d'onglets du téléphone, pour que les cinq tiennent
  sur 360 px ;
- aucune capitale espacée (menu, en-têtes de tableau, étiquettes, pastilles d'état) ;
- menu : intitulés de groupe discrets (14 px, gris, romains), entrées en medium (500) avec une icône
  au trait (`components/admin/AtelierIcone.tsx`), la page en cours en noir plein ; sur téléphone,
  l'icône au-dessus de chaque mot de la barre d'onglets, l'onglet en cours sur une pastille teintée ;
- chaque bloc posé comme une carte claire sur un fond gris très doux ; pastilles d'état en petits
  cartouches aux coins arrondis (les pilules restent aux boutons, qu'on touche) ;
- textes d'aide coupés au plus court, détails repliés (« Les autres rôles » des agents, protections,
  journal des connexions).

**Codes promo** (28/12, `components/admin/CodesPromo.tsx`, `.promo*`) : un seul bouton, « Créer un code »,
puis la liste en trois cartes, « Actifs », « À venir », « Terminés ou arrêtés ». Chaque code se lit de gauche à
droite : la réduction en grand, le code en demi-gras, ses conditions en une phrase, ce qu'il a donné, puis les
gestes en mots. Pas de pastille « Actif », le titre de la carte le dit déjà. La fiche remplace le bouton, dans une
carte, avec l'exemple en vraies pièces sous la réduction ; le reste est replié sous « Plus de réglages ». Sur le
site public, rien ne change d'aspect : ni bannière, ni prix barré, seulement la ligne du code dans le panier.

Les classes de texte du site (`.t-h1`, `.t-label`…) lisent les variables redéfinies : aucun
composant n'a sa propre police. `tests/e2e/homogeneite.spec.ts` ne contrôle que le site public.

## Propositions de design antérieures

Les trois directions artistiques d'octobre 2026 (dentelle, atelier, édition) restent documentées
dans `docs/equipes/design/` avec leurs captures dans `docs/design/`. Leur laboratoire (`app/(lab)`)
a été retiré du site à l'arrivée des ressources officielles ; il est conservé sur la branche
`archive/avant-ressources-officielles`.
