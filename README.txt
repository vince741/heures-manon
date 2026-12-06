AidePlanning 18

METTRE À JOUR EN GARDANT SES DONNÉES

1. Sur le téléphone et dans l’application actuellement utilisés, ouvrez
   Plus → Données et sauvegarde. Créez ou téléchargez la sauvegarde JSON,
   enregistrez-la dans un emplacement privé et vérifiez qu’elle s’y trouve.
2. Décompressez l’archive. Placez tous les fichiers dans le dossier publié
   du dépôt existant, au même emplacement que l’ancien index.html.
   Incluez data.js, workflows.js et fieldwork.js. Validez dans la branche
   déjà publiée.
3. Ouvrez l’application à son adresse habituelle avec Internet. Fermez-la
   complètement et rouvrez-la pour actualiser le cache hors ligne.
   Plus → À propos doit afficher AidePlanning 18.
4. Vérifiez quelques fiches, horaires et notes ainsi que le total d’un mois
   passé dans Heures. Sur le même appareil et dans la même installation,
   les données locales existantes sont reprises à l’ouverture.

Sur un autre téléphone, ou si le planning est vide, ouvrez Plus → Données
et sauvegarde → Importer une sauvegarde JSON. Vérifiez le contenu affiché
et choisissez Ajouter les données manquantes. Les fiches et visites locales
gardent leur version. Une visite déplacée garde son identifiant et une
ancienne sauvegarde ne la recrée pas à l’ancienne date. Les interventions
déjà mises à la corbeille restent dans la corbeille lors de la fusion.

Remplacer les données actuelles restaure le contenu du fichier choisi.
Cette option demande une confirmation et conserve une copie téléchargeable
de l’état précédent. Gardez votre ancien fichier JSON jusqu’à avoir vérifié
les données. Pour tester la restauration avec de vraies données, utilisez
une installation de test distincte de l’application du quotidien.

NOUVEAUTÉS DE LA V18

- En vue Jour, touchez un jour de la semaine pour afficher sa tournée. Le
  point indique la présence de visites prévues ou réalisées. Le bouton
  Intervention crée un créneau pour le jour sélectionné.
- Touchez le nom dans la tournée ou une visite dans la semaine pour ouvrir
  sa fiche. Les informations utiles déjà enregistrées sur le bénéficiaire
  y apparaissent avec la note de l’intervention. Modifier la visite ouvre
  le formulaire de saisie.
- Lors de la création ou de la modification, ouvrez Tâches du passage et
  saisissez une tâche par ligne. Cochez les tâches dans la fiche une fois
  le créneau commencé. Chaque coche est enregistrée sur cet appareil.
  Les nouvelles répétitions et duplications commencent avec des cases vides.
- En terminant une visite, vous pouvez écrire un bilan pour la prochaine
  fois. Il est aussi modifiable sur une visite réalisée. La fiche du prochain
  passage chez la même personne affiche le dernier bilan antérieur disponible.
  Les bilans et les tâches sont inclus dans la sauvegarde JSON.
- Dans Heures → Relevé mensuel, sélectionnez un bénéficiaire pour imprimer
  uniquement ses heures réalisées et ses kilomètres du mois. Masquer les
  noms s’applique aussi au titre du relevé individuel. Les consignes, tâches
  et bilans restent en dehors du relevé.

GESTION DES VISITES

- Le planning s’ouvre sur Aujourd’hui. La prochaine intervention ou celle
  en cours apparaît en tête. Le bouton Intervention ajoute une visite à
  la date à l’écran. Vous pouvez revenir à Aujourd’hui depuis les autres
  vues du planning.
- Sur une visite de la tournée, Appeler et Itinéraire apparaissent si les
  coordonnées figurent dans la fiche. Une fois son horaire commencé,
  Terminer ouvre une saisie courte pour confirmer le début, la fin, le trajet
  en minutes et les kilomètres. La visite alimente ensuite les heures réalisées.
