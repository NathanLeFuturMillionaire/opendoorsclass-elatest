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

Les candidatures, les mesures de clics et visiteurs, les demandes consenties, les prospects, les conversions, les commissions, les rapports et le portail appartiennent aux étapes suivantes du programme. La présence publique a été ajoutée dans la phase 2 décrite ci-dessous.

Le parcours complet création de fiche, envoi de logo, enregistrement, réouverture et archivage attend les renseignements du premier établissement réel. Il n’est pas présenté comme vérifié.

## Services externes

La première phase ne nécessite aucune nouvelle clé ni abonnement externe. Aucun e-mail ni message WhatsApp n’est envoyé.

## Phase 2 : présence publique

### Réalisé

- Annuaire `/partners` avec recherche par nom, formation, pays, ville, quartier, langue et catégorie ; filtres vérifié, en ligne et présentiel.
- Pagination serveur de vingt établissements, aucune liste complète des partenaires chargée en mémoire.
- Pages `/partners/$slug` avec présentation, catégories, logo, couverture, galerie jusqu’à douze images, formations, langues, services, horaires et coordonnées réellement renseignées.
- Liens validés vers site Internet, téléphone, WhatsApp, e-mail, réseaux sociaux et itinéraire lorsque des coordonnées existent.
- Section de partenaires sélectionnés sur l’accueil, défilement tactile et boutons de navigation ; section masquée si aucun partenaire éligible.
- Réglages administratifs de formation en ligne/présentiel et galerie, sans modifier les accès de l’atelier ou des tests.
- Recherche par proximité uniquement après l’action du visiteur et son autorisation de géolocalisation. Coordonnées utilisées pour cette recherche, sans collecte persistante.
- Distances calculées par Haversine depuis les coordonnées enregistrées des centres ; absence de coordonnées signifie absence de marqueur, jamais une position inventée.
- Carte Google Maps avec marqueurs liés aux résultats de la page courante, sélection de la fiche associée et onglets résultats/carte sur téléphone.
- Liens annuaire dans les menus ordinateur/téléphone, le pied de page et le plan du site.
- Titres et descriptions propres à chaque page, page inexistante non indexable.

### Accès public sécurisé

Les fonctions `pn_public_directory_v2` et `pn_public_categories` exposent exclusivement les partenaires actifs, visibles et non archivés, ainsi que les catégories actives. Les notes internes, les coordonnées des représentants, les modalités commerciales et les observations de vérification ne sont jamais incluses. Le filtre de mode de formation est vérifié dans la base, même pour un appel qui contourne l’interface.

Les fonctions serveur utilisent un client à clé publique pour ces lectures. Les droits privilégiés ne servent qu’à signer les médias des lignes déjà autorisées par la lecture publique, avec un contrôle de leur dossier partenaire. Aucun lien signé arbitraire ne peut être demandé. Les médias restent dans le stockage privé. Les liens d’images expirent après une heure ; les fonctions ne partagent pas de cache public de pages privées.

Migrations ajoutées : `0040_partner_public_directory.sql`, `0041_partner_public_directory_hardening.sql`.

### Vérifications et limites

La dernière exécution a validé 38 tests, dont quatorze tests des règles partenaires et de l’annuaire et le contrôle typographique. Les tests couvrent publication active/visible, cinq vérifications, chemins de médias propres au partenaire, taille maximale de galerie, permissions staff, géolocalisation, distance de 111,195 km pour un degré de longitude à l’équateur, pagination et liens sûrs. La compilation automatique finale est réussie.

Le navigateur a vérifié l’annuaire à 1109 et 390 pixels, les filtres, le refus de géolocalisation et le maintien de la recherche manuelle, les onglets carte/résultats, l’état vide réel et une fiche inexistante avec retour à l’annuaire. Aucune erreur JavaScript ni débordement horizontal constaté. Une session administrateur réelle a vérifié les nouveaux modes de formation ; aucun partenaire fictif créé. Les lectures anonymes par les fonctions publiques ont réussi, et la lecture directe des notes internes a été refusée.

Le propriétaire confirme qu’il ne dispose pas encore d’un premier partenaire : les fiches remplies, les photos, la galerie, le défilement et la publication depuis l’administration ne sont donc pas vérifiés de bout en bout avec des données réelles. Les appels Google Maps et leurs marqueurs ne sont pas testables dans le navigateur du sandbox ; vérifier leur affichage sur le domaine publié lorsqu’un centre réel avec coordonnées sera disponible.

### Cartographie et configuration

Google Maps Platform est connecté via Lovable. Le navigateur utilise `VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY` et `VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID`. Aucun secret serveur n’est envoyé au navigateur. La carte utilise uniquement les coordonnées fournies par l’administration, sans appels payants de géocodage, Places ou itinéraires depuis le serveur et sans abonnement supplémentaire introduit. L’usage de cartographie reste soumis aux conditions et éventuels coûts de Google Maps et de la connexion choisie. La liste demeure utilisable en cas d’erreur ou d’absence de coordonnées.

Le suivi des clics est volontairement réservé à la phase 3. Les liens fonctionnent mais aucun clic n’est présenté comme mesuré. Le formulaire de demande avec consentement est réservé à la phase 4 ; le lien e-mail envoie directement vers l’établissement, sans prétendre enregistrer un prospect.