# artivisio.com — analyse critique et direction du site

Date : 30 novembre 2026, mise à jour le 1er décembre 2026 · Statut : **décisions prises, mise en œuvre en cours (voir § 6)**

## 1. Positionnement retenu

| Acteur | Rôle | Ce qui lui appartient |
|---|---|---|
| **artivisio.com** (ce site) | Vitrine institutionnelle et commerciale de la marque | Convaincre, présenter les prestations d'accompagnement, publier les offres d'emploi, faire commander (WhatsApp, contact) |
| **ArtiVisio Pro** | Espace numérique du membre | Compte, création de CV et lettres, suivi des candidatures, recommandations, formations, attestations, abonnement Essentiel / Premium |
| **KSTA GROUP** | Partenaire technologique indépendant (Technologies · Académie · Conseil) | Sites web, hébergement, maintenance, graphisme d'entreprise, bureautique, formations techniques |

Promesse d'ArtiVisio, en une phrase : **aider les talents d'Afrique francophone à être vus, à être prêts et à décrocher un poste.**

## 2. Constats

### 2.1 Services qui relèvent de KSTA GROUP (à retirer de la vitrine ArtiVisio)

Présents aujourd'hui sur `/services` (et, en partie, sur la nouvelle page d'accueil) :

| Service | Prix affiché | Pourquoi ce n'est pas ArtiVisio |
|---|---|---|
| Hébergement & Support | 3 000 FCFA/mois | Prestation technique : activité « Technologies » de KSTA |
| Pages personnalisées (mini sites) | 6 000 – 15 000 FCFA | Développement web : KSTA |
| Branding (logo, charte graphique) | 8 000 – 35 000 FCFA | Graphisme d'entreprise : KSTA. Seul le *personal branding* (profil, LinkedIn, image) reste ArtiVisio |
| Structuration de rapports | 5 000 – 20 000 FCFA | Bureautique : KSTA |
| Présentations pro | 6 000 – 10 000 FCFA | Bureautique / graphisme : KSTA |
| Documents administratifs | 3 000 – 10 000 FCFA | Bureautique : KSTA |

Proposition : une ligne discrète dans le pied de page, « Site, hébergement et bureautique : notre partenaire KSTA GROUP », vers le site de KSTA.

### 2.2 Fonctionnalités qui doivent rester exclusivement dans ArtiVisio Pro

Création et modèles de CV, lettres, suivi des candidatures, recommandations d'offres, relances, simulateur d'entretien, formations et attestations, abonnement. La vitrine **ne les reproduit pas** : elle les présente en une section et renvoie vers Pro.

**Point bloquant** : `pro.artivisio.com` affiche encore l'**ancienne** application (titre « Artivsio », chiffres « 500+ leaders accompagnés », « 95 % de réussite »). ArtiVisio Pro V2 n'est pas en ligne. Tant que la V2 n'est pas déployée, la vitrine ne doit pas promettre ses fonctions : la section Pro de l'accueil actuel le fait, elle sera rendue conditionnelle.

### 2.3 Doublons

| Doublon | Décision proposée |
|---|---|
| Formulaire de contact sur l'accueil **et** page `/contact` | Un seul formulaire, sur `/contact`. L'accueil se termine par un appel à l'action (WhatsApp ou contact) |
| Réalisations sur l'accueil, `/portfolios` (« Créations ») et tuile portfolio de `/services` | `/realisations` est la seule galerie ; l'accueil en montre 3 |
| `/conditions` et `/cgv` | **Pas un doublon** après vérification : conditions d'utilisation (CGU) et conditions de vente (CGV) sont deux documents juridiques distincts. Conservés, tous deux liés dans le pied de page |
| `/presentation/slide/artivisio` **et** `/admin/presentation` (non protégée) | Une seule présentation publique ; suppression de la copie dans `/admin` |
| Pages publiques de **Pro V2** (services, coaching, offres, FAQ, contact, formations) | Elles doublent la vitrine. Proposition : Pro garde accueil membre, tarifs, connexion et inscription ; tout le reste renvoie vers artivisio.com |
| Composants morts (`components/header.tsx`, `footer.tsx`, `hero.tsx`, `services.tsx`, `layoutWrapper.tsx`, `seo.tsx`) | Suppression |

