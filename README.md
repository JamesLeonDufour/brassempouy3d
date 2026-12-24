# Brassempouy en 3D

Une visite interactive de Brassempouy, dans les Landes. Survolez les 556 bâtiments de la maquette, ouvrez le cadastre et comparez les photographies d’archives aux vues actuelles. Le jeu **Le carnet de la Dame** propose sept activités du manoir de Bareit aux grottes du Pape.

[Visiter le village](https://jamesleondufour.github.io/brassempouy3d/) · [Voir le manoir AA 98](https://jamesleondufour.github.io/brassempouy3d/village/dist/#bareit) · [Jouer](https://jamesleondufour.github.io/brassempouy3d/village/dist/#jeu)

## La montée vers l’église

Ouvrir [le point bas de la rue du Musée](https://jamesleondufour.github.io/brassempouy3d/village/dist/#pente/132) et avancer sur le graphique jusqu’au clocher. La rue gagne 9,66 m en 188 m, soit 5,1 % en moyenne. [Les 30 m les plus raides](https://jamesleondufour.github.io/brassempouy3d/village/dist/#pente/191) atteignent 6,8 %. Le terrain 3D conserve les proportions du [modèle LiDAR HD de l’IGN](village/SOURCES.md#relief).

Le menu **Relief** propose sept promenades, soit 3,596 km au total. Essayer [la descente au nord vers Gaujacq](https://jamesleondufour.github.io/brassempouy3d/village/dist/#pente/duc/720), [le retour depuis le sud](https://jamesleondufour.github.io/brassempouy3d/village/dist/#pente/amou/860/retour) ou [la remontée du chemin de Labache](https://jamesleondufour.github.io/brassempouy3d/village/dist/#pente/labache/80/retour). Le bouton jaune lance la promenade. Faire glisser le paysage pour regarder autour de soi. **Afficher RGE ALTI** superpose le deuxième profil de l’IGN à celui du LiDAR.

Dans [le jeu](https://jamesleondufour.github.io/brassempouy3d/village/dist/#jeu), faire glisser la vue pour tourner autour du personnage. **R** revient derrière lui, **V** alterne entre rue, balade et survol. **F** masque les commandes et **L** change la lumière. La hauteur du sol et le dénivelé jusqu’à l’objectif s’affichent sous le carnet.

## Du nord au sud

La maquette détaillée et les 22 vues datées couvrent environ 2,2 km du nord au sud sur 920 m de large. Choisir **Nord**, **Bourg** ou **Sud** à gauche. Le secteur sélectionné reste le même quand on passe de la 3D aux images. Le bouton **−** du comparateur permet de voir les trois secteurs à la fois.

| Secteur | Maquette | Photos aériennes | Satellites SPOT |
| --- | --- | --- | --- |
| Nord | [3D](https://jamesleondufour.github.io/brassempouy3d/village/dist/#nord) | [1957 et 2024](https://jamesleondufour.github.io/brassempouy3d/village/dist/#evolution/1957/2024/nord) | [2014 et 2025](https://jamesleondufour.github.io/brassempouy3d/village/dist/#evolution/s2014/s2025/nord) |
| Bourg | [3D](https://jamesleondufour.github.io/brassempouy3d/) | [1957 et 2024](https://jamesleondufour.github.io/brassempouy3d/village/dist/#evolution/1957/2024) | [2014 et 2025](https://jamesleondufour.github.io/brassempouy3d/village/dist/#evolution/s2014/s2025) |
| Sud | [3D](https://jamesleondufour.github.io/brassempouy3d/village/dist/#sud) | [1957 et 2024](https://jamesleondufour.github.io/brassempouy3d/village/dist/#evolution/1957/2024/sud) | [2014 et 2025](https://jamesleondufour.github.io/brassempouy3d/village/dist/#evolution/s2014/s2025/sud) |

## Remonter le temps

Choisir [Évolution](https://jamesleondufour.github.io/brassempouy3d/village/dist/#evolution) pour parcourir les vols de 1957 à 2024 ou [les vues satellites SPOT](https://jamesleondufour.github.io/brassempouy3d/village/dist/#evolution/s2014/s2025) de 2014 à 2025. Déplacer la frise pour changer de date, puis le séparateur vertical pour comparer deux clichés. Le [manoir de Bareit](https://jamesleondufour.github.io/brassempouy3d/village/dist/#evolution/1957/2024/aa98) possède un cadrage dédié.

## Utilisation locale

```powershell
python -m http.server 8433 --bind 127.0.0.1 --directory village/dist
```

Ouvrir [la visite locale](http://127.0.0.1:8433/). Les fichiers sont prêts à servir, sans compilation. Utiliser un navigateur récent compatible avec WebGL et DecompressionStream.

## Documentation

Le [guide complet](village/README.md) détaille les commandes, les énigmes, les limites de la reconstitution, les tests et la production des données. Consulter aussi les [sources et crédits](village/SOURCES.md). La maquette est une interprétation indépendante du patrimoine de la commune.
