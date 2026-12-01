# Présentation Board GIMI

Écran de reporting intitulé « Évolution du chiffre d’affaires et des coûts de personnel », sans sauvegarde ou modification des écritures Odoo ni des affectations partagées. Un slide de synthèse est un instantané distinct de cette page dynamique. Publication explicitement validée par l'utilisateur le 1 décembre 2026.

## Sources et période

Écritures validées Odoo et configuration analytique GIMI actuelle. Toutes les années depuis 2024, années closes complètes. Année du dernier mois clôturé : janvier à ce mois, puis multiplication unique par 12 / numéro du mois. Pas de correction saisonnière ni de provision de paie inventée. Le contrôle compare les mois et les totaux de chaque compte avant extrapolation.

CA : propriétaire configuré du compte 700000 (actuellement 70 et 71). Personnel : propriétaire configuré du compte 620200 (actuellement classe 62), incluant les charges sociales et autres coûts de personnel. Présentation des charges nettes en coûts positifs, reprises négatives conservées. CA département / CA global de la même année. Personnel département / CA du département. Dénominateur nul ou négatif : ratio indisponible. Les non-répartis sont conservés et rapprochés aux totaux société.

## Direct et indirect

Convention demandée : opérationnels directs ; support et direction indirects. Les fonctions de support (administration, comptabilité, RH, direction, support, office) restent indirectes, même avec une clé départementale. Les autres personnes avec une clé spécifique à 100 % à un seul département sont directes. Les personnes sans clé ou à clé transverse sont indirectes, selon la précision donnée par l'utilisateur. Ce classement technique est explicité et doit pouvoir être revu si une fonction ou une clé ne traduit pas son rôle réel.

Les coûts RH connus et les dates de présence sont calculés mois par mois ; le ratio direct/indirect mensuel est appliqué aux charges 62 comptables de ce mois, puis annualisé si nécessaire. Il s'agit d'une estimation de ventilation : les coûts RH actuels ne sont pas un historique salarial 2024–2025. Les coûts ou dates manquants sont signalés ; sans base positive, le coût reste non ventilé. Aucun détail nominatif ni coût individuel n'est envoyé par cette route.

## Voitures

Complément de gestion aux charges 62, limité aux comptes 61 explicitement retenus : 610022 à 610033, 611210, 612140, 612180, 612182, 613125. Locations nominatives et communes de voitures, entretien voiture, carburant commun affecté à la clé Voiture, carburant voiture, recharge électrique et assurances voiture. Les affectations enregistrées sont appliquées mensuellement, les non-répartis conservés. Ne pas ajouter les coûts théoriques voiture RH : ils servent seulement aux clés de ventilation.

Utilitaires (notamment 610035, 611200, 612181), motos, autres frais non identifiés comme voiture du personnel, carburants 60, taxes 64, intérêts 65, amortissements 63 et retenues 74 exclus de ce complément. Le détail des comptes est affiché. Les ATN déjà en 62 ne sont pas déduits : cette vue additionne des rubriques comptables, sans prétendre fournir un coût économique net des ATN et retenues.

## Présence des OD de salaires

Lecture par le connecteur Odoo existant en lecture seule. Recherche des pièces validées communes aux comptes 620200 et 620300 avec lignes débitrices, mois par mois et liens vers les pièces. « Écritures repérées » ne certifie pas l'exhaustivité de la paie, des cotisations, provisions ou corrections. Une absence est signalée et nécessite une vérification comptable. Octobre 2026 est aussi contrôlé lorsque septembre est encore le mois clôturé : il est clairement hors de la base utilisée, sans rattachement fictif.

## Navigation et accès

Entrée dérivée « Présentation Board », GIMI uniquement, sans écriture de configuration. GET `/v1/companies/:id/board-presentation`, session et accès société contrôlés. Aucune mise en production avant demande explicite.