### 2.4 Ce qui complique inutilement le site

- **Coaching** : 9 programmes × 3 niveaux (Standard / Premium / VIP) = **27 prix**. Impossible à comparer. Proposition : 3 accompagnements (Préparer un entretien · Optimiser CV et LinkedIn · Réorienter sa carrière), un prix chacun.
- **Fourchettes de prix** (« 3 000 – 10 000 FCFA ») sans dire ce qui fait varier le prix.
- **Fenêtre surgissante** après 25 s, bouton WhatsApp flottant, bouton « haut de page », bandeau de cookies : quatre éléments flottants qui recouvrent le contenu sur mobile.
- **Notifications push** (OneSignal) demandées à des visiteurs qui ne connaissent pas encore la marque.
- **Bilingue partiel** : le sélecteur FR/EN ne traduit qu'une partie des pages. Proposition : français uniquement, tant qu'une traduction complète n'est pas prévue.
- **Chiffres non vérifiés** : « 500+ offres publiées » alors que la base compte 32 offres ; « 95 % de satisfaction » sans source. Un chiffre faux détruit la crédibilité de tout le reste.

### 2.5 Parcours insuffisamment définis

| Visiteur | Aujourd'hui | Parcours cible |
|---|---|---|
| Candidat qui veut un CV | Fourchette de prix puis… rien : aucun bouton de commande par service | Prestation → ce qui est livré → délai → prix → « Commander sur WhatsApp » (message prérempli avec le nom de la prestation) |
| Candidat qui cherche un emploi | Liste d'offres, puis candidature par e-mail ou lien | Inchangé, plus un lien « Suivre mes candidatures dans ArtiVisio Pro » **quand la V2 sera en ligne** |
| Recruteur | `/add-offres` est introuvable depuis le menu | Entrée « Recruteurs : publier une offre » dans le pied de page et sur la page des offres |
| Participant à une formation (6/12) | Rien sur la vitrine | Lien direct vers l'inscription Pro avec code, quand la V2 sera en ligne |

## 3. Architecture cible (plus courte)

| Page | À qui | Problème résolu | Action |
|---|---|---|---|
| **Accueil** | Jeune diplômé ou professionnel en recherche | « Je postule et personne ne me rappelle » | Choisir une prestation ou voir les offres |
| **Prestations** (fusion services + coaching) | Celui qui veut être accompagné | Ne pas savoir quoi améliorer ni combien ça coûte | Commander sur WhatsApp |
| **Offres d'emploi** + fiche offre | Candidat | Trouver des offres vérifiées | Postuler |
| **Réalisations** | Visiteur qui hésite | « Est-ce que c'est sérieux ? » | Commander la même chose |
| **Recruteurs** (`/add-offres`) | Entreprise | Diffuser une offre gratuitement | Soumettre l'offre |
| **Blog** | Visiteur venu de Google | Conseils de recherche d'emploi | Passer à une prestation |
| **À propos + Contact + FAQ** | Visiteur prudent | Qui est derrière ArtiVisio ? | Écrire |
| Légal (mentions, confidentialité, cookies, conditions) | — | — | — |

Sortent du menu : `Créations` (devient Réalisations), `Services ▸ Bureautique` (KSTA).

## 4. Direction artistique : « Le dossier »

L'objet central d'ArtiVisio, c'est **le dossier de candidature** : la feuille de CV, la lettre, la photo d'entretien, la convocation. Le site se compose comme un **dossier professionnel posé sur une table de travail**, pas comme une page SaaS.

- **Composition** : des feuilles réelles (CV, lettres produites par ArtiVisio) posées en léger désordre, avec ombres portées et légère rotation ; la page s'organise sur une grille de 12 colonnes avec des marges éditoriales larges. Chaque section est un « intercalaire » numéroté, comme un classeur.
- **Typographie** : Inter pour l'interface ; un empattement éditorial (Fraunces, sous licence libre) réservé aux grands titres et aux citations, pour sortir du rendu « template ».
- **Couleurs** : crème papier `#FCFAF6`, encre brune `#2B2016`, cuivre ArtiVisio `#B45309` pour un seul élément actif par écran, espresso `#2A1D12` pour une seule section sombre par page.
- **Images** : uniquement des réalisations réelles et des photos de vrais clients ou de vraies séances. Pas de banque d'images, pas de visuels générés.
- **Animations** : seulement ce qui raconte quelque chose : la feuille qui se pose, le trait qui souligne, le compteur d'une offre. Rien n'est masqué en attendant une animation.
- **Moins de cartes** : les listes se lisent comme un document (filets, numéros, colonnes), la carte est réservée aux objets manipulables (une offre, une prestation à commander).

## 5. Décisions qui vous reviennent

1. Retirer de la vitrine les six services KSTA (§ 2.1) ?
2. Prix validés : quels montants exacts afficher pour CV + lettre, portfolio, LinkedIn et coaching ?
3. Les chiffres « 250+ accompagnés », « 500+ offres », « 95 % », « 5+ pays » sont-ils vérifiés ?
4. Date de mise en ligne d'ArtiVisio Pro V2, qui conditionne les liens vers Pro.

## 6. Décisions du 1er décembre 2026 et mise en œuvre

| Décision | Mise en œuvre |
|---|---|
| Services KSTA retirés de la vitrine | Fait : page Prestations limitée à 5 prestations ; renvoi vers KSTA GROUP en bas de la page Prestations et dans le pied de page |
| Chiffres non vérifiés supprimés | Fait : plus de « 250+ / 500+ / 95 % / 5+ » sur l'accueil ; les offres affichées sont lues en direct dans la base |
| Prix : simplifier, montants à fournir | Catalogue unique `lib/prestations.ts` ; `price: null` affiche « Tarif communiqué sur WhatsApp ». **En attente des montants validés** |
| ArtiVisio Pro : sobre tant que la V2 n'est pas en ligne | Fait : simple lien « ArtiVisio Pro » dans l'en-tête, « Déjà membre ? » en bas de l'accueil ; plus aucune fonction V2 promise |

Également fait : accueil « Le dossier » (constat → prestations → réalisations → témoignages → offres réelles → comment commander), titres en Fraunces, `/coaching` fusionné dans `/services` (redirection permanente), copie de présentation dans `/admin` supprimée, fenêtre surgissante supprimée, formulaire de contact unique sur `/contact`, lien recruteurs dans le pied de page et sur l'accueil, composants morts supprimés.

Reste à faire :

1. Recevoir les **prix validés** des 5 prestations et les saisir dans `lib/prestations.ts`.
2. Refaire `/portfolios` (Réalisations), `/contact`, `/faq` et `/offres-emploi` dans la même direction artistique : ces pages gardent l'ancien style.
3. Réduire les éléments flottants (bouton WhatsApp + retour en haut) sur mobile.
4. Décider du bilingue (traduction complète ou français seul).
5. Côté ArtiVisio Pro V2 : retirer ses pages publiques qui doublent la vitrine (§ 2.3) avant sa mise en ligne.

### Ajout du 1er décembre 2026 : affiche de campagne ArtiVisio Pro

Sur demande de la direction, une affiche ArtiVisio Pro est insérée juste après le hero (`components/home/pro-poster.tsx`). Elle remplace, pour la page d'accueil, la consigne « Pro sobre tant que la V2 n'est pas en ligne ».

