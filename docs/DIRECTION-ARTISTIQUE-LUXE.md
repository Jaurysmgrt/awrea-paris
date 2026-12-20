# Direction artistique : refonte « luxe discret » (cahier du 05/12/2026)

Branche `claude/refonte-luxe`, jamais fusionnée sans l'accord de la créatrice. Les quatre écarts aux
maquettes ont été validés par la créatrice le 06/12. Le site en ligne et la
branche `main` sont intacts ; sauvegarde de l'original : `sauvegarde/original-2026-12-05`.

## Intention

Moins d'éléments, plus de caractère. Les photos au centre, la typographie de la Maison (Fraunces pour
les titres, Mulish pour les textes), deux couleurs seulement à l'écran à un instant donné : le blanc
cassé et le noir. Rien n'est ajouté pour décorer ; ce qui reste est dessiné avec soin.

## Références étudiées (principes retenus, rien de copié)

| Référence | Ce qu'on en retient |
| --- | --- |
| The Row | en-tête en toutes lettres (« Rechercher », « Panier (1) ») ; carte réduite au nom et au prix sur une ligne ; recherche en champ souligné |
| Khaite | petits titres serif en italique ; filets fins et « + » pour déplier ; zones noires franches |
| Totême | recherche en panneau léger posé sur la page ; pages sobres |
| Locomotive (studio) | le fond qui change de couleur au défilement, sans effet de manège |
| Maisons parisiennes (Saint Laurent, Celine, Jacquemus) | pages fermées aux robots : principes connus seulement (noir franc, photo pleine page) |

## Ce qui change

1. **Ambiances au défilement** (`components/signature/Ambiance.tsx`, `styles/signature.css` § AMBIANCES).
   Quand un moment du soir (section noire) atteint le milieu de l'écran, tout le fond glisse vers le
   noir en une seconde, l'en-tête, les textes, les filets et les boutons suivent ; la section suivante
   ramène le blanc cassé. Le pied de page, noir, termine chaque page le soir. Seules les pages qui ont
   un moment du soir glissent ; boutique, fiches et commande gardent des couleurs fixes. Mode Nuit : les
   moments s'inversent. Animations apaisées : la couleur change sans glisser.
   Depuis le 20/12 (« le blanc n'était pas assez blanc ») : le blanc cassé devient un blanc pur, les
   moments du soir restent. Un menu déroulant ouvert au-dessus d'un moment du soir s'ouvre sur le
   blanc, avec la bande de navigation, plutôt qu'en bande noire (mode Nuit inchangé).
2. **Photos** : angles droits partout sur le site public (`--radius-photo: 0`) ; une photo sous l'écran
   se pose une seule fois en apparaissant (fondu et léger recul, `ApparitionPhotos.tsx`) ; jamais en
   animations apaisées. Les photos elles-mêmes ne sont pas modifiées.
3. **Cartes des pièces** : la photo, puis le nom à gauche et le prix à droite sur une ligne ; le cœur
   n'apparaît qu'au survol sur ordinateur. Plus de pastille « Nouveau », de délai ni de mention
   provisoire sur chaque carte : « Visuels provisoires, en attendant les photographies de la Maison. »
   une seule fois sous la grille. Le délai reste sur la fiche, dans le panier et dans « Savoir-faire ».
4. **En-tête** : logo centré au-dessus des cinq entrées (maquette gardée) ; « Rechercher » en toutes
   lettres à droite (raccourci « / ») ; compteur du panier entre parenthèses. Menus déroulants en bande
   pleine largeur sous l'en-tête, filet fin, sans cadre.
5. **Recherche** : panneau qui descend du haut sur un voile léger, champ souligné dans la police des
   textes, suggestions en liens simples, résultats en petites vignettes (4 puis 6 par ligne).
6. **Menu du téléphone** : entrées en Mulish 25 px (07/12 : la police des titres y « faisait bizarre »), sans filets entre elles, « Rechercher » dans la
   barre du menu.
7. **Pied de page noir**, Instagram en pastille claire.
8. **Survols rapides** : boutons et liens réagissent en 0,32 s (`--dur-vif`, dérivé de `--dur`).
9. **Calque d'atelier** (demande du 06/12 : « liquid glass » sur quelques boutons, « sans que ça fasse
   site qui vend des téléphones ») : la bulle « Une question ? » et le cœur des cartes, seuls boutons qui
   flottent sur les photos et le texte, deviennent un voile du fond avec un flou, comme un papier calque
   ; ni couleurs ravivées, ni dégradé, ni ombre ; plein si l'appareil demande moins de transparence.
   Seconde demande du même jour (« vraiment transparent » pour la bulle) : la bulle devient un vrai
   verre liquide, invisible sur le fond de la page à part son filet (reflet clair en haut à gauche,
   arête en bas à droite) ; le texte et les photos se voient au travers, adoucis : éclaircis sous un
   libellé noir, fumés sous un libellé ivoire, selon ce qui passe sous la bulle (section claire ou
   noire, pied de page, Jour, Nuit). Contraste du libellé mesuré sur noir, blanc, photo et texte :
   6,3 à 1 au pire. Sous le doigt, la bulle s'écrase comme une goutte.
10. **Finitions** (06/12) : les pilules s'enfoncent à peine sous le doigt ; le cœur bat une fois quand on
   garde une pièce ; barre de défilement fine et curseur de saisie à la couleur du texte ; plus de voile
   gris au toucher sur iPhone. Le survol des boutons reste celui du 02/11 (fond qui s'adoucit à peine).

## Écarts aux maquettes officielles (validés par la créatrice le 06/12/2026)

- Photos des cartes aux angles droits (la maquette les arrondit).
- Pastille « Nouveau » retirée des cartes (gardée sur la fiche).
- Pied de page noir (blanc dans la maquette).
- Fond qui glisse et photos qui se posent : reviennent sur le choix du 01/11 (« animations au strict
  minimum »), à la demande du cahier du 05/12.

## Points restants

- Sur téléphone, la bulle « Une question ? » passe au-dessus du texte pendant le défilement (comportement
  d'origine, gardé : elle s'efface déjà pendant la saisie et près de l'achat).
- Pages sans moment du soir (Savoir-faire, Contact…) : leurs bandes gris pierre restent, comme avant.
- L'Atelier n'est pas touché.

## Vérifications

Types, lint, audit des tokens, contrôle d'écriture, 258 tests unitaires, recherche de secrets ; parcours
Playwright du site public (navigation, collection, commande, panier, homogénéité, accessibilité, pages de
la Maison, formats d'écran, anglais, avant-premières, compte, édition, paiement, légal) ; captures de
l'accueil, de la boutique, d'une fiche, de Savoir-faire, de La Maison, de la recherche, du panier, des
menus, en Jour et en Nuit, sur ordinateur et téléphone.
