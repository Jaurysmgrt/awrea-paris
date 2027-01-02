# Journal de construction — AWREA PARIS

## Étape 1 — Plan
- Lecture du dépôt existant : ancien site statique (`index.html` 1,3 Mo, 9 photos en base64). Archivé dans `legacy/`.
- Rédaction de `PLAN.md` (architecture, design system, pages, signatures, IA, SEO, tests).
- Branche de travail : `claude/awrea-site`.

## Étape 2 — Socle, design system, page d'accueil
- Next.js 16 (App Router, Turbopack) + TypeScript strict + Tailwind CSS v4, GSAP 3.15, Lenis, OGL, SDK Anthropic, zod.
- **Pipeline média** (`scripts/build-media.py`, `npm run media`) :
  - les 9 photos de l'ancien site sont extraites dans `media-src/placeholders/`, étalonnées en duotone
    noir #0B0B0B / ivoire #F4F1EB et recadrées en 36 visuels provisoires (WebP 480 / 960 / 1200) ;
  - texture dentelle procédurale raccordable (tulle hexagonal, rosaces brodées, rinceaux) en ivoire, or, noir + masque ;
  - texture papier (sections « lettre ») et grain ;
  - vidéos de démonstration H.264 générées par ffmpeg (hero desktop 1280×720 / mobile 540×960, 8 vidéos produit,
    4 vidéos atelier) + images de remplacement. Poids total des médias ≈ 6 Mo.
- **Design system** unique dans `styles/tokens.css` : 4 couleurs (palettes Tailwind par défaut supprimées),
  4 familles typographiques en variables, échelle typographique fluide `step--2 → step-6`, échelle d'espacements
  unique `3xs → 3xl` + gouttière, 3 durées et 2 courbes de mouvement (lues aussi par GSAP via `lib/motion.ts`),
  aucun arrondi, aucune ombre. Miroir TypeScript `styles/tokens.ts` pour les contextes sans CSS.
- Composants du design system (`styles/components.css`) : conteneurs, sections à thème, typographie, boutons
  (remplissage qui tombe comme un tissu), liens soulignés au fil, champs, cases carrées/losanges, puces de taille,
  médias, prix, badges, fil d'Ariane, panneaux dépliants, tableaux. Paragraphes justifiés + césure française.
- Contenus séparés du code : `content/brand/identity.ts` (source unique nom/description/liens), `content/brand/voice.md`
  (référence de ton unique pour site, assistant et agents), `content/fr/*` (pages, FAQ, Journal, légal),
  `content/settings.ts` (livraison, emballage, codes de démo, guide des tailles), `data/demo/*` (8 pièces, 2 collections, 3 silhouettes).
- Couche commerce à deux pilotes (`lib/commerce`) : démo locale (avec surcouches persistées pour stocks/prix/fiches
  publiées par les agents) et Shopify Storefront API (produits, collections, panier Cart API). Panier démo en cookie.
- Persistance clé-valeur (`lib/store`) : fichier local `.data/` ou Upstash Redis REST en production.
- Socle front : en-tête (masquage au défilement, couleur qui suit la scène), menu plein écran noir avec lumière dorée,
  pied de page, bandeau cookies RGPD (refuser aussi simple qu'accepter), panier latéral en `<dialog>` natif,
  liste d'envies, défilement doux Lenis synchronisé à ScrollTrigger, apparitions au scroll.
- Signatures déjà en place : lumière dorée (1), révélation en dentelle de la vidéo d'ouverture (2),
  transition drapée WebGL OGL avec ourlet doré et repli en fondu (3), certificat d'édition (5),
  shop the look (7), alternance noir/ivoire au scroll (9).
- Page d'accueil complète : ouverture vidéo, collection en cours, pièces phares (grille asymétrique), manifeste en
  calligraphie, shop the look, aperçu atelier vidéo, lettre/newsletter sur papier, flux Instagram (consentement).
- Vérifications : `tsc` OK, `next build` OK, captures 1440 px et 390 px sans débordement horizontal.
- Corrections : thèmes de section passés en `@layer base` (ils écrasaient la bascule), pied de page intégré à la
  bascule, scène « perle » ajoutée, titre H1 de l'ouverture élargi.

## Étape 3 — Toutes les pages
- Pages publiques avec données de démonstration : collections (+ page par collection), boutique (grille asymétrique,
  filtres catégorie / taille / disponibilité, seconde image au survol), fiche produit (galerie, vidéo, loupe, certificat
  d'édition, tailles, guide des tailles, matières et entretien, « Fait main à Paris », compléter la silhouette, liste
  d'envies, précommande avec délai, liste d'attente), silhouettes achetables, La Maison (lettre manuscrite), L'Atelier
  (carnet de croquis, vidéos), Journal (+ articles), Presse, Contact et rendez-vous, FAQ, livraison et retours, pages
  légales, compte, liste d'envies, page introuvable.
- Correction : aucune information d'entreprise inventée (année de création, adresse, arrondissement retirés ;
  champs « À COMPLÉTER »), articles grammaticaux par catégorie dans les textes générés.

## Étape 4 — Interactions signature
- Les neuf signatures en place : lumière dorée (1), dentelle de l'ouverture (2), transition drapée WebGL (3), lettre
  manuscrite au scroll signée « La Créatrice » (4), pièces numérotées « N° 3 / 5 » et pièces restantes (5), loupe
  dentelle (6), shop the look (7), enveloppe de confirmation (8), alternance noir/ivoire (9).
- Toutes coupées sous `prefers-reduced-motion`, adaptées au tactile (appui long pour la loupe, dérive de la lumière).
- Corrections : la transition drapée ne bloque plus les clics des liens (fermeture du panier), l'enveloppe laisse
  sortir la lettre au-dessus du rabat.

## Étape 5 — Panier et parcours d'achat
- Panier latéral (`<dialog>` natif), livraison offerte au-delà du seuil, emballage cadeau + message, codes promo et
  cartes cadeaux de démonstration, tunnel court sans compte en mode test (cartes de test acceptée et refusée),
  stocks par taille, numéros d'édition attribués à la commande, e-mail de confirmation, enveloppe animée.
- Pilote Shopify : Cart API et checkout Shopify (carte, Apple Pay, Google Pay, PayPal, paiement en plusieurs fois).
- Tests e2e du parcours complet (bureau + mobile).

## Étape 6 — Assistante IA clientes
- Claude en streaming avec outils (catalogue, fiche, guide des tailles, livraison, suivi de commande protégé par
  l'e-mail, transmission à l'atelier), contexte de marque mis en cache, repli serveur en cas de refus, mode
  démonstration sans clé, vouvoiement, interface au design de la maison.

## Étape 7 — Agents de gestion et tableau de bord « Atelier »
- Politique d'autonomie centralisée : le quotidien est exécuté, l'argent et l'irréversible (remboursement, prix,
  suppression, lettre à toute la liste) attendent une validation en un clic.
- Six agents (Catalogue avec vision, Service client, Commandes et stock, SEO et visibilité IA avec audit, Contenu,
  Rapport), journal d'actions, déclencheurs par évènement (`after()`), Vercel Cron, tableau de bord protégé
  (`proxy.ts`), tests e2e.

## Étape 8 — Référencement Google et IA
- Sitemap (avec langues), robots (robots d'IA autorisés, espaces privés exclus), manifeste, `llms.txt` et
  `llms-full.txt` générés depuis les mêmes données que les pages, données structurées (Organization + Instagram,
  WebSite, Product, Offer, BreadcrumbList, FAQPage, Article), un H1 et des métadonnées uniques par page.
- Audit SEO de l'agent : 99/100 sur 28 pages.

## Étape 9 — Tests finaux et performance
- Tests responsive sur 7 largeurs (360 → 1920) : 168/168 ; accessibilité axe (WCAG 2.1 AA) et parcours : 41/41.
- Audit d'homogénéité automatique (`npm run audit:tokens`) : aucune valeur en dur hors du design system.
- Performance mobile (Lighthouse, mesure simulée 4G lente) : la page d'accueil passait à 52 à cause de transitions
  de couleur relancées à chaque image et de sections hors écran animées au chargement. Corrections : bascule de scène
  instantanée au chargement, scène initiale en CSS, transitions de couleur réservées au survol, animations sur le
  compositeur, textures divisées par deux, GSAP / assistante / panier chargés à la demande, préchargement à
  l'intention, seconde image des cartes jamais téléchargée sur mobile, contenu visible jamais masqué en attente
  du JavaScript. Résultat : 92 à 97 en performance mobile, 100 en accessibilité, bonnes pratiques et SEO
  (bureau : 97 à 99).

## Ajouts au cahier des charges — reprise
- Bandeau cookies refait : ivoire, filet doré, fondu discret, « Refuser » et « Accepter » à égalité, quatre
  catégories, choix valable 13 mois, preuve enregistrée côté serveur, « Gérer mes cookies » dans le pied de page.
- Limitation de débit partagée entre instances (connexions, assistante, consentement).
- Base clientes Supabase (schéma, sécurité par ligne testée dans un PostgreSQL embarqué), comptes sans mot de passe
  (code e-mail, Google, Apple), RGPD en libre-service (export, suppression), segments et e-mails automatiques,
  mesure et publicité seulement après accord, ventes par source.
- Double authentification obligatoire de l'Atelier (TOTP vérifié sur les vecteurs de la RFC 6238, codes de secours,
  anti-rejeu), Turnstile sur les formulaires, limitation des tentatives partagée entre instances.
