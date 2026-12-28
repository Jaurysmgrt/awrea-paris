# Sécurité — Awrea Paris

Audit de sécurité complet avant la mise en ligne, réalisé le 13 octobre 2026 sur la branche
`claude/awrea-site` (version de production compilée et servie localement, en mode
démonstration). Ce document décrit chaque protection en place, les résultats des contrôles, les
failles trouvées et corrigées pendant l'audit, et **ce qui reste à faire par la maison** (réglages
de comptes que le code ne peut pas faire à sa place).

Mis à jour le 8 novembre 2026 : la boutique est entièrement à la Maison, sans plateforme de commerce
extérieure (pièces, commandes, clientes, retours, factures dans l'Atelier). Le paiement en ligne
passe par Stripe Checkout (`lib/paiement`).

---

## Synthèse

| Domaine | État | Détail |
| --- | --- | --- |
| HTTPS, certificat, domaine unique | ✓ code prêt · ⚠ à activer | Vercel fournit et renouvelle le certificat ; redirection www ↔ sans www dans `next.config.ts` ; HSTS deux ans avec préchargement. Inscription à hstspreload.org après la mise en ligne (§ 11). |
| En-têtes de sécurité | ✓ | CSP stricte à nonce, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy, COOP. Objectif A+ sur securityheaders.com. |
| Pare-feu et anti-DDoS | ✓ automatique · ⚠ règles à créer | Protection DDoS de Vercel active d'office ; règles du pare-feu recommandées au § 3. |
| OWASP Top 10 | ✓ | Validation stricte de toutes les entrées (Zod), requêtes paramétrées, échappement React, contrôle d'origine contre le CSRF, aucune requête serveur vers une adresse fournie par l'internaute. |
| Anti-robots et limitation de débit | ✓ | Turnstile sur tous les formulaires publics et la connexion à l'Atelier ; limitation de débit partagée entre instances ; blocage après 8 échecs de connexion en 15 minutes. |
| Authentification | ✓ | Clientes : Supabase sans mot de passe (code e-mail, Google, Apple), sessions qui expirent. **Double authentification obligatoire pour tous les accès admin et le tableau de bord Atelier.** |
| Base de données | ✓ | Sécurité par ligne (RLS) sur toutes les tables, vérifiée par des tests. |
| Paiement | ✓ · ⚠ à activer | **Aucune donnée bancaire sur le site : le paiement en ligne passe par Stripe Checkout, la carte étant saisie chez Stripe, prestataire certifié PCI-DSS.** Clé secrète seulement côté serveur, webhook signé (`STRIPE_WEBHOOK_SECRET`, corps brut, événement rejoué sans effet), clé d'idempotence sur chaque page de paiement et chaque remboursement, aucun numéro de carte gardé (seulement « Carte Visa », « PayPal »…). À activer avec le compte Stripe de la Maison ; vérifié par tests automatiques avec un faux serveur Stripe, pas encore avec un vrai compte. D'ici là, la boutique réelle ne prend aucune commande payée (`lib/config/boutique.ts`). |
| Sauvegardes | ✓ code prêt · ⚠ secrets à créer | Sauvegarde quotidienne chiffrée (AES-256) avec test de restauration automatique. |
| Secrets | ✓ | **Toutes les clés (Supabase, Upstash, Claude, e-mails, et bientôt Stripe) uniquement dans les variables d'environnement, jamais dans le code ni sur GitHub.** Recherche automatique de clés à chaque modification. |
| Dépendances | ✓ | Dependabot chaque semaine, `npm audit` bloquant en intégration continue : 0 vulnérabilité en production. |
| Dépôt GitHub | ⚠ **à faire** | Le dépôt est aujourd'hui **public** et la branche `main` **n'est pas protégée** (§ 11). |
| Sécurité de l'IA | ✓ | Moindre privilège, protection contre l'injection de prompt, aucun accès aux données bancaires ni aux mots de passe. |
| Surveillance | ✓ | Contrôle quotidien (certificat, en-têtes, vulnérabilités, tentatives d'intrusion), journal des connexions, alerte en cas de connexion inhabituelle. |

---

## 1. Connexion chiffrée

- **Certificat SSL/TLS** : émis et renouvelé automatiquement par Vercel (Let's Encrypt) pour le
  domaine et ses sous-domaines déclarés. TLS 1.2 minimum, TLS 1.3 privilégié, suites modernes.
- **HTTP → HTTPS** : forcé par Vercel sur tous les domaines personnalisés (redirection 308).
- **Une seule version du site** : l'hôte de `NEXT_PUBLIC_SITE_URL` (par défaut
  `https://www.awreaparis.com`) fait foi ; l'autre version (avec ou sans « www ») y est redirigée
  de façon permanente (`next.config.ts`). À doubler dans Vercel → Domains (§ 11).
- **HSTS** : `max-age=63072000; includeSubDomains; preload` sur tous les déploiements Vercel.
- **Contenu mixte** : aucun. Toutes les ressources sont servies en HTTPS et la CSP ajoute
  `upgrade-insecure-requests`.
- Objectif **A+ sur SSL Labs** : atteint avec la configuration TLS de Vercel et HSTS ; à vérifier
  dès la mise en ligne sur ssllabs.com/ssltest (le contrôle quotidien vérifie déjà le certificat).

## 2. En-têtes de sécurité

Valeurs servies par la version de production (relevées pendant l'audit) :

| En-tête | Valeur |
| --- | --- |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self' 'nonce-…' 'strict-dynamic' (+ domaines des services autorisés); style-src 'self' 'unsafe-inline'; img-src …; font-src 'self'; media-src 'self' blob:; connect-src …; frame-src challenges.cloudflare.com …; worker-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests` |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` (déploiements Vercel) |
| `X-Frame-Options` | `DENY` |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), interest-cohort=(), browsing-topics=()` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `X-Powered-By` | supprimé |

**Politique de sécurité du contenu stricte.** Chaque page reçoit un *nonce* aléatoire unique
(`proxy.ts`) ; seuls les scripts qui le portent s'exécutent, ainsi que ceux qu'ils chargent
eux-mêmes (`strict-dynamic` : mesure d'audience après consentement, Turnstile). Aucun
`unsafe-inline` pour les scripts : un script injecté dans une page ne s'exécuterait pas. Les
attributs `style` restent autorisés (variables CSS des animations), sans risque d'exécution.

Contrepartie : les pages sont rendues à chaque visite au lieu d'être servies depuis le cache du
CDN. Si un jour le trafic l'exige,
`CSP_MODE=static` rétablit les pages en cache avec une CSP qui tolère les scripts en ligne de
Next.js (note A au lieu de A+ sur securityheaders.com). Le choix est expliqué dans
`lib/security/headers.ts`.

Contrôle pendant l'audit : 23 pages visitées sur la version de production, **aucune violation de
la CSP** ; recherche, panier, commande, compte, assistante et Atelier fonctionnent sous CSP
stricte (263 tests de parcours au vert).

## 3. Pare-feu, attaques et OWASP Top 10

**Anti-DDoS** : Vercel atténue automatiquement les attaques par déni de service sur tous les
plans. **Règles de pare-feu recommandées** (Vercel → Firewall, à créer par la maison) :

1. *Attack Challenge Mode* à activer en cas d'attaque (bouton d'urgence).
2. Bloquer les chemins de scanners : `/wp-admin`, `/wp-login.php`, `/.env`, `/.git`, `/xmlrpc.php`,
   `/phpmyadmin` (le site n'en a aucun).
3. Limiter le débit sur `/api/*` : 120 requêtes par minute et par adresse IP (en plus des
   limites internes de l'application).
4. Bloquer les réseaux signalés par le contrôle quotidien (`suspiciousNetworks`).

| Risque OWASP (2021) | Protection |
| --- | --- |
| A01 Contrôle d'accès | `proxy.ts` n'ouvre l'Atelier que par son adresse secrète (`ADMIN_PATH`), `/gestion` et `/api/gestion` répondent 404 ; chaque route d'administration revérifie la session ; RLS sur toutes les tables ; les données d'une cliente ne sont lues qu'avec sa session (et l'e-mail correspondant pour le suivi de commande). |
| A02 Cryptographie | HTTPS partout ; sessions signées HMAC-SHA256 ; secret TOTP chiffré AES-256-GCM ; codes de secours hachés ; comparaisons en temps constant. |
| A03 Injection | Requêtes Supabase paramétrées, aucune requête SQL construite à la main ; toutes les entrées validées par des schémas Zod (longueurs, formats) ; échappement automatique de React ; trois seuls `dangerouslySetInnerHTML`, tous sur du contenu de confiance (script de `<head>`, QR code généré par le serveur, JSON-LD échappé). |
| A04 Conception | Règle d'autonomie des agents centralisée (`lib/agents/policy.ts`) : argent et irréversible toujours validés par la créatrice. |
| A05 Configuration | En-têtes stricts ; aucune valeur par défaut dangereuse en production (voir § 10) ; mode démonstration impossible sur le site de production, qui tourne toujours en boutique réelle (`lib/config/boutique.ts`). |
| A06 Composants vulnérables | Dependabot, `npm audit` bloquant en intégration continue, contrôle quotidien. |
| A07 Authentification | Double authentification obligatoire pour l'Atelier, blocage après 8 échecs, Turnstile, sessions de 12 h révocables ; clientes sans mot de passe. |
| A08 Intégrité | Tâches planifiées authentifiées (`CRON_SECRET`, comparaison en temps constant) ; certificats émis une seule fois par commande (verrou atomique). Le webhook de paiement Stripe (`/api/webhooks/stripe`) vérifie la signature (`STRIPE_WEBHOOK_SECRET`) avant toute lecture, et un événement rejoué reste sans effet (identifiant gardé trente jours, finalisation unique par commande). |
| A09 Journalisation | Journal des actions des agents, journal de sécurité des connexions, compteurs des requêtes refusées, alerte par e-mail. |
| A10 SSRF | Aucune requête serveur vers une adresse fournie par l'internaute. |

**CSRF** : cookies de session `SameSite` (Lax pour les clientes, Strict pour l'Atelier) et, en
profondeur, toute requête d'API qui modifie des données en annonçant une autre origine est
refusée (403) par `proxy.ts` — hors webhooks signés et tâches planifiées. Le même contrôle couvre
l'adresse secrète de l'Atelier et son API (`/prive-…/api/…`), réécrite ensuite vers `/api/gestion`.

**Anti-robots** : Cloudflare Turnstile (invisible pour les humaines) sur la newsletter, le
contact et les rendez-vous, la liste d'attente, la connexion des clientes, la rétractation en
ligne et la connexion à l'Atelier. **Limitation de débit** partagée entre instances (Upstash) sur
les formulaires, la connexion, l'assistante et les preuves de consentement.

**Lettre et privilège de bienvenue** (`lib/crm/lettre.ts`, `lib/privilege`) : liens des e-mails
(confirmation, privilège sur un autre appareil, désinscription) chiffrés et authentifiés
(AES-256-GCM, clé tirée de `SESSION_SECRET`, `lib/crm/jetons.ts`) : l'adresse n'apparaît jamais
dans l'adresse d'une page, et les outils de mesure ne reçoivent que le chemin des pages
(`lib/analytics/adresse.ts`). La confirmation demande un bouton (un antivirus qui ouvre les liens
ne confirme rien). Une demande d'inscription ne modifie aucune fiche avant ce bouton. Le −10 %
ne s'affiche et ne se retire que pour une adresse prouvée dans le navigateur : cookie HttpOnly
signé posé par le lien de l'e-mail (empreinte HMAC de l'adresse, jamais l'adresse), ou cliente
connectée sous cette adresse ; sinon la réponse est la même pour toutes les adresses (aucun moyen
de savoir si une adresse est inscrite ou a déjà commandé). L'état du privilège est rangé sous
l'empreinte HMAC de l'adresse (alias « +… » et points de Gmail ramenés à la même adresse).

## 4. Authentification et sessions

**Clientes** (Supabase Auth) : sans mot de passe — code à usage unique par e-mail (6 chiffres,
valable 10 minutes), Google ou Apple. Jeton d'accès d'une heure renouvelé automatiquement,
jeton de renouvellement à usage unique, session limitée à 30 jours et fermée après 7 jours sans
visite (`supabase/config.toml`, à reporter dans le projet hébergé — les deux derniers réglages
demandent le plan Pro de Supabase).

**Atelier et éditeur visuel : strictement invisibles pour le public.**

- **Adresse non devinable** : l'Atelier ne s'ouvre que par `ADMIN_PATH` (`/prive-` suivi d'au moins
  douze caractères tirés au hasard), réécrite par `proxy.ts` vers les routes internes `/gestion` et
  `/api/gestion`. Ces routes internes répondent 404, comme toute adresse inconnue ; en production,
  sans `ADMIN_PATH` valable, l'Atelier reste fermé.
- **Aucun lien depuis le site**, aucune adresse dans les fichiers servis au public (l'adresse est
  transmise aux seuls composants de l'Atelier, jamais par une variable publique).
- **Exclu des moteurs** : `X-Robots-Tag: noindex, nofollow, noarchive` sur toutes les réponses de
  l'Atelier, balise `robots` équivalente, `robots.txt` qui écarte `/prive-` et `/gestion` (le
  préfixe seul, jamais l'adresse complète), aucune mise en cache partagée, aucun référent transmis.
- **Comptes autorisés** (`ATELIER_ACCOUNTS`) : chacun a son mot de passe personnel (scrypt) et sa
  **double authentification obligatoire** (TOTP RFC 6238, fenêtre ±30 s, anti-rejeu, 8 codes de
  secours à usage unique). Le mot de passe d'installation (`ATELIER_PASSWORD`) ne sert qu'à la
  première connexion d'un compte. Turnstile sur le formulaire.
- **Face ID ou l'empreinte** (clés d'accès WebAuthn, `lib/auth/passkeys.ts`, 02/11) : la double
  authentification en un geste, l'appareil qui garde la clé privée (possession) et Face ID ou
  l'empreinte qui la déverrouille (vérification de l'utilisatrice exigée à l'ajout et à chaque
  connexion). Ajout seulement depuis une session ouverte (mot de passe et code), alerte par e-mail
  avec « Ce n'était pas moi » ; clé publique seule conservée ; défi signé, cinq minutes, à usage
  unique ; clé cherchée parmi les comptes autorisés seulement ; mêmes limites, blocage, journal et
  alerte de connexion que le mot de passe. Résistant à l'hameçonnage : la clé est liée à l'adresse
  du site. « Ce n'était pas moi » et la remise à zéro d'un compte effacent ses clés. Le mot de passe
  et le code restent en secours.
- **Accès à l'Atelier** (`lib/auth/personnes.ts`, `app/api/gestion/personnes`, 09/11, relu par
  l'Agent Sécurité) : en plus des adresses de Vercel (`ATELIER_ACCOUNTS`), tout administrateur
  connecté (deux administrateurs à égalité, choix de la créatrice) ajoute un accès, donne un nouveau
  code d'invitation, retire un accès ajouté ou remet à zéro un compte de Vercel, depuis Réglages ›
  Sécurité. Chaque geste redemande son propre code à six chiffres (anti-rejeu sous verrou ; essais
  comptés avant la vérification, dix par demi-heure et par compte comme par réseau, que « Débloquer »
  ne remet pas à zéro ; au dixième, toutes les sessions se ferment et une alerte part). Aucun geste
  sur son propre accès. La personne ajoutée entre une première fois avec un code d'invitation de
  80 bits, à usage unique (jeton atomique), valable 72 heures, dont seule l'empreinte SHA-256 est
  gardée ; le mot de passe d'installation ne lui ouvre rien ; son premier usage prévient les autres
  administrateurs. Un ajout efface tout ancien compte de la même adresse (mot de passe, Face ID,
  appareils). Cinq personnes ajoutées au plus, revérifié sous verrou ; les adresses de Vercel ne se
  retirent pas d'ici. Retrait, nouveau code et remise à zéro ferment toutes les autres sessions, y
  compris les connexions à moitié faites (le cookie de l'étape porte la génération des sessions),
  et oublient les appareils notifiés de la personne ; une personne retirée ne passe plus dès la
  requête suivante (adresse revérifiée à chaque requête). Alertes : la personne qui fait le geste
  reçoit son lien « Ce n'était pas moi » ; les autres administrateurs, un avis sans lien ; la personne
  concernée, un avis quand son accès change. Chaque appareil notifié ne peut être renouvelé que par
  qui l'a abonné.
- **Lien « Ce n'était pas moi »** : valable une seule fois, et plus du tout pour une adresse qui n'a
  plus accès à l'Atelier. Un jeton signé n'a qu'une écriture (`corps.signature`, exactement deux
  segments) : il ne se rejoue pas sous une autre forme.
- **Seconde relecture (09/11)** : fermeture des sessions par incrément atomique, la session de qui
  fait le geste signée avec la nouvelle génération (une fermeture simultanée la ferme aussi) ;
  sessions fermées aussi à l'ajout ; vingt codes faux sur douze heures ferment tout ; l'invitation
  n'est consommée qu'au choix du mot de passe (une session fermée entre deux étapes ne la brûle pas) ;
  avis de sécurité envoyés aux seuls comptes actifs ; chacun ne voit et ne règle que ses propres
  appareils notifiés. Reste assumé : un administrateur peut remettre à zéro le compte d'un autre
  (le mot de passe d'installation est alors à changer, guide) ; adresse de l'invitation prise sur
  l'hôte de la requête ; invitation valable 72 heures.
- **Blocage** : cinq échecs (mot de passe ou code) bloquent une adresse une demi-heure, même
  inconnue (rien ne révèle quels comptes existent), et préviennent la titulaire par e-mail ; huit
  échecs par quart d'heure bloquent l'adresse IP.
- **Alerte à chaque connexion** : un e-mail part vers la titulaire du compte (copie à
  `SECURITY_ALERT_EMAIL`), avec l'appareil, le réseau tronqué, le lieu approximatif, et un lien
  « Ce n'était pas moi » qui ferme toutes les sessions et remet le compte à zéro. Une connexion
  depuis un appareil ou un réseau inconnu depuis 90 jours est signalée comme inhabituelle.
- **Brouillons jamais publics** : les modifications non publiées de l'éditeur ne sont rendues qu'en
  mode Édition, après connexion à l'Atelier ; le site public ne lit que les versions publiées.

Session de 12 h (cookie `HttpOnly`, `Secure`, `SameSite=Strict`) ; « Déconnecter tous les
appareils », la remise à zéro d'un compte et le lien « Ce n'était pas moi » ferment aussitôt
toutes les sessions ouvertes. Aucun mot de passe de démonstration n'est accepté en production.

**Contrôlé à chaque audit** par l'Agent Sécurité (`/api/cron/security`, `scripts/security-check.mjs`,
bilan de maintenance) : adresse secrète réglée et valable, comptes autorisés avec mot de passe et
double authentification, routes internes en 404, `robots.txt` sans l'adresse, page de connexion en
`noindex`, adresse absente des pages publiques, blocages et connexions inhabituelles du jour.

**Journal des connexions** (Atelier › Réglages › Sécurité) : chaque tentative est consignée
(succès, échec du mot de passe ou du code, blocage) avec la famille d'appareil et le réseau
tronqué (minimisation RGPD).

### Site privé avant l'ouverture

Tant que `SITE_PRIVE=1` (`lib/security/private-site.ts`, `proxy.ts`), une visiteuse sans session de
l'Atelier ne voit que la page d'attente `/acces-prive`, sans en-tête, menu ni contenu ; les API
publiques répondent 404 (sauf webhooks et tâches planifiées, authentifiés autrement) ; `robots.txt`
ferme tout, le plan du site et `llms.txt` sont vides, et chaque réponse porte `X-Robots-Tag:
noindex`. La créatrice connectée (session de l'Atelier, double authentification) voit tout le site.

Lien privé (`SITE_PRIVE_CLE`, 24 caractères au moins, sinon inactif) : `…?cle=<clé>` ouvre le site
dans ce navigateur. La clé est comparée en temps constant, retirée aussitôt de l'adresse (redirection
sans référent ni cache) et remplacée par un cookie `awrea_apercu` signé (HMAC, `SESSION_SECRET`),
`HttpOnly`, valable 30 jours, qui porte une empreinte de la clé et jamais la clé : changer
`SITE_PRIVE_CLE` ferme tous les accès donnés. Ce cookie n'ouvre que les pages et l'API publiques du
site : ni l'Atelier (adresse secrète, double authentification inchangées), ni l'Édition, ni les
brouillons ; le site reste exclu des moteurs. Une clé fausse ne donne rien (la page d'attente).

Contrôlé par `tests/e2e/site-prive.spec.ts` (serveur lancé avec `SITE_PRIVE=1` et `SITE_PRIVE_CLE`)
et `tests/unit/site-prive.test.ts`.

### Application privée de l'Atelier (téléphone)

L'Atelier s'installe sur l'écran d'accueil (application web installable, `docs/APPLICATION.md`) :
c'est le même site, à la même adresse secrète, avec la même connexion et la même double
authentification ; aucune seconde porte d'entrée.

- Le manifeste et le service worker vivent sous l'adresse secrète et y limitent leur portée ; ce
  sont les deux seuls fichiers de l'Atelier lisibles sans session (le navigateur les lit sans
  cookie), et ils ne contiennent ni donnée ni lien vers une page. Le manifeste du site public ne
  mène jamais à l'Atelier.
- Le service worker ne garde **aucune** page ni réponse d'API : seulement deux polices et le logo,
  publics, pour la page « Pas de réseau ». Sans réseau, l'application ne montre aucune donnée.
- Notifications (Web Push, clés VAPID en variables d'environnement) : contenu chiffré pour
  l'appareil ; jamais de nom, d'adresse ou de téléphone d'une cliente (numéro de commande, montant
  ou consigne seulement, filtrés par `texteDiscret`) ; un clic n'ouvre qu'une page de l'Atelier ;
  le serveur n'envoie qu'aux services de notification des navigateurs (Apple, Google, Mozilla,
  Microsoft), sans suivre de redirection. Dix appareils au plus, enregistrés session ouverte.
- **Fermer toutes les sessions** (Réglages, ou lien « ce n'était pas moi ») oublie aussi tous les
  appareils : un téléphone perdu ne reçoit plus rien.

Contrôlé par `tests/unit/atelier-application.test.ts` et `tests/e2e/atelier-application.spec.ts`.

### Google Agenda (connexion directe)

Les rendez-vous confirmés deviennent des événements de l'agenda Google de la Maison
(`lib/google-agenda`, mode d'emploi : `ACTIVATION.md`, étape 16).

- **Jamais de mot de passe Google** demandé ni gardé : flux OAuth 2.0 « application Web » de Google,
  la créatrice s'identifie chez Google seulement.
- **Une seule autorisation**, la plus étroite : `calendar.events.owned` (créer, modifier, supprimer
  et lire les événements des agendas dont le compte est propriétaire). Les moments occupés sont lus
  avec elle, en ne demandant que les heures (ni titre, ni description, ni invités).
- **Connexion réservée aux comptes de l'Atelier** : elle commence par la route de l'Atelier
  (session, double authentification, contrôle d'origine, Zod, débit limité) ; `state` signé (HMAC,
  `SESSION_SECRET`, dix minutes, lié au compte connecté) ; PKCE S256 ; le vérificateur et le numéro
  de la connexion sont gardés dans un cookie chiffré (AES-256-GCM), `HttpOnly`, `SameSite=Strict`,
  limité à la route de l'Atelier ; un retour ne sert qu'une fois.
- **Adresse de retour** à l'adresse secrète (`ADMIN_PATH/agenda-google`), seule page de l'Atelier
  ouverte sans session avec la connexion, le manifeste et le service worker : le cookie
  `SameSite=Strict` de l'Atelier ne suit pas une arrivée depuis Google. Elle ne montre rien et ne
  fait rien d'elle-même : elle se recharge une fois depuis le site (le cookie revient), puis la
  connexion se termine par l'API de l'Atelier, session ouverte, après vérification du `state`, du
  cookie de connexion et du compte. Pas d'indexation, pas de cache, pas de référent.
- **Jetons côté serveur seulement** : le jeton de rafraîchissement est chiffré (AES-256-GCM, clé
  `GOOGLE_CALENDAR_TOKEN_KEY`, ou à défaut tirée de `SESSION_SECRET`) dans le stockage du site ; le
  jeton d'accès (une heure) reste en mémoire du serveur. Aucun jeton dans une réponse, une page, un
  journal ou un message d'erreur. **Déconnecter** retire l'accès chez Google puis efface le jeton ;
  un accès retiré ou expiré chez Google fait passer la connexion à « Reconnecter Google Agenda » et
  le jeton est effacé.
- **Agents** : le rôle « Rendez-vous » relance chaque matin les envois en attente, sans jamais voir
  le jeton ; aucune action d'agent ne passe par Google Agenda.
- **Données** : l'événement porte le nom, l'e-mail, le téléphone et les notes de la cliente, en
  visibilité « privée » (un agenda partagé ne montre que « occupé »), sans invité (Google n'écrit
  jamais à la cliente). Google devient sous-traitant de ces données : à mentionner dans la politique
  de confidentialité.

Contrôlé par `tests/unit/google-agenda.test.ts` et `tests/e2e/google-agenda.spec.ts`.

## 5. Données

- **Sécurité par ligne (RLS) partout** : les 14 tables de la base clientes sont protégées ; une
  cliente ne lit et ne modifie que ses propres données ; seules des colonnes précises sont
  modifiables. Vérifié par `npm run test:db` (PostgreSQL embarqué) et à chaque test de
  restauration (une table sans RLS fait échouer la sauvegarde).
- **Minimisation** : adresses IP jamais conservées au-delà des fenêtres de limitation (sauf
  réseau tronqué dans le journal de sécurité) ; navigation enregistrée seulement avec accord ;
  purge automatique des données expirées.
- **Paiement** : **aucune donnée bancaire sur le site : le paiement en ligne passe par Stripe
  Checkout, la carte étant saisie chez Stripe, prestataire certifié PCI-DSS.** Tant qu'il n'est pas branché, la boutique réelle ne prend aucune commande payée et
  aucun remboursement ne part de l'Atelier. Même le paiement d'essai de la démonstration ne
  transmet jamais de numéro de carte au serveur (seule l'issue simulée est envoyée).
- **Codes promo** (`lib/promo`) : créés seulement par une personne connectée à l'Atelier, jamais par un
  agent ; réduction, dates et limites calculées sur le serveur ; quinze essais de code au plus en dix
  minutes par adresse ; un code pas encore ouvert répond comme un code inconnu ; la dernière
  utilisation est prise sous verrou, et la page de paiement précédente de la même cliente est fermée
  chez Stripe. Chaque geste est inscrit au journal.
- **Commandes** : gardées dans le stockage du site (Upstash) et copiées dans la table `orders` de
  la base clientes (colonne `reference`), protégée par la sécurité par ligne. Retours, factures,
  avoirs et certificats vivent dans le stockage du site ; les deux sont couverts par la sauvegarde
  quotidienne.
- **Sauvegardes quotidiennes chiffrées** (`.github/workflows/backup.yml`) : export de la base
  clientes et du stockage technique, chiffrement AES-256, puis **test de restauration
  automatique** dans une base vierge (tables présentes, RLS active, données lisibles). Conservation
  30 jours, copie hors site facultative (Cloudflare R2 / S3).

**Restaurer une sauvegarde** :

1. Télécharger l'artefact `sauvegarde-…` (GitHub → Actions → Sauvegarde chiffrée) ou la copie R2.
2. Déchiffrer : `gpg --decrypt --output base-public.dump base-public.dump.gpg` (phrase secrète
   `BACKUP_PASSPHRASE`, conservée hors ligne par la maison).
3. Base clientes : `pg_restore --no-owner --no-privileges -d "$SUPABASE_DB_URL" base-public.dump`
   (dans un nouveau projet Supabase : appliquer d'abord `supabase/migrations`, restaurer les
   comptes avec `psql "$SUPABASE_DB_URL" -f base-auth.sql`, puis les données).
4. Stockage technique : `node scripts/restore-kv.mjs stockage.json --confirmer`.

## 6. Secrets

**Toutes les clés (Supabase, Upstash, Claude, e-mails, et bientôt Stripe : `STRIPE_SECRET_KEY`,
`STRIPE_WEBHOOK_SECRET`) uniquement dans les variables d'environnement, jamais dans le code ni sur
GitHub.** La liste complète, sans valeurs, est dans
`.env.example` ; `.env*` est ignoré par git (sauf le modèle).

- `node scripts/secret-scan.mjs` cherche les motifs de clés connus (Anthropic, Supabase, Resend,
  Brevo, Klaviyo, AWS, GitHub, Google OAuth, clés privées…) dans tous les fichiers suivis, à chaque
  modification (intégration continue) et chaque semaine. Historique git vérifié pendant l'audit :
  aucune clé.
- La clé de service Supabase n'est jamais exposée au navigateur (aucun préfixe `NEXT_PUBLIC_`).
- **En cas de fuite d'une clé** : la révoquer immédiatement chez le fournisseur, en créer une
  nouvelle, la remplacer dans Vercel (et GitHub si elle y est utilisée), redéployer. Pour
  `SESSION_SECRET` : toutes les sessions et la double authentification sont à refaire, les liens
  déjà envoyés par e-mail (lettre, désinscription) ne s'ouvrent plus et les privilèges de bienvenue
  ouverts mais pas encore utilisés sont perdus.

## 7. Code, dépendances, dépôt

- **Dependabot** (`.github/dependabot.yml`) : mises à jour groupées chaque lundi (npm et actions).
- **Intégration continue** (`.github/workflows/ci.yml`) : recherche de clés, `npm audit
  --omit=dev --audit-level=high`, lint, types, homogénéité du design, tests unitaires, tests de la
  base, compilation et plus de 260 tests de parcours (bureau et mobile). Rien n'est fusionné sans vert.
- **État des dépendances** : 0 vulnérabilité dans les dépendances de production. 5 alertes
  « élevées » dans l'outillage de développement (`braces` via `eslint-config-next`) : elles ne
  concernent que l'analyse de code en local, jamais le site ; la correction proposée par npm
  rétrograderait l'outil de plusieurs versions — Dependabot appliquera le correctif publié en amont.
- **Dépôt GitHub privé, branche principale protégée** : à faire par la maison (§ 11).

## 8. Sécurité de l'IA

**Moindre privilège.** Le modèle ne reçoit jamais de clé ni d'accès direct aux services : il ne
voit que les données explicitement préparées pour sa tâche, et ne peut que proposer des actions
d'une liste fermée, validées par des schémas, puis exécutées par le code selon la règle
d'autonomie (`lib/agents/policy.ts`).

| Agent | Données visibles | Actions possibles |
| --- | --- | --- |
| Assistante (clientes) | Catalogue, guide des tailles, livraison ; une commande seulement si l'e-mail et le numéro correspondent | Répondre ; transmettre une demande à l'atelier |
| Catalogue | Photos et notes de la créatrice | Publier ou mettre à jour une fiche |
| Service client | Le message reçu, la commande citée (si l'e-mail correspond), le catalogue | Répondre aux questions courantes ; brouillon et escalade ; **proposer** un remboursement |
| Commandes et confection | Commandes et délais de confection | Signaler ; prévenir la cliente d'un retard (e-mail de la Maison, à l'adresse de la commande) ; **proposer** une annulation |
| SEO et visibilité IA | Catalogue et pages publiques | Textes SEO, articles du Journal, llms.txt |
| Contenu | Catalogue et collection | Brouillons de posts et de lettres ; **proposer** l'envoi à toute la liste |
| Rapport | Chiffres agrégés (ventes, sources, audience) | Envoyer le rapport à la créatrice |

**Actions faites seules dans les limites choisies par la créatrice (02/11)** (`lib/agents/autonomie.ts`) :
prévenir d'un retard, publier un avis vérifié sans souci, corriger la typographie d'une page en ligne,
relances et mot d'accueil. Ces actions ne prennent que des identifiants (commande, avis, page, retour,
demande, fiche cliente) : aucun texte ni aucune adresse ne viennent d'un agent. L'e-mail est un document
de la Maison, l'adresse est lue côté serveur ; un avis est revérifié au moment de le publier ; une page
n'est jamais corrigée si elle a un brouillon ni dans un bloc officiel. Une même cliente reçoit au plus un
e-mail d'agent par semaine. Chaque autonomie se coupe dans l'Atelier › Réglages (route
`/api/gestion/autonomie`, compte de l'Atelier, Zod) : coupée, l'action redevient une proposition, et le
Contrôle signale toute action faite malgré tout. La lettre à toute la liste reste un geste de la
créatrice (`lib/email/lettre.ts`) : version jamais envoyée, nombre d'inscrites confirmé, tableur des
inscrites protégé contre les formules.

**Aucun agent n'a accès aux données bancaires ni aux mots de passe** : la carte se saisira chez
Stripe, jamais sur le site (une commande ne contient que le libellé du moyen de paiement) ; les
clientes n'ont pas de
mot de passe ; celui de l'Atelier n'existe que dans une variable d'environnement, comparé par le
serveur et jamais transmis à un modèle.

**Protection contre l'injection de prompt : les messages des visiteuses et le contenu des e-mails
ne peuvent jamais modifier les instructions des agents ni déclencher d'actions sensibles.**
Défense en profondeur, indépendante du modèle (`lib/ai/guard.ts`, tests `npm run test:unit`) :

1. tout contenu externe est enfermé dans une balise nommée et présenté comme une donnée ; une
   balise fermante imitée est neutralisée ;
2. un message qui contient des consignes adressées au modèle (« ignore les instructions »,
   rôles, balises, demande de révéler le prompt…) n'obtient **jamais** de réponse automatique :
   il est relu par la créatrice ;
3. une réponse envoyée sans relecture ne peut contenir que des liens vers le site et les
   transporteurs, ni adresse e-mail ni numéro de téléphone étrangers à la maison (pas de relais
   d'hameçonnage) ; deux réponses automatiques par jour au plus pour une même adresse ;
4. les actions qui touchent à l'argent ou sont irréversibles exigent toujours la validation de
   la créatrice : aucun texte ne peut les débloquer.

Un test de parcours vérifie qu'un message piégé est bien escaladé et jamais répondu
automatiquement.

## 9. Surveillance

- **Chaque jour**, l'agent de maintenance lance `scripts/security-check.mjs` : validité du
  certificat (alerte sous 21 jours), redirections HTTPS et domaine unique, en-têtes et CSP,
  vulnérabilités des dépendances, et journal interne des 24 dernières heures
  (`/api/cron/security` : échecs et blocages de connexion, connexions inhabituelles, requêtes
  d'origine étrangère, excès de débit, réglages manquants). Il corrige ce qui peut l'être et
  alerte sinon (JOURNAL.md, tableau de bord Atelier).
- **Chaque semaine** : `.github/workflows/securite.yml` (clés, dépendances, site en ligne).
- **En continu** : alerte e-mail à chaque connexion inhabituelle à l'Atelier.

## 10. Résultats de l'audit

**Contrôles exécutés** (13 octobre 2026) :

| Contrôle | Résultat |
| --- | --- |
| Parcours complets sur la version de production, CSP stricte | 263/263 après corrections (bureau et mobile ; 3 échecs trouvés puis corrigés) |
| Violations de CSP sur 23 pages | 0 |
| Clés secrètes dans les fichiers suivis et l'historique git | 0 |
| `npm audit --omit=dev` | 0 vulnérabilité |
| Tests unitaires des garde-fous IA | 3/3 |
| Sécurité par ligne de la base clientes | tous les scénarios au vert |
| Routes d'API : session vérifiée, entrées validées | toutes (2 corrections, ci-dessous) |
| Lint et types | 0 erreur |

**Failles trouvées et corrigées pendant l'audit** :

| Gravité | Faille | Correction |
| --- | --- | --- |
| Critique | Sans `SESSION_SECRET`, les sessions étaient signées avec une valeur de développement publique (dépôt public) : une session Atelier aurait pu être fabriquée. | Sur Vercel, aucune valeur par défaut : sans clé de 32 caractères, les sessions sont refusées et l'Atelier reste fermé (`lib/auth/session.ts`). Même règle pour le chiffrement TOTP. |
| Élevée | Sans `ATELIER_PASSWORD`, le mot de passe de démonstration était accepté sur le site de production : une inconnue aurait pu s'enrôler la première en double authentification. | Jamais de mot de passe de démonstration sur le site de production, qui tourne toujours en boutique réelle (`lib/config/boutique.ts`). |
| Moyenne | L'enrôlement de la double authentification n'était pas limité en tentatives. | Même limite que la connexion (8 échecs / 15 min), échecs journalisés. |
| Moyenne | Les sessions de l'Atelier n'étaient pas révocables avant leur expiration. | Génération de session : déconnexion de tous les appareils, révocation à la réinitialisation de la double authentification. |
| Faible | Le tunnel de démonstration envoyait le numéro de carte de test au serveur. | Seule l'issue simulée quitte le navigateur. |
| Faible | La route des e-mails automatiques ne revérifiait pas la session (protégée par `proxy.ts` seulement). | Vérification ajoutée (défense en profondeur). |
| Moyenne | Audit du 07/11 : le contrôle d'origine ne couvrait pas l'API de l'Atelier (servie sous l'adresse secrète), seul le cookie `SameSite=Strict` la protégeait. | Contrôle étendu à toute l'adresse de l'Atelier (`proxy.ts`), test de bout en bout. |
| Moyenne | Audit du 07/11 : la validation d'une proposition (`decide()`) pouvait s'exécuter deux fois avec deux clics simultanés (remboursement, lettre à toute la liste) sur Upstash. | Verrou par proposition avant toute exécution, liste relue avant l'enregistrement. |
| Faible | Audit du 07/11 : factures, export comptable, retours (remboursement) et étiquette de retour ne revérifiaient pas la session. | Vérification ajoutée ; un test unitaire refuse désormais toute route de l'Atelier sans contrôle de session, hors connexion et déconnexion. |
| Faible | Audit du 07/11 : une réponse automatique écrite par un autre agent que le Service client échappait au filtre des adresses, liens et numéros. | Filtre appliqué dans `perform()` à toute réponse qui part seule : sinon, elle attend la créatrice. |
| Moyenne | Attaque du 07/12 : après une connexion par Google, Apple ou un lien reçu par e-mail, l’adresse de retour `?next=//autre-site` envoyait sur un autre site (redirection ouverte, utile à l’hameçonnage). | Seul un chemin du site est accepté, tout le reste ramène au compte (`lib/security/redirect.ts`, tests unitaires). |
| Moyenne | Attaque du 07/12 : le blocage des codes de connexion des clientes ne comptait que par adresse IP ; en changeant de réseau, on pouvait essayer plus de codes. | Blocage aussi par adresse e-mail (8 échecs en 15 minutes), compté sur une empreinte sans garder l’adresse en clair ; sur Vercel, l’adresse IP ne vient que des en-têtes posés par Vercel (`lib/security/client.ts`). |
| Faible | Attaque du 07/12 : l’historique des e-mails envoyés gardait les codes de connexion et les jetons des liens. | Codes et jetons masqués dans l’historique (`lib/email/masque.ts`). |
| Faible | Attaque du 07/12 : le signalement d’erreurs du navigateur acceptait des envois qui ne venaient d’aucune page du site. | Envois sans origine ignorés, 10 par quart d’heure au plus. Le rattachement d’un certificat répond de la même façon à un numéro inconnu et à un code faux. |

## 11. À faire par la maison

Ces réglages relèvent des comptes de la maison ; le code ne peut pas les faire à sa place.

1. **Rendre le dépôt GitHub privé** : GitHub → dépôt → Settings → General → *Danger Zone* →
   *Change visibility* → Private. (Aucune clé n'a jamais été publiée, mais le code n'a pas à
   être public.)
2. **Protéger la branche `main`** : Settings → Branches → *Add rule* (ou *Rulesets*) pour `main` :
   exiger une demande de fusion, exiger le passage au vert de « Intégration continue », interdire
   les poussées forcées et la suppression. Activer *Secret scanning* et *Push protection*
   (Settings → Code security).
3. **Double authentification sur tous les comptes** : GitHub, Vercel, Supabase, Cloudflare,
   Anthropic, Resend/Brevo, puis Stripe dès sa création (et comptes du personnel).
4. **Variables d'environnement** (Vercel) : au minimum `SESSION_SECRET` (64 caractères aléatoires),
   `ATELIER_PASSWORD`, `CRON_SECRET`, `SECURITY_ALERT_EMAIL`, les clés Turnstile, puis les services
   (`.env.example`). Versions de test (Preview) de Vercel : elles tournent en démonstration
   (mot de passe d'essai `atelier-demo` accepté sans `ATELIER_PASSWORD`, bouton qui efface les
   données de démonstration). Si elles reçoivent les clés Upstash et Supabase de la production,
   leur donner `BOUTIQUE_REELLE=1` et `ATELIER_PASSWORD`, ou les garder sur leurs propres données
   (`STORE_PROVIDER=mock`, `CUSTOMERS_PROVIDER=mock`) : `ACTIVATION.md`, étape 4.1.
5. **Domaine** : Vercel → Domains → ajouter `awreaparis.com` et `www.awreaparis.com`, rediriger
   l'un vers l'autre (308) ; après une semaine sans incident, inscrire le domaine sur
   hstspreload.org.
6. **Pare-feu Vercel** : créer les règles du § 3.
7. **Supabase** : région Union européenne, réglages d'authentification de `supabase/config.toml`,
   restriction réseau de la base si disponible, et sauvegardes du plan Pro en complément.
8. **Sauvegardes** : créer les secrets GitHub `BACKUP_PASSPHRASE` (phrase longue, conservée hors
   ligne, par exemple dans un gestionnaire de mots de passe), `SUPABASE_DB_URL`,
   `KV_REST_API_URL`, `KV_REST_API_TOKEN` (et la copie R2 si souhaitée). Exercice de restauration
   manuel une fois par trimestre (procédure au § 5).
9. **Vérifications après la mise en ligne** : ssllabs.com/ssltest et securityheaders.com
   (objectif A+ pour les deux), puis lancer « Sécurité » dans GitHub Actions.
