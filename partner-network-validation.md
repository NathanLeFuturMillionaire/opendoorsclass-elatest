# OpenDoorsClass Partner Network : première phase

## Livré

- Rubrique Partner Network dans l’administration existante, accessible aux propriétaires et administrateurs.
- Tableau de bord avec six décomptes réels : total, actifs, à examiner, vérifiés, suspendus et archivés.
- Recherche par nom, filtres par statut et catégorie, archives et pagination de vingt fiches.
- Formulaire : identité, logo, couverture, présentation, catégories multiples, coordonnées, localisation réelle, réseaux sociaux, formations, services, horaires et représentant.
- Formules de partenariat, notes privées, modalités complémentaires, ordre et autorisations de présentation.
- Vérification explicite des cinq contrôles, confirmation manuelle du badge, responsable et date enregistrés.
- Retrait du badge après modification d’informations vérifiées.
- Archivage et restauration sans suppression des fiches.
- Aperçu interne, sans publication automatique ni fausse page publique.
- Journal des changements avec anciennes et nouvelles valeurs, dates et responsable.
- Affectations futures préparées, sans portail, sans nouveaux rôles et sans comptes automatiques.

## Architecture et accès

Les fonctions serveur revalident les rôles existants. Les politiques de données appliquent les mêmes restrictions. Aucune lecture publique des tables privées n’est autorisée. Les journaux ne sont pas modifiables par les comptes de l’application. Les modifications de fiches et catégories sont journalisées dans la transaction même.

Le formulaire utilise `pn_save_partner` pour enregistrer la fiche et ses catégories atomiquement. Une version protège contre l’écrasement des changements d’un autre administrateur. Le stockage `partner-media` est privé, limité à 5 Mo par fichier JPG, PNG ou WebP ; les aperçus utilisent des liens temporaires.

Migrations appliquées : `0038_partner_network_foundations.sql` et `0039_partner_network_explicit_grants.sql`. La deuxième retire explicitement les privilèges hérités constatés lors du contrôle de la première.

## Vérifications effectuées

- 48 tests automatisés réussis, dont sept tests du réseau et le contrôle des caractères typographiques interdits.
- Compilation automatique finale réussie.
- Connexion réelle à l’administration : page, indicateurs et catégories accessibles.
- Enregistrement de la catégorie réelle Anglais, sans modifier sa valeur, puis rechargement : valeur conservée et événement de modification présent dans le journal.
- Formulaire : présentation publique indisponible en brouillon, mise en avant indisponible sans autorisation publique, badge indisponible avant les cinq vérifications.
- Aucun partenaire, prospect, événement commercial ou paiement fictif créé.
- Écrans ordinateur et téléphone : absence de débordement horizontal et d’erreur JavaScript.
- Accès sans connexion redirigé vers la connexion ; tentative directe de lecture publique des partenaires refusée.
- Contrôle des privilèges : aucun accès anonyme aux cinq tables, pas de suppression de fiches, catégories, affectations utilisateurs ou journaux.
- Régressions : notation des tests de niveau, compréhension, abonnement et classement de l’atelier vérifiés par leurs tests existants.

## Non encore livré

L’annuaire public, les profils publics, les logos sur l’accueil, la carte, les candidatures, les mesures de clics et visiteurs, les demandes consenties, les prospects, les conversions, les commissions, les rapports et le portail appartiennent aux étapes suivantes du programme. Les paramètres de présentation sont enregistrés mais aucune diffusion publique n’existe encore.

Le parcours complet création de fiche, envoi de logo, enregistrement, réouverture et archivage attend les renseignements du premier établissement réel. Il n’est pas présenté comme vérifié.

## Services externes

Cette phase ne nécessite aucune nouvelle clé ni abonnement externe. Aucun e-mail ni message WhatsApp n’est envoyé. Le fournisseur de carte sera configuré dans la phase publique, avec ses coûts et ses limites annoncés avant intégration.