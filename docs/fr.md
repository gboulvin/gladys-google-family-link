# Google Family Link

Verrouillez les appareils de vos enfants et suivez leur temps d'écran depuis Gladys, via Google Family Link.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Google Family Link** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Google n'a pas d'API publique pour Family Link : l'intégration utilise les mêmes points d'accès privés que la page web Family Link, avec les cookies d'une session Google. Ils ne sont pas documentés par Google et peuvent changer ; l'intégration fonctionne uniquement via le cloud.

1. Connectez-vous sur [families.google.com](https://families.google.com/families) avec le compte parent.
2. Ouvrez les outils de développement du navigateur (onglet Réseau), rechargez, choisissez une requête vers Google et copiez son en-tête de requête **Cookie**. Il doit contenir `SAPISID`.
3. Collez-le dans le champ **Cookies Google** de l'intégration et enregistrez. La valeur est stockée comme un secret et n'est jamais journalisée.
4. Facultatif : modifiez l'**intervalle de rafraîchissement** (de 60 s à 1 h, 5 minutes par défaut).

Les cookies expirent. Quand Google les refuse, le statut l'indique : collez-en de nouveaux.

## Utilisation

Lancez une recherche dans l'onglet **Découverte** : chaque appareil de chaque enfant supervisé est listé. Chaque appareil a :

- **Verrouillé** : l'interrupteur verrouille ou déverrouille l'appareil (son état suit Family Link) ;
- **Temps d'écran aujourd'hui** : minutes utilisées aujourd'hui (lecture seule).

## Scènes et tableaux de bord

- **Déclencheur « Verrouillage d'un appareil modifié »** : un appareil a été verrouillé ou déverrouillé, depuis Gladys ou Family Link. Filtres : appareil, nouvel état ; variables : `state`, `device_name`, `child_name`. La première lecture après un démarrage ne déclenche rien.
- **Actions « Verrouiller un appareil »**, **« Déverrouiller un appareil »** (sortie `done`) et **« Actualiser les appareils »** (sortie `devices`).
- **Widget « Appareils des enfants »** : état de verrouillage de chaque appareil, avec un bouton d'actualisation.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-google-family-link/issues).