- Planning → Semaine affiche les noms, les horaires, les couleurs et les
  statuts en entier sur téléphone. La vue Mois affiche jusqu’à trois noms
  dans chaque case. Touchez la date pour voir toutes ses visites.
- Ouvrez une intervention pour modifier sa date ou son statut. Dupliquer
  préremplit le formulaire avec la semaine suivante et le statut Prévue.
- Pour une nouvelle intervention, cochez Répéter toutes les semaines et
  choisissez la date de fin. Les occurrences suivantes sont prévues.
  Les créneaux identiques déjà enregistrés pour le bénéficiaire sont
  ignorés. Pour une série créée depuis la V17, ouvrez une occurrence à venir
  et choisissez Cette visite ou Cette visite et les suivantes. Le second
  choix peut modifier le bénéficiaire, les dates et les horaires de la
  série, tout en préservant les anciennes visites, les notes et les trajets
  saisis. Une occurrence déplacée seule devient indépendante. Les visites
  répétées dans une ancienne version se modifient une à une.
- Les alertes signalent les chevauchements entre interventions prévues ou
  réalisées, y compris lorsque la première se termine après minuit.
  Ouvrez le détail de la journée pour voir les visites concernées.
- Dans chaque intervention, Kilomètres parcourus est facultatif. Saisissez
  par exemple 12,5. Le champ reste vide sur les anciennes visites, les
  duplications et les occurrences suivantes d’une série. Une distance
  déjà renseignée est conservée lorsque la visite est déplacée.

HEURES RÉALISÉES ET RELEVÉ MENSUEL

- Chaque visite a un statut Prévue, Réalisée ou Annulée. Seules les visites
  réalisées alimentent les heures travaillées et les trajets réalisés.
- Quand vous créez une visite dont l’horaire de fin est passé, le formulaire
  propose Réalisée. Une visite à venir est proposée comme Prévue. Vous
  pouvez modifier le statut proposé avant d’enregistrer.
- Pour retrouver des heures déjà saisies, choisissez leur mois dans
  Heures. Ouvrez Visites passées à confirmer → Vérifier les visites.
  Cochez uniquement les visites effectuées, puis choisissez Marquer comme
  réalisées. Les horaires, trajets, kilomètres et notes sont conservés.
- À la mise à jour ou à l’import d’un ancien fichier, une visite dont
  l’heure de fin est passée est classée Réalisée par défaut. Les autres
  passent en Prévue. Vous pouvez corriger ces statuts visite par visite.
- Dans Heures, choisissez le mois puis ouvrez Relevé mensuel. Vous
  pouvez masquer les noms. Le relevé inclut les horaires, les totaux
  réalisés et les distances renseignées pour ces interventions. Un tiret
  indique qu’aucune distance n’a été saisie. Les notes, adresses et
  téléphones restent dans l’application.
  Choisissez Imprimer ou enregistrer en PDF, puis utilisez l’option PDF
  du menu d’impression de votre appareil.
- Le CSV contient les créneaux du mois, leur statut et les kilomètres
  saisis. Les colonnes Temps travaillé et Temps de trajet sont renseignées
  pour les visites réalisées. Pour transférer les fiches et l’historique
  complet, utilisez le JSON.

RÉCUPÉRATION ET SAUVEGARDE

- Une visite mise à la corbeille peut être rétablie immédiatement avec
  Annuler ou plus tard dans Plus → Données et sauvegarde → Corbeille des
  interventions. La corbeille est incluse dans le JSON.
- Archiver un bénéficiaire le retire des choix des nouvelles visites et
  conserve sa fiche et ses interventions. Pour le réactiver, ouvrez
  Bénéficiaires → Archivés → Modifier → Réactiver.
- Un point sur Plus signale le rappel après 30 jours sans export JSON connu.
  Plus tard décale le rappel de sept jours. Après l’export, gardez le
  fichier dans un emplacement privé accessible en cas de panne du téléphone.
