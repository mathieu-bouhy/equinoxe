# Règles métier Equinoxe — référence des agents

Règles validées le 8 septembre 2026, complémentaires à [AGENTS.md](../AGENTS.md). Lire les sections utiles avant d’agir. Ce document ne déclenche pas d’implémentation et ne certifie pas l’exactitude du code existant.

## 8. Reporting et sources historiques

- Noms de référence : Gimi, Lonneux, Medipost. Les variantes issues de la dictée ne justifient pas de créer une nouvelle société.
- Séparer « Reporting financier » et « Dossiers analysés ». Conserver une navigation et des configurations propres à chacun.
- Les dashboards proviennent du registre par société. Ne pas réintroduire les anciens placeholders Synthèse/Finance/Opérations à la place des rapports développés.
- Gimi : données comptables Odoo, écritures validées. Lonneux : historique 2024–2025 issu de l’import Excel et 2026 issu d’Odoo, avec inclusion des factures non validées demandée pour Lonneux seulement.
- Import Lonneux : prendre les lignes portant un vrai numéro de compte ; ne pas additionner à nouveau titres et sous-totaux du fichier.
- Medipost : comptes historiques issus des documents fournis ; 2025 est provisoire. Les détails 2024–2025 proviennent du PDF ; ne pas inventer des sous-comptes pour 2023 lorsque seul l’agrégat est disponible.
- Conserver la provenance, la période et les limites de précision. Ne pas remplacer une donnée indisponible par zéro sans justification.
- Toute rubrique utilise la configuration et ses préfixes/relations, pas une approximation basée uniquement sur le libellé. Un code `false`, vide ou invalide n’est pas un compte de ventes.
- Le mois clôturé enregistré borne les rapports concernés. Ne pas utiliser automatiquement le mois courant de l’ordinateur à sa place.
- Lonneux, extrapolation de septembre 2026 : ajouter avant annualisation les seules OD de septembre identifiees dans le service de rattachement, comptabilisees le 5 octobre. Exclure l'OD libellee octobre et les factures d'octobre de cet ajustement. Afficher les lignes sources dans la projection ; les rapports realises, mensuels, bilan et tresorerie conservent les dates comptables. Des octobre cloture, ne plus ajouter ces OD, deja comprises dans le cumul Odoo. Aucun dedoublonnage automatique ni ajout de 13e mois dans ce rattachement.
- LTM Gimi : périodes consécutives de douze mois inclusifs, de la plus ancienne à gauche à la plus récente à droite ; pas de fenêtre de treize mois.
- Extrapolation : année courante configurée = cumul janvier à mois clôturé × 12 / numéro du mois ; années closes inchangées. Ne jamais annualiser deux fois.
- L’expansion mensuelle ajoute des colonnes horizontalement, pas des lignes. Préserver les mêmes détails et règles de configuration entre normal, LTM et extrapolé.

## 9. Calculs financiers : traçabilité avant tout

- Définir pour chaque montant : source, périmètre de comptes, période, signe, formule et unité. Faire les calculs avant l’arrondi d’affichage.
- Utiliser une convention cohérente : produits positifs et charges négatives lorsque c’est celle du compte de résultat. Dans ce cas, soustraire une charge signifie additionner son montant déjà négatif, pas inverser deux fois son signe.
- Marge brute demandée pour le compte de résultat Medipost : chiffre d’affaires + autres produits d’exploitation − marchandises/approvisionnements ; services et biens divers en dessous. Ne pas appliquer automatiquement cette définition à un autre rapport dont le périmètre est différent.
- Gimi, Analyse de marge analytique : chiffre d’affaires et marchandises des rubriques configurées, sans ajouter spontanément les autres produits, salaires ou frais généraux.
- Résultat après impôts → rajouts des charges non décaissées pertinentes → variation du BFR → investissements décaissés → financement, selon le périmètre validé du pont de trésorerie.
- Un amortissement comptable n’est pas un décaissement. Les reprises, cessions, transferts, apports et autres opérations non monétaires doivent être analysés, pas assimilés à des CapEx payés.
- Un compte d’amortissement cumulé comme 241900 ne doit pas devenir à lui seul un investissement décaissé. Ne pas déduire les intérêts une deuxième fois s’ils figurent déjà dans le résultat de départ.
- La variation du BFR dans le cash-flow Gimi doit reprendre exactement le calcul de l’onglet BFR ; son impact trésorerie a le signe opposé à la hausse du BFR.
- Conserver les rubriques BFR demandées, notamment stocks et en-cours séparés. Expliquer les inclusions/exclusions et le périmètre fiscal/social ; ne pas changer une définition belge sans analyse sourcée et validation.
- Pour les pourcentages BFR de l’année partielle, utiliser un chiffre d’affaires annualisé conformément au mois sélectionné.
- Réconciliation : trésorerie d’ouverture + flux nets identifiés = trésorerie de clôture du bilan. Ne pas reprendre sous une autre ligne les mêmes comptes déjà inclus dans le cash-flow libre après dette.
- Une baisse de capitaux propres ou une affectation du résultat ne prouve pas un dividende payé. Identifier les véritables flux et contreparties avant de présenter une distribution.
- Ne pas forcer un écart à zéro ni le baptiser « autres mouvements » pour faire paraître la réconciliation terminée. Si des preuves manquent, isoler l’écart, expliquer ce qui reste à vérifier et ne pas déclarer le calcul validé.
- Les totaux du détail doivent se rapprocher des agrégats à la précision de la source. Des PDF arrondis ne permettent pas de promettre une preuve à l’euro près.
- Gimi, Évolution trésorerie (méthode validée le 8 septembre 2026) : même périmètre de comptes de classe 5 que « Trésorerie et placements » du bilan, écritures Odoo validées, débit moins crédit. Repartir du solde au 31 décembre 2023 et des mouvements depuis le 1er janvier 2024, jusqu’au dernier mois clôturé sélectionné.
- Moyenne mensuelle = moyenne des soldes de fin de journée sur tous les jours calendaires, week-ends inclus. Un jour sans mouvement conserve le solde précédent. Minimum et maximum portent sur ces soldes journaliers, jamais sur des variations intrajournalières. Calculer avant l’arrondi d’affichage ; conserver les centimes dans l’export CSV.
- L’historique de trésorerie est une copie PostgreSQL contrôlée, actualisable explicitement par un administrateur depuis Odoo en lecture seule. Une période non importée reste signalée comme manquante, sans report fictif présenté comme réalisé. Un import incomplet ou non rapproché ne doit pas remplacer le précédent.
- Le pont de trésorerie Gimi possède son onglet « Flux de trésorerie ». Son déplacement hors du compte de résultat ne constitue pas une validation ou une correction de ses formules ni de ses écarts de réconciliation existants.

## 10. Medipost : business plan et analyses

- Présenter l’historique 2023–2025 et les prévisions 2026–2028 dans le compte de résultat principal, avec les analyses de trésorerie et les années clairement alignées.
- Les hypothèses de projection ne changent jamais les comptes historiques 2023–2025.
- Hypothèses éditables et persistantes : croissance, taux des grandes rubriques, loyers, ajustements de rémunération, CapEx annuels, financement et paramètres de trésorerie.
- CapEx : montants annuels en milliers d’euros dans les hypothèses opérationnelles, et non une hypothèse globale du schéma d’acquisition.
- Augmentation de loyer : charge négative. Retrait du coût de l’ancien dirigeant : impact positif. Nouveau dirigeant : charge négative. Respecter les ajustements signés saisis sans inverser leur effet une seconde fois.
- Séparer charges financières historiques et intérêts du nouveau crédit. Les charges historiques doivent être configurables en pourcentage du CA ; aucun intérêt du nouveau crédit avant le début de l’acquisition.
- Dernière demande de remboursement : échéance annuelle constante, capital + intérêts, et non capital constant. Expliquer cette distinction si une nouvelle demande mélange les deux.
- Le financement d’acquisition reçu par la holding ne constitue pas une entrée de trésorerie de Medipost. Modéliser séparément l’extraction de trésorerie et le service de la dette selon les hypothèses validées.
- Les montants de départ déjà discutés sont des valeurs initiales, pas des constantes à réinjecter à chaque déploiement. Les dernières valeurs enregistrées priment.
- Analyse des marchés : quatre segments distincts — nutrition/stomie/incontinence ; bandagerie/mobilité/domicile ; matériel médical général B2B ; pharmacie/parapharmacie omnicanal.
- Adapter concurrence, pression concurrentielle, géographie et perspectives à chaque segment. Préserver une conclusion transversale et les questions de diligence.
- Pour Medipost, fonder les ratios sur les comptes récents disponibles dans l’application, notamment 2025 provisoire, plutôt que revenir automatiquement à l’info memo. Ne pas diviser un EBITDA 2025 par un effectif d’une autre année sans l’indiquer.
- Concurrents : tableaux annuels comparables, unités explicites, CA, achats, marge, personnel, services, EBITDA, pourcentages et ETP quand les sources les fournissent. Ne pas inventer une valeur absente.
- Analyses INAMI, réglementation et croissance des marchés : sources primaires datées, distinction Belgique/Flandre/Wallonie et distinction faits, prévisions et hypothèses.
- Recherche multi-agents seulement lorsqu’elle est demandée ou prévue par les instructions applicables : spécialistes pertinents et vérificateur indépendant, avec désaccords documentés.

## 11. Gimi : comptabilité analytique

### Recommandations de clés analytiques

- Le chiffre d'affaires est déjà affecté directement aux départements analytiques et n'est pas recalculé par la page de recommandations.
- Pour les charges des classes 60, 61, 62 et 64, ainsi que les produits de classe 74, l'ordre de préférence est : traçabilité directe, inducteur opérationnel mesurable, centre `Corporate / commun`, puis chiffre d'affaires uniquement comme solution de repli documentée.
- Les coûts directement traçables à un client, chantier, contrat ou intervention conservent cette dimension avant toute ventilation par département.
- Les salaires sont répartis par employé et département ; les fonctions mixtes utilisent les temps, projets ou portefeuilles lorsqu'ils sont disponibles.
- Les véhicules sont rattachés au véhicule, puis à son conducteur et à son département ; le kilométrage ou les jours d'affectation servent en cas de partage.
- L'informatique utilise les utilisateurs actifs, licences ou appareils ; les surfaces utilisent les mètres carrés occupés ; les consommables et la sous-traitance utilisent les interventions, chantiers ou heures.
- Les fonctions de support non directement traçables restent dans un centre `Corporate / commun`. Une redistribution éventuelle doit être présentée séparément de la marge contributive des départements.
- Toute clé doit être historisée avec une date de début et de fin afin de préserver les comparaisons de périodes déjà clôturées.
- La page `Clés recommandées` est une proposition en lecture seule ; elle ne modifie pas les clés enregistrées dans la configuration.

- SO consommables (remplacement validé le 9 septembre 2026) : SO confirmés depuis 2023 liés aux factures clients validées, comptes de la rubrique Chiffre d’affaires et affectations analytiques actuelles. Conserver les SO rattachés sans ambiguïté à Incendie installation ou Incendie maintenance ; isoler les rattachements mixtes/ambigus. Ne plus utiliser `gimi_type` ni la répartition ligne par ligne des achats du 600100 de l’analyse abandonnée.
- Montant par SO = valeur des quantités commandées HT après remise des lignes de type `consu` (Biens, suivis en stock ou non), hors services, combos, notes/sections et acomptes. Compter chaque SO une seule fois dans l’année de commande (date Odoo UTC convertie en Europe/Brussels), même avec plusieurs factures. Il s’agit de valeur commandée et non de CA déjà facturé : les quantités facturées et les avoirs ne remplacent pas les quantités du SO.
- L’onglet conserve le titre « Achats — SO liés » : quatre colonnes 2023–2026 et quatre lignes (montant installation, part installation, montant maintenance, part maintenance). Pourcentage de chaque département sur leur somme annuelle, tiret si total nul. 2026 borné au mois clôturé, sans extrapolation. Bouton Recalculer explicite, détails par SO et facture/compte conservés dans PostgreSQL, archives récupérables et absence de repli JSON. Aucun changement d’affectation, de clé ou des rapports existants. Ancienne analyse retirée et archivée, ancienne clé Gimi Type supprimée du programme.