- Pages légales refaites (mentions légales, propriété intellectuelle, CGV avec garanties légales et formulaire type,
  CGU, confidentialité, cookies, notice de l'assistante IA, livraison et retours) : sommaire cliquable, date et
  version, texte justifié, tableaux lisibles sur mobile. Aucune information d'entreprise inventée : registre unique
  `content/legal/fields.ts`, repères dorés « [À COMPLÉTER] » sur le site, liste générée dans `LEGAL-A-COMPLETER.md`
  (`npm run legal:todo`). Fonction de rétractation en ligne en deux étapes avec accusé de réception immédiat.
  Cases d'acceptation : CGU à la création du compte, CGV à la commande (et jointes au panier Shopify).

## Tendances design 2026, règles « épuré et luxueux », sécurité — en cours
- Veille (Awwwards : Max Mara, Detroit Paris, Gucci, Miu Miu, Lacoste, Brunello Cucinelli) consignée dans
  `docs/VEILLE-DESIGN-2026.md`, avec les décisions prises pour la maison. SiteInspire et Godly n'étaient pas
  joignables depuis l'environnement de travail.
- Mode Nuit noir et or complet : « Jour · Nuit · Auto » au pied de page et dans le menu (« Auto » suit le réglage du
  téléphone), appliqué avant le premier affichage, un seul fondu lent au changement ; option « Animations apaisées ».
- En-tête réduit à cinq entrées (Menu, Boutique | Rechercher, Compte, Panier) ; liste d'envies, collections,
  silhouettes, journal et rendez-vous dans le menu plein écran.
- Recherche plein écran instantanée (pièces, collections, Journal, pages, réponses de la FAQ), sans accents ni
  majuscules, raccourci « / », page `/recherche` qui fonctionne sans JavaScript (non indexée), action de recherche
  déclarée à Google, squelettes ivoire pendant le chargement.
- Titres géants écrits lettre à lettre sur les pages éditoriales (le crénage du Bodoni est conservé), titres
  calligraphiés tracés à la plume ; coulisses « Dans l'atelier » (prise de mesures, découpe de la dentelle, point
  invisible, finitions) sur chaque fiche et après la commande ; vidéo au survol des cartes, téléchargée seulement au
  premier survol ; boutons principaux magnétiques et discrets ; transition de page sans monogramme (un fil d'or).
- Prix sobres : plus aucun prix barré (une vente privée s'annonce par un texte avec le prix de référence légal).
- Un seul appel à l'action par section (confirmation, page introuvable : le second choix devient un lien discret).
- Éco-conception : empreinte de la visite au pied de page (octets réellement transférés × facteur du modèle
  Sustainable Web Design v4, précalculé avec CO2.js — `npm run eco:constants`), région Vercel Paris (`cdg1`).
- Sécurité (première partie) : en-têtes stricts (CSP, HSTS avec préchargement, X-Frame-Options, nosniff,
  Referrer-Policy, Permissions-Policy, COOP), une seule version du domaine (redirection permanente www ↔ sans www),
  contrôle d'origine contre le CSRF sur toutes les routes d'API qui modifient des données, tâches planifiées
  authentifiées en temps constant. Vérifié sur la version de production : aucune violation CSP sur 23 pages.
- `vercel.json` créé : tâches planifiées des agents et des scénarios d'e-mails quotidiens (`/api/cron/flows`).
- Lint React Compiler entièrement vert (15 erreurs anciennes corrigées : magasins externes pour la liste d'envies,
  le consentement et les préférences, ajustements pendant le rendu au lieu d'effets).
- Tests : 258 tests e2e sur la version de production (responsive 196/196 sur 7 largeurs, navigation, recherche,
  mode Nuit, parcours d'achat, comptes, pages légales, Atelier).

## Sécurité complète, agent de maintenance, exploitation
- Audit de sécurité complet consigné dans `SECURITE.md` (état de chaque protection, résultats, failles corrigées,
  réglages restant à faire par la maison).
- Failles trouvées et corrigées pendant l'audit : clé de session de développement utilisable en production
  (désormais refusée : l'Atelier reste fermé sans `SESSION_SECRET`), mot de passe de démonstration accepté sans
  boutique branchée, enrôlement de la double authentification non limité, sessions non révocables, numéro de carte
  de test transmis au serveur, purge des données exécutable par tout le monde (désormais réservée au serveur).
- Turnstile ajouté à la connexion de l'Atelier ; purge quotidienne des données arrivées à échéance branchée.
- Sauvegardes quotidiennes chiffrées (AES-256) avec test de restauration automatique ; recherche de clés secrètes ;
  Dependabot ; intégration continue complète ; contrôle de sécurité hebdomadaire.
- Agent de maintenance quotidienne (GitHub Actions) : bilan complet, réparation par Claude Code en mode auto avec
  demande de fusion fusionnée seulement au vert, rapport dans ce journal et dans l'Atelier ; contrôle après chaque
  mise en ligne avec retour automatique à la version précédente.
- `CLAUDE.md`, sous-agents de développement (design, front-end, e-commerce, SEO, tests), `README.md` et
  `.env.example` à jour.
- Constat : le dépôt GitHub est public et `main` n'est pas protégée — à corriger par la maison (SECURITE.md § 11).
- Tests : 263/263 sur la version de production (CSP stricte), tests unitaires et de la base au vert.

## Certificats numériques, flux produits, « Trouver ma taille »
- Certificat d'authenticité numérique pour chaque pièce vendue : numéro de série sous un QR code, page publique
  `/certificat/<numéro>` (numéro d'édition, collection, taille, matières, date, signature) sans aucune donnée
  personnelle, impression sur une page A4. Émis une seule fois par commande, même si Shopify renvoie le webhook
  (verrou atomique). Rattaché au compte de l'acheteuse (même e-mail) ; une pièce offerte se rattache avec le code
  transmis à l'achat. Onglet « Certificats » dans le compte, liens sur la page de confirmation.
- Flux Google Merchant Center et Meta (Instagram, Facebook) : `/feeds/google.xml`, `/feeds/meta.xml`.
- « Trouver ma taille » sur chaque fiche : trois mesures, la taille conseillée selon la coupe de la pièce (lacée,
  satin), un geste pour la choisir, mesures gardées dans le compte si la cliente le souhaite.
- Corrections relevées en vérifiant à l'écran : espacement `.stack-s` jamais défini (formulaires serrés), bouton
  doré illisible sur fond clair (désormais or profond), espace fine insécable avant « % ».
- Tests : 265/265 sur la version de production, dont le parcours achat → certificat → rattachement d'une pièce
  offerte.

## Nouvelle direction artistique, équipes d'agents, drops, avis vérifiés (13/10)
- Direction artistique remplacée partout : plus aucun doré (tokens, CSS, e-mails, halo devenu blanc,
  fil du drapé blanc), Instrument Serif (titres, très grands, jamais en italique) et Inter Tight
  (textes 300, navigation et boutons en petites capitales 400), aucune calligraphie. Palette de quatre
  couleurs ; taupe profond pour les petits textes secondaires (contraste AA).
- Justification régulière : paragraphes justifiés avec césure française, mesure de 60 à 70 caractères,
  équilibreur par paragraphe (±1 % d'espacement des mots et des lettres), contrôle automatique sur
  27 pages × 3 formats (`tests/e2e/homogeneite.spec.ts`) : polices, italiques, couleurs, grille de
  8 px, interlignage 1,6, trous de justification.
- Équipes d'agents : 34 rôles dans `.claude/agents/`, organisation dans `docs/EQUIPES.md`, référence
  commune `MARQUE.md`. Veille design : liste noire de vingt sites (`docs/equipes/design/`), arbitrages.
- Drops (« Bientôt ») : compte à rebours sobre, accès anticipé signé, vente privée par mot de passe,
  contrôle côté serveur (panier, commande). Avis vérifiés sans étoiles (lien personnel après
  livraison, photos recompressées sans métadonnées, modération et réponse dans l'Atelier).
  Certificats dans l'Atelier (mot de la créatrice, impression de l'étiquette QR et du code).

## Cahier des charges complet — reprise autonome, phase A (13/10, soir)
- Le cahier des charges complet devient la référence unique. Audit de l'existant (`ETAT.md`), plan
  priorisé en phases A à G (`PLAN.md`, l'ancien plan archivé), registre des décisions
  (`DECISIONS.md`). État antérieur sauvegardé sur la branche `archive/avant-nouvelle-da`.
- Interrupteurs par service (`lib/config/providers.ts`) : `COMMERCE_PROVIDER`, `CUSTOMERS_PROVIDER`,
  `STORE_PROVIDER`, `EMAIL_PROVIDER`, `MARKETING_PROVIDER`, `AI_PROVIDER`, `CAPTCHA_PROVIDER`,
  `INSTAGRAM_PROVIDER` ; `mock` force la simulation, un prestataire sans ses clés retombe sur la
  simulation sans planter ; état et clés manquantes dans l'Atelier › Réglages ; tests unitaires.
- Shopify à jour des changements de 2026 : jeton privé du canal Headless, accès Admin des agents par
  une application du Dev Dashboard (jeton de 24 h demandé et renouvelé par le site).
- `ACTIVATION.md` : treize étapes dans l'ordre, pour une non-développeuse (compte à créer, où
  cliquer, quoi recopier, comment vérifier), du dépôt privé jusqu'à la maintenance automatique.
- Polices servies par le site (plus aucun appel à Google Fonts) ; logo provisoire vectorisé à partir
  des polices (fichiers noir et blanc, favicon, icônes de l'application) ; une seule durée (0,8 s) et
  une seule courbe pour toutes les animations, défilement doux compris, contrôlées par l'audit.
- En avance sur la phase B : Microsoft Clarity et pixel TikTok après consentement (déclarés dans les
  pages légales), régénération du catalogue par webhooks Shopify, jeton Instagram renouvelé chaque
  semaine, gabarit du code de connexion Supabase aux couleurs de la maison.
- Vérifications : lint, types, audit des tokens, tests unitaires (14) et de la base au vert ; recherche
  de clés secrètes propre.

### Réunion de synthèse — fin de la phase A
- **Présents** : chef de projet, Développement (architecte), Sécurité (défenseur), Design (directeur
  artistique « dentelle », en cours de proposition).
- **Décidé** : les interrupteurs n'appliquent un prestataire que si toutes ses clés sont là ; le mot de
  passe de démonstration de l'Atelier reste refusé dès qu'une boutique Shopify est renseignée ; la
  durée unique vaut aussi pour les séquences signature, qui l'enchaînent.
- **Point de vigilance** (Sécurité) : Clarity enregistre les visites ; masquage strict obligatoire dans
  son tableau de bord (écrit dans `ACTIVATION.md`), chargé seulement avec l'accord « mesure d'audience ».
- **Suite** : phase B (boutique complète en simulation) ; en parallèle, les directions artistiques
  « atelier » et « édition » une par une, puis critique, gardien de la marque et fusion.

## Phase H : écriture, éditeur visuel, e-mails, équipe de gestion, rendez-vous (14 et 15/10)

- **Écriture humaine** : contrôle automatique en CI (`npm run audit:ecriture`), textes des agents et
  de l'assistante nettoyés et contrôlés ; réécriture des 172 textes signalés par lots (Plume, puis
  Détecteur IA et Lecture à voix haute, reprise, Typographe, Cohérence), conduite comme un workflow
  d'équipes, interrompu deux fois par la limite d'utilisation et repris à sa levée.
- **Accès admin invisible** : adresse secrète, comptes autorisés, double authentification par
  compte, blocage, alerte à chaque connexion ; vérifié de bout en bout.
- **Éditeur visuel « Édition »** : textes cliquables sur la vraie page (titres animés compris),
  photos par glisser-déposer avec point focal et déclinaisons, sections en blocs, aperçu téléphone,
  tablette et ordinateur dans un cadre réservé à la créatrice, brouillons, publication programmée
  (tous les quarts d'heure), historique et retour en un clic, guide d'accueil ; pages d'événement,
  d'article et de collection créées depuis un modèle, invisibles avant publication, supprimables ;
  page « Pages » de l'Atelier. Test de bout en bout : création, modification sur place, brouillon
  invisible du public, publication, retour à la version précédente, suppression.
- **E-mails modifiables sans code** : blocs dans la direction artistique, rendu clair et sombre,
  simulation Gmail, Apple Mail, Outlook et téléphone, envoi d'essai, export Brevo, Klaviyo et
  Shopify ; galerie, éditeur et textes communs dans l'Atelier. Désinscription signée en un clic.
- **Équipe de gestion quotidienne** : dix-huit rôles (Gardien de l'éditeur, Avis, Retours, Logistique,
  Anti-fraude, Comptabilité et TVA européenne, Données personnelles, Cercle, Drops, Sur mesure,
  Rendez-vous, Production, Presse, Instagram, Publicité, Accessibilité, Performance, Sauvegarde),
  un passage chaque matin, relus par le Contrôle ; page Équipe de l'Atelier ; la sauvegarde chiffrée
  de la nuit rend compte à l'Atelier.
- **Rendez-vous en ligne** : choix du rendez-vous, du jour et de l'heure, confirmation avec
  invitation d'agenda, rappel la veille, annulation par lien signé ; agenda, disponibilités et
  abonnement iCal dans l'Atelier. Testé sur ordinateur et sur téléphone.
- **Suivi des erreurs** : serveur et navigateur, Sentry sans bibliothèque, repli local.
- **Design** : troisième direction (« édition ») terminée ; critique, gardien de la marque et fusion à
  reprendre à la levée de la limite.
- **Trouvé en route et corrigé** : des articles de presse d'exemple inventés (à retirer à la
  migration des textes), un lien de désinscription annoncé qui n'existait pas, une pièce de test
  restée dans la boutique de développement.

## Intégration des ressources officielles (17 au 25/10)

- **Réunion de synthèse** (chef de projet, Gardien de la marque, Critique design, Développement,
  Écriture, Juridique, Assistant IA) : les ressources de `ressources-awrea/` priment sur toutes les
  consignes précédentes ; travail mené en treize lots, deux équipes à la fois pour tenir les limites
  d'utilisation, puis un lot d'intégration qui a appliqué les suites de chacun.
- **Design** : polices officielles (Fraunces 72pt Italic pour les titres, Cormorant Garamond pour
  les textes), logo officiel en image, la police du logo jamais chargée ni publiée ; en-tête, pied de
  page, fiche pièce, contact et lettre de la Maison selon les maquettes ; langage des maquettes
  étendu à tout le site (filets fins, champs soulignés, boutons en pilule, pastille « Nouveau »).
- **Textes officiels** repris mot pour mot et marqués `officiel` (La Maison, collection Hypnotic
  Lace, teasing, CGV, mentions légales) ; le contrôle d'écriture n'y applique que la typographie.
- **Modèle sur demande** : pièces créées sur demande par des artisans français, sans stock ; délai
  de fabrication sur chaque fiche ; étapes commande reçue, en confection, prête, expédiée, avec un
  e-mail à chaque étape ; numéro de création sur le certificat ; listes d'attente, stock, séries
  numérotées et compte à rebours retirés partout (site, Atelier, agents, assistante, base).
- **Catalogue** : sept pièces (body Aura, robes Odessa, Aria et Sienna, body Gaïa, tops Evina et
  Kira), prix provisoires modifiables, photos générées marquées « visuel provisoire » et repérées
  dans l'éditeur (« Photos provisoires à remplacer »).
- **Juridique** : CGV et mentions légales officielles transcrites, livraison et paiement alignés sur
  les CGV (France métropolitaine ; carte, Apple Pay, Google Pay, PayPal), écarts listés dans
  `LEGAL-A-COMPLETER.md`.
- **Sécurité** : Next.js passé en 16.4.2 (avis critique sur les versions 16.0.0 à 16.4.0 : exécution
  de code à distance par l'optimisation d'images et `use cache`, déni de service par les actions
  serveur) ; `npm audit` sans vulnérabilité.
- **Vérifications** : types, lint, audit des tokens, contrôle d'écriture (517 fichiers), tests
  unitaires (78), base de données, recherche de secrets et compilation au vert ; parcours Playwright
  relancés sur le serveur de production.
- **Restent à la Maison** : vraies photos des shootings, logo vectoriel, adresse de l'atelier,
  étiquette de retour prépayée face à l'article 7 des CGV, version des CGV, e-mail de confirmation
  (Shopify ou « Commande reçue »), origine des vidéos des coulisses, graphie « Hypnotic Lace » ou
  « Hypnotic lace », licence de la police du logo.
- **Restent au développement** : quelques textes en dur hors commerce (avis, rétractation,
  préférences d'affichage, empreinte écologique, vidéo différée), e-mails de `flows.ts` en documents,
  lieu dans l'e-mail de rendez-vous, photos des avant-premières dans la liste des provisoires.

## Retours de la créatrice et réponses aux questions (25/10)

- **Style** : la créatrice trouve le site « trop IA ». Tics décoratifs retirés (surtitres, traits
  devant les surtitres, apparition des titres mot à mot), bouton de l'assistante en pilule sobre.
  Refonte à venir dans l'esprit d'un site de référence qu'elle a choisi (natalierolt.com), sans le
  copier ; le site n'est pas encore joignable depuis l'environnement de travail.
- **Mode Nuit** toujours automatique selon le réglage de l'appareil (et animations apaisées de même) ;
  l'interrupteur du pied de page et du menu est retiré.
- **Texte aligné à gauche partout** : « le texte a des trous dedans ». L'équilibreur de justification
  est supprimé ; le testeur homogénéité vérifie qu'aucun paragraphe n'est justifié et qu'aucun ne
  dépasse 75 caractères par ligne.
- **Réponses aux questions** (détail dans `DECISIONS.md`) : « Hypnotic Lace » avec deux majuscules ;
  taille XL ajoutée ; retours à la charge de la cliente comme l'article 7 des CGV (bordereau avec
  l'adresse de l'atelier) ; e-mail de confirmation du site, collé dans Shopify ; rendez-vous en appel
  vidéo seulement ; la Maison facture la TVA ; aucun médiateur pour l'instant ; anglais britannique ;
  photos provisoires gardées pour la mise en ligne ; licence commerciale de la police du logo
  achetée ; logo vectoriel à venir ; vidéos des coulisses tournées par elle (à confirmer sur les
  fichiers en place).
- **Version anglaise** (équipe International et architecte, comptes rendus dans `docs/equipes/`) :
  adresses `/en` (réécrites par `proxy.ts`, l'Atelier et l'API restent hors de `/en`), sélecteur
  « FR · EN » dans l'en-tête et le menu, `<html lang>`, hreflang et plan du site dans les deux
  langues, prix et dates britanniques, recherche anglaise. 42 documents et les sept fiches traduits
  en anglais britannique, textes officiels phrase par phrase, « seule la version française fait
  foi » en tête des CGV et des mentions légales. Restent en français sous `/en` : les textes écrits
  en TypeScript (CGU, confidentialité, cookies, livraison et retours, rétractation, Journal, FAQ,
  espace cliente, bandeau cookies), les e-mails et l'assistante. À arbitrer : indexer ou non ces
  pages restées en français sous `/en`.
- **Site privé** (26/10) : la créatrice garde le site pour elle jusqu'à ce qu'il soit fini. Nouveau
  mode `SITE_PRIVE=1` : page d'attente « Bientôt » (français et anglais) pour les visiteuses, rien
  d'indexable, tout le site pour la créatrice connectée à l'Atelier ; tests unitaires et parcours
  dédiés. Le domaine `awreaparis.com`, enregistré chez Wix, reste non relié.

## Cahier des modifications de la créatrice (27/10)

Cahier de cinq pages, appliqué dans l'ordre qu'il conseille ; trois arbitrages demandés à la
créatrice (grands titres en Fraunces 120 Light droite, corps de texte justifiés sur ordinateur
seulement, son paragraphe « savoir-faire » mis en place, « Toutes les collections » vers
`/collections`).

- **Éditeur** : les mots entre accolades (délais, prix, prénom) se retirent librement, sauf un lien
  ou un code utile à la cliente ; c'est ce qui bloquait le paragraphe de la section sur demande.
  Longueurs élargies (titres 120, boutons 40, petites lignes 80).
- **Report des modifications de l'Édition** : une page publiée ou un brouillon ne masque plus les
  nouveautés livrées par le code ; seules les modifications de la créatrice sont reportées sur la
  nouvelle version (`rebase`, `lib/edition/merge.ts`), y compris pour une page publiée avant ce
  report (base de départ : la « Version d'origine » de l'historique). Vérifié par un test unitaire
  et une simulation sur le stockage.
- **Panier** : le pied ne gardait de place que pour le total, la note et le paiement ; sur téléphone
  ou un ordinateur portable, la photo était coupée, la quantité et « Retirer » cachés, et la molette
  ne faisait pas défiler le panier (Lenis arrêté bloquait la molette dans les fenêtres). Pied
  réduit au total et à « Commander », « Quantité » écrit en clair, « Retirer » à droite de la
  taille, pièce ajoutée amenée à l'écran, `prevent` de Lenis pour toutes les fenêtres `<dialog>`.
  Vérifié à 1280 × 700, iPhone 13 et iPhone SE.
- **Mentions légales** (et toutes les pages légales) : sommaire à deux niveaux, numéroté quand les
  titres ne le sont pas, à gauche du texte et toujours visible sur ordinateur ; ancres données à
  chaque intertitre ; contenu inchangé.
- **Identité visuelle** : fausse dentelle éclairée retirée des fonds noirs (texture, composant
  `LaceReveal`, génération dans `build-media.py`), halo gardé ; fondu blanc entre les pages à la
  place du pan de tissu noir (OGL retiré du projet) ; grands titres en Fraunces 120pt Light droite
  (face statique tirée de la police variable Fraunces, OFL, 20 Ko), petits titres inchangés ; corps
  de texte justifiés avec césure sur tablette et ordinateur, à gauche sur téléphone ; cœur au lieu
  du losange pour les envies ; logo « AW » avant le filet du pied de page ; liens du pied sans
  soulignement.
- **Textes** : titre et sous-titre de l'accueil, boutons « À propos d'Awrea Paris », « Voir la
  collection », « Découvrir la confection », titres « Découvrir les nouvelles pièces », « Le
  savoir-faire français au service de l'exception » et « L'exception se dévoile en avant-première »,
  menu « La pièce à la demande », « Le détail du savoir-faire », « Toutes les collections » ; en
  anglais britannique aussi.
- **Contrôles** : le testeur homogénéité vérifie désormais qu'aucun paragraphe n'est justifié sur
  téléphone, qu'un paragraphe justifié a sa césure et au moins 45 caractères par ligne, et que chaque
  texte commence au bord de son titre.
- **À signaler** : les mentions légales officielles nomment Wix comme hébergeur ; le site sera
  hébergé par Vercel (à corriger par la créatrice avant l'ouverture, `LEGAL-A-COMPLETER.md`).
- **Justification sans trou** (retour de la créatrice : « je vois des espaces ») : mesure des espaces
  ligne par ligne sur 15 pages et 3 largeurs. Sans césure, le plus grand espace d'une ligne valait
  en moyenne 1,68 fois l'espace normal, 3 fois ou plus sur une ligne sur dix, jusqu'à 11,6 fois. Le
  site pose désormais lui-même les coupures des mots (motifs français et anglais, `hyphen`), puis
  règle chaque paragraphe par un interlettrage invisible ; colonnes étroites et paragraphes
  impossibles à justifier sans trou au fer à gauche. Résultat : médiane 1,18, 90 % sous 1,5, aucun
  espace au-delà de 2. Le testeur homogénéité mesure maintenant ces espaces lui-même.

## Maintenance quotidienne
- 2027-01-02 — 2 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Écriture des pages en ligne ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/53282146782
- 2027-01-01 — 2 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Écriture des pages en ligne ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/53128024410
- 2026-12-31 — 2 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Écriture des pages en ligne ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/52947997426
- 2026-12-30 — 2 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Écriture des pages en ligne ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/52730886909
- 2026-12-29 — 2 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Écriture des pages en ligne ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/52502992498
- 2026-12-28 — 2 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Écriture des pages en ligne ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/52281293077
- 2026-12-27 — 2 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Écriture des pages en ligne ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/52091477324
- 2026-12-26 — 2 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Écriture des pages en ligne ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/51929171275
- 2026-12-25 — 2 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Écriture des pages en ligne ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/51767455682
- 2026-12-24 — 2 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Écriture des pages en ligne ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/51560837508
- 2026-12-23 — 2 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Écriture des pages en ligne ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/51300988323
- 2026-12-22 — 2 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Écriture des pages en ligne ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/51028053479
- 2026-12-21 — 2 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Écriture des pages en ligne ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/50778673208
- 2026-12-20 — Tout est en ordre : 13/13 contrôles au vert. (Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/50605851218
- 2026-12-19 — Tout est en ordre : 13/13 contrôles au vert. (Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/50468099032
- 2026-12-18 — Tout est en ordre : 13/13 contrôles au vert. (Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/50265042984
- 2026-12-17 — Tout est en ordre : 13/13 contrôles au vert. (Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/50020894414
- 2026-12-16 — Tout est en ordre : 13/13 contrôles au vert. (Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/49815376681
- 2026-12-15 — Tout est en ordre : 13/13 contrôles au vert. (Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/49667447982
- 2026-12-13 — Tout est en ordre : 13/13 contrôles au vert. (Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/49139257148
- 2026-12-12 — Tout est en ordre : 13/13 contrôles au vert. (Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/49006613299
- 2026-12-11 — Tout est en ordre : 13/13 contrôles au vert. (Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/48855859487
- 2026-12-10 — Tout est en ordre : 13/13 contrôles au vert. (Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/48609724392
- 2026-12-09 — Tout est en ordre : 13/13 contrôles au vert. (Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/48346453647
- 2026-12-08 — Tout est en ordre : 13/13 contrôles au vert. (Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/48077434128
- 2026-12-07 — Tout est en ordre : 13/13 contrôles au vert. (Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/47825296868
- 2026-12-05 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/47515723484
- 2026-12-04 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/47263504519
- 2026-12-03 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/47015288943
- 2026-12-01 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/46740884417
- 2026-11-30 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/46426372073
- 2026-11-29 — 4 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Parcours complets (démonstration, bureau et mobile) ; Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/46258589250
- 2026-11-28 — 4 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Parcours complets (démonstration, bureau et mobile) ; Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/46140256596
- 2026-11-27 — 4 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Parcours complets (démonstration, bureau et mobile) ; Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/45994458792
- 2026-11-26 — 4 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Parcours complets (démonstration, bureau et mobile) ; Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/45816535706
- 2026-11-25 — 4 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Parcours complets (démonstration, bureau et mobile) ; Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/45613598753
- 2026-11-24 — 4 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Parcours complets (démonstration, bureau et mobile) ; Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/45403606610
- 2026-11-16 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/43852612389
- 2026-11-15 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/43704862123
- 2026-11-14 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/43583076394
- 2026-11-13 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/43411532063
- 2026-11-12 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/43203667285
- 2026-11-11 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/43004855964
- 2026-11-10 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/42803123097
- 2026-11-09 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/42606954422
- 2026-11-08 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/42469668755
- 2026-11-07 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/42361313287
- 2026-11-06 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/42204167674
- 2026-11-05 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/42012277186
- 2026-11-04 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/41815846172
- 2026-11-03 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/41621147802
- 2026-11-02 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/41431659903
- 2026-11-01 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/41296728201
- 2026-10-31 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/41188753092
- 2026-10-30 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/41036014099
- 2026-10-29 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/40851642913
- 2026-10-28 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/40664546084
- 2026-10-27 — 3 contrôle(s) en échec que l'agent n'a pas pu corriger seul : votre attention est requise. (Sécurité du site en ligne (TLS, HTTPS, en-têtes, vulnérabilités, intrusions) ; Parcours du site en ligne (sans rien modifier) ; Textes des agents et de l'assistante (à relire dans l'Atelier)) — https://github.com/Jaurysmgrt/awrea-paris/actions/runs/40476141196

## Fluidité du site (27/10)

Retour de la créatrice : « ça manque de fluidité ». Mesure sur la version de production (Chromium,
processeur ralenti quatre fois pour représenter un téléphone ou un ordinateur modeste), puis cause
par cause, en coupant chaque effet suspect.

- **Défilement** : la vraie cause était l'alternance noir et ivoire. À chaque passage, les couleurs de
  plusieurs centaines d'éléments (textes, filets, boutons) étaient animées une à une, image après
  image. Désormais seul le fond glisse (`data-fond`, sur `<body>` et la bande de l'en-tête), et les
  textes basculent d'un coup quand le fond est à mi-chemin (`data-scene`), ce qui les garde lisibles
  avant comme après. Le halo de lumière est dessiné une fois puis déplacé par `transform`, sans être
  repeint. L'en-tête ne mesure plus sa hauteur à chaque mouvement de la molette. Accueil : 95 % des
  images en moins de 33 ms (67 ms avant), saccades divisées par trois. La Maison : 17 ms (67 ms
  avant).
- **Justification** : les essais d'interlettrage se font sur une copie invisible du paragraphe, par
  tranches de 8 ms au plus. Un contrôle final sur le vrai paragraphe garantit toujours qu'aucun
  espace ne dépasse deux fois l'espace normal. Plus long blocage au chargement des CGV : 0,37 s au
  lieu de 5,9 s.
- **Changement de page** : la page suivante est demandée dès le clic, pendant que le voile blanc se
  pose. Les pages sont rendues à chaque visite (CSP à nonce) et ne peuvent pas être préchargées.
  Nouvelle page visible en 0,6 à 0,7 s au lieu de 0,9 à 1,2 s.
- **À vitesse normale** : aucune tâche longue, défilement à 60 images par seconde, nouvelle page
  visible en 0,35 à 0,4 s. Le défilement doux (Lenis) n'était pas en cause.
- **Clic perdu pendant le fondu** (révélé par un parcours de la CI) : un clic sur un lien pendant
  que le voile se retirait était ignoré, et la page ne changeait pas. Il ouvre désormais la page
  demandée. Un parcours le vérifie (`navigation.spec.ts`).

## Lien privé, langue et mode Nuit (01/11)

- **Lien privé** : la créatrice ne veut plus passer par la page « Bientôt », sans ouvrir le site au
  public. `SITE_PRIVE_CLE` (24 caractères au moins) : `…?cle=<clé>` ouvre tout le site pendant
  30 jours dans ce navigateur. La clé est retirée aussitôt de l'adresse et remplacée par un cookie
  signé qui porte son empreinte : changer la clé ferme tous les accès. Le lien n'ouvre ni l'Atelier
  ni l'Édition, et le site reste exclu des moteurs. Il est affiché dans l'Atelier › Réglages ›
  Sécurité. La créatrice proposait ses accès à l'Atelier : refusés, ils ne servent pas et les agents
  ne gardent aucun mot de passe.
- **Langue à la première arrivée** : `proxy.ts` lit les langues du navigateur (`preferredLocale`,
  `lib/i18n/routing.ts`). Une visiteuse anglophone arrivée sur une adresse française est menée à
  la même page sous /en ; ensuite la langue de chaque page est retenue (`awrea_langue`, 13 mois,
  cookie nécessaire listé dans la politique cookies), et le sélecteur garde la main. Une adresse /en
  donnée reste en anglais, et un robot sans langue annoncée reçoit la page demandée (aucun détour
  pour l'indexation).
- **Mode Nuit** : l'alternance s'inverse. Les sections noires du mode Jour passent la page en
  ivoire, texte noir, puis elle redevient noire. Le halo, lumière blanche, n'y est pas affiché.
- **Bandeau des cookies** : il prenait la couleur d'accent de la page, si bien que son titre passait
  blanc sur blanc au passage d'une section noire, en mode Jour comme en mode Nuit. Il porte
  désormais toutes ses couleurs.
- **Contrôles** : tests unitaires de la langue et du lien privé ; parcours pour l'arrivée en
  anglais, le mode Nuit inversé et le lien privé (serveur lancé en mode privé).

## Cookies obligatoires et Atelier repensé (01/11)

- **Choix des cookies obligatoire** (choix de la créatrice) : tant qu'aucun choix n'est fait, le
  bandeau devient une fenêtre (`role="dialog"`, `aria-modal`). La page est couverte d'un voile
  (`.consent-veil`) ; elle ne défile plus (Lenis arrêté, `overflow: hidden`) et devient inerte
  (`inert` sur tout ce qui entoure le bandeau). Refuser, Accepter et Choisir gardent le même poids.
  La politique cookies, la confidentialité et les mentions légales ne sont pas voilées : on peut les
  lire avant de choisir. « Gérer les cookies » rouvre les réglages sans voile. Pas de « cookie
  wall ».
- **Atelier** (retour : trop austère, trop technique, on s'y perd) :
  - **Menu** : rangé en six groupes en mots simples (Aujourd'hui ; Clientes ; Pièces ; Le site ;
    Gestion ; Coulisses, replié), entrées en romain et non plus en capitales, l'entrée en cours en
    pastille ivoire. Sur téléphone, il est replié derrière « Menu ».
  - **Accueil « Aujourd'hui »** : ce qui attend, dans l'ordre où le faire (commandes en retard,
    rendez-vous du jour, messages, commandes à mettre en confection, retours, propositions), quatre
    chiffres, les gestes courants (modifier le site, ajouter une pièce, changer une photo, voir le
    site) et les pièces en photo.
  - **Coulisses** : les agents, la maintenance de nuit et les dernières actions passent dans
    Coulisses › Équipe.
  - **Mots et mise en page** : « Validations » devient « À valider » ; les pastilles d'état parlent
    simplement (« Paiement simulé », « Assistante simulée ») ; les titres de page sont plus sobres ;
    le texte de l'Atelier n'est plus justifié.


## Accueil : une ouverture qui donne envie (01/11)

- **Demande de la créatrice** : « quand on arrive, je veux voir le logo, que ça donne envie ; il y
  a trop de blanc tout en haut ». Mesure avant : à 1 280 × 720, aucune photo à l'écran (la première
  commençait à 656 px) ; à 1 440 × 900, le titre seul entre deux grands blancs (photo à 600 px) ;
  sur téléphone, un logo de 48 px et la photo à 416 px.
- **Ouverture** : le titre « L'essence de la féminité, révélée le soir », son chapeau et deux pièces
  en grand (la robe Sienna, le top Kira) commencent 24 px sous la navigation. Ordinateur : le titre
  à gauche, les deux photos à droite, la seconde décalée ; tablette : le titre au-dessus des
  photos ; téléphone : la première photo d'abord, puis le titre. Chaque photo mène à sa pièce (le
  nom de la pièce est le lien), avec la mention « visuel provisoire ». Les photos se changent dans
  l'éditeur (document `accueil`, `ouverture.photos`).
- **Logo sur téléphone** : sur l'accueil seulement, le logo entier en grand (80 px) au-dessus de la
  bande Menu · Panier, comme sur ordinateur ; le petit logo de la bande revient une fois le grand
  sorti de l'écran.
- **La Maison** : le texte de présentation (officiel) passe seul, centré, sous l'ouverture, comme
  sur la maquette TEASING MARQUE ; la photo du body Aura, qui l'accompagnait, reste dans la
  sélection de pièces plus bas.
- **Mesure après** : à 1 440 × 900 et 1 280 × 720, le logo, le titre, le chapeau et les deux
  photos sont à l'écran dès l'arrivée ; sur téléphone, le grand logo et la robe Sienna remplissent
  l'écran. Parcours ajoutés : arrivée sur trois tailles d'écran, photo qui mène à la pièce, petit
  logo de la bande au défilement sur téléphone.

## Animations de l'accueil (01/11)

- **Demande de la créatrice** : des animations minimalistes, fluides et haut de gamme, sur l'accueil
  seulement, sans toucher au design ni à la structure, rapides sur téléphone. La refonte de l'accueil
  en grande image de campagne est mise de côté (branche `claude/accueil-campagne`, brouillon).
- **Ouverture** (CSS seul, sans attendre le JavaScript) : chaque photo se dévoile de bas en haut sous
  un rideau de la couleur du fond, puis se pose ; le titre, son chapeau et les légendes montent
  ensuite, décalés de quelques centièmes de seconde.
- **Sections** : blocs de texte, pièces et boutons montent l'un après l'autre à leur entrée dans
  l'écran (observateur commun du site) ; les titres montent d'une ligne invisible d'un seul bloc,
  jamais mot à mot ; les photos se dévoilent par découpage pendant qu'elles se posent.
- **Parallaxe** : collection et création sur demande, 4 % au plus de la hauteur de la photo,
  ordinateur et tablette à la souris seulement ; une lecture de position par photo visible et par
  image. **Micro-interactions** : bouton qui s'enfonce de 2 % à la pression, photo de l'ouverture
  qui s'approche d'un souffle au survol, en plus du fond qui monte dans les boutons et du filet sous
  les liens.
- **Réglages** : une seule durée (`--dur`) et une seule courbe (`--ease`), décalages en
  `--dur-stagger` ; rien ne bouge en animations apaisées. Écueil évité : un élément entièrement
  découpé n'est jamais vu par l'observateur de défilement ; les titres attendent donc transparents
  et le découpage ne vit que le temps de l'animation.
- **Mesures** : défilement de toute la page, processeur ralenti quatre fois, 95 % des images sous
  17 ms ; animations apaisées : rien en attente au chargement ; téléphone : pas de parallaxe.

## Correctifs : logo de l'en-tête sous Safari, tableau des commandes (01/11)

- **Logo invisible en haut de l'accueil** (capture de la créatrice, Safari sur ordinateur) : le
  dessin du logo de l'en-tête prenait 100 % de la hauteur de son lien, de largeur automatique ;
  Safari n'en déduit pas la largeur et le logo restait vide. Chaque logo de l'en-tête (grand logo,
  logo de la bande, monogramme) reçoit désormais sa hauteur propre (`--logo-h`), comme ceux de
  l'Atelier, du pied de page et de la page d'attente, qui s'affichaient bien. Parcours : chaque
  dessin du logo de l'en-tête porte une hauteur propre.
- **Tableau des commandes de l'Atelier** (capture) : dix colonnes, 1 547 px de large pour 1 040 px
  d'écran utile, la fin coupée, les pièces un mot par ligne, l'étape « En attente » barrée comme
  une proposition refusée. Six colonnes désormais (Commande et sa date, Cliente, Pièces, Total,
  Étape avec la fin prévue et le suivi, À faire) ; facture, certificats et suivi détaillé restent
  sur la fiche de la commande. « En attente » et « En retard » prennent la pastille « à traiter »
  et ne sont plus barrés. Le tableau tient dans l'écran dès 1 180 px. Parcours : largeur du tableau
  à 1 440 px, aucune étape barrée.

## Accueil refondu : film plein écran, histoire de la Maison, animations immersives (01/11)

- **Retour de la créatrice** : « je serais pas parti sur ça, pose-moi des questions ». Ses réponses :
  la page actuelle « fait catalogue » ; à l'arrivée, une vidéo plein écran, le logo et le menu posés
  dessus en blanc, rien d'écrit ; ensuite l'histoire de la Maison, puis le reste, plus aéré ;
  animations immersives, plus légères sur téléphone ; inspiration Dior. En attendant sa vidéo, la
  vidéo de démonstration déjà présente (photos noir et blanc de l'ancien site).
- **Film d'ouverture** : plein écran dès le haut de la page (`VideoLazy` : version téléphone, image
  d'attente, pause hors écran, pas de lecture automatique en animations apaisées ou en économie de
  données, bouton pause en bas à gauche, WCAG 2.2.2). L'en-tête de l'accueil ne prend plus de place
  et reste blanc tant qu'il n'est pas compact ; un voile sombre en haut garde le logo et le menu
  lisibles sur un film clair.
- **Histoire de la Maison** : le titre officiel (h1), le chapeau, le portrait officiel de la
  créatrice et le texte TEASING MARQUE, puis la chute et « À propos ». Les deux photos de pièces avec
  leur nom (aspect catalogue) sont retirées de l'ouverture.
- **Animations** : celles de la branche des animations, plus l'arrivée du film (il se pose
  lentement) et sa sortie sur ordinateur (il glisse plus lentement que la page et s'assombrit).
  Sur téléphone, aucun mouvement lié au défilement.
- **À venir** : la vraie vidéo de la créatrice (10 à 20 s, sans son), allégée pour le téléphone.

## Défilement natif à la molette et au pavé tactile (01/11)

- **Retour de la créatrice** : « la fluidité du site est super lourde quand on scrolle ». Cause : le
  défilement doux (Lenis) lissait chaque geste sur 0,8 s ; le pavé tactile d'un Mac, déjà amorti par
  le système, recevait une seconde inertie, et la page arrivait en retard sous les doigts.
- **Correction** : `smoothWheel: false`, la molette et le pavé tactile défilent nativement. Lenis
  garde les défilements commandés par le site (ancres, retour en haut après un changement de page)
  et l'arrêt du défilement derrière les fenêtres et le choix des cookies.
- **Mesure** (Chromium, molette de 400 px) : 90 % du déplacement atteint en 60 ms environ, contre
  près de 0,8 s auparavant.

## Ouverture du site et panne de l'accueil (01/11)

- La créatrice retire `SITE_PRIVE` dans Vercel : le site est ouvert, sans page « Bientôt ».
- Aussitôt, l'accueil tombe en erreur (« This page couldn’t load »). Cause : le cache de données de
  Vercel survit aux mises en ligne et sa clé (`unstable_cache`, `lib/edition/read.ts`) ne dépendait
  que du document et de la langue. L'accueil refait (#21) relisait donc l'ancien document gardé par
  la version précédente, sans `ouverture.video` ni `maison.image`.
- Reproduit en local : ancienne version compilée et affichée en mode `stockage`, puis la version en
  ligne sur le même cache : erreur 500 (`Cannot read properties of undefined (reading 'src')`).
- Correctif : la clé du cache porte l'empreinte du fichier du dépôt (`baseVersion`,
  `lib/edition/store.ts`), et celle du français pour l'anglais. Même scénario après correctif :
  accueil, /en, La Maison, boutique, sur commande et contact répondent 200.
- Vérifications : types, lint, tests unitaires (93), audit des tokens et contrôle d'écriture au vert.

## Logo de l'en-tête encore absent sous Safari (01/11)

- Capture de la créatrice après l'ouverture du site : le menu est posé sur le film, la place du logo
  est gardée, mais le dessin n'apparaît pas. Le correctif du matin (hauteur `--logo-h` sur le dessin)
  ne suffisait pas : Safari ne déduit pas la largeur d'un élément vide placé dans un conteneur à
  largeur automatique.
- `.logo-mask` reçoit maintenant sa largeur, tirée de la hauteur et des proportions du fichier
  (`calc(var(--logo-h) * var(--logo-ratio))`). Sans `--logo-h`, la déclaration ne vaut pas et la
  largeur reste automatique.
- Mesuré sous Chrome sur l'accueil, La Maison, la boutique et la page d'attente, ordinateur et
  téléphone : toutes les tailles de logo restent identiques au pixel près. Safari n'est pas
  disponible ici : à confirmer sur l'ordinateur de la créatrice.

## Accueil, photos et fiche d'une pièce (01/11, soir)

Retours de la créatrice après l'ouverture du site, puis ses réponses : « une pièce en grand », « fondu
lent », « la fiche de la pièce ».

- Accueil : l'histoire de la Maison montre la robe Sienna en grand (7 colonnes sur 12) à côté du texte
  officiel, à la place du portrait ; la création sur demande passe au détail de dentelle du body Gaïa,
  pour ne pas montrer deux fois la même pièce. Les deux sont des visuels provisoires (mention gardée).
- Photos : fondu lent sur tout le site (`@keyframes fondu-lent`, `--dur-breath`, échelle 1,04 → 1),
  à la place du dévoilement par découpage et de la parallaxe de l'accueil. Animation jouée une fois :
  le zoom des cartes au survol garde sa vitesse. Mesuré : opacité 0, puis 0,30 à 300 ms, puis 1.
- Film d'ouverture : sa sortie (il glisse plus lentement et s'assombrit) reste, l'animation que la
  créatrice préfère ; `Parallaxe.tsx` devient `SortieFilm.tsx`, qui ne suit plus que le film.
- Fiche d'une pièce : délai dit une seule fois sous le prix (« Créée sur demande pour vous, en … ») ;
  retirés avant le bouton : le bloc « pièce créée sur demande, délai, certificat », le paragraphe
  d'engagement, les deux liens et « Choisissez votre taille » ; la collection et « Nouveau » sur une
  ligne ; rubriques fermées ; certificat et lien « Voir comment naît votre pièce » dans « Fabrication » ;
  plus d'aide « Survolez l'image » sous la photo.
- Tests adaptés (le délai sous le prix, le certificat dans « Fabrication », rubriques fermées, plus de
  « délai de fabrication » ni de paragraphe d'engagement sur la fiche). Accueil, collection, fiche,
  commande, Atelier et homogénéité : 118 réussis, 2 ignorés.

## Animations au strict minimum (01/11, soir)

Retour de la créatrice : « j'aime pas les animations, ça fait kitsch et vu et revu ». Ses réponses :
« le strict minimum », et garder le fondu blanc entre les pages.

- Retirés : les apparitions au défilement (`RevealObserver`, `data-reveal`, `.reveal-img` ; le fondu
  lent des photos, prévu une heure plus tôt, n'a jamais été publié), le fond qui glissait d'une couleur
  à l'autre au défilement (`ThemeShift` : chaque section porte maintenant sa couleur, le mode Nuit
  garde son alternance inversée), les boutons attirés par le curseur (`Magnetic`), le halo qui suivait
  le curseur sur les sections noires (`LightHalo`), la pose du film à l'arrivée, les titres et blocs
  qui montaient sur l'accueil, l'enveloppe qui s'ouvrait (elle est déjà ouverte) et les points qui
  pulsaient sur les silhouettes.
- Gardés : la sortie du film d'ouverture (il glisse plus lentement et s'assombrit en quittant l'écran,
  ordinateur seulement), le fondu blanc entre les pages, les survols discrets (boutons, liens, photo des
  pièces, loupe dentelle), le passage Jour ↔ Nuit.
- Test de l'accueil réécrit : rien en attente ni marqué pour apparaître, titres opaques et immobiles,
  section noire à sa couleur, sortie du film toujours active.

## Atelier : voir les agents travailler, et un rôle Design (02/11)

Retour de la créatrice : « quand je les lance, il se passe rien, on les voit pas travailler » ; et « un
agent de design qui regarde tous les jours s'il n'y a pas des problèmes, une récurrence, qui fait
l'analyse lui-même, qui a un esprit critique ».

- Cause du « rien » : sans clé d'IA, un passage dure une fraction de seconde ; le bouton affichait
  « L'agent travaille… » le temps d'un éclair, puis seule une petite ligne grise changeait.
- Suivi en direct (`lib/agents/progress.ts`) : pendant un passage lancé depuis l'Atelier, chaque
  action inscrite au journal et chaque étape annoncée partent au fil de l'eau (une ligne JSON par
  étape). Les tâches planifiées ne changent pas.
- `AgentLauncher` (Atelier › Équipe, agents principaux et rôles) : un point qui respire et un fil qui
  court sous le nom de l'agent, le temps passé, les étapes l'une après l'autre (au rythme de
  0,45 s quand elles arrivent toutes ensemble), puis le compte rendu : actions faites, propositions,
  relevés et Contrôle, lien vers « À valider ». Rien ne bouge en animations apaisées.
- Rôle **Design** (`lib/agents/roles/design.ts`, contrôles dans `lib/design/controle.ts`), chaque
  matin et à la demande. Il relit 12 pages comme une visiteuse : accueil, boutique, collection,
  quatre fiches, La Maison, Sur commande, guide des tailles, Contact, accueil en anglais. Il relève :
  page qui ne s'affiche plus, photo cassée ou sans description, titre principal en double, deux
  boutons noirs dans une section, plus de 70 mots ou une phrase répétée avant le bouton d'une pièce.
  Ce qui revient trois jours d'affilée monte d'un cran. Il finit par dire par quoi commencer. Le
  Contrôle relit son passage, comme pour tous les rôles. Site privé : il entre avec le lien privé.
- Tests : 8 tests unitaires (dont l'ancienne fiche, où il relève bien le délai répété), rôle Design
  dans le passage de tous les rôles, et un parcours qui lance Design puis Rapport et suit leurs
  étapes jusqu'au compte rendu.

## Dossier récapitulatif de la créatrice : À la demande, Hypnotic Lace, rendez-vous, boutons (02/11)

Dossier PDF « AWREA PARIS, dossier récapitulatif », appliqué point par point, sans toucher aux autres
pages.

- Menu : « Sur commande » devient « À la demande » (ordinateur et téléphone, même document de
  navigation). Version anglaise inchangée (« Made to order »).
- Page « À la demande » (`/sur-commande`, adresse gardée) : titre « Le privilège d’une pièce
  unique. », nouveau chapeau mot pour mot, centré sur l'axe du titre sur tous les écrans, 648 px au
  plus (`--container-chapeau`, option `leadCentre` de `PageHeader`) ; « Les étapes » devient « Votre
  expérience », « De votre choix à votre porte » reste, centré. Le fil d'Ariane dit « À la demande ».
- Collection « Hypnotic Lace » : seul le sous-titre change, « Entre ombre et lumière, une élégance
  singulière. » (accueil et page de la collection) ; titre et mise en page inchangés.
- Rendez-vous (`/rendez-vous`) : grande photographie pleine largeur sous la navigation (dentelle
  ivoire et ciseaux sur la table de l'atelier, photo de l'ancien site), puis une section noire centrée
  : « Une pièce exclusive à votre demande. », le texte du dossier, un seul bouton « Prendre
  rendez-vous » et « Un échange privilégié avec la créatrice. ». Les deux cartes ont disparu : la
  réservation s'ouvre à la place du bouton (le rendez-vous, le jour et l'heure en pastilles, puis les
  coordonnées), et un lien qui choisit déjà le rendez-vous (`?type=visio`) l'ouvre directement. La
  section reste noire en mode Nuit (`data-nuit="noir"`), bouton ivoire.
- Boutons : capsule pleine sans filet visible (le filet prend la couleur du fond), et un survol à
  peine marqué, le fond s'adoucit de 14 % ; plus d'aplat qui monte ni d'inversion. Nouvelle taille
  `.btn--capsule`, plus haute et plus longue, pour « Prendre rendez-vous ». Restes des boutons
  magnétiques retirés du CSS.
- Tests : menu, chapeau centré et surtitre, page Rendez-vous (titre, bouton, réservation complète,
  ouverture directe, couleurs en mode Jour et Nuit), Rendez-vous ajoutée aux tests d'accessibilité,
  d'homogénéité et de responsive. Captures vérifiées à 1440 et 390 px, Jour et Nuit.

## Atelier : agents qui agissent, e-mails réunis, Atelier plus calme (02/11)

Demande de la créatrice : « retravaille la partie e-mailing, revois tout l’Atelier pour qu’on ne s’y
perde pas et que ce soit agréable ; les agents font juste un retour, j’aimerais qu’ils règlent
eux-mêmes les problèmes, avec bien sûr des règles ». Ses réponses : les quatre autonomies, les quatre
usages des e-mails, et « trop de texte, pas assez agréable, trop de pages techniques ».

- **Agents autonomes** (`lib/agents/autonomie.ts`, `autonomie-regles.ts`, `corrections.ts`) : quatre
  actions nouvelles qui ne prennent que des identifiants : `notify_delay` (e-mail « Retard de
  confection », une fois par commande), `publish_review` (avis vérifié sans photo, sans lien ni
  coordonnées, sans mot de souci, revérifié au moment de publier), `correct_page` (typographie et
  description d’une photo de pièce, jamais un bloc officiel ni une page en brouillon, publiée comme
  une version annulable, sur le site en ligne seulement), `send_relance` (rappel de retour, accusé de
  sur mesure, bienvenue du Cercle ; au plus un e-mail par cliente et par semaine).
- Rôles branchés : Avis, Retours, Sur mesure, Cercle, Gardien de l’éditeur, et l’agent Commandes et
  confection (le message de retard ne passe plus par « À valider »).
- **Réglages › Ce que les agents font seuls** : un interrupteur par autonomie (route
  `/api/gestion/autonomie`) ; coupée, l’action redevient une proposition ; le Contrôle signale une
  action faite malgré tout.
- **E-mails** en quatre onglets : La lettre (aperçu, écrire, essai, envoi gardé), Inscrites (et
  tableur), Envoyés, Automatiques. Les idées de lettre de l’agent Contenu y passent ; « Contenus »
  devient « Instagram ».
- **Atelier plus calme** : introductions ramenées à une phrase, menu plus serré qui tient dans
  l’écran, règles des agents repliées, « Créer une page » replié en bas, parties techniques des
  Réglages repliées, calendrier des agents retiré des Réglages (il est dans Équipe).
- Tests : 5 tests unitaires (règles, corrections, tableur), parcours E-mails, Réglages, agent
  Commandes et confection ; parcours de l’Atelier verts en local.

## Connexion à l’Atelier par Face ID ou l’empreinte (02/11)

Demande de la créatrice : « est-ce qu’on peut pas faire une autre méthode plus simple pour se
connecter ? ». Son choix, parmi trois : Face ID ou l’empreinte (la double authentification reste
obligatoire, en un geste).

- Clés d’accès WebAuthn (`@simplewebauthn/server` et `browser`, version 13.3, figées) :
  `lib/auth/passkeys.ts`, routes `/api/login/passkey` (connexion) et `/api/securite/passkey`
  (ajout, retrait, session ouverte). Vérification de l’utilisatrice exigée ; défi signé, cinq
  minutes, à usage unique ; mêmes limites, blocage, journal et alerte que le mot de passe ; e-mail
  d’alerte à chaque ajout.
- Page de connexion : « Entrer avec Face ID ou l’empreinte » en premier, le mot de passe dessous.
  Après le code (ou les codes de secours de la première fois), l’Atelier propose « Ajouter Face ID »
  sur l’appareil ; « Plus tard » ne le redemande plus sur cet appareil.
- Réglages › Face ID : les appareils, leur dernière entrée, « Retirer », « Ajouter Face ID sur cet
  appareil ».
- Test de bout en bout avec l’authentificateur virtuel de Chromium : ajout, entrée d’un geste,
  alerte, réponse fabriquée refusée, retrait puis refus.

## Page « Étapes de confection » : la frise (02/11)

Brief de la créatrice (PDF, deux captures de référence), appliqué à la page « À la demande »
(`/sur-commande`) seulement.

- Haut de page : titre gardé, chapeau « Chaque création Awrea Paris… » mot pour mot ; « De votre
  choix à votre porte » devient « Le parcours d’une création singulière », centré.
- Frise (`app/(site)/sur-commande/Frise.tsx`, `frise.module.css`) : une ligne fine traverse la page,
  six étapes réparties sur sept colonnes, alternativement au-dessus et au-dessous, chacune reliée
  par un trait vertical et un petit cercle, avec sa photographie en noir et blanc (photos de
  l’ancien site : robe de dentelle, dentelle et ciseaux, mains à l’ouvrage, aiguille, sacs Awrea,
  robe noire). Textes du brief mot pour mot, marqués officiels. Sur tablette et téléphone :
  chronologie verticale, la ligne sur le côté.
- Animations de cette page seulement (demandées par le brief) : la ligne se dessine, chaque étape
  vient en fondu avec un léger glissement ; rien en animations apaisées ni sans JavaScript.
- Menu : l’entrée « La pièce à la demande » devient « Étapes de confection » (accès demandé par le
  brief, « À la demande › Étapes de confection ») ; rien d’autre dans la navigation.
- Tests : textes et photos de la frise, alternance et absence de chevauchement sur ordinateur,
  empilement sur téléphone, animations apaisées ; homogénéité, responsive et accessibilité verts.

## Refonte de l’Atelier : audit et lot 0, sécurité (07/11)

Brief de la créatrice (« un Shopify simplifié, intelligent et gratuit », 03/11 et 07/11).

- Audit en quatre relectures séparées (pages et ergonomie, données et intégrations, sécurité, IA et
  agents), points graves vérifiés à la main : carte de l’existant, problèmes classés, architecture
  cible et plan en cinq lots dans `docs/ATELIER-REFONTE.md`.
- Lot 0, avant toute refonte visuelle et avant l’assistant :
  - contrôle d’origine étendu à l’adresse secrète de l’Atelier et à son API ;
  - session revérifiée par les routes des factures, de l’export comptable, des retours et de
    l’étiquette ; test unitaire qui refuse toute route de l’Atelier sans contrôle de session ;
  - `decide()` : une seule décision par proposition (verrou), liste relue avant l’enregistrement ;
  - une réponse qui part seule à une cliente et cite une autre adresse, un autre lien ou un
    numéro attend la créatrice, quel que soit l’agent qui l’a écrite.
- Tests : origine étrangère refusée avec la session (échoue sur l’ancien code), décision unique
  (le stockage local des tests ne reproduit pas la course, qui n’existe qu’avec Upstash).

## Refonte de l’Atelier : lot 1, menu clair et Vue d’ensemble (07/11)

- Menu en six rubriques (Ma boutique, Mon site, Mon activité, Intelligence artificielle,
  Paramètres), barre latérale ivoire, sous-entrées visibles dans leur rubrique seulement, ce qui
  attend remonte sur la rubrique repliée ; chaque entrée porte le titre de sa page (Produits,
  Agents, Référencement) ; l’entrée en cours est aussi soulignée (contraste).
- Vue d’ensemble, le centre de pilotage : priorités dans l’ordre où agir (commandes en attente,
  retards, rendez-vous du jour, clientes qui attendent une réponse, confections, envois, retours,
  propositions, avis, catalogue), « Que souhaitez-vous faire ? », ventes du mois comparées à date
  égale, commandes à traiter, confections, nouvelles clientes, dernières commandes, rendez-vous,
  pièces les plus vendues, activité récente.
- Aucun chiffre inventé (`lib/admin/dashboard.ts`, fonctions pures testées) : les commandes disent
  d’où elles viennent et la page prévient quand ce sont des exemples ; une période que les
  commandes de Shopify ne couvrent pas n’est pas chiffrée ; « Indisponible » plutôt que 0.
- Relecture indépendante : onze remarques, toutes traitées.
- Tests : 10 tests unitaires du pilotage, 3 parcours (Vue d’ensemble, menu, téléphone), suite
  complète verte (464).

## Refonte de l’Atelier : lot 2a, Produits (08/11)

- Produits : toutes les pièces, en ligne, en brouillon ou archivées, avec une recherche par nom et
  quatre filtres ; chaque ligne (photo, nom, ce qui reste à confirmer, prix, statut) ouvre la fiche.
- Fiche d’une pièce : statut et gestes (mettre en ligne, en brouillon, archiver avec confirmation,
  dupliquer en brouillon), prix et délai (réglage repris de l’ancien catalogue), textes (nom,
  accroche, description, titre et description pour Google avec leur longueur conseillée), photos,
  informations.
- Une pièce en brouillon ou archivée n’est jamais visible sur le site : Storefront ne la renvoie
  pas avec Shopify, le catalogue de démonstration l’écarte (pages, collections, fiche en 404).
- Shopify : lecture de toutes les pièces par l’API Admin, statut, copie (`productDuplicate`),
  publication sur les canaux de vente à la remise en ligne (nouvelles permissions
  `read/write_publications`, ACTIVATION.md) ; description envoyée échappée.
- Nouvelle pièce : page à part (`/catalogue/nouveau`) ; les brouillons de l’agent Catalogue entrent
  enfin dans Produits (ils étaient rangés dans une liste que personne ne lisait).
- Tests : règles des statuts et des copies (unitaires), parcours copie, textes, mise en ligne,
  archive, invisibilité sur le site.
- Relecture indépendante, corrigée : sans jeton Admin Shopify, Produits passe en lecture seule et le
  dit (aucun geste qui échouerait) ; liste lue 25 pièces à la fois pour rester sous le plafond de
  coût de Shopify, avec un avertissement si elle est incomplète ; remise en ligne publiée sur le seul
  canal du site (`SHOPIFY_PUBLICATION_ID` au besoin) ; accroche vidée retirée au lieu d'être refusée ;
  description vide refusée ; copie sans adresse déjà prise (même d'une pièce retirée) ; l'agent
  Catalogue et les réglages de prix suivent les mêmes règles ; pages du site rafraîchies après chaque
  geste ; messages d'état lus par les lecteurs d'écran ; réglage du prix lisible sur téléphone.

## Refonte de l’Atelier : lot 2b, aperçu, nouvelle pièce, photos (08/11)

- Aperçu d’une pièce en brouillon ou archivée sur la vraie page du site, depuis sa fiche
  (« Voir l’aperçu sur le site ») : seulement pour la créatrice connectée en mode Édition ; une
  visiteuse obtient toujours une page introuvable, et l’aperçu n’entre jamais dans le cache du site.
  Bandeau « Aperçu », commande désactivée, ni données structurées, ni statistiques, ni indexation.
- Nouvelle pièce en quatre étapes courtes (les photos, la pièce, prix et délai, vos notes), avec ce
  qui manque dit en mots simples. L’agent Catalogue rédige d’après les photos et les notes, sans
  rien inventer ; la pièce naît toujours en brouillon et sa fiche s’ouvre aussitôt.
- Sécurité (audit, point 4) : `publish_product` ne publie plus jamais directement, en démonstration
  comme avec Shopify.
- Photos depuis la fiche : ajouter, choisir la principale, écrire ce que montre la photo, retirer
  (au moins une photo, 12 au plus). Shopify : nouvelle permission `write_files` (ACTIVATION.md).
- Tests : aperçu (créatrice et visiteuse), quatre étapes, photos.
- Relecture indépendante, corrigée : un parcours dépendait de l’ordre des tests (copies du top Kira) ;
  aucune mesure d’audience en mode Édition ni sur un aperçu ; 8 photos au plus partout (ce que le
  site montre) ; les textes anglais des photos suivent leurs photos quand l’ordre change ; contrôles
  du prix et du délai avant l’envoi, messages en français ; dépôt de photos sans doublon ni course ;
  photo de détail jamais retirée en démonstration ; boutons et champs des photos numérotés pour les
  lecteurs d’écran, focus gardé dans la liste ; identifiants de photos imprévisibles.
- Limites connues, notées pour la suite : avec Shopify, une photo ajoutée hérite du repère « visuels
  provisoires » de la pièce ; Shopify va chercher les photos à l’adresse du site en ligne (pas depuis
  un aperçu Vercel) ; d’anciennes propositions `publish_product` « en ligne » encore en attente sont
  désormais refusées à la validation (voulu).

## Complément du MASTER PROMPT et choix de la créatrice (08/11)

- Le complément (sections 3 à 22) est intégré au plan sans repartir de zéro :
  `docs/ATELIER-REFONTE.md`, sections 4 à 8 (plan en lots 2c à 7, état de chaque section,
  ressources réellement utilisables).
- Choix de la créatrice : boutique propre (Supabase) et paiement par Stripe, bascule progressive,
  Shopify actif jusqu’à son feu vert ; pièces sur demande avec quantité limitée possible pièce par
  pièce ; codes privés et prix de vente privée des avant-premières, rien de barré.

## Refonte de l’Atelier : lot 3a, commandes (08/11)

- Liste : recherche par numéro, nom, adresse ou pièce (sans accents ni majuscules), étapes en
  pastilles avec leur nombre, période (aujourd’hui, 7 jours, 30 jours, 12 mois) ; les retards se
  calculent sur toutes les commandes, plus seulement les 60 dernières ; sur téléphone, chaque
  commande devient une carte.
- Fiche : notes internes (jamais vues par la cliente), historique (commande passée, étapes, notes,
  actions de l’atelier et des agents), annulation et remboursement après une confirmation qui dit
  ce qui va se passer, un seul geste à la fois par commande, consigné au journal.
- Pastille « En retard » de la fiche plus jamais barrée (demande du 01/11).
- Tests : règles des commandes (unitaires), recherche, étapes, note, historique, remboursement
  fait une seule fois.

## Refonte de l’Atelier : lot 3b, clientes (08/11)

- Liste : recherche par prénom, nom ou adresse (sans accents), catégories d’activité tirées des
  seules commandes (nouvelle, régulière, fidèle, inactive après un an, sans commande), VIP gardé ;
  chaque cliente ouvre sa fiche ; cartes sur téléphone.
- Fiche : coordonnées et préférences, total des achats, ses commandes, notes internes (jamais vues
  par elle), ses données remises en fichier à sa demande, effacement de son compte après avoir
  recopié son adresse (commandes gardées dix ans, détachées du compte) ; registre RGPD sans donnée
  personnelle.
- Tests : règles des catégories (unitaires), parcours liste, fiche, note, données, effacement gardé.

## Refonte de l’Atelier : lot 3, relecture indépendante et corrections (08/11)

- Relecture indépendante (critique séparé) : deux points bloquants corrigés. Avec Shopify, le
  remboursement ne rendait que la livraison : il rend désormais la commande entière (montant
  proposé par Shopify, refus si rien n’est à rembourser). En cas d’échec, le message disait à tort
  que rien n’était parti : il dit maintenant que le geste n’a pas pu être confirmé et qu’une
  commande remboursée ne l’est jamais deux fois.
- Un seul chemin pour l’argent : fiche de la commande, proposition d’agent validée et remboursement
  d’un retour passent par le même verrou par commande, et une commande remboursée en entier est
  marquée pour ne jamais l’être une seconde fois (`lib/commerce/argent.ts`).
- Le geste vérifie que la commande n’a pas changé (identifiant et montant) avant de partir ; il
  émet l’avoir et prévient la cliente par l’e-mail de la Maison, à l’adresse de sa commande.
- Une commande en route ou en retour ne propose plus de remboursement global (un retour se
  rembourse pièce par pièce depuis Retours).
- Clientes : ses données remises comprennent désormais adresses, envies, inscriptions, avis et
  notes ; l’effacement dit précisément ce qui est effacé et ce qui est gardé.
- Point connu, hors de ce lot : une adresse mal encodée (par exemple « %E0%A4%A ») renvoie une
  erreur 500 de Next.js avant d’atteindre le site, publique comme privée.
- Tests : règle des gestes (unitaires), parcours remboursement fait une seule fois même avec deux
  demandes simultanées, confirmation qui dit ce qui va se passer.

## Boutique indépendante : retrait complet de Shopify (08/11)

- Décision de la créatrice : aucune connexion à Shopify, même optionnelle. Retirés du code : le
  module Shopify, son webhook, la synchronisation des comptes, l'export des e-mails en Liquid, le
  CDN Shopify de la sécurité du contenu et des images. Catalogue, panier, commandes, remboursements,
  retours, agents et Atelier ne lisent et n'écrivent plus que la base de la Maison. Ancien code
  sauvegardé sur la branche `sauvegarde/avant-suppression-shopify`.
- Boutique réelle ou démonstration (`lib/config/boutique.ts`) : tout site Vercel est en boutique
  réelle par défaut (aucun exemple, aucun code ni accès d'essai, aucune remise à zéro) ; une
  prévisualisation ne passe en démonstration qu'avec `BOUTIQUE_DEMONSTRATION=1`, la production
  jamais. Correction trouvée par la relecture des documents : les codes de réduction d'essai étaient
  acceptés partout ; ils ne le sont plus sur la boutique réelle.
- Base clientes : migration `20261108000000_boutique_independante.sql` (colonne `reference`, aucune
  commande effacée). Documents, CLAUDE.md et fiches d'agents mis à jour (`specialiste-boutique`).
- La dernière mention, dans `.github/workflows/maintenance.yml`, a été remplacée par Stripe à la
  demande de la créatrice. Shopify ne reste cité que pour dire qu'il n'est pas utilisé (CLAUDE.md,
  branche de sauvegarde) et dans la veille design, parmi les modèles à ne pas copier.

## Paiement par Stripe (08/11)

- Stripe Checkout, page hébergée : la cliente règle chez Stripe, aucune donnée bancaire sur le site.
  La commande s'enregistre « en attente de paiement », une seule page de paiement par commande
  (clé d'idempotence, empreinte du panier contre le double clic) ; elle devient « reçue » quand
  Stripe confirme (webhook signé, ou retour de la cliente vérifié auprès de Stripe), puis facture,
  certificats, e-mail et agents, une seule fois (`lib/commerce/finalisation.ts`, aussi utilisé par
  le paiement d'essai).
- Webhook `/api/webhooks/stripe` : signature vérifiée sur le corps brut avant toute lecture,
  événement rejoué sans effet, erreur passagère renvoyée par Stripe ; dix événements suivis
  (réussi, différé, refusé, expiré, encaissé, remboursé, remboursement refusé, contestation).
- Atelier : section Paiement sur chaque commande (statut, montant, part remboursée, moyen, références,
  lien vers Stripe, historique), pastille dans la liste, page Commandes › Paiements, ligne Stripe des
  Réglages. Remboursements par Stripe depuis la fiche, les propositions validées et les retours,
  sous le verrou d'argent de la commande ; un remboursement fait depuis Stripe revient dans la commande.
- Écritures des commandes sous verrou (deux paiements simultanés ne s'écrasent plus) ; numéro de
  commande unique même pour deux commandes au même instant.
- Tests : unitaires (session, montants, événements, signature, idempotence, avec un faux serveur
  Stripe local) ; parcours (webhook non signé refusé, paiement d'essai visible dans l'Atelier,
  retour d'un paiement abandonné). Pas encore essayé avec un vrai compte Stripe : il faut les clés
  de test de la Maison (`ACTIVATION.md`, étape 4 bis).

## Paiement par Stripe : relecture indépendante et corrections (08/11)

Le relecteur de code a trouvé deux défauts bloquants et neuf importants ; tous sont corrigés et
couverts par des tests (`tests/unit/rapprochement.test.ts`, règles du rapprochement isolées dans
`lib/paiement/rapprochement.ts`, testées sans réseau).

- Commande payée jamais finalisée après une étape en échec : la finalisation se décide désormais sur
  l'état du paiement, se reprend étape par étape sans rien doubler, n'est marquée terminée que si
  tout a réussi ; un événement n'est noté traité qu'une fois appliqué ; l'agent des commandes
  reprend une commande payée restée « en attente ».
- Retour remboursé deux fois : chaque remboursement est inscrit sur le paiement avec sa clé et n'est
  jamais redemandé à Stripe ; le montant remboursé est celui de la charge relue chez Stripe ; l'avoir
  d'un retour n'est émis qu'une fois ; un retour est remboursé à la part réellement payée (remise,
  carte cadeau, taxes d'exportation au prorata), plus au prix du catalogue.
- Paiement sans commande : la boutique réelle n'ouvre le paiement qu'avec le stockage partagé
  Upstash ; une commande annoncée par Stripe et introuvable alerte la créatrice et fait renvoyer
  l'événement. La démonstration n'accepte qu'une clé de test.
- Verrous atomiques à jeton (SET NX PX), compteurs à expiration atomiques chez Upstash ; étape des
  commandes écrite sous verrou ; un paiement en attente ne met plus une commande de côté, et une
  commande non encaissée ne propose aucun geste d'argent.
- Ventes : une tentative de paiement abandonnée ne compte plus ni dans le seuil européen, ni dans la
  fiche des clientes, ni dans l'anti-fraude.
- Cliente : page de confirmation juste selon l'état du paiement (enveloppe et facture seulement une
  fois payée) ; panier vidé au retour de Stripe, et lu vide dès que la commande ouverte est payée ;
  limitation de débit, montant minimal vérifié avant d'enregistrer, verrou contre le double envoi,
  adresse de retour vérifiée, textes d'erreur dans les documents de contenu (français et anglais).
- Suivi : contestation close et remboursement refusé bien lus, rechargements sans événement en
  double, remboursement fait depuis Stripe signalé (aucun avoir émis par le site), erreurs du webhook
  dans le suivi des erreurs, tentatives abandonnées retirées après trente jours, version d'API du
  webhook précisée dans `ACTIVATION.md`.
- Laissé en l'état : le travail de la finalisation reste dans la requête du webhook (Stripe renvoie
  l'événement s'il est coupé, et la reprise ne double rien) ; un `charge.succeeded` arrivé avant la
  session et sans repère de commande perd seulement le nom du moyen de paiement.

## Brief de la créatrice : langue automatique, Savoir-faire, étapes de confection (09/11)

- Langue : le sélecteur « FR · EN » quitte l’en-tête et le menu du téléphone ; l’en-tête garde ses
  proportions (navigation exactement au centre). Précision de la créatrice : le site suit toujours
  la langue de l’appareil, quelle que soit l’adresse tapée, avant tout affichage (anglais si
  l’appareil parle une autre langue) ; ni pays, ni position, ni cookie de langue (retiré de la
  page cookies). Robots jamais redirigés, hreflang et adresses /en inchangés ; la créatrice
  connectée voit les deux versions.
- Mode Nuit : fond au noir de la Maison (`#0A0A0A`), plus sombre qu’avant.
- Menu : « À la demande » devient « Savoir-faire » (français et anglais), sous-menus et animations
  inchangés.
- Étapes de confection : chronologie verticale de cinq étapes (textes validés, mot pour mot),
  ligne fine révélée au défilement, numéros posés sur la ligne, photos en noir et blanc, texte à
  gauche et photo à droite sur ordinateur ; « Le temps de la création » centré, hauts et bodies
  2 à 3 semaines, robes 3 à 4 semaines (lus dans le catalogue), lien vers les CGV ; engagement,
  suivi et conseil en trois colonnes à filets sur ordinateur, carrousel aimanté à trois points sur
  téléphone et tablette, liens typographiques à petite flèche, mêmes destinations.
- Modes Jour et Nuit suivis comme partout ; animations apaisées respectées.
- Tests : langue (unitaires et parcours : appareil en anglais, en français, dans une autre langue,
  pays ignoré, robots, créatrice connectée), menu, chronologie, délais, trois espaces sur
  ordinateur et téléphone, accessibilité, responsive, homogénéité.

## Application privée de l'Atelier (08/11)

- Application web installable (iPhone, Android, ordinateur), choisie plutôt qu'une application des
  boutiques (React Native, Expo) : aucun coût, aucune validation à attendre, aucune fiche publique,
  aucune seconde porte d'entrée ; comparaison complète dans `docs/APPLICATION.md`.
- Manifeste et service worker sous l'adresse secrète, portée limitée à l'Atelier ; aucune donnée
  gardée sur l'appareil ; page « Pas de réseau » honnête et bandeau quand le réseau tombe.
- Notifications réglables appareil par appareil (Réglages › Application) et branchées sur les vrais
  événements : commande payée, proposition à valider, commande ou retour à vérifier, message délicat,
  alerte de paiement, confection à surveiller, passage d'agent incomplet, connexion, Face ID ajouté,
  compte bloqué. Jamais de nom, d'adresse ni de téléphone de cliente sur l'écran verrouillé. Sans
  clés VAPID, la page le dit et rien n'est simulé (`ACTIVATION.md`, étape 15).
- « Fermer toutes les sessions » et le lien « ce n'était pas moi » coupent aussi les notifications
  de tous les appareils.
- Sur téléphone, cinq onglets en bas de l'écran (Accueil, Commandes, Produits, Clientes, À valider),
  au-dessus de la barre du système ; le menu complet reste derrière « Menu ».
- Tests : unitaires (manifeste, service worker, texte discret, liens sûrs, envoi chiffré vers un faux
  service, appareil disparu oublié) et parcours (fichiers servis sans session et sans donnée, page
  Application honnête, onglets sur téléphone).

## Connexion à l’Atelier sur un nouveau téléphone, à deux (09/11)

- Retour de la créatrice (capture Android) : sur un téléphone sans clé, « Entrer avec Face ID »
  ouvrait la boîte du système « Aucune clé d’accès disponible ». Désormais, Face ID ne passe en
  premier que sur un appareil où il a déjà servi (repère local, sans rien de secret) ; ailleurs,
  l’adresse et le mot de passe d’abord, Face ID en simple lien (clé synchronisée possible), et un
  message clair si aucune clé ne répond.
- À deux : chaque personne a son compte (`ATELIER_ACCOUNTS`), son mot de passe, son code et son
  Face ID ; marche à suivre dans le guide.

## Atelier : deux administrateurs, accès ajoutés sans passer par Vercel (09/11)

- Demande de la créatrice : deux personnes dans l’Atelier, sans dépendre de Vercel ni partager le
  même code, « juste deux admins qui peuvent tout gérer ». Réglages › Sécurité › « Accès à
  l’Atelier » : tout administrateur ajoute une personne (son adresse et son propre code à six
  chiffres), lui donne un code d’invitation à usage unique (72 heures, message prêt à copier), peut
  lui redonner un code ou la retirer.
- Garde-fous : code redemandé à chaque geste, aucun geste sur son propre accès, invitation gardée en
  empreinte seulement, cinq personnes au plus, adresses de Vercel intouchables, retrait immédiat
  (sessions, compte, Face ID, notifications), alerte à tous les administrateurs, journal.
- Relecture de l’Agent Sécurité (attaquant éthique), corrigée avant livraison : un ajout efface tout
  ancien compte de la même adresse ; essais de code comptés avant la vérification et jamais remis à
  zéro par « Débloquer », sessions fermées au dixième ; retrait, nouveau code et remise à zéro ferment
  les autres sessions (connexions à moitié faites comprises) et oublient les appareils notifiés ; lien
  « Ce n’était pas moi » à usage unique, refusé après un retrait ; lien envoyé seulement à qui a fait
  le geste ; remise à zéro d’un compte de Vercel sous code ; enrôlement refusé sans mot de passe ;
  écritures des comptes et anti-rejeu sous verrou ; adresse validée comme à la connexion ; temps de
  réponse égal ; premier usage d’une invitation signalé ; appareils notifiés renouvelés par leur
  seule titulaire.
- Application : les onglets du téléphone ne coupent plus « Commandes » en plein mot.
- Tests : règles (unitaires), parcours complet (ajout, code faux refusé, invitation à usage unique,
  mot de passe d’installation refusé, droits égaux mais rien sur son propre accès, retrait et
  session coupée, ancien mot de passe refusé après un nouvel ajout, alertes à tous).
- Seconde relecture de l’Agent Sécurité, corrigée : lien « Ce n’était pas moi » impossible à
  rejouer (jeton à deux segments exactement), fermeture des sessions atomique, sessions fermées aussi
  à l’ajout, vingt codes faux sur douze heures, invitation consommée seulement au choix du mot de
  passe, avis aux seuls comptes actifs, appareils notifiés gérés par leur seule titulaire. Restent
  assumés (administrateurs égaux) et documentés : remise à zéro du compte d’un autre, puis changement
  du mot de passe d’installation conseillé.

## Atelier plus simple et plus lisible (09/11)

- Demande de la créatrice : l’Atelier « trop compliqué, trop de texte, brouillon », « une bonne typo
  bien lisible, du Arial », pour l’Atelier seulement.
- Police système de l’appareil et tailles d’outil dans l’Atelier (16 px sur 24 px), titres en
  demi-gras, plus aucune capitale espacée, chaque bloc posé comme une carte, pastilles d’état aux
  coins doux.
- Textes coupés : accueil (« 5 choses à faire aujourd’hui. », détail des priorités retiré),
  Réglages, Clientes, Rendez-vous, Agents, Certificats, Nouvelle pièce, Avis, Instagram, Paiements,
  Référencement, Messages, À valider ; résumé de sécurité limité à ce qui s’est passé ; les
  22 rôles secondaires des agents repliés sous « Les autres rôles » (ouverts d’office en cas
  d’urgence).
- Menu de gauche resserré (il tient dans un écran d’ordinateur portable jusqu’à « Se déconnecter »),
  barre d’onglets du téléphone où « À valider » ne se coupe plus.
- Second retour de la créatrice : « inverser la graisse des titres à gauche, que ce soit intuitif, même
  dans la barre de menu et sur téléphone ». Intitulés de groupe discrets (petits, gris, romains),
  entrées en medium avec une icône simple, la page en cours en noir plein ; sur téléphone, icône
  au-dessus de chaque mot de la barre d’onglets et bouton « Menu » avec son icône.
- Vérifié sur captures (ordinateur 1440 px, téléphone 390 px, mode Jour et mode Nuit) et parcours de
  l’Atelier (77 parcours avant le menu à icônes, 14 parcours du menu, de l’application, des commandes et
  des agents après).

## Cahiers du 10/11, étape 1 : retouches du site (11/11)

- Deux cahiers reçus (site et évolution de l’Atelier) : état des lieux, plan en sept étapes et
  questions ; réponses consignées dans DECISIONS.md.
- Fiche d’une pièce : la colonne des informations n’est plus collante, tout défile ensemble ;
  rubriques « Description », « Composition & entretien », « Fabrication », « Livraison et retours » ;
  « Coupe et taille » retirée sans perdre d’information.
- Guide des tailles : textes validés, un seul axe, tableau lisible sur téléphone sans défilement.
- Collection Hypnotic Lace : texte officiel centré sur une colonne resserrée.
- Partout : sous un titre de page centré, le chapeau se centre sur le même axe.
- Cookies : « Tout accepter », « Tout refuser », « Personnaliser », « Gérer mes cookies » ; bandeau
  et politique limités aux outils réellement branchés.
- Atelier : cases à cocher en petits ronds, chaque rond collé à son mot.

## Cahiers du 10/11, étape 3 : éditeur d’e-mails façon Brevo (11/11)

- Demande : « un truc vraiment intuitif où tu peux écrire, mettre une photo, la décaler à droite, à
  gauche, en bas, où tu veux, choisir la typo », référence choisie : Brevo ou Mailchimp.
- L’e-mail au centre, à sa vraie largeur (réduit à l’échelle si la colonne est plus étroite) : un
  clic sur un bloc le choisit et l’entoure d’un filet ; une photo glissée sur une photo prend sa
  place, ailleurs elle s’ajoute à cet endroit. Panneau en trois onglets : Blocs (ordre, glisser,
  bibliothèque), Réglages (mots, photo, mise en forme du bloc choisi), Envoi (objet, ligne
  d’aperçu, export). Annuler et rétablir (boutons, Ctrl ou Cmd + Z hors d’un champ).
- Mise en forme tenue dans l’identité : les trois polices de la Maison (Fraunces italique,
  Fraunces droite fine, Cormorant Garamond), trois tailles par rôle (Cormorant jamais sous 16 px),
  alignement, espaces au-dessus et au-dessous sur la grille de 8 px, largeur de la photo de 30 à
  100 %, bouton noir plein ou au filet. Sans réglage, chaque bloc garde son allure d’origine.
- Nouveaux blocs : Photo et texte (côte à côte, l’une sous l’autre sur téléphone, photo à gauche
  ou à droite), Deux photos, Espace. Liens dans un texte (« Ajouter un lien ») vers une page du site,
  une adresse https ou un e-mail ; repérés dans le texte écrit par la Maison avant le remplacement
  des repères : un prénom de cliente ne devient jamais un lien.
- Défaut trouvé en essayant : l’aperçu se rechargeait en boucle (contexte de l’Atelier recréé à
  chaque rendu), si bien que le brouillon ne s’enregistrait jamais tout seul ; contexte stabilisé.
  Les polices et photos de l’aperçu sont servies par l’Atelier lui-même (la politique de sécurité
  bloquait celles du domaine du site) : l’aperçu montre enfin les vraies polices.
- Vérifié : tests unitaires du rendu (réglages, colonnes, liens, sécurité des liens, repères de
  l’aperçu absents des e-mails envoyés, validation), parcours complet de l’éditeur (clic dans
  l’aperçu, police, taille, alignement, espace, annuler, rétablir, photo et texte avec photo, lien,
  brouillon après rechargement), captures ordinateur et téléphone ; guide de la créatrice § 12 mis à
  jour.

## Cahiers du 10/11, étape 2 : mentions légales et franchise de TVA (12/11)

- Mentions légales réécrites : un texte de la Maison remplace le premier texte officiel, qui annonçait encore Wix. L’éditrice et l’hébergeur (Vercel Inc.) sont présentés en fiches, avec la directrice de la publication, le code APE 7410Z et la TVA. Une rubrique « Fabrication à la commande » précise que les modèles standards gardent la rétractation de 14 jours et que seule une création personnalisée en est exclue (L221-28, 3°). S’y ajoutent « Réclamation et médiation » et des liens vers les CGV, les garanties, la livraison, la rétractation, la confidentialité et les cookies. L’adresse de Croissy n’apparaît plus nulle part ; l’adresse de domiciliation et le médiateur sont en « À COMPLÉTER ».
- Franchise en base de TVA : un seul réglage, `shop.vatRegime`, réglé sur « franchise », avec le retour à « tva20 » prévu. Les factures n’ont plus de ligne de TVA et portent « TVA non applicable, article 293 B du Code général des impôts. » en bas. La même mention paraît au récapitulatif et dans l’e-mail « Commande reçue ». Les montants payés ne changent pas. L’agent de comptabilité suit le seuil de la franchise (85 000 €, à confirmer par l’expert-comptable).
- Données structurées des pièces corrigées : les retours y étaient annoncés gratuits, alors que les CGV et la page Livraison et retours laissent leurs frais à la charge de la cliente.
- À faire par la Maison : domiciliation, adhésion à un médiateur référencé par la CECMC, vérification du code APE et de la franchise avec l’expert-comptable, et mise à jour des articles 1, 2, 3, 5, 7 et 11 des CGV officielles (stocks, prix « HT et TTC », facture « à la livraison », délai de 14 jours, médiateur).

## Cahiers du 10/11, étape 6 : Google Agenda en connexion directe (12/11)

- L’Atelier › Rendez-vous propose « Connecter Google Agenda » (OAuth 2.0 « application Web », état signé, PKCE). Le mot de passe Google ne passe jamais par le site ; une seule autorisation est demandée, `calendar.events.owned` (à confirmer au premier essai réel, repli prévu sur `calendar.events`).
- Chaque rendez-vous confirmé devient un événement privé, sans invité, de l’agenda de la Maison (heure de Paris, cliente, notes, lien de l’appel) ; il est mis à jour s’il change et supprimé s’il est annulé. L’identifiant de l’événement est gardé sur le rendez-vous : jamais de doublon.
- Pastilles « Synchronisé », « En attente », « À refaire » ; boutons « Réessayer », « Déconnecter » (accès retiré chez Google) et « Reconnecter » si Google retire l’accès. Reprise chaque matin par le rôle « Rendez-vous » de la tâche planifiée existante.
- Les moments pris dans Google ne sont plus proposés aux clientes (heures seulement, sans titre ni description).
- Jeton de rafraîchissement chiffré (AES-256-GCM), jamais envoyé au navigateur. Sans clés : « pas encore branchée », et l’abonnement iCal reste.
- Documentation : `ACTIVATION.md` étape 16, `SECURITE.md`, `GUIDE-CREATRICE.md` § 13. Tests : 17 tests unitaires avec un faux Google, et le parcours `google-agenda.spec.ts`.

## Cahiers du 10/11, étape 7 : parcours de vente, en simulation (12/11)

- Nouvel onglet Atelier › E-mails › « Parcours ». Cinq modèles créés en brouillon (nouvelle inscrite, prospect intéressé, panier non finalisé, première commande, cliente de la Maison) ; un éditeur simple pour le déclencheur, les conditions, les étapes (e-mail, délai, condition), les sorties et les exclusions.
- Moteur pur branché sur la tâche existante `/api/cron/flows` : un e-mail marketing au plus tous les trois jours (réglable), jamais deux fois le même, sortie aussitôt à la désinscription, à l’achat ou quand les conditions ne sont plus remplies ; un passage rejoué n’envoie rien en double.
- Rien ne part sans deux clés : `PARCOURS_ENVOIS_REELS=1` dans Vercel et l’accord de la créatrice dans l’Atelier. D’ici là, un journal de simulation (« aurait envoyé… ») et une prévision sur 30 jours.
- Seuls les e-mails de la lettre, avec leur lien de désinscription, entrent dans un parcours. Clics et ouvertures : « non mesurés ».
- Contacts lus par un seul adaptateur (`lib/marketing/parcours/contacts.ts`), prêt pour la fiche contact de l’étape 5. 15 tests unitaires, un parcours Playwright.

## Réponses de la créatrice du 12/11 : CGV corrigées, marque, rappels légaux, Savoir-faire (14/11)

- CGV corrigées à la demande de la créatrice (version 2026-11, à relire par elle avant publication) : pièces standards fabriquées après la commande, sans stock ; prix toutes taxes comprises, « TVA non applicable, article 293 B du Code général des impôts. » ; délai de fabrication puis 5 à 10 jours ouvrés ; rétractation de quatorze jours maintenue, seule la création personnalisée exclue (L221-28, 3°) ; remboursement selon L221-24 ; encadré des garanties légales ; médiateur et adresse « À COMPLÉTER ». Ce n’est plus un texte officiel : le contrôle d’écriture s’y applique (`CLAUDE.md`, `MARQUE.md` et `docs/EQUIPES.md` mis à jour). Le détail article par article est dans `LEGAL-A-COMPLETER.md`.
- Marque « Awrea Paris » déposée à l’INPI sous le numéro 5225836 : mentions légales et page Propriété intellectuelle. Code APE 7410Z et franchise confirmés ; le seuil de 85 000 € reste surveillé.
- Atelier : « Choisir l’adresse de la Maison » et « Choisir un médiateur de la consommation » dans « À faire en priorité », avec la liste officielle des médiateurs. Ils sont lus dans le registre légal et disparaissent quand le champ est rempli.
- Livraison et retours, Rétractation, FAQ et assistante alignées : remboursement sous quatorze jours après la demande, perte de valeur au lieu d’un refus de reprise.
- Étapes de confection : « Savoir-faire » dans le fil d’Ariane et le titre de l’onglet, comme dans le menu (réponse 16).
- À faire : relecture des CGV par la créatrice, domiciliation, médiateur, bouton « Refuser » des retours à aligner sur l’article 7.

## Réponses de la créatrice du 12/11 : e-mails, accord des parcours, Google Agenda (14/11)

- E-mails : la typographie suit celle du site. Titres en Fraunces droite fine (300) ; signature, nom de pièce et devise en Fraunces italique (400), dans l’éditeur comme dans les autres e-mails du site ; la police d’un bloc reste au choix. Outlook pour Windows reçoit Georgia au lieu de Times New Roman ; `/fonts` est ouvert aux messageries (polices sous licence OFL).
- Parcours : l’accord aux envois réels demande, en plus de la confirmation, le code à six chiffres de la personne connectée (vérification mise en commun avec les gestes sur les accès, `lib/auth/code-geste.ts`, même limite d’essais et même blocage). Couper l’accord reste immédiat, sans code ; le journal note qui, quand, et le code vérifié.
- « Nouvelles de l’atelier » : e-mail écrit dans la voix des parcours approuvés (Hypnotic Lace, dentelle, pièces créées sur demande par des artisans français), sans aucune nouvelle inventée, à relire par la créatrice avant d’activer « Cliente de la Maison ».
- Google Agenda : la publication de l’application est présentée comme le choix conseillé (connexion durable), le mode test comme l’autre possibilité (reconnexion tous les sept jours) ; l’écran « Google n’a pas validé cette application » est expliqué dans `ACTIVATION.md`, le guide et l’Atelier. La Maison n’a pas encore choisi (questions 12 et 13).

## Cahiers du 10/11, étapes 4 et 5 : privilège de bienvenue et fiches clientes (14/11)

- Fenêtre « Profitez de votre privilège » (au plus une fois par mois, jamais pendant le panier ni le paiement) : case de consentement non cochée, distincte du compte, puis e-mail de confirmation ; rien ne change avant le bouton « Confirmer mon inscription » (plus de confirmation au chargement, que les antivirus des messageries déclenchaient).
- −10 % sur la pièce la plus chère (une seule unité), 14 jours après la confirmation, sans exclusion, une seule fois par adresse, réservé aux nouvelles inscrites qui n’ont jamais commandé (réponses 2 et 3) ; livraison offerte jugée avant la remise (réponse 5) ; une ligne « Remise » au récapitulatif, sur la confirmation, l’e-mail, la facture et dans l’Atelier, sans prix barré ; Stripe encaisse exactement le total affiché.
- Remise visible et retirée seulement pour une adresse prouvée dans le navigateur (lien de l’e-mail ouvert ici, ou cliente connectée) ; sinon « Recevoir mon privilège sur cet appareil », et la même réponse pour toutes les adresses : personne ne peut savoir si une adresse est inscrite ni prendre le privilège d’une autre. Alias « +… » et Gmail reconnus ; un prélèvement SEPA en attente ne bloque plus les commandes suivantes ; retour d’une commande au privilège : remise retirée de la seule unité qui la porte.
- Fiches clientes (Atelier › Clientes) : une fiche par adresse, sans doublon, réunissant comptes, commandes, inscrites et rendez-vous ; statut de la lettre « Abonnée », « Non abonnée » ou « Désinscrite » avec date, source et preuve du consentement ; segments (clientes, prospects, abonnées, nouvelles inscrites, désinscrites), recherche, modification et historique ; une inscription ne modifie aucune fiche avant le clic ; les inscriptions jamais confirmées sont effacées après 8 jours.
- Une règle unique pour tous les envois marketing (lettre, avant-premières, e-mails automatiques, parcours) : seule une abonnée confirmée les reçoit, relue juste avant chaque envoi ; la désinscription passe d’abord par l’outil d’e-mails, chaque étape à part, avec un filet de sécurité.
- Liens de confirmation et de désinscription chiffrés (l’adresse n’y paraît plus) ; les outils de mesure ne reçoivent que le chemin de la page ; empreinte de l’adresse en HMAC (`SESSION_SECRET`) ; politique de confidentialité et inventaire des cookies à jour.
- Contrôle d’écriture : espace après les deux-points, et les textes qui contiennent un repère (`{prenom}`, `{lien}`) sont désormais contrôlés (neuf espaces insécables corrigées dans les e-mails de rendez-vous).
- Relecture indépendante, puis vingt corrections ; 243 tests unitaires et parcours Playwright verts. À valider par la créatrice : une abonnée par la case de son compte n’a pas le privilège ; une commande remboursée compte comme un premier achat ; textes du merci, du bouton de confirmation et de l’e-mail « Votre privilège sur cet appareil ».

## Sécurité : Next.js 16.4.6 (23/11)

- Next.js passe de 16.4.2 à 16.4.6 (et `eslint-config-next` avec lui) : les versions 16.0.0 à 16.4.4 sont touchées par des failles modérées (fuites de cache entre paramètres, contournement du refus des SVG dans l’optimisation des images, exposition de cookies HttpOnly sur les routes Edge, injection de réponses entre clientes en hébergement propre). Plus aucune faille connue dans les dépendances du site ; restent sept alertes modérées dans les seuls outils de vérification du code (typescript-eslint), qui ne partent pas en ligne.

## Parcours UX du site public : retouches (23/11)

- « Une question ? » ne recouvre plus rien (arbitrage de design n° 9) : absente de la commande, de la confirmation et du compte ; effacée pendant la saisie d’un champ et, sur la fiche, tant que la barre d’achat ou la colonne de la pièce sont à l’écran ; le pied de page lui réserve sa hauteur, et la fenêtre « Trouver ma taille » l’ouvre d’un lien.
- Commande, compte et rendez-vous : plus de bulle du navigateur, le message de la Maison sous chaque champ oublié, le curseur sur le premier, son libellé visible sous l’en-tête. La confirmation et le suivi lisent « Taille XS · Qté 2 » au prix de la ligne : le total se recompose.
- Paiement : les moyens de paiement à la seule étape III, claviers numériques, phrase des CGV traduite sous /en ; le tiroir dit « Total hors livraison », la lettre du pied s’efface pendant le paiement.
- Fiche : nom entier dans la barre d’achat, « Ajouter au panier » sur une ligne, l’oubli de taille dit comme les autres erreurs ; « Trouver ma taille » commence par le calculateur, tableau empilé sur téléphone et traduit sous /en ; photos aux largeurs justes.
- Tablette portrait : photo au-dessus et texte à sa mesure (de nouveau justifié), monogramme dégagé de la navigation. Compte : toutes les rubriques visibles sur téléphone. Liste d’envies : « Retirer de la liste », le cœur « Garder », état vide centré.
- Privilège : panneau en bas de l’écran sur téléphone, conditions repliées derrière « Conditions de l’offre ». Rendez-vous : la durée à côté de la pastille, sept jours puis « Plus de dates ». Interrupteurs des cookies rendus à leur dessin (règles de l’Atelier limitées à l’Atelier). 404 centrée sur deux lignes.
- Restent à décider avec la créatrice : page Outfits, textes de la maquette NEWSLETTER, rappel du privilège, bandeau cookies, sections ivoire en mode Nuit, anneau de focus, adresse de contact, et les champs « [À COMPLÉTER] ».

## « Made to Order » : étapes, délais, fiche et icônes (cahier de la créatrice du 23/11)

- Icônes : une famille de couture au trait fin dans le seul composant d’icônes du site (ciseaux, horloge, colis, coche, étoffe, règle, enveloppe, cintre, aiguille, domicile), sans bibliothèque, seulement là où elle aide.
- Savoir-faire : introduction de la créatrice (anglais mot pour mot, version française naturelle), cinq étapes numérotées avec leur icône, côte à côte sur ordinateur et l’une sous l’autre sur téléphone, une ligne fine de l’une à l’autre ; leurs photographies en séquence noir et blanc ; « Le temps de la création » en trois temps (confection, préparation et expédition, livraison selon le mode, lue dans les réglages), le délai de confection jamais présenté comme total ; ancres #etapes et #delais. Les mots officiels de la frise sont inchangés.
- Fiche : bloc « Créée pour vous » sous le bouton (trois repères, délai de confection dit une seule fois, lien vers les étapes) ; règle de « Trouver ma taille », colis du panier, enveloppe du contact.
- Tests : unitaires (délais lus dans les réglages, icônes, accord des langues) et parcours (frise, délais, bloc de la fiche et son lien, anglais) ; captures de 360 à 1920 px, Jour et Nuit.
- À valider par la créatrice : nouveau chapeau de Savoir-faire, version française de son introduction, titre « Créée pour vous » (« Made for you »), délai placé sous le bouton, texte du lien vers les étapes, icônes des étapes, phrase de fin des délais (5 à 10 jours ouvrés au total après la confection).

## Typographie : Avenir Next pour les textes (cahier de la créatrice du 23/11)

- Textes, navigation, menus, boutons et formulaires en Avenir Next Regular sur iPhone, iPad et Mac, sinon Mulish Regular (SIL OFL), servie par le site sans préchargement ; Fraunces gardée pour les titres ; Cormorant Garamond plus chargée nulle part (facture et étiquettes PDF inchangées, elles intègrent son fichier). Aucun fichier Avenir Next servi : police commerciale, emplacement prévu pour une licence web (`RESSOURCES.md`).
- Choix de la créatrice du 28/11 : Mulish partout, Avenir Next demandant une licence web payante. Mulish Regular pour tous les textes et toutes les clientes (iPhone, Mac, Windows, Android), préchargée comme Fraunces, puis le repli système sans empattement ; plus aucune pile n’appelle Avenir ; e-mails en Mulish déclarée par le site, repli sur Helvetica et Arial ; tailles, interlignages et justification inchangés ; audit des tokens, homogénéité et documents à la nouvelle règle.
- Texte courant 18 px sur 32, chapeaux 20 px sur 32, notes 16 px, mesure de 29 em (64 caractères), capitales à 0,04 em, aucun espacement de lettres ajouté à la navigation ni aux boutons ; nom de la pièce à 32 px.
- Justification réglée pour la nouvelle police : plus grand espace médian 1,33 fois l’espace normal, aucun au-delà de 2.
- E-mails en Avenir Next, Helvetica ou Arial, sans police à télécharger ; Outlook en Arial et Georgia.
- Audit des tokens et parcours d’homogénéité à la nouvelle règle ; CLAUDE.md, DESIGN.md, MARQUE.md, RESSOURCES.md et ETAT.md mis à jour.
- Maintenance de nuit : les parcours complets disposent de 60 minutes (ils en prennent 35 ; la coupure à 30 minutes causait l’alerte « Parcours complets » depuis le 24/11).
- À valider par la créatrice : interlignage de 32 px pour 18 px (1,78 au lieu de 1,6, pour rester sur la grille de 8 px), capitales moins espacées, nom de la pièce à 32 px, rendu réel d’Avenir Next sur iPhone et Mac, achat éventuel d’une licence web pour Windows et Android.

## Parcours UX de l’Atelier : retouches (23 au 29/11)

- Les trois bloquants du parcours : l’Édition n’est plus masquée par le voile des cookies, le champ du code de la double authentification ne laisse plus voir le mot de passe, Réglages › Connexions ne déborde plus.
- Jargon retiré et parcours en simulation expliqués, éditeur visuel et éditeur d’e-mails lisibles sans code, confirmations dans la page, liens nommés dans les e-mails.
- Menu toujours lisible, interrupteurs centrés, commandes et clientes sur téléphone et tablette, cartes de commandes allégées, cibles tactiles sans effet de bord ; facture dans un nouvel onglet. L’éditeur visuel garde la police système de l’Atelier.
- Parcours Playwright de l’Atelier : 40 sur 40 après mise à jour de la phrase des notifications pas encore branchées.

## Refonte visuelle « luxe discret » (cahier de la créatrice du 05/12)

- Protection : rien de modifié sur `main` ni en ligne ; travail sur `claude/refonte-luxe`, sauvegarde `sauvegarde/original-2026-12-05`.
- Veille : The Row, Khaite, Totême, Locomotive (principes seulement) ; audit du site par captures, ordinateur et téléphone.
- Fond qui glisse du blanc cassé au noir au moment du soir, pied de page noir, photos aux angles droits qui se posent une fois, cartes nom et prix, « Visuels provisoires » une fois par grille, en-tête avec « Rechercher » et « Panier (n) », menus en bande, recherche en panneau léger, menu du téléphone en Fraunces, survols plus vifs.
- Tests mis à jour pour le nouveau comportement (pied de page, mode Nuit, animations de l'accueil, cartes) ; parcours du site public verts ; l'Atelier n'est pas touché.
- Validés par la créatrice le 06/12 : les quatre écarts aux maquettes (angles droits, « Nouveau » retiré des cartes, pied de page noir, fond qui glisse et photos qui se posent) ; CLAUDE.md, MARQUE.md, DESIGN.md et l'agent animations mis à jour.
- Moins de texte à l'écran (demande de la créatrice du 06/12) : sur l'accueil, le texte de la Maison tient en quatre lignes et se déplie avec « Lire la suite » (texte officiel entier dans la page, `components/ui/Repli.tsx`) ; le bloc « Sur commande » passe à une phrase.
- « Liquid glass » sur quelques boutons, sans effet de boutique de téléphones (demande de la créatrice du 06/12) : calque d'atelier (voile du fond et flou, ni couleurs ravivées ni ombre) sur la bulle « Une question ? » et le cœur des cartes, plein si l'appareil demande moins de transparence ; l'audit des tokens ne le permet que là. Finitions : pilules qui s'enfoncent sous le doigt, cœur qui bat une fois quand on garde une pièce, barre de défilement fine à la couleur du texte, curseur de saisie à la couleur du texte, plus de voile gris au toucher sur iPhone.
- Bulle « Une question ? » en vrai verre liquide transparent (seconde demande du 06/12) : voile de 12 %, flou de 2 px, dessous adouci puis éclairci ou fumé selon ce qui passe sous la bulle (`tonSousLaBulle`, `AssistantLauncher.tsx`), reflet et arête en filet, écrasement en goutte sous le doigt. Contraste du libellé mesuré sur noir, blanc, photo et texte : 6,3 à 1 au pire. Le test axe a révélé la bulle au-dessus du pied de page noir sur les pages courtes : le ton suit désormais l'élément situé sous la bulle.
- Revue du 06/12 avec les nouveaux savoir-faire (luxe et e-commerce de mode) : boutique en deux colonnes sur téléphone ; bulle « Une question ? » effacée pendant la lecture ; taille de la mannequin sous le choix de la taille, dès qu'elle est donnée ; compteurs de la Maison (visites, ajouts au panier, paiements commencés, sans cookie ni outil extérieur, avec accord) et taux de commande dans le rapport du lundi, qui lit désormais la semaine écoulée ; contrôle après mise en ligne branché sur les statuts de Vercel (il ne se lançait jamais), retour arrière réservé à un site en panne ; contrôles automatiques dirigés vers awrea-paris.vercel.app (awreaparis.com sert un autre site). Pour la créatrice : liste du shooting, mesures de la mannequin, fiches techniques et informations légales manquantes. Constaté : la sauvegarde quotidienne échoue faute du secret `BACKUP_PASSPHRASE` dans GitHub.
- Revue des boutons, du menu et de la typographie (06/12), dans le langage des maquettes et sans toucher aux choix de la créatrice (polices, « Mon Panier », pastille Instagram, « Découvrir la confection ») : sous-menu de l’ordinateur en second niveau (16 px, gris) ; bas du menu du téléphone complété de trois liens utiles ; panier avec moins de capitales et un petit titre en Fraunces italique, − 1 + en pilule ; « Partager » en bas de casse comme tous les liens ; boutons d’envoi des formulaires à la largeur de leur colonne.
- Croix, cookies et lettre (06/12, demande de la créatrice) : un seul bouton « Fermer » (le mot et une fine croix) pour le panier, l’assistante, le guide des tailles, la recherche et la fenêtre d’offre ; veille des bandeaux et des boutons des maisons (Toteme, Khaite, The Row : boutons au filet, liens soulignés) et quatre maquettes, la créatrice retient la « carte discrète » : deux pilules au filet identiques, « Personnaliser » souligné, interrupteurs en pilule ; case de la lettre alignée sur sa ligne, messages d’erreur allégés ; l’Atelier garde ses réglages.
- Espaces et largeur des textes (06/12, demande : « réduire tous les espaces vides pour un site homogène », puis « que le texte remplisse la largeur de la page ») : un seul rythme vertical sur toutes les pages (32 → 48 → 64 px entre deux blocs, deux fois plus entre deux sections, grande section comprise), tête de page, pied de page, fiche produit, journal et grilles resserrés, section vide masquée (avis d’une pièce qui n’en a pas) ; mesuré page par page sur téléphone et ordinateur : les bandes vides de 64 px et plus passent par exemple de 2 871 à 1 280 px sur l’accueil (ordinateur) et de 1 236 à 457 px (téléphone), sans aucun vide au-delà de 280 px ; chapeaux, introductions et notes centrés sur toute la largeur de la page en lignes équilibrées (`--measure-centre`), les longs textes de lecture gardent leur mesure ; contrôle d’homogénéité adapté (75 caractères au plus pour les seuls textes de lecture).
- Empreinte pour l’Atelier (06/12, demande de la créatrice, qui a réglé Face ID sur son iPhone et veut l’empreinte sur ses autres appareils Android et iOS) : la clé d’accès gérait déjà l’empreinte, seuls les mots disaient « Face ID ». Les boutons nomment désormais le geste de l’appareil (« Entrer avec votre empreinte » et « Ajouter votre empreinte » sur Android, Face ID sur iPhone, les deux ailleurs, `lib/auth/geste.ts`, test `tests/unit/geste.test.ts`) ; Réglages › « Face ID et empreinte » explique l’ajout sur un autre téléphone, une tablette ou un ordinateur (une connexion avec mot de passe et code, puis « Ajouter », clé partagée d’elle-même par le trousseau iCloud ou le compte Google) ; e-mail « Face ID ou empreinte ajouté à l’Atelier » ; GUIDE-CREATRICE mis à jour. La double authentification reste obligatoire pour chaque nouvel appareil.
- Cœur des favoris (06/12, demande de la créatrice : « juste le cœur en transparence avec l’image, que ça reste discret ») : la pastille de verre des cartes est retirée, le cœur au trait se pose seul sur la photo, noir, plein une fois la pièce gardée, avec un liseré clair à peine visible pour rester lisible sur une photo sombre (`--coeur-lisere`) ; jetons de verre devenus inutiles retirés.
- Taille XXL (06/12, demande de la créatrice « rajoute XL et XXL » ; XL existait déjà) : XXL proposée sur toutes les pièces, dans les filtres, le compte cliente, les retours, l’assistante et l’ajout d’une pièce dans l’Atelier (toutes les tailles cochées d’emblée, sauf taille unique) ; ligne XXL du guide des tailles (44, 100, 82 et 108 cm) dans la suite des repères courants, à confirmer par la Maison comme les autres lignes.
- Compte en haut (07/12, demande : « rajoute en haut un truc pour le compte », puis « mets avec une petite icône de compte ») : une petite icône de compte au trait, à la couleur du texte, à droite de l’en-tête sur toutes les tailles d’écran (lien vers l’espace cliente, nommée « Compte » pour les lecteurs d’écran, zone sensible de 48 px) ; sur téléphone entre le logo et « Panier », sur tablette et ordinateur après « Rechercher », qui devient une loupe jusqu’à 1440 px de large faute de place (le mot reste sur grand écran). Test de navigation ajouté (ordre, écart avec la navigation, aucun débordement à 768, 1024 et 1440 px) ; test d’inscription rendu indépendant de la césure.
- Titres en Cormorant Garamond (07/12, demande : « change la typo un peu manuscrite ça fait bizarre », choix « la B » parmi quatre essais) : Light 300 droite pour les grands titres, Italic 400 pour les petits, agrandie de 12 % (`size-adjust`) pour garder l’échelle, chiffres alignés ; site, e-mails, PDF, page hors ligne de l’Atelier, éditeur d’e-mails, audit et tests suivent ; Fraunces n’est plus chargée (fichiers gardés dans `public/fonts` pour les e-mails déjà envoyés).
- Menu du téléphone (07/12, « change aussi la typo dans les menus ça fait bizarre ») : entrées en Mulish 25 px ; plus de rectangle de focus sur « Accueil » à l’ouverture au doigt (le focus va au panneau, à la première entrée au clavier).
- Fenêtre privilège (07/12, « le design de la promo j’aime pas trop », « l’avantage je le trouve pas assez marquant », puis « reste épuré ») : « 10 % » en très grand dans la police des titres au-dessus du titre, sans aplat ; plus de pilule de focus à l’ouverture, consentement en petit, bouton pleine largeur au téléphone, feuille légèrement levée en mode Nuit. Vérifié en captures sur téléphone et ordinateur, jour et nuit.
- Accueil et La Maison (07/12, deux points de la revue retenus) : le texte de la Maison sur l’accueil se montre par ses deux premières phrases entières, sans « … », « Lire la suite » dépliant la suite sur place (`components/ui/Repli.tsx`, `lib/typo/phrases.ts`, texte officiel entier dans la page) ; sur téléphone, la devise de La Maison passe de 48 à 40 px, quatre lignes au lieu de six, le portrait entre dans le premier écran.
- Savoir-faire (07/12, « choisir entre les icônes ou les photos pas les deux […] je préfère les icônes mais […] elles sont serrées ») : la séquence de photographies des étapes retirée (les photos restent dans le contenu) ; sur ordinateur, les étapes passent l’une sous l’autre comme sur téléphone, en plus large : le nom à gauche, la phrase et le texte à droite, le texte au bord de sa phrase et sur sa mesure de lecture, au lieu de cinq colonnes de 160 à 224 px. Tests des étapes revus (1280 et 1440 px, téléphone).
- Visite du site (07/12, points 1 à 6 retenus) : la fenêtre « 10 % » attend la deuxième page de la visite et ne paraît jamais sur la fiche d’une pièce (elle tombait pendant le choix de la taille) ; l’icône de compte se touche sur 48 px de large au téléphone ; sous chaque fiche, « Pour l’accompagner » propose trois pièces de la même collection quand la Maison n’en a choisi aucune ; la page Savoir-faire se termine par « Choisir ma pièce » ; une seule version de l’inscription à la lettre, la courte (l’e-mail et la case), sur l’accueil comme ailleurs ; la mention du photographe retirée sous le portrait de La Maison.
- Accueil (07/12) : le texte de la Maison remonte à côté de sa photo et l’accompagne au défilement, au lieu d’attendre seul au bas d’une colonne vide (« ça fait toujours bizarre ici ») ; « Hypnotic Lace » tient en entier sur une ligne, sa taille suit la largeur de la colonne (`.t-une-ligne`, demande du jour).
- Savoir-faire (07/12, « revoit le design de la page carrément », puis « rajoute des photos pour éviter que ça fasse trop texte ») : les cinq étapes deviennent une chronologie en images, chacune sa photographie de l’atelier et, à côté, son grand numéro, son nom, sa phrase et son texte officiels ; sur ordinateur, la photo change de côté d’une étape à l’autre ; les icônes laissent la place aux photos. « Le temps de la création » passe en trois lignes à filet fin ; les apparitions au défilement de la page sont retirées (`FriseApparition.tsx`).
- Boutons (07/12, « les boutons faudrait les mettre tous centrés ? », puis « le bouton en pleine largeur, j’aime vraiment bien ») : sur téléphone, les boutons du contenu prennent toute la largeur de leur colonne au lieu d’être centrés sous un texte aligné à gauche ; sur ordinateur, rien ne change ; les liens soulignés, les petits boutons compacts et l’Atelier restent comme avant (`styles/components.css`).
- Sécurité (07/12, « que le site soit vraiment sécurisé à fond ») : l’attaquant éthique n’a trouvé aucune fuite de données de clientes ni de faille du paiement ; quatre points corrigés : redirection ouverte après connexion, blocage des codes de connexion aussi par adresse e-mail, codes et jetons masqués dans l’historique des e-mails, signalement d’erreurs réservé aux pages du site (`SECURITE.md` § 10).
- Visite du site par l’agent design (07/12, « que le site soit homogène et épuré ») : barre d’achat de la fiche rétablie sur téléphone (le bouton pleine largeur l’écrasait) ; en-tête du téléphone, l’icône de compte cède la place à « Panier (1) » quand une pièce est au panier (elle touchait le logo) ; « Hypnotic Lace » jamais coupé sur les pages Collections ; bandeau cookies en anglais sous /en ; page introuvable noire en mode Nuit ; tableau du guide des tailles empilé sur téléphone (il était coupé à droite) ; « 10. » du sommaire des mentions légales séparé de son titre ; bouton « Voir les étapes » sur une ligne à la page Atelier. Le reste du rapport (alignements sous les titres centrés, bulle « Une question ? », cartes de pièces, page Commande) est proposé à la créatrice.
- Cliente mystère (08/12, vingt-huit commandes d’essai, téléphone et ordinateur) : aucune ne bloque une première commande. Corrigés : le panier de l’en-tête se vide dès la confirmation (« Panier (1) » restait, et un retour arrière rouvrait la commande payée) ; la confirmation et le suivi détaillent chaque montant comme au paiement (emballage cadeau, carte cadeau, remise, livraison), l’e-mail de commande compte la carte cadeau ; sous /en, les refus du panier et du paiement sont en anglais ; une onzième pièce identique donne la phrase de la Maison au lieu d’un message technique ; le suivi d’une commande remboursée le dit. À trancher par la créatrice : livraison outre-mer (une adresse à La Réunion passe aujourd’hui), clientes hors de France prévenues plus tôt, délais de livraison (« 2 à 3 jours » au paiement, « 5 à 10 jours » dans les CGV) ; à traduire : e-mails de commande, noms des pièces et modes de livraison sous /en.
- Finitions et commande en anglais (08/12, « fait ce que tu veux faire là-dessus ») : sous /en, la cliente voit ses pièces sous leur nom anglais du panier à la confirmation, les modes et délais de livraison, les étapes de sa commande et de son retour, et reçoit ses e-mails de commande en anglais (reçue, étapes, retard, livrée), liens vers /en ; la commande reste enregistrée en français pour l’Atelier (`lib/commerce/langue.ts`). Design : sur téléphone, « Une question ? » s’efface aussi en haut de la page et revient dès qu’on remonte, voile plus dense au-dessus d’une photo ; les cartes des pièces sont les mêmes partout (recherche comprise), nom et prix l’un sous l’autre quand la carte est étroite ; galerie de la fiche : une seule légende par photo, « Visuel provisoire » et « Voir le détail en grand » sur la même ligne, celles des photos voisines du carrousel cachées (elles étaient coupées au bord) ; plus aucun bouton grisé faute d’un choix sur le site public : « Ajouter au panier » des envies et de l’ajout rapide, « Ajouter la silhouette », « Envoyer » de l’assistante, « Appliquer » du code, retour, CGU, code de connexion et suppression du compte restent noirs et disent ce qui manque (taille, case, code). Gardés tels quels : le titre de Contact à gauche (maquette officielle FORMULAIRE CONTACT) et « Découvrir les nouvelles pièces » avec « Découvrir la confection » (choix de la créatrice du 27/10). Restent en français sous /en : l’espace cliente, les e-mails de retour et d’après achat.
- Connexion centrée et cases rondes (08/12, « essaye de mettre au centre », « j’aime pas le carré et la validation quand on appuie dessus, fais sur tout le site ») : sur ordinateur, le bloc de connexion de « Mon compte » se tient au centre, sous son titre, comme la lettre de la Maison ; les cases à cocher du site deviennent des ronds au fil, comme celles de l’Atelier, qui se remplissent et portent une coche fine une fois cochées, et les boutons radio (commande, retour, avis) le même rond et son point, à la place des carrés et des losanges ; la maquette NEWSLETTER montrait un carré coché, remplacé à cette demande. Les interrupteurs des cookies et des préférences gardent leur pilule.
- Interrupteurs remis d’aplomb (08/12, capture des Réglages de l’Atelier, « ce bouton-là j’aime pas ») : la pastille de « Seul / Avec vous » dépassait en haut de sa piste (deux règles la remontaient chacune de la moitié de sa hauteur) ; sur ordinateur, la piste des interrupteurs du site et de l’Atelier s’élargissait à 56 px et la pastille allumée s’arrêtait au milieu. Tous les interrupteurs ont maintenant le même dessin, 40 × 24 px sur tous les écrans, pastille centrée qui va au bout dans les deux positions (cookies, préférences du compte, autonomie des agents, envois réels) ; contrôlé par `tests/e2e/equipe.spec.ts`.
- Savoir-faire centré et nom de la collection sans guillemets (09/12, « centre bien le texte dans la partie confection », « enlève les guillemets ») : sur la page Savoir-faire, « Le parcours d’une création singulière » et « Le temps de la création » s’ouvrent au centre de la page, sur l’axe du titre et du chapeau (surtitre, titre et introduction centrés, en lignes équilibrées), au lieu du fer à gauche qui laissait la moitié droite vide ; le nom Hypnotic Lace s’écrit sans guillemets, en grand titre de l’accueil, en titre de la page de la collection (« Collection Hypnotic Lace », comme la maquette) et dans le texte de collection, en français et en anglais : seul écart demandé au TEXTE DE COLLECTION officiel. Les cases rondes et les deux demandes précédentes passent sur le site avec cette livraison ; contrôlé par `tests/e2e/pages-maison.spec.ts`, `collection.spec.ts` et `navigation.spec.ts`.
- Revue de l’Atelier avec les nouveaux savoir-faire (13/12, « regarde ce que tu peux améliorer ») : le site public reste tel que la créatrice l’a voulu (prix à centimes, « Découvrir la confection », libellés des maquettes) ; dans l’Atelier, ce qui attend la créatrice passe devant ce qui est fini. Liste des commandes : la pastille « En retard » et la commande « En attente, la Maison vous contacte » deviennent les seules pastilles pleines (`.status--alerte`, couleurs du thème, mode Nuit compris), les commandes expédiées, livrées ou remboursées s’effacent en gris, les commandes en cours gardent leur filet ; « Aucune fin prévue » ne s’écrit plus que pour une commande reçue ou en confection, et la fin prévue ne répète plus le mois ni l’année (« du 4 au 11 novembre 2026 », `formatDateRange`, test unitaire) ; le suivi du transporteur reste sur sa ligne. Tableaux (clientes, sources, factures, envois de la lettre, bordereau) : chiffres et montants au fer à droite avec leur intitulé, dates sur une ligne. Accueil : « 2 à mettre en confection, 1 à expédier » ne coupe plus un nombre de son mot. Site : une seule balise de couleur du navigateur au lieu de deux (même noir).
- Prix sans centimes et barre du navigateur (13/12, accord : « oui fais ») : écart assumé aux maquettes, les prix s’écrivent « 70 € » au lieu de « 70,00 € » partout sur le site, dans les e-mails, l’assistante et l’Atelier ; les centimes restent quand il y en a (« 9,90 € ») et toujours sur les pièces comptables (factures et avoirs en PDF, factures et paiements de l’Atelier, `formatPrice(…, { centimes: true })`) ; « €70 » sous /en. MARQUE.md, DESIGN.md et la voix de la marque mis à jour, tests ajustés. La barre du navigateur (Chrome sur Android, Safari sur ordinateur) n’est plus toujours noire : blanc cassé ou noir selon le réglage du téléphone au chargement, puis la couleur exacte du fond de la page, mode Nuit et passage au noir du soir compris (`components/signature/CouleurNavigateur.tsx`, sans lecture au défilement). Gardés tels quels parce qu’ils viennent de la maquette NEWSLETTER : « Soyez informé avant tout le monde » et « Oui je souhaite m’inscrire à la Newsletter ».
- Vitesse des animations (13/12, avis demandé puis « oui vas-y ») : aucune animation ajoutée, seulement des gestes qui répondent plus vite. Le panier et la recherche s’ouvrent en 0,48 s (`--dur-panneau`) au lieu de 0,8 s et se referment en 0,32 s (`--dur-vif`) ; les flèches des menus et les cases rondes passent à 0,32 s. Les photos, les fondus et le fond du soir gardent leurs vitesses ; les animations apaisées restent instantanées.
- Pièces uniques, à faire ressentir (14/12, « faut pas oublier que c’est des pièces uniques, faut le faire ressentir ») : la pièce unique se dit par ce qui est vrai, une pièce faite pour une personne, une à une, à son numéro de création jamais réattribué, sans rareté ni édition limitée (`MARQUE.md` § 1.4). Fiche : le bloc « Créée pour vous » garde sa forme compacte, « Votre pièce n’existe pas avant votre commande », puis « Confectionnée une à une », « Un numéro de création qui n’appartient qu’à elle », « Vérifiée avant son départ ». Confirmation de commande : le numéro de chaque pièce en titre (« Création n° 0042 », Cormorant Garamond), le lien de son certificat dessous et une phrase, « Ce numéro n’appartient qu’à votre pièce : il ne sera jamais donné à une autre. » E-mail « Commande reçue » : le numéro de création suit le nom de chaque pièce. Dans l’atelier, « Le dernier regard » disait que le numéro était donné à la fin de la confection ; il l’est à la commande, le texte est corrigé. Mêmes changements en anglais.
- Survol des liens (14/12, « je sais pas si j’aime l’animation souligner », puis « la 2 » parmi quatre essais filmés sur le menu) : dans l’en-tête, le menu et le pied de page, le lien sous la souris garde sa couleur et les autres s’estompent en gris taupe (`--fg-soft`) ; le filet qui se dessinait au survol disparaît. Le filet de la page en cours reste, comme sur la maquette. Sans souris, rien ne change.
- Demandes du 14/12 (« enlève sur tout le site pour prendre rendez-vous », « juste mettre icône de panier et icône de favori en haut à droite », « mets les moyens de paiement en bas à droite », « juste les logos », « enlève American Express et mets PayPal et Klarna », prononciation dans À propos, chevauchement de l’assistante, « trop IA, fais un truc simple épuré ») : prise de rendez-vous fermée au public (`PRISE_DE_RENDEZ_VOUS_EN_LIGNE`, `lib/appointments.ts` : /rendez-vous renvoie vers /contact, la réservation répond 404, les rendez-vous déjà pris gardent leur lien d’annulation, l’Atelier ne change pas) ; liens, e-mails (conseil de taille, accusé de sur mesure), assistante, recherche et llms.txt renvoient vers un mot à la créatrice. En-tête : « Mon Panier » quitte la navigation, le compte, les envies (cœur) et le panier en petites icônes à droite, le nombre seul à côté ; zones sensibles sans débordement entre voisines. Pied de page : le © à gauche, « Paiement sécurisé par Stripe » et les logos Visa, Mastercard, Apple Pay, Google Pay, PayPal et Klarna à droite, d’une seule couleur (tracés Simple Icons, CC0, `components/ui/logos-paiement.ts`) ; Klarna et PayPal restent à activer dans Stripe, et l’article 4 des CGV ne prévoit pas encore Klarna. La Maison : « Awrea se prononce « Orea ». » en note avant le texte officiel. Assistante : le fil (messages et suggestions) défile seul, le panneau monte sur un écran peu haut ; panneau épuré (titre seul, messages sans bulles, suggestions en liste au filet fin, « Envoyer » en lien), puis en verre liquide (« mets l’assistant en Liquid Glass ») comme la bulle « Une question ? » : voile de blanc cassé ou de nuit, flou d’arrière-plan, arête claire en haut, angles arrondis ; fond plein si le navigateur ne sait pas flouter ou si la personne a demandé moins de transparence.
- Savoir-faire sans doublon (14/12, « pourquoi pas l’enlever, ça fait doublon avec l’autre qui est en dessous », puis « oui fais ça ») : « Le temps de la création » ne fait plus une section à part. Ses durées rejoignent les étapes de la frise qu’elles concernent, sous le texte officiel, jamais dedans (`Delais.tsx`, `Frise.tsx` › `apres`) : à « La confection », le temps de confection des hauts et bodies et des robes, lu dans le catalogue, et la mise en garde (ce n’est pas le délai total) ; à « L’expédition », l’envoi en une fois et l’e-mail de suivi, les délais de chaque mode de livraison lus dans les réglages, et l’enveloppe de 5 à 10 jours ouvrés des conditions générales de vente. Sans icône, comme le reste de la frise. La section suivante (engagement, suivi, conseil) passe sur le fond gris perle pour garder l’alternance.
- Notifications de l’Atelier allumées (14/12, « oui vas-y ») : la paire de clés VAPID, propre à la Maison, est créée et rangée dans Vercel pour la production seulement, en variables secrètes (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, jamais dans le code ; `VAPID_SUBJECT` laissé à l’e-mail de l’Atelier). Elles prennent effet au prochain déploiement. Sur chaque appareil (dix au plus) : Atelier › Application, puis recevoir les notifications ; sur iPhone, l’Atelier d’abord ajouté à l’écran d’accueil. Les e-mails restent à brancher (compte Resend à ouvrir par la Maison) : confirmations, factures, codes de connexion des clientes et confirmations de la lettre en dépendent. En attendant, le reçu de Stripe peut partir (Stripe › Paramètres › E-mails clients).
- Envois honnêtes dans l’Atelier (14/12, « oui » à « que l’Atelier vous dise clairement gardé, pas encore parti ») : tant que l’envoi des e-mails n’est pas branché (Resend), l’Atelier n’annonce plus un e-mail comme parti. Passer une commande d’étape dit « L’e-mail est gardé dans E-mails › Envoyés, mais il n’est pas parti » au lieu de « La cliente a reçu l’e-mail » ; une réponse à un message (de la créatrice ou de l’agent) est marquée « Réponse gardée, pas encore partie », avec l’invitation à la copier dans sa messagerie ; la lettre, l’étiquette de retour et la demande d’avis disent « préparée » ou « enregistrée ». Une seule règle (`lib/email/send.ts` › `envoiBranche`, `EMAIL_GARDE`), le journal des actions dit la même chose. Dès que Resend est branché, les messages redeviennent « envoyé » sans rien changer. Contrôlé par `tests/unit/envoi-honnete.test.ts`, `gestion.spec.ts` et `apres-commande.spec.ts`.
- Texte sur toute la largeur et petits défauts (14/12, « j’aimerais bien à chaque fois qu’il soit genre sur toute la page », « c’est plus beau quand il y a un texte qui est genre tout en long… que faire un petit bloc ») : sur tablette et ordinateur, les textes de lecture des pages pratiques et légales, des articles du journal et du suivi remplissent leur colonne, du sommaire jusqu’au bord droit de la page (`--measure-large`, environ 115 caractères par ligne ; les textes posés à côté d’une photo gardent leur mesure, les téléphones ne changent pas). Tour complet du site (robot sur toutes les pages en français et en anglais, sur ordinateur et téléphone, puis les gestes d’une cliente) : aucun lien mort, aucune erreur, aucun débordement ; trois défauts corrigés, la signature d’une citation du journal qui touchait la dernière ligne, le texte d’attente de la page Outfits décalé sous son titre centré, et le filet des étapes de la commande qui touchait le titre.
- Nettoyage de ce qui faisait « IA » (14/12, « t’as un skill pour enlever tout ce qui est IA, donc vas-y ») : les petites lignes en capitales au-dessus des titres sont retirées là où le site les avait ajoutées (La Maison, l’Atelier, la page introuvable, « Pour l’accompagner » sur la fiche, la note de l’atelier sur la confirmation) ; celles des maquettes et des textes validés restent (étapes de la commande sur demande, guide des tailles, collection en cours). Textes du site réécrits plus simplement, en français et en anglais : « Là où naissent les pièces » devient « L’atelier », la page introuvable dit « Cette page n’existe pas », le chapeau du Journal, trois paragraphes de l’Atelier et une réponse de la FAQ perdent leurs formules toutes faites ; « la Maison » prend sa majuscule dans le bandeau des cookies. Les textes officiels de la créatrice et les titres de son cahier ne changent pas.
- Plus aucun trait sur le site (14/12, « je veux plus de traits du tout dans le site […] ça fait un peu trop IA ») : filets de séparation, soulignements des liens, filet de la page en cours, filet sous l’en-tête compact et filet du pied de page retirés partout sur le site public (feuilles communes et styles des pages Contact, Guide des tailles, Sur commande, filtres, suivi de commande, avant-premières). La page en cours se lit comme le survol choisi le 14/12 : son entrée à l’encre, les autres en gris taupe (en-tête, menu, pied de page) ; les liens d’une phrase passent au gris taupe (à l’encre dans un petit texte gris), les filtres et onglets choisis à l’encre. Entrées du menu du téléphone en Mulish Light (300, même fichier officiel que la 400). Seuls les champs à remplir gardent leur filet, pour qu’on voie où écrire ; l’Atelier garde les siens. Captures avant/après montrées, mis en ligne sur accord du 14/12 (« Oui tu peux »).
- Pièces rangées par prix (15/12, « faut que ça soit automatique du plus petit au plus grand, pas besoin de filtre ») : sur la collection et la boutique, filtrées ou non, les pièces vont toujours de la moins chère à la plus chère (à prix égal, l’ordre de la Maison ; pour une pièce dont les tailles n’ont pas le même prix, le plus bas), sans groupe « Trier par ». Test unitaire et parcours ajoutés. Capture montrée avec les prix réglés la veille dans l’Atelier (150 à 820 €), mis en ligne sur accord du 15/12 (« tu peux publier »).
- Blanc pur et menu lisible sur le film (19/12, précisé le 20/12 : « les mots sont invisibles quand une vidéo de couleur blanche est derrière », « la barre noire des sous-menus, on peut pas faire autre chose ? », « je voulais juste changer la couleur du fond blanc et garder le noir comme il était ; le blanc n’était pas assez blanc ») : sur le film de l’accueil, toutes les entrées du menu et les icônes restent blanches, sans gris ni encre au survol, et le voile du haut du film est un peu plus soutenu à la hauteur du menu. Le blanc cassé `#F7F6F3` devient un blanc pur `#FFFFFF` partout où il servait (site, barre du navigateur, e-mails, factures) ; les sections noires, les bandes gris pierre, le moment du soir et le pied de page noir restent comme avant (une première version les passait en blanc, retirée le 20/12). Les menus déroulants s’ouvrent toujours sur le blanc, texte à l’encre, la bande de navigation passant au blanc avec eux au-dessus d’une section noire ; le mode Nuit ne change pas. Les sections « lettre » perdent leur grain de papier beige, qui tranchait sur le blanc pur (il reste sur le certificat et l’enveloppe).
- Plus de mention « visuel provisoire » (19/12, « enlève tout ce qui est visuel provisoire etc. sur le site ») : retirée sous les photos, sous les grilles de pièces, dans le panier, au paiement, dans la recherche, l’assistante, le Journal et les blocs de l’Édition. Les photos générées restent repérées dans l’Atelier et l’Édition pour être remplacées après les prises de vue. Les mentions légales et l’article 8 des CGV disaient que chaque visuel portait la mention : la phrase dit désormais seulement que certains visuels sont provisoires (LEGAL-A-COMPLETER.md).
- Fiche complète dans l’Atelier (19/12, « on peut changer la description mais pas le reste, du genre composition et entretien ») : nouvelle rubrique « Fiche de la pièce » sur la page de chaque pièce, rangée comme la fiche publique : détails, composition (une matière par ligne avec son pourcentage, 100 % au total, sinon l’Atelier dit le total), doublure, entretien (un conseil par ligne), coupe et taille portée par la mannequin. Un texte « à compléter » s’affiche vide ; quand la version anglaise d’une rubrique était encore « à compléter », elle reprend le nouveau texte français, sinon l’Atelier signale qu’elle est à relire dans l’Édition. Route validée par Zod, tests unitaires et parcours ajoutés. Captures avant/après montrées, publication sur accord.
- Menu « La vitrine » (20/12, « En fait le design du sous-menu je suis pas fan », « ça fait vide », puis « La 3 », « La A », « La 1 » et « Tu peux publier le menu ») : sur tablette et ordinateur, chaque menu déroulant devient une feuille blanche pleine largeur, les liens en colonne à gauche puis une rangée de photos : les pièces de la boutique du plus petit prix au plus grand, avec leur nom et leur prix, sous « Collections » ; les cinq étapes de confection sous « Savoir-faire ». Le mot de la navigation sert de titre. Ouverture après un court temps de survol, haut de la page, feuille et contenu dans un même fondu sans mouvement, passage d'une entrée à l'autre par la seule hauteur de la feuille et un fondu enchaîné, fermeture d'un seul fondu, voile blanc sur le reste de la page. Clavier, Échap, clic ailleurs et mode Nuit conservés ; menu du téléphone inchangé. Réglage `vitrine` dans `navigation.json` (Édition), photos et noms tirés du catalogue et du document « sur-commande ». Tests de navigation mis à jour (`tests/e2e/navigation.spec.ts`).
- Composition détaillée (20/12, « je veux pouvoir préciser à combien de pour cent est exactement composée cette maille », puis « il manque le gros titre de composition quand on déroule le volet ») : dans l’Atelier, chaque matière de la fiche a un bouton Détailler qui donne ses fibres et leurs pourcentages, 100 % au total, vérifiés comme la composition (6 fibres au plus). La fiche publique ouvre le volet Composition et entretien par le titre Composition, qui répond à celui de l’entretien, et lit « 100 % maille (50 % polyester, 50 % élasthanne) » ; l’assistante, la page pour les IA, les données des moteurs, la recherche et le certificat reprennent le même détail. Guide de la créatrice complété.
- Fiche d’une pièce allégée (20/12, « les petites icônes font trop IA, inspire-toi des vrais sites de vêtements haut de gamme », « enlever les bullet points, pas besoin ») : le bloc Créée pour vous perd ses quatre pictogrammes (ciseaux, losange, coche, horloge) et garde ses mots, comme les fiches de The Row, Totême et Khaite, qui n’en montrent aucun ; le lien vers les étapes devient « Découvrir la confection » (Discover the making) ; la composition et l’entretien se lisent sans puce.
- Survol du menu « La vitrine » (20/12, « il manque le côté où quand on passe dessus, on voit qu'on passe vraiment dessus, genre sur les photos […] et même sur les sous-titres ») : sur tablette et ordinateur, la photo sous la souris s'approche lentement, comme sur les cartes de la boutique, et son nom et son prix passent à l'encre ; les autres photos pâlissent et leurs noms passent au gris taupe. Au survol d'un lien du menu, toute la rangée de photos pâlit un peu et les autres liens s'estompent. Sans souris, rien ne change ; avec les animations apaisées, la photo pâlit sans s'approcher. Sous « Savoir-faire », plus de photos (20/12, « les images sont rien », « les photos n'ont pas de sens pour le savoir-faire ») : le nom de chaque étape en petit titre et sa courte phrase (« L’origine de votre pièce. », « L’art du geste. »…), tirés du document « sur-commande » ; trois essais montrés (titres seuls : « ça fait plus minimaliste » ; avec tout le texte : « pas trop de texte, faut que ça reste épuré » ; nom et phrase retenus). Au survol, l'étape visée reste à l'encre, les autres passent au gris taupe. Film et captures avant/après montrés, publié sur accord du 20/12 (« Oui »).
- Couleurs des pièces (20/12, « des variantes de couleur sur la fiche produit du top Evina avec une pastille blanche et noire sous les tailles », « met le top Evina également en version noir sur une photo », « oublie pas de le mettre dans l'atelier aussi », « faudrait qu'on puisse le mettre si on en a envie sur des fiches dans l'atelier ») : chaque pièce peut proposer plusieurs couleurs (`Product.couleurs`, `lib/commerce/couleurs.ts`), chacune avec ses photos. Sur la fiche, une pastille ronde par couleur sous les tailles ; la galerie montre les photos de la couleur choisie, l'adresse la garde (`?couleur=noir`). La première couleur garde les références des tailles, les autres ont les leurs (`evina-m--noir`) : panier, commande, page de paiement Stripe, confirmation, suivi, e-mail « Commande reçue », alerte et commandes de l'Atelier disent « Taille M · Noir ». Le top Evina se propose en blanc et en noir, avec la photo noire (jupe en satin noir) montrée le 20/12. Dans l'Atelier, rubrique « Couleurs » sur la fiche de chaque pièce (choisir les couleurs, l'ordre et les photos de chacune). Tests : `tests/unit/couleurs.test.ts`, `tests/e2e/couleurs.spec.ts`.
- Supprimer un brouillon (20/12, « quand on fait un brouillon il n'y a pas l'option supprimer ») : bouton « Supprimer » sur la fiche d'une pièce en brouillon, avec confirmation ; il la retire de l'Atelier (son adresse reste prise). Une pièce en ligne ou archivée ne se supprime pas. Publié avec le survol du menu et les couleurs, sur accord du 20/12 (« Quand tu auras fait tout ça publie », « mets tout en ligne quand tout est bon »).
- Icônes remises dans Créée pour vous (20/12, « Et les icônes que je t’avais demandé de changer tu les as carrément enlevées ? », « change juste les icônes, les enlève pas », « un peu avec des traits gras », « reste simple », « le losange j’aime pas », puis « le premier est good ») : le bloc de la fiche retrouve ses quatre petites icônes, ciseaux, étiquette (à la place du losange, pour le numéro de création), coche et horloge du délai, au trait un peu plus appuyé que celui de l’en-tête (`--icone-trait-appuye`, 1,5 px), en face de la première ligne quand la phrase passe à la ligne sur téléphone. Essais montrés en captures : dessins de couture (« c’est pire »), style du panier en deux épaisseurs (« pas beau »), puis les icônes d’avant avec trois remplaçants du losange (étiquette retenue).
- Galerie du téléphone (20/12, « sur téléphone on peut pas défiler en arrière quand il y a plusieurs photos ») : la photo de détail, la dernière du carrousel, n’acceptait que le défilement vertical (`touch-action: pan-y`, pour la loupe) : arrivé sur elle, le doigt ne ramenait plus aux photos précédentes. Elle accepte maintenant les deux sens ; la loupe s’ouvre toujours d’un appui tenu. Test : `tests/e2e/collection.spec.ts` (glisser vers la photo de détail, puis revenir). Publié avec les icônes sur accord du 20/12 (« tu peux carrément le publier avec le problème »).
- Les photos tombent (21/12, « pour les animations je trouve que rien ne change », « sur tout le site à part celle qu’on a déjà vue ensemble », puis « je te fais confiance, fais ce qu’il te semble bien et publie », minimaliste et luxueux, sans en faire trop) : les réglages du 20/12 (rangées, fondu des pages) étaient trop fins pour se voir. Retenu après vidéos avant/après : les photos se découvrent de haut en bas comme un tissu qui tombe et reculent doucement dans leur cadre, sur toutes les pages et au passage d’une page à l’autre (quand le voile se lève) ; survol des pièces plus lent et plus net (6 % en 1,6 s) ; rubriques de la fiche qui glissent ; photos en fondu au changement de couleur. Les textes ne bougent jamais, le menu « La vitrine » ne change pas, rien en animations apaisées. Contrôle ajouté : la photo vue finit entièrement découverte (`tests/e2e/pages-maison.spec.ts`).
- Menu, Savoir-faire et noir et blanc (21/12, « la barre de menu ça va pas, on voit pas quelle est la collection », « pour le savoir-faire je mettrai pas autant de détails, juste les gros titres comme avant », « revoit les pages savoir-faire qu'elles fassent moins IA », « je veux plus de gris sur tout le site, je veux que ça soit noir et blanc ») : dans le menu Collections, « Collection Hypnotic Lace » en petit titre au-dessus de ses pièces, lien vers sa page ; dans le menu Savoir-faire, ses deux liens seuls, côte à côte au milieu de la feuille, sans les étapes (« j'aurais juste mis les titres qui sont à gauche, en plein milieu », « je les aurais mis l'un à côté de l'autre »). Page Étapes de confection en frise chronologique (« ça fait bizarre encore, refait une frise chronologique », le sens laissé au choix) : à l'horizontale sur ordinateur, les photos en une rangée, une ligne fine et un point par étape, puis le nom, la phrase et le texte ; à la verticale sur téléphone ; plus de grands numéros, de petit sur-titre ni d'alternance gauche, droite ; l'introduction du haut sur toute la largeur ; les délais juste sous la frise, côte à côte ; l'engagement, le suivi et le conseil côte à côte sur le blanc, sans cartes grises ni numéros. Page L'Atelier : le titre et le texte au milieu de la hauteur de la photo, alignés sur le bord du titre (le titre dans la marge, essayé, s'en écartait), la photo toujours à droite. Noir et blanc sur tout le site public : textes secondaires à l'encre, sections gris pierre et fonds des photos au blanc, noir à peine levé du mode Nuit au noir ; pour savoir où l'on est, la façon d'avant (« je préfère le truc d'avant pour savoir où l'on est », un petit point noir essayé le même jour est retiré) : la page, le filtre ou la rubrique en cours à l'encre, les autres estompés ; le gris ne reste qu'au survol (les autres liens s'estompent, geste du 14/12) et dans les indications d'un champ vide ; liens d'une phrase à l'encre en Mulish demi-grasse (600, même paquet que les deux autres graisses), sans trait (« je veux pas de trait, change plutôt la graisse ») ; l'Atelier garde ses gris. Textes officiels inchangés. Tests mis à jour (`navigation.spec.ts`, `pages-maison.spec.ts`).
- Photos ajoutées dans l’Atelier (21/12, « une fiche où il y a deux photos, c’est pas la même dimension alors que je l’ai ajoutée depuis l’Atelier, et ça fait en doublon avec la loupe », « fais en sorte que quand j’ajoute via l’Atelier ça règle automatiquement », « je veux mettre la photo et ça la met à la bonne dimension, dans une bonne qualité surtout ») : sur les fiches Aura et Odessa, chaque ajout remplaçait la photo de la loupe par la dernière photo, montrée alors deux fois, et la deuxième photo restait petite, seule sur sa ligne. Désormais la loupe se pose sur la photo elle-même quand elle est déjà dans la galerie, une photo sans voisine prend toute la largeur (`lib/commerce/galerie.ts`), et un ajout ne touche plus à la photo de détail (`changerPhotos`). Au dépôt, le serveur prépare chaque photo (`lib/commerce/photos-pieces.ts`, sharp) : remise à l’endroit, portrait 2:3 obtenu en prolongeant le fond quand il est uni (un packshot sur fond blanc reste entier, sans rien couper, `lib/commerce/cadrage-photo.ts`), grande taille nette jusqu’à 2 400 px (1 600 avant) et copie légère de 960 px pour les téléphones (`/api/media/<id>?l=960`) ; le navigateur envoie la photo d’origine quand elle est assez légère. La loupe suit la photo telle qu’elle est montrée, sans l’étirer. Contrôles ajoutés (`tests/unit/photos-pieces.test.ts`, `tests/e2e/atelier-produits.spec.ts`).
- Apparition des photos en fondu léger (21/12, « j’aime pas l’animation d’apparition des photos », « c’est quoi les animations ? j’ai pas de visibilité sur ça », puis « la 1 » et « publie tout après ») : quatre façons filmées sur téléphone et montrées côte à côte, à vitesse réelle puis au ralenti, avec une planche d’images (le tombé d’aujourd’hui, fondu léger, fondu qui se pose, aucune animation). Retenu : le fondu léger, la photo passe de transparente à nette en 1,2 s pendant que l’image se pose dans son cadre (de 104 % à 100 %), une seule fois, toutes les photos d’une rangée à la fois ; plus de découpe de haut en bas ni d’arrivée l’une après l’autre (`styles/signature.css`, `components/signature/ApparitionPhotos.tsx`). Survol des pièces, fondu entre les pages et animations apaisées inchangés. Contrôle mis à jour (`tests/e2e/pages-maison.spec.ts` : la photo vue est nette, posée à sa taille, jamais découpée).
- Composition sans pourcentage des matières (21/12, « enlève le pourcentage des matières mais pas des fibres ») : dans l’Atelier, une matière n’a plus que son nom ; seules ses fibres, avec le bouton Détailler, gardent leurs pourcentages, 100 % au total. La fiche, l’assistante, les moteurs et le certificat écrivent « Dentelle guipure (100 % polyester) » ; une fiche enregistrée avant garde sa part en mémoire sans la montrer, et la perd au prochain enregistrement.
- Savoir-faire (21/12, « retire cette phrase Comment votre pièce est faite, le temps qu’elle demande et le moment où elle arrive chez vous ») : le chapeau sous le titre est vidé en français et en anglais, le titre reste seul en tête de page. « Trop chargé, ça manque d’un côté épuré » : trois versions montrées en captures, la créatrice choisit « la version 2 » : dans la frise, le nom et le texte de chaque étape, sans la grande phrase (gardée dans le document), au fer à gauche et sans césure ; puis, pour les délais (« ça fait brouillon », « structure le texte avec pourquoi pas un tableau ou un encadré »), « le A » parmi trois essais : deux petits tableaux côte à côte, le nom à gauche, la durée à droite, un filet fin entre les lignes (seule exception à « plus de traits » avec les champs), la note de chaque tableau alignée sur l’autre ; la phrase sur les commandes de plusieurs pièces est retirée. Contrôles mis à jour (`tests/e2e/pages-maison.spec.ts`).
- Base clientes Supabase (21/12, « on peut connecter Supabase », « on est d’accord que c’est gratuit ») : projet gratuit « awrea-paris » créé dans son compte (Paris), les trois migrations passées sur cette base neuve, plus un durcissement relevé par l’analyse de sécurité de Supabase (la fonction de création des profils n’est plus appelable par l’API) et le dossier public « medias » des photos de l’Atelier. Les deux clés publiques sont posées dans Vercel ; le site reste en démonstration tant que la créatrice n’y a pas mis elle-même la clé secrète. Les e-mails attendent un nom de domaine vérifié (Resend).
- E-mails en mode essai (21/12, « j’ai pas de nom de domaine encore mais on peut pas déjà connecter tout ça pour faire des tests ») : avec Resend et l’adresse d’essai `onboarding@resend.dev`, seuls les essais de l’Atelier partent (éditeur, lettre, parcours) ; les e-mails aux clientes et les alertes restent gardés dans E-mails › Envoyés, jamais refusés au milieu d’une commande ; un essai refusé par Resend le dit en clair ; Réglages › Connexions affiche « En mode essai » (`lib/email/mode-essai.ts`, `tests/unit/mode-essai.test.ts`).
- Atelier › E-mails plus logique (21/12, « rends ça plus logique avec les mêmes fonctionnalités, je trouve ça pas forcément intuitif ») : onglets dans l’ordre de ce qu’elle fait (La lettre, Automatiques, Parcours, puis Inscrites et Envoyés) ; sous les onglets, la même ligne partout dit si les e-mails partent (branché, mode essai, pas encore branché) ; les e-mails automatiques en listes rangées par moment, dans l’ordre où une cliente les reçoit (la commande étape par étape, après la livraison, inscriptions et demandes), ceux des rendez-vous repliés en fin de page, « Textes communs » devenu « Le bas de tous vos e-mails » ; parcours : vos parcours et les modèles d’abord, l’accord d’envoi ensuite ; l’éditeur ramène à l’onglet d’où vient l’e-mail ; Envoyés dit pour chaque e-mail s’il est parti ou gardé ; le logo s’affiche dans l’aperçu de la lettre. Mêmes fonctions, aucune retirée.
- Vérification complète et chiffres droits (22/12, « fais une vérification de tout sans publier », puis, sur « AW-1041 », « cette typo pour les chiffres elle est pas lisible et pas belle ») : les chiffres des titres, des certificats, des factures, avoirs et bordereaux et des titres d’e-mails sont droits, à la hauteur des capitales, dans la même police (`styles/base.css`, `lib/pdf-polices.ts`). Défauts trouvés et corrigés, chacun avec son test : le titre et le numéro des factures et avoirs étaient illisibles depuis le 07/12 (« ctu 6 »), la police italique des PDF est réenregistrée ; la couleur choisie se perdait après la commande (e-mail, suivi, facture, confection, retour, avoir, certificat, panier abandonné) et suit maintenant la pièce, sans jamais rembourser deux fois ; la tâche de nuit de relecture des brouillons échouait en ligne depuis fin octobre (une liste lue comme une valeur) ; dans l’e-mail « Commande reçue », la livraison et le total s’alignent sur les prix ; sur téléphone, une pièce à une seule photo la montre en pleine largeur, sans compteur ; une alerte de sécurité d’une bibliothèque est levée. Dans l’Atelier, les tableaux des factures (sans colonnes de TVA en franchise) et des certificats tiennent en entier sur un ordinateur portable, et l’en-tête du téléphone ne s’étire plus sur les pages courtes. Rien n’est publié sans son accord.

## Articles et pages légales lisibles (22/12, demande de la créatrice : « c'est pas lisible »)
- Conditions générales de vente (fr, en) : les pavés (jusqu'à 2 361 caractères) découpés en paragraphes courts, douze
  petits titres ajoutés aux articles 3, 5 et 7 ; aucun mot du contrat changé (vérifié par comparaison), version inchangée.
- Colonne de 36 em au fer à gauche, titres de rubrique plus petits et plus proches de leur texte, sommaire court sur téléphone.
- Tableaux des données personnelles et des cookies à trois colonnes : plus de nom coupé (« AWREA_CONSEN T »).
- Articles du journal : texte de 20 px, titre et texte sur le même bord, photo entière à l'écran, trois photos plus grandes ;
  page Journal : deux articles côte à côte, sans vide.
- Faits remis à jour : mention « visuel provisoire » retirée de la page Propriété intellectuelle (elle n'existe plus depuis
  le 19/12), base clientes hébergée à Paris (région relevée dans Supabase), top Evina plus annoncé « tout en blanc ».

## Le détail du savoir-faire, autour des trois gestes (22/12, avis demandé par la créatrice, proposition)
- La page /atelier répétait quatre fois la même idée avec la même mise en page et sans montrer un seul geste. Elle suit
  désormais la dentelle, le drapé et la dorure : de grandes photos de près, un titre, deux phrases. Puis les artisans
  français et la vision de la Maison, avec les phrases officielles, et le bouton vers les étapes.
- Elle porte le nom du menu, « Le détail du savoir-faire », au lieu de « L’Atelier ».

## Textes sur toute la largeur et page À propos (22/12, demandes de la créatrice)
- « Supprimer une règle pour qu'à chaque fois le texte prenne toute la largeur de la page » : les limites de largeur (29, 36
  et 52 em) sont retirées de tout le site public ; le contrôle automatique vérifie désormais que chaque texte remplit sa
  colonne. Les pages légales et les articles redeviennent justifiés sur tablette et ordinateur (choix du 27/10).
- Page À propos : le texte officiel, mot pour mot, en trois moments (la dentelle et le drapé, la dorure, les femmes),
  chacun avec ses photos ; la devise sur deux lignes, le portrait visible dès le premier écran ; cinq vraies photos
  envoyées par la créatrice, dont un nouveau portrait net (plus aucune photo provisoire sur cette page, photographe non cité à sa
  demande) ; son nom en légende ; même nom dans la page et dans le menu du bas.
- Menu : l'entrée « Savoir-faire » devient « La marque » (nom choisi par la créatrice) et réunit À propos, Étapes de
  confection et Le détail du savoir-faire ; « The brand » en anglais.
- Crédit photo : la créatrice ne souhaite pas citer le photographe ; le champ « à compléter » disparaît des mentions légales, qui
  précisent que les photos de la page À propos sont de vraies photographies.
- Atelier : sur un ordinateur dont la police système est large, le tableau des certificats dépassait de 4 px (contrôle du 22/12) et la
  liste des clientes cachait la colonne « Lettre » ; le numéro de commande passe sous la pièce, l'adresse e-mail se coupe avant le @.

## Fautes des fiches corrigées (22/12, accord de la créatrice : « Oui »)

- Textes tapés dans l'Atelier : « Un pièce », « a la base », « chic et intemporel », « trois-quart », « Fente milieu dos fermé » et « Maille stretching » corrigés, avec les espaces en double, les apostrophes droites et l'espace avant « % ». La correction se fait à la lecture (`lib/commerce/textes-propres.ts`) : la base n'est pas réécrite, et la forme juste s'affiche partout, Atelier compris. Les prochaines fiches auront aussi leurs espaces et leurs apostrophes au propre.
- Reste signalé par le contrôle de la nuit : « alliant » dans la description d'Evina, mot de la créatrice, à voir avec elle.

## Fiche, À propos, photos de Sienna et de Kira (22/12, accord de la créatrice : « oui publie »)

- « Des petites animations quand on survole les tailles » : l'encre monte dans la pastille, la lettre passe au clair.
- « Alterne le noir et blanc en fond quand on défile la page » : sur les fiches, blanc pour la pièce, noir à partir de « Créée pour vous », blanc pour « Pour l'accompagner », noir pour le pied de page. Rien n'est déplacé ni ajouté dans la page.
- « Dans la partie À propos la typo est trop grosse » : devise de 96 à 56 px au plus, texte d'ouverture et titres des moments de 56 à 32 px au plus (téléphone : 40 à 32 px et 32 à 28 px).
- « Ajoute cette photo dans la bonne fiche (Sienna) » : la robe entière sur fond blanc devient la deuxième photo de la fiche (et celle qui apparaît au survol dans la collection).
- « Rajoute aussi elle au bon endroit » : le top seul sur fond blanc, reconnu comme Kira (col en V, manches amples, taille en dentelle), devient de même la deuxième photo de la fiche Kira.

## Titre de Kira pour Google et petites choses des fiches (22/12, demande de la créatrice : « Oui corrige le titre de Kira et les petites choses »)

- Titre Google de Kira : « KIRA, top de soirée élégant | Awrea Paris ».
- Fiches : « alliant fluidité et sophistication » devient « à la fois fluide et sophistiquée » (Evina, ce qui éteint l'alerte de la nuit), « boutons-pression » (Aura, Gaïa), « Découpes de dentelle » et « fermeture » sans majuscule (Gaïa), virgule, point et « élasthanne » (Aria), points oubliés à la fin des textes (Aura, Sienna, Evina).
- Même genre de fautes trouvées en relisant les textes pour Google, à valider avec elle : titres d'Aria (tiret) et d'Evina (virgule et espace), descriptions d'Evina, de Kira et de Gaïa.
- Toujours à la lecture (`lib/commerce/textes-propres.ts`) : la base n'est pas réécrite. Publication après son accord.

## Photos de Gaïa, d'Aria et d'Evina seules sur fond blanc (22/12, demande de la créatrice)

- Trois photos envoyées par la créatrice, placées en deuxième photo de leur fiche, comme Sienna et Kira :
  `gaia-seul`, `aria-seule`, `evina-seul`. Fond ramené au blanc pur sans toucher aux pièces, format 2:3 complété
  de blanc ; originaux dans `ressources-awrea/PHOTOS IA EN ATTENDANT/`.
- Evina : la photo appartient à la couleur blanche, elle ne paraît jamais quand la cliente choisit le noir ; au
  survol dans la boutique, la carte montre toujours le top en noir.
- « Fais le packshot du top Evina en noir, prends la base de celui en blanc, et il faut que ce soit le même noir » :
  `evina-seul-noir`, même coupe et mêmes plis que la photo blanche, tons alignés sur le top noir porté (moyenne 31,7
  sur 255 des deux côtés) ; deuxième photo de la couleur noire.
- Galerie sur téléphone et tablette : elle se parcourt aussi au clavier (touche Tab, puis les flèches). Kira et Evina,
  sans photo de détail, ne le permettaient pas ; trouvé par le contrôle d'accessibilité, qui couvre aussi Kira.
- Textes des images en français et en anglais, parcours de test étendus aux cinq fiches.

## Connexion avec Google : plus de bouton qui mène à une erreur (22/12, message de la créatrice : « j'arrive pas à créer un compte »)

- Cause : Google n'est pas activé dans Supabase, mais le site montrait toujours les boutons Google et Apple ; la
  cliente tombait sur la réponse brute « provider is not enabled ».
- Les boutons ne paraissent que si la connexion est activée, d'après Supabase lui-même (`lib/auth/fournisseurs.ts`,
  réponse gardée une minute) : Google s'affichera seul dès que la créatrice l'aura activé, sans nouvelle mise en ligne.
- Un ancien lien revient à « Mon compte » avec un message, qui ne parle plus de Supabase ni de base clientes.
- `ACTIVATION.md` : étapes de Google à jour, adresse du site provisoire (sans elle, retour vers `localhost`), et limite
  des e-mails de Supabase sans service d'envoi (adresses de l'équipe seulement).
- Contrôle automatique rendu fiable : le test du jeton chiffré de Google Agenda échouait au hasard une fois sur 256
  (son altération pouvait ne rien changer) ; il change maintenant un bit à coup sûr.

## Nouveau film de l'accueil, en noir et blanc (22/12, demande de la créatrice)

- « Mets ces photos et vidéo en noir et blanc et mets déjà la vidéo en remplacement de la vidéo actuelle de la page
  d'accueil » : des mains prennent les mesures sur une dentelle blanche. Fond assombri pour faire ressortir la dentelle
  et garder le menu blanc lisible, fin et début fondus (plus de saut à la reprise), cadrage à part pour le téléphone,
  qui commence quand les doigts tiennent le mètre depuis le col.
- Poids : 3,3 Mo sur ordinateur, 2,0 Mo sur téléphone (0,3 Mo avant, en plus petit et moins net). La première image
  s'affiche tout de suite et la vidéo se charge une fois la page prête (`VideoLazy`) ; elle n'est plus téléchargée
  en entier d'avance en « économie de données » ni en animations apaisées, où elle ne se lance que sur demande.
- L'ancien film reste dans `public/media/video` (`hero-desktop`, `hero-mobile`) pour pouvoir y revenir.
- Trois photos (bobines, rouleaux, patrons) passées en noir et blanc, rangées dans `ressources-awrea/`, pas encore placées.
- À confirmer avec la créatrice : l'origine de la vidéo et des photos (le nom du fichier est celui d'une banque de vidéos).

## À propos : les patrons à la place de la créatrice devant le portant (22/12, demande de la créatrice)

- « Cette photo, place-la dans À propos à la place de cette photo du portant » : les patrons en papier, en noir et
  blanc (`maison-patrons`), prennent la place de `maison-choix` dans la dernière partie de la page. L'ancienne photo
  reste dans le dépôt. Le texte officiel ne change pas.

## Le détail du savoir-faire : les bobines et les rouleaux (22/12, demande de la créatrice)

- « Place ces deux-là en fonction de la page du site, pour que cela fasse épuré, bien organisé et lisible, marque haut
  de gamme » : les bobines de fil à côté des mains qui épinglent (« Des mains françaises »), les rouleaux de tissu en
  grand au-dessus de « Ce qui est désiré, seulement ».
- Toute la page suit maintenant le même rythme : les photos, le titre, le texte au centre, deux photos et une grande
  photo en alternance. « Des mains françaises » ne passe donc plus à côté de sa photo. Aucun texte ajouté ni changé.
- La photo des mains tirait sur le crème : copie en gris neutre (`atelier-mains`) pour s'accorder aux bobines ;
  l'originale (`atelier-1`) reste dans le dépôt.
- Cinq autres photos passées au même noir et blanc (même mélange des couleurs, mêmes bornes, courbe suivant la lumière
  de chacune) et rangées dans `ressources-awrea/PHOTOS ATELIER NOIR ET BLANC` : la créatrice dira où les placer.

## Étapes de confection : la dentelle, la table de coupe et la machine à coudre (22/12, demandes de la créatrice)

- « Mets cette photo de machine à coudre dans confection » : `atelier-machine`, cadrée sur l'aiguille et son fil,
  remplace les mains de la couturière (`atelier-4`).
- « Cette photo dans la sélection » : le rouleau de dentelle rouge et or, en noir et blanc (`atelier-dentelle`), remplace
  la robe vue de dos (`editorial-2`).
- « Celle-ci dans préparation » : la table de coupe, ses ciseaux et ses rouleaux (`atelier-table`), remplace la dentelle
  ivoire (`atelier-5`), qui reste dans « Le détail du savoir-faire » et n'est donc plus montrée deux fois.
- « La finition, laisse l'image telle quelle » : « Les finitions » garde sa photo d'origine (`atelier-6`), sans retouche.
- « Et pour expédition, celle-ci, que tu passes en noir et blanc » : des mains emballent une pièce (`atelier-expedition`),
  à la place des sacs au logo (`contact-sacs`), qui restent sur la page Contact.
- Les anciennes photos restent dans le dépôt. Les textes des étapes ne changent pas.

## Questions fréquentes : une page refaite, et son lien dans « Service client » (22/12, demande de la créatrice)

- « Je veux faire une FAQ […] en bas du site dans le service client […] haut de gamme, épuré et élégant avec des
  animations légères […] sous forme de déroulant » : la page existait, mais aucun lien n'y menait.
- Un thème à la fois (`app/(site)/faq/ThemesFaq.tsx`) : les cinq thèmes en grandes lettres à gauche, les questions du
  thème choisi à droite, en volets. Ordre de l'achat : tailles et matières, commande, livraison, retours, la Maison.
- Animations du site seulement : fondu d'un thème à l'autre, voisines estompées au survol, volet qui glisse, photo en
  fondu léger. La page garde sa hauteur quand on change de thème.
- En bas, la dentelle noire en noir et blanc et « Une autre question ? », avec un bouton vers Contact.
- Réponses relues : plus de carte cadeau (elle n'existe pas sur la vraie boutique), plus de « à compléter » (les sept
  fiches donnent la composition et l'entretien), délais et paiement plus courts. La question sur « Consommer plus juste »
  est retirée : elle ne répond pas à un besoin de cliente, et la phrase vit ailleurs sur le site.
- La recherche mène droit à la question ouverte (`/faq#livraison-frais`).

## Contact : les étiquettes de la Maison à la place des sacs (22/12, demande de la créatrice)

- « Mets-le en noir et blanc et mets-la à la place de la photo dans la partie contact » : les étiquettes en papier blanc,
  au logo et au mot de remerciement (`contact-etiquettes`), au même noir et blanc que les autres photos. Cadrage en
  largeur, comme l'ancienne photo : tout le mot et le logo se lisent, et la page garde son équilibre.
- La page n'a donc plus de visuel provisoire. Les sacs (`contact-sacs`) restent dans le dépôt. Le test de l'éditeur sur
  les photos provisoires se fait maintenant sur « Le détail du savoir-faire », qui en garde quatre.

## Étapes de confection : le texte de « La sélection » (22/12, demande de la créatrice)

- « Vous choisissez votre modèle et ses caractéristiques… » laissait croire à une pièce à personnaliser. À la demande de
  la créatrice, le texte dit maintenant que la cliente sélectionne sa pièce sur le site : « Vous parcourez la collection
  sur le site et sélectionnez la pièce qui vous ressemble. C’est votre commande qui lui donne naissance. » Même longueur,
  donc même place dans la frise. Version anglaise revue dans le même sens.

## Questions fréquentes : un menu plus fin et neuf questions (22/12, demande de la créatrice)

- « Change le menu de la FAQ de design, je le trouve un peu gros et pas assez design ; il y a aussi trop de questions,
  réduis-les et ne mets que les plus pertinentes. »
- Une seule composition : à gauche une grande photo d'atelier, une par thème ; à droite les thèmes sur une ligne, à la
  taille du texte (ils étaient plus grands que les questions), un point sous le thème choisi, celui de la frise des
  étapes de confection. Le point glisse d'un thème à l'autre, la photo et les questions changent en fondu.
- Trois thèmes au lieu de cinq (Pièces, Commande, Livraison et retours) et neuf questions au lieu de vingt-quatre.
  Matières et entretien, suivi de la commande et du colis, livraison et prix, annulation et retour sont réunis deux par
  deux. Partent de la page : le compte, le cadeau, le retard, le colis abîmé, le certificat, la créatrice. Ces
  réponses restent dans les pages concernées, les conditions générales de vente et les faits donnés à l'assistante.
- Chaque thème s'ouvre sur sa première réponse. « Une autre question ? » est au pied de la photo : la page ne se termine
  plus par une seconde photo.

## Questions fréquentes : une liste aux lignes fines, sans photo (22/12, demande de la créatrice)

- « Je veux un design de FAQ comme celui-là, avec des lignes fines entre chaque question, garder le + et − au bout, le
  menu en haut mais plus compréhensible et esthétique, et pas de photos à chaque fois. » D'après le modèle envoyé : les
  trois thèmes en haut, puis les questions sur toute la largeur, une ligne fine entre chacune. C'est, avec le tableau
  des délais et les champs à remplir, la seule place des lignes sur le site public.
- Les photos de la surjeteuse et de la dentelle noire ne servent plus sur cette page ; leurs fichiers restent au dépôt.

## Photos qui ne se chargent pas, défauts d'affichage, volets en douceur (22/12, demandes de la créatrice)

- Photos cassées dans Safari (Aura, Odessa, Sienna, capture de la créatrice) : les fichiers en ligne sont bons. Une
  photo dont le chargement échoue reste cassée, le navigateur ne la redemande jamais. Le site la redemande maintenant
  lui-même (`ReprisePhotos`). Safari n'est pas disponible ici : l'échec a été simulé dans Chromium.
- Tout le parcours cliente a été relu à l'écran, de 360 à 2560 px, jour et nuit. Corrigés : l'enveloppe de la
  confirmation par-dessus le menu, le panneau « Filtrer » ouvert hors de l'écran, une bande blanche sous le pied de page
  des grands écrans, un défilement vide sur les pages courtes, le bouton des collections et celui de la liste d'envies
  sur deux lignes, les photos de l'accueil un peu floues sur tablette, les délais et « Suivre ma commande » coupés en
  fin de ligne, le dernier logo de paiement seul sur sa ligne, la liste d'envies vide mal alignée, la bulle de
  l'assistante sur les signes de la FAQ, le message du navigateur à la rétractation, « Commande reçue » sur deux lignes.
- « Quand tu ouvres le menu déroulant dans une fiche produit, le texte arrive d'un coup, ça fait brusque » : l'ouverture
  reposait sur une propriété CSS que ni Safari ni Firefox ne connaissent. Elle est maintenant faite par le site
  (`lib/deploi.ts`) : la hauteur glisse, le texte se pose en fondu, et de même à la fermeture. Vaut pour tous les volets,
  les sous-menus du téléphone, « Filtrer », le récapitulatif de la commande, « Lire la suite », le cadeau du panier, les
  conditions du privilège et « Personnaliser » des cookies. Mesuré image par image : 56 ouvertures et fermetures, aucune ne
  saute à la fin. « Lire la suite » se justifie dès la première image (`justifier`, `Justification.tsx`), et un
  paragraphe déjà réglé n'est plus repris à chaque changement de la page.
- Essais ajoutés : `tests/e2e/affichage.spec.ts` et `tests/e2e/volets.spec.ts`.

## Pied de page sans Klarna, bouton Google qui part toujours (22/12, demandes de la créatrice)

- « Enlève Klarna » : le logo quitte le pied de page, en français et en anglais, parce que les conditions générales de
  vente ne parlent pas de paiement en plusieurs fois. Restent Visa, Mastercard, Apple Pay, Google Pay et PayPal. La page
  de paiement, elle, propose ce qui est activé dans le compte Stripe de la Maison : Klarna s'y coupe dans ses réglages.
- « Quand je clique sur créer un compte avec Google, rien ne se passe » : le bouton attendait la case des conditions, et
  le disait trois lignes plus haut, au-dessus de « Recevoir mon code ». Il part maintenant toujours et affiche
  « Ouverture de Google… » pendant le départ. Sans la case cochée, l'espace cliente demande les conditions au retour,
  avant de s'ouvrir : la preuve d'acceptation est gardée comme avant.

## Compte, panier, Clientes et Atelier sans trait (23/12, demandes de la créatrice)

- « On voit pas les dates d'anniv, le lieu de domiciliation » : la liste des clientes montre téléphone, anniversaire et
  ville, et se cherche par ville ou téléphone ; la fiche s'ouvre sur les coordonnées, les tailles, les mesures et les
  envies. Au passage, « Télécharger ses données » ne cherche plus dans la base une personne sans compte.
- « Le panier fonctionne pas sur tous les modèles » : sans taille choisie, le bouton ne disait presque rien. Il ouvre
  maintenant le choix, et toucher une taille ajoute la pièce ; la taille habituelle du compte est présélectionnée.
- Compte : « Votre compte est créé » se dit en toutes lettres, cinq rubriques en mots simples ; les choix de langue et
  de devise, sans effet, sont retirés. Anniversaire en un seul champ (`lib/customers/anniversaire.ts`) : le jour et le
  mois suffisent ; sans année, la base garde 1904, jamais affichée. Aucune migration.
- Plus de chiffres romains, sauf l'article « 262 I » du Code général des impôts sur les factures hors de l'Union.
- Lettre : remerciement au milieu, sans promettre un e-mail qui ne part pas encore ; même alignement vérifié sur
  43 pages et une vingtaine de messages. « Une question ? » s'efface devant le pied de page.
- Atelier : plus aucun soulignement ni filet entre les lignes, geste des menus au survol, volets en douceur.
- Quand la Maison aura son nom de domaine : régler aussi le serveur d'envoi (SMTP) de Supabase, sinon le code de
  connexion par e-mail n'arrive pas aux clientes ; d'ici là, seule la connexion Google fonctionne pour elles.

## Cookies dès l'arrivée, cliente connectée visible, statistiques (23/12, demandes de la créatrice)

- « On s'en rend pas compte qu'on est connecté » : l'icône de compte se remplit et le prénom s'écrit à côté (1440 px et
  plus) ; le menu du téléphone dit « Bonjour, Claire ». Un premier essai avec l'initiale dans un rond a été refusé.
- « Les cookies, faut qu'ils arrivent directement » : la fenêtre attendait 0,8 s puis venait en fondu. Elle est là avec la
  première image de la page, et un choix fait avant que la page soit prête compte (`CHOIX_TOT`, `lib/consent`).
- « Fais en sorte que ça fonctionne » (publicité, pièces regardées, statistiques) :
  - les visites sont comptées pour tout le monde, en totaux anonymes par jour, sans rien poser sur l'appareil
    (`lib/agents/analytics.ts`, clés `jour:<date>:…`, jamais effacées) ; ni les robots, ni un appareil où l'Atelier est ouvert ;
  - « Vos dernières pièces regardées » au bas des fiches et de la liste d'envies, avec l'accord « personnalisation » ;
  - publicité : tout est prêt pour un numéro Meta, TikTok ou Google Ads (essayé avec un faux numéro). Une pièce regardée ne
    partait jamais vers ces outils, chargés trop tard : corrigé. La version de la politique change d'elle-même le jour où un
    outil est branché, et le choix est redemandé ;
  - liste des cookies et politique de confidentialité mises au vrai ; politique « 2026-12 » : chaque cliente refait son
    choix une fois.
- « Des stats avec des courbes, quelle pièce fonctionne le mieux » : page Statistiques de l'Atelier (`/statistiques`, en haut du menu), une
  courbe, les pièces par vues, paniers ou ventes, la provenance, sur 7, 30 ou 90 jours, sur une année ou sur
  un de ses mois (« qu'on ait toujours accès même quand c'est passé »). Avant le premier jour compté, la
  courbe reste vide : jamais de faux zéro.

## Fiches : « Réalisée à l'unité, rien que pour vous », des mots plus justes (23/12, demandes de la créatrice)

- « On s'en rend pas forcément compte que c'est des pièces uniques » : la phrase est sous le prix de chaque fiche ; la
  pastille « Nouveau » reste, à sa demande (« numérotée » refusé ; « pièce unique » écarté à côté d'un prix, un modèle pouvant être commandé
  par plusieurs clientes). Elle s'accorde au nom de la pièce (`lib/commerce/accord.ts`).
- Descriptions d'Aura, Aria, Sienna, Gaïa et Kira : « sublimer » et « d'exception », signalés chaque nuit par la maintenance,
  remplacés à l'affichage (`lib/commerce/textes-propres.ts`, « Vas-y change ») ; la base n'est pas réécrite.
- Page d'accueil : ni bouton sur le film, ni pièces juste après (« pour l'instant laisse comme c'est »).

## Notifications en un geste, période des statistiques, âge, CGV vérifiées (23/12, demandes de la créatrice)

- Contact : « Nous contacter » à la place de « Écrire ou appeler la Maison ».
- « Des notifications qui arrivent directement, même quand l'Atelier est fermé, quand une cliente a fait un achat ou crée un
  compte » : l'envoi existait depuis le 14/12 pour les commandes, mais il fallait trouver la page Application. La Vue
  d'ensemble propose maintenant de les recevoir (`InvitationNotifications`), et un nouveau compte prévient aussi (type `compte`).
  Essayé de bout en bout avec un faux service de notification : achat et compte reçus, sans nom de cliente.
  Défaut trouvé à cette occasion : `navigator.serviceWorker.ready` n'aboutit jamais sur la Vue d'ensemble (« /adresse » est hors de la
  portée « /adresse/ ») ; l'application installée sortait de sa portée pour la même raison (`start_url` et `scope` sans barre finale).
- Statistiques : Semaine, Mois ou Année, flèches et listes, chiffres à jour aussitôt (`ChoixPeriode`, `lib/analytics/periodes.ts`). Les
  périodes de 7, 30 et 90 jours disparaissent. Les visites n'étant comptées que depuis le 23/12, toutes les périodes se ressemblent
  encore : la page le dit.
- « Rajoute l'âge » : cinq tranches et une moyenne, tirées des années de naissance données dans les comptes (`agesDesClientes`) ; dit à la
  cliente sous le champ et dans la politique de confidentialité.
- « Est-ce que tout est correct dans les CGV et les mentions légales » : relues article par article. Corrigés : l'adresse du site
  (« www.awreaparis.com », où le site n'est pas : champ `site`, qui suit `NEXT_PUBLIC_SITE_URL`), l'article de l'amende (L. 241-5) et le
  décret (n° 2022-946) des garanties, le retard de livraison (articles L216-6 et L216-7, la condition de 7 jours et la force majeure
  retirées), la rétractation en ligne (où la trouver, lien au pied de page, plus de condition d'emballage), l'article 9 (listes en
  double, formules de modèle). CGV en version 2026-12. À faire par la Maison : adresse, médiateur, Refashion et Citeo
  (rappelés dans l'Atelier), relecture par une ou un juriste.
- Page « Garantie légale » (`/garantie-legale`), reliée au pied de page, à la fiche, au paiement, à l'e-mail de commande et à
  l'article 8 des CGV. La notice européenne sur la garantie est obligatoire depuis le 27/09/2026 (règlement d'exécution (UE)
  2025/1960) et manquait. Un premier essai montrait la notice bleue dans la page : refusé (« pas une photo bizarre, que ça reste dans la
  DA »). Le texte est donc écrit par la Maison, au gabarit des mentions légales, et la notice officielle s'ouvre d'un clic
  (`public/legal`, fichiers de la Commission, jamais modifiés). La Commission admet l'affichage au premier clic ; à faire
  confirmer par la ou le juriste.
- Vérifié sur europa.eu, commission.europa.eu et entreprendre.service-public.gouv.fr. Légifrance refuse les lectures automatiques :
  les articles L216-6, L216-7 et L. 241-5 n'ont pas été relus dans leur texte officiel.

## L'Atelier sur le téléphone Android de la créatrice (23/12)

- Son Redmi Note 14 Pro refusait les notifications, et l'Atelier répondait seulement « vous pourrez les autoriser plus tard dans ses
  réglages », puis cachait l'invitation. Il montre maintenant les gestes à faire, avec les mots de l'appareil
  (`lib/admin/autoriser.ts`, `GestesNotifications`), et un bouton « Réessayer », sur la Vue d'ensemble comme dans Application.
- « Elle a toujours besoin du code » : un seul « Plus tard » cachait l'ajout de l'empreinte pour toujours, et la session dure
  12 heures. « Plus tard » vaut maintenant une semaine ; un appareil déjà ajouté n'est plus sollicité. La double authentification
  reste obligatoire (l'empreinte réunit les deux facteurs, `lib/auth/passkeys.ts`).
- Ajout impossible : le message dit quoi vérifier (empreinte et compte Google sur Android, Face ID et trousseau iCloud sur iPhone).

## Page après paiement : l'enveloppe en dentelle (23/12, demandes de la Maison)

- « Je la trouve bizarre, l'enveloppe est pas forcément belle » : l'enveloppe au trait laisse la place à une enveloppe en dentelle
  noire, d'après un modèle envoyé. Trois reprises en chemin : « plus réaliste », « pas un mélange de dentelle », « avec les poils, type
  Chantilly ». Une première version tissée avec la dentelle photographiée de la robe Odessa mêlait des zones claires et foncées ;
  la version gardée est un dessin original (`scripts/dentelle`), une seule dentelle partout. Le modèle n'est pas publié.
- « Faut que la petite pancarte se mette par-dessus » : le rabat s'ouvre, la carte sort, passe devant et se pose. Une fois, 4 s.
- La page : le message et ses gestes à côté de l'enveloppe, la photo de la pièce à côté du prix et des étapes, le numéro de création
  sur le noir. « Merci » n'est plus écrit deux fois.
- Paiement refusé : un seul message et un bouton « Revenir au paiement », à la place de deux phrases qui disaient la même chose.

## Animations : plus de clignotement (28/12, vidéo de la Maison)

- « Quand on passe vite, des fois ça clignote, même quand on passe lentement. » Vidéo d'un Mac (Safari, mode Nuit) relue image par
  image : six causes, toutes corrigées.
  1. Menu qui s'ouvre : la page derrière restait claire puis s'assombrissait d'un coup.
  2. D'une photo du menu à l'autre : toutes les photos se rallumaient dans l'intervalle.
  3. D'un menu à l'autre : une feuille vide pendant un instant.
  4. Clic sur une pièce : le menu disparaissait avant que l'écran soit couvert.
  5. Cartes des pièces : la première photo grisait avant que la seconde soit prête.
  6. Retour en arrière : la page revenait un instant sans ses photos.
- Six tests neufs (`tests/e2e/clignotement.spec.ts`), qui échouent sur l'ancienne version et passent sur la nouvelle.
- Non vérifié : le vrai Safari, absent de la machine de travail (essais faits dans Chromium).

## Atelier : les codes promo (28/12, demande de la Maison)

- « Rajouter dans l'Atelier un générateur de code promo, et voir lesquels sont actifs avec la réduction. » Nouvelle page
  « Codes promo » dans « Ma boutique » : créer ou générer un code, en % ou en €, avec des dates, une seule fois par cliente, un achat
  minimum ou un nombre de commandes au plus ; la liste dit ce qui est actif et ce que chaque code a donné.
- Le panier, le paiement Stripe, la facture, les e-mails et les remboursements suivent la réduction (`lib/promo`). Les utilisations se
  lisent dans les commandes : aucun compteur ne peut se décaler. Si le total change entre le panier et le paiement, la cliente
  est prévenue avant de payer.
- Aucune annonce sur le site : ni bannière ni prix barré. Le privilège de bienvenue reste à part et ne s'ajoute pas à un code.