- Palette propre à la campagne (bleu nuit, bleu électrique), contenue dans l'affiche : la charte cuivre du site est inchangée.
- Fonctions et prix vérifiés dans le code de la V2 : CV, annuaire des entreprises, suivi des candidatures, simulateur d'entretien ; Essentiel gratuit, Premium 2 000 FCFA/mois (`lib/entitlements.ts`). Libellés de statut repris de l'interface (`lib/labels.ts`). Aucun chiffre ni témoignage.
- Pas de capture d'écran réelle de l'interface dans les projets : le panneau « Mes candidatures » est une composition fidèle à l'interface (exemples de postes illustratifs). À remplacer par une vraie capture quand la V2 sera en ligne.
- Bouton « Découvrir ArtiVisio Pro » → `PRO_DASHBOARD_URL` (`lib/site.ts`, surchargeable par `NEXT_PUBLIC_PRO_DASHBOARD_URL`). **Au 1er décembre 2026, ce lien redirige vers www.pro.artivisio.com, qui sert encore l'ancienne application** (connexion, titre « Artivsio ») : l'affiche promet des fonctions V2 que le visiteur n'y trouvera pas tant que la V2 n'est pas déployée.

**Révision du même jour :**
- L'affiche passe aux couleurs ArtiVisio : cuivre brûlé, ambre et crème. Le bleu nuit est abandonné.
- Elle présente cinq fonctions, toutes vérifiées dans la V2 et réunies dans `components/home/pro-offer.ts` :
  - le portfolio partagé en un clic, par lien ou QR code ;
  - les offres classées selon le métier ;
  - le réseautage rapide, sous la forme de l'annuaire des entreprises (pas de « recrutement direct » promis : la V2 ne met pas en relation avec un recruteur) ;
  - les quiz et le simulateur recruteur ;
  - les attestations vérifiables.
- Une **annonce en fenêtre** (`components/home/pro-announcement.tsx`) s'ouvre 4 secondes après chaque arrivée sur l'accueil, à la demande de la direction. Cette décision va à l'encontre du § 2.4 (retrait de la fenêtre surgissante). Son angle est différent de l'affiche : « Entraînez-vous face au recruteur. Prouvez-le. ». On la ferme par la croix, par « Plus tard », par la touche Échap ou en cliquant à côté.

### 1er décembre 2026 : refonte de « Nos réalisations » (`/portfolios` → `/realisations`)

**Audit de l'ancienne page (9 éléments).**

Les quatre CV et la lettre portent tous des coordonnées fictives (123-456-7890, +212 6 00 00 00 00, 07 01 02 03 04 05, « gmail..com ») : ce sont des **modèles de démonstration**, pas des projets clients. L'ancienne page les présentait pourtant comme des clients, et l'accueil disait « conçus pour de vrais clients ».

| Élément | Décision |
|---|---|
| CV commercial (Franck Olivier), CV QHSE (Henri Felix), CV chargé de projet (Malick Sow) | Conservés, étiquetés « Modèle de démonstration ». Descriptions corrigées : deux étaient présentées à tort comme des CV « en anglais » |
| CV Experte RH (Samira Benali) + portfolio web Samira Benali (thème clair et thème sombre) | Réunis en un seul « dossier complet » mis en avant, puisque c'est le même personnage |
| Lettre de candidature spontanée (Jean François) + PDF | Conservée |
| Portfolio de développeur indépendant (Alex Martin, site en ligne) | Conservé : c'est un portfolio personnel, pas un site d'entreprise |
| Carte connectée ArtiVisio | Retirée : identité visuelle de l'entreprise, qui relève de KSTA. Son lien relatif était de plus cassé |
| Présentation interactive ArtiVisio | Retirée : présentation commerciale, qui relève de KSTA. La page `/presentation/slide/artivisio` est inchangée |
| `portfolio.webp` (« Jacob Lee ») | Jamais utilisé et jamais à utiliser : maquette générée par IA, pas une réalisation |

Autres défauts corrigés :
- étiquettes « Website, Consulting, Landing » répétées sur toutes les cartes ;
- boutons « Voir » et « Visiter » en double, visibles seulement au survol, donc inaccessibles au toucher ;
- bouton « Commencer mon projet » sans lien ;
- aucun titre de page pour les moteurs de recherche ;
- catégorie « LM » affichée telle quelle.