- Comptes de résultat normal, LTM et extrapolé : sélection multiple des quatre départements, calcul de toutes les rubriques avec les clés enregistrées, ventilation mensuelle avant agrégation ou extrapolation. « Société entière » conserve le rapport global et les non-affectés ; le détail des règles et limites est documenté dans `docs/gimi-analytic-profit-loss.md`.
- Budget 2026 dans ces vues analytiques : les comptes 70 utilisent la ventilation de l’onglet « analyse 60 et 70 » du fichier Budget 2026 (installation = dépannage + fourniture + installation ; maintenance = contrat ; Intrusion et LED repris directement). Les comptes 60 et les autres rubriques utilisent la part obtenue avec les clés analytiques actuelles appliquées au réalisé 2026 ; une base nulle ou incohérente reste indisponible. Recalculer les lignes de formule à partir des budgets analytiques obtenus et proratiser seulement la vue YTD.

- Employer « clé de répartition » plutôt que « code analytique » dans l’interface de configuration concernée.
- Ordre des départements dans l’analyse : Incendie installation, Incendie maintenance, Intrusion, LED, puis Autres pour les comptes sans affectation valide.
- Une clé peut répartir un compte entre plusieurs départements. Vérifier le total de 100 % et conserver la somme de tous les départements égale au montant du compte.
- Les affectations et nouvelles clés sont de la configuration persistée ; ne pas rejouer une première affectation automatique au démarrage.
- Conserver les choix manuels existants. Une suggestion par intitulé ne remplace pas silencieusement une affectation validée.
- « Répartition des comptes » regroupe les comptes dans les rubriques et l’ordre du compte de résultat ; privilégier le préfixe le plus spécifique pour éviter les doubles affectations, notamment 603 par rapport à 60.
- « Répartition des comptes » affiche aussi 2025 réalisé et 2026 extrapolé, montants du compte entier avant ventilation, y compris pour les non-affectés et non-classés. Reprendre les écritures validées Odoo et l’extrapolation existante au mois clôturé, avec le signe du compte de résultat. Les montants sont consultatifs, jamais enregistrés dans les affectations ; un échec de lecture affiche « — », pas zéro.
- Employés : coût annuel salaire provenant de AR ; coût annuel voiture = AQ − AR. Conserver la source importée et les colonnes nécessaires à l’audit.
- Statut indépendant validé : exclure les non-salariés de la clé Salaire, des effectifs salariés et des contrôles de coûts salariaux manquants. Leurs honoraires restent dans les comptes 61, sans ajout ni reclassement fictif en 62. Conserver séparément les coûts voiture renseignés dans la clé Voiture ; les coûts véhicule et dates de prise en charge manquants restent signalés comme tels, sans zéro inventé. Le statut est enregistré par personne et préservé lors d’un nouvel import.
- Règles initiales demandées : techniciens et manager SAV en maintenance ; électriciens et technico-commerciaux en installation. Les autres fonctions ambiguës nécessitent une affectation explicite.
- Coût salaire actuel et coûts véhicules : totaux par département, pourcentages du total, détail des personnes et non-réparti.
- Coût salaire par mois 2025–2026 : exclure une personne avant son mois d’entrée. Convention actuelle : mois d’entrée entier, sans prorata journalier ; faire valider avant de changer cette convention. Signaler les dates d’entrée manquantes.
- Date de fin facultative et modifiable dans Répartition employés : vide = aucune limite. Mois de départ inclus en entier, exclusion dès le mois suivant (validé le 8 septembre 2026). Même présence pour salaire et véhicule mensuels. Trier les employés par fonction, puis nom et prénom.
- Clé système « Salaire » réservée aux comptes : répartir les montants comptables réels de chaque mois avec la même base salariale connue que le tableau mensuel, puis additionner les mois. Signaler les coûts manquants. Ne pas utiliser une moyenne annuelle de pourcentages. Sans base utilisable, tout reste non réparti ; ne jamais affecter cette clé à un employé (calcul circulaire).
- Les tableaux Coût salaire par mois et Coût véhicule par mois partagent le moteur de présence/répartition. La clé Salaire est calculée par le programme, avec un identifiant stable, sans réécriture des clés enregistrées à chaque démarrage.
- La clé système « Voiture » suit exactement la clé Salaire, mais utilise les pourcentages connus de Coût véhicule par mois (coût annuel voiture / 12 et mêmes règles de présence). Appliquer les pourcentages au montant comptable de chaque mois avant toute somme ou extrapolation. Sans base véhicule utilisable, laisser le montant non réparti. Réservée aux comptes, identifiant stable, aucune affectation existante remplacée automatiquement.
- La clé au nombre d’employés suit la même méthode partout ; dans le calcul mensuel, recalculer avec les personnes présentes ce mois-là. Ne pas introduire des méthodes incompatibles entre backend et frontend.
- Consommables et petites fournitures techniques (vis, câbles, etc.) : utiliser en priorité la main-d’œuvre des électriciens et ouvriers, ventilée selon leurs heures prestées par département. Le coût salarial direct des ouvriers est le repli si les heures ne sont pas disponibles ; ne pas utiliser le chiffre d’affaires.
- Analyse de marge : trois blocs dans un tableau, CA, marchandises, marge, chacun avec cinq départements et un total. Comptes consultables en détail, historiques réalisés et dernière année extrapolée.
- Les clés actuelles s’appliquent actuellement aux trois années. Ne pas prétendre disposer d’un historique des clés ; une répartition versionnée par période serait une évolution à décider.
- « Calcul des pourcentages » est pour l’instant un emplacement à préciser. Ne pas inventer ses futurs calculs à partir de son titre.

### Budget Gimi 2027–2036

- Créer un espace Budget distinct du reporting financier, avec une sous-section Gimi 2027–2036 et 2027 comme priorité. Les hypothèses sont éditables, persistées par société et versionnées ; un accès à Gimi permet la lecture, seule l'Administration peut enregistrer.
- La situation intermédiaire au 31 octobre 2026 est une base de travail sélectionnable, pas un exercice clôturé. Best, Neutral et Worst case restent des hypothèses à valider avec Basile.
- Recrutements : nombre, fonction, département, commission paritaire, date d'entrée et salaire annuel 2027. Proposer comme repère la moyenne 2026 connue de la fonction, indexée vers 2027, sans l'imposer. Le salaire 2027 est proratisé à la date d'entrée ; les indexations suivantes s'appliquent à partir de 2028. CP 200 = 4,17 % en hypothèse initiale ; CP 149.01 reste vide jusqu'à validation. Une voiture de société éventuelle est une hypothèse séparée, avec budget de leasing annuel HTVA 2027 proratisé à la date d'entrée.
- Augmentations individuelles : saisir uniquement les personnes concernées. Le budget ajoute le surcoût issu du taux d'augmentation au salaire annuel 2026 indexé et proratisé à la date d'effet ; il ne recompte jamais le salaire de base déjà présent dans les charges de personnel. Une nouvelle voiture éventuelle suit la même convention de leasing annuel HTVA proratisé.
- Indexation salariale 2027 : utiliser uniquement le coût annuel salaire renseigné par employé dans `Comptabilité analytique > Répartition employés`, ventilé selon la commission paritaire enregistrée. Conserver les autres charges de personnel non indexables à leur niveau de base, puis ajouter l'indexation, les recrutements et les augmentations individuelles. Mois d'entrée et de sortie inclus en entier. Une CP, un coût annuel ou un taux manquant exclut la personne du calcul concerné et doit générer un avertissement visible ; ne jamais assimiler une donnée manquante à zéro.
- Présentation du résultat budgétaire Gimi : la marge brute correspond au chiffre d'affaires plus les marchandises/achats, hors sous-traitance. Présenter la sous-traitance sous la marge brute et isoler les comptes 61 de véhicules sur une ligne `Frais de voitures` sous les rémunérations, sans modifier l'EBITDA total.
- Nouveau bâtiment : le loyer actuel reste appliqué jusqu'en avril 2028, puis le loyer annuel de 340 000 € s'applique à partir de mai, avec indexation de 1,5 % à chaque anniversaire tant qu'une autre convention n'est pas validée.
- Bajoma refacture 20 804,03 € HTVA par mois, soit 25 172,87 € TVAC à 21 %. Le compte de résultat reprend le HTVA ; la date de début reste une hypothèse éditable initialisée au 1er janvier 2027.
- La grille de rémunération dirigeant est confidentielle et reste exclusivement côté API. Elle peut alimenter les agrégats budgétaires, mais ni ses paliers, ni son calcul, ni une ligne dédiée ne sont envoyés au navigateur. Le détail et les limites sont documentés dans `docs/gimi-budget-plan.md`.
- Budget Gimi : afficher les KPI provenant des rapports Odoo (P&L extrapolé, marge, BFR et CAPEX) sans convertir une source absente en zéro. Les cases de décision représentent une validation avec Basile, pas un réalisé comptable.
- Budget 2027 par compte : charger en lecture seule les comptes Odoo non archivés avec leur libellé français. La grille 70/71/60 et la grille 61/64/74 reprennent le réalisé 2025 et le 2026 extrapolé ; chaque compte doit rester « à définir » tant qu'aucune méthode n'a été choisie. Une hypothèse manquante ne vaut jamais zéro.
- La grille 70/71/60 présente les revenus avant les achats, classe les comptes par activité puis sous-catégorie et utilise une hypothèse de croissance, un montant fixé ou une non-reconduction. Le classement proposé reste modifiable compte par compte.
- La grille 61/64/74 regroupe les comptes par nature de coût ou de produit et permet un pourcentage de variation 2027 / indexation des coûts, un montant fixé ou une non-reconduction. Une hypothèse générale peut être définie par sous-catégorie ; il n'existe pas de colonne de croissance séparée.
- Les catégories issues des documents de travail servent uniquement de suggestion modifiable. Odoo reste la source de vérité pour l'existence, le statut actif et le libellé du compte. Les comptes dirigeants confidentiels restent exclus de la grille envoyée au navigateur.
- La trajectoire 2028–2036 doit partir du budget 2027 finalisé puis appliquer le scénario sélectionné ; elle ne doit pas extrapoler directement le réalisé 2026 en contournant la revue compte par compte de 2027.
- Saisonnalité 2027 : partir du profil mensuel complet 2025 du CA et de la marge brute, l'affiner avec les mois disponibles de 2026, normaliser et réconcilier exactement les douze mois avec le budget annuel. Si les deux séries Odoo ne sont pas disponibles, afficher l'indisponibilité.
- CAPEX 2027–2036 : utiliser les familles du reporting Investissements – CAPEX comme structure de saisie, mais ne jamais reconduire automatiquement le réalisé historique. Les futurs paiements, financements, cessions et amortissements restent des hypothèses distinctes.
- Dette et cash forecast : initialiser CBC à 330 000 € de capital par an jusqu'en 2029 et la référence MBP Group à 149 000 € jusqu'en 2031. Ne pas inventer la ventilation entre les deux crédits MBP : utiliser la référence agrégée jusqu'à saisie complète des deux échéanciers, sans cumuler les deux méthodes.
- Cash-flow libre : résultat net + amortissements + impact de la variation du BFR − CAPEX − remboursements de capital. Les intérêts déjà présents dans le résultat ne sont pas déduits une seconde fois. Une donnée manquante reste indisponible ; la trésorerie Odoo au dernier mois clôturé n'est qu'un repère tant que le solde au 1er janvier 2027 n'est pas confirmé.
- Contrôles du budget Gimi : séparer cohérence technique, validation métier et disponibilité des sources. Vérifier les formules du compte de résultat pour chaque année, la complétude du BFR, du CAPEX, de la dette, de la trésorerie d'ouverture et des indexations. Documenter source, période et transformation ; ne jamais qualifier une hypothèse de correcte sur la seule base d'une égalité arithmétique.

## 12. Facturation et import des rendez-vous

- Préserver le libellé Facturation et la présentation mensuelle demandée.
- Les imports de calendrier doivent être explicites, via une action utilisateur, pas une synchronisation permanente ajoutée sans demande.
- Dédupliquer les événements par identité stable de source ; préserver les heures corrigées, les saisies manuelles et leurs rattachements.
- Ne pas réimporter les JSON locaux en écrasant les données partagées. Produire un bilan des ajouts, mises à jour et corrections conservées.
- Prévoir un export exploitable dans Excel/Google Sheets sans transmettre le fichier à un service externe non autorisé.

## 13. Présentation et expérience utilisateur

- Interface française, professionnelle, cohérente avec le kit graphique Equinoxe validé du 18 septembre 2026. Demande finale du 9 octobre 2026 : base blanche avec des couleurs plus présentes dans les menus, onglets, en-têtes et totaux des tableaux. Identité Equinoxe vert profond `#163c34` et corail `#ed8b6b`, déclinaisons Gimi jaune, Lonneux vert/bois, Eurodrill bleu/vert inspirées de leurs sites. Détails dans [visual-identity.md](visual-identity.md). Préserver les couleurs sémantiques des écarts financiers. Reprendre le logo validé sans le redessiner.
- Police principale Manrope avec fallback ; composants partagés, focus visible, erreurs intégrées, chargement et sauvegarde explicites. Aucun `alert()` natif.
- Préserver les pages existantes plutôt que changer leur esthétique à chaque ajout. Refonte validée le 9 octobre 2026 : navigation en quatre rubriques déroulantes (Reporting financier, Applications Equinoxe avec Facturation, Dossiers analysés, Configuration), sous-menus placés directement sous leur rubrique, navigation mobile ouvrable et menus internes harmonisés.
- Rapports financiers : milliers d’euros sans symbole euro dans chaque cellule, sans décimales ; préciser l’unité. Les écritures comptables peuvent conserver leur précision en euros et centimes pour l’audit.
- Pourcentages visibles sans bouton d’activation, plus discrets que les montants. Indiquer le dénominateur : CA total ou CA du département, notamment pour le taux de marge.
- Colonnes annuelles de largeur égale, chiffres et années alignés à droite, en-têtes lisibles. Alignement cohérent entre tableaux comparables.
- Les tableaux restent à la largeur du contenu de page ; ne pas réintroduire la réduction générale de largeur rejetée. Sur petit écran, contenir le défilement horizontal au tableau.
- Différencier rubriques sources, formules, totaux et détails. En configuration, privilégier des lignes propres, une poignée de déplacement claire et un ordre modifiable.
- Un drilldown doit montrer des comptes réels, avec numéros complets, intitulés et contributions signées, pas uniquement une explication textuelle.
- Masquer les comptes dont toutes les périodes affichées sont réellement nulles ; ne pas masquer une donnée absente comme si elle valait zéro.
- Quand un lien vers une écriture Odoo est proposé, libellé « Odoo », aligné à droite, sans secret et pointant sur la bonne écriture.
- Éviter les accroches décoratives qui ont été rejetées ; privilégier l’information utile.
