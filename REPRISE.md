# Point de reprise (tenu à jour à chaque fin de session)

Fichier court pour reprendre le travail sans tout réanalyser. Le détail est dans JOURNAL.md.

## État au 29/11/2026

- En ligne : retouches UX du site (23/11), « Made to Order » (étapes, délais, bloc « Créée pour vous »),
  typographie Mulish partout (décision du 28/11, Avenir Next abandonnée faute de licence web gratuite),
  maintenance de nuit avec 60 minutes pour les parcours.
- En cours de mise en ligne : retouches UX de l’Atelier.
- En cours : refonte du design du site public (branche `claude/refonte-design`), en trois lots :
  1. couleurs noir et blanc seulement (un seul noir, plus de gris, alternance de sections blanches et
     noires) et menu épuré ; 2. accueil en cinq sections ; 3. Savoir-faire (frise de haut en bas) et
     autres pages. Revue de design : `scratchpad/design/rapport.md` de la session (non versionné).
- Sauvegarde du site avant la refonte : branche `sauvegarde/avant-refonte-design`.

## Au 05/12/2026

- Refonte « luxe discret » prête en aperçu sur la branche `claude/refonte-luxe` (non fusionnée, rien en
  ligne) : `docs/DIRECTION-ARTISTIQUE-LUXE.md`. Ses quatre écarts aux maquettes sont validés par la
  créatrice (06/12) ; mise en ligne seulement sur son accord. La refonte de `claude/refonte-design` a
  été refusée.
- Sauvegarde du site d'origine : branche `sauvegarde/original-2026-12-05`.

## Décisions récentes de la Maison

- Bulle « Une question ? » gardée, sans jamais recouvrir de contenu ; pastille « Nouveau » retirée ;
  « Visuel provisoire » une fois par groupe ; la partie achat de la fiche et la frise verticale gardées.
- Économie des crédits (29/11) : une seule équipe d’agents à la fois, missions précises, comptes rendus
  courts, tests locaux ciblés (la suite complète tourne sur GitHub), petites tâches faites directement.

## Prochaines étapes

1. Lots 1 à 3 de la refonte, chacun montré en aperçu avant la mise en ligne.
2. Reste des parties 5 et 7 du cahier du 23/11 (textes plus humains, clarté des pages) après la refonte.
3. Côté Maison (hors code) : variable GitHub SITE_URL, secrets ANTHROPIC_API_KEY et CRON_SECRET,
   licence de photos et shooting, points à valider listés dans JOURNAL.md.