**Mise en œuvre.**
- Catalogue unique dans `lib/realisations.ts`, avec un champ `kind` qui vaut `demo` ou `client` ; l'extrait de l'accueil le lit aussi.
- Page `/realisations`, avec une redirection permanente depuis `/portfolios`. Menu, pied de page et plan du site sont mis à jour.
- Contenu de la page :
  - une introduction avec la mention honnête sur les modèles ;
  - le dossier complet mis en avant ;
  - des filtres (CV, lettre, portfolio) ;
  - une fiche détail pour chaque réalisation (besoin, support conçu, ce qu'il apporte), avec un lien direct `#slug` ;
  - l'appel « Vous souhaitez valoriser votre profil ? » vers `/services` ;
  - une ligne ArtiVisio Pro et une ligne KSTA GROUP.

**À faire de votre côté.** Pour publier un vrai projet client, il faut l'accord écrit du client. On l'ajoute ensuite avec `kind: "client"`.

**Promotion d'ArtiVisio Pro : messages obligatoires (consigne du 1er décembre 2026).**

Toute promotion de Pro sur la vitrine met en avant trois promesses :
- la création rapide du CV ;
- le CV transformé en portfolio en moins de 5 minutes ;
- les documents accessibles partout et partagés en un clic.

Source unique : `PRO_PROMISES` dans `components/home/pro-offer.ts`, reprise par l'affiche, l'annonce et la page Réalisations.

À garder vrai :
- **« Moins de 5 minutes »** est un engagement de la direction, pas une mesure. Le parcours V2 « Partir d'un CV » doit le tenir.
- **La mise en ligne publique du portfolio est une option payante au mois** (`portfolio-en-ligne`, `cv-en-ligne` dans `lib/addons.ts`), distincte de Premium. L'annonce le précise par « mise en ligne en option ».

### 1er décembre 2026 : refonte des offres d'emploi (liste et fiche)

**Défauts corrigés.**
- **Liste :**
  - recherche et filtres codés mais jamais affichés ;
  - fenêtre « Postuler / Partager » inaccessible (code mort) ;
  - offres clôturées mêlées aux ouvertes ;
  - page blanche pendant le chargement.
- **Fiche :**
  - date limite lue au format américain avec `new Date("JJ/MM/AAAA")`, si bien que les offres « similaires » incluaient des offres clôturées ;
  - type de contrat « CDI » affiché par défaut ;
  - phrase non vérifiée « des centaines de candidatures » ;
  - aucun titre de page.

**Mise en œuvre.**
- Module commun `lib/jobs.ts` : dates JJ/MM/AAAA, clôture, jours restants, libellés, suivi des clics. Il est aussi utilisé par l'extrait de l'accueil. Le format de `/api/jobs/get-offers` est inchangé.
- **Liste** (`components/offres/offers-board.tsx`) :
  - chiffres lus en direct (offres ouvertes, pays, secteurs), masqués quand rien n'est ouvert ;
  - recherche, filtres secteur, pays et contrat, tri par date de clôture, filtres conservés dans l'adresse ;
  - repères « Nouvelle » et « Clôture proche », offres clôturées repliées à part, affichage par 12 ;
  - bandeau recruteurs.
- **Fiche** (`components/offres/offer-detail.tsx`, avec un titre côté serveur via `generateMetadata`) :
  - fiche signalétique, « Le poste », « Profil recherché » ;
  - colonne « Postuler » : e-mail avec objet prérempli et site de l'employeur ;
  - données structurées JobPosting, seulement pour une offre ouverte ;
  - partage avec message « Lien copié », offres proches toujours ouvertes, bouton « Postuler » en haut sur mobile.
- **Base actuelle :** aucune offre ouverte au 1er décembre 2026. La page affiche alors l'état vide et les 12 offres clôturées repliées. La version avec offres ouvertes a été vérifiée en simulant des dates dans le navigateur, sans écrire dans la base.
