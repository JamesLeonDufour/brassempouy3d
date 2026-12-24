# Brassempouy en 3D

Une visite interactive de Brassempouy, dans les Landes. Survolez les 556 bâtiments de la maquette, ouvrez le cadastre et comparez les photographies d’archives aux vues actuelles. Le jeu **Le carnet de la Dame** propose sept activités du manoir de Bareit aux grottes du Pape.

[Visiter le village](https://jamesleondufour.github.io/brassempouy3d/) · [Voir le manoir AA 98](https://jamesleondufour.github.io/brassempouy3d/village/dist/#bareit) · [Jouer](https://jamesleondufour.github.io/brassempouy3d/village/dist/#jeu)

## Utilisation locale

```powershell
python -m http.server 8433 --bind 127.0.0.1 --directory village/dist
```

Ouvrir [la visite locale](http://127.0.0.1:8433/). Les fichiers sont prêts à servir, sans compilation. Utiliser un navigateur récent compatible avec WebGL et DecompressionStream.

## Documentation

Le [guide complet](village/README.md) détaille les commandes, les énigmes, les limites de la reconstitution, les tests et la production des données. Consulter aussi les [sources et crédits](village/SOURCES.md). La maquette est une interprétation indépendante du patrimoine de la commune.
