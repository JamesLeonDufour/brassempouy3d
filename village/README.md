# Brassempouy en 3D

Visite web de Brassempouy, commune des Landes, code postal 40330, code INSEE 40054. Le projet associe une maquette WebGL de plein air, une frise d’images aériennes et satellites, un musée photographique, un parcours guidé, un jeu d’exploration et le plan cadastral communal. Toute l’interface est en français.

**Le site prêt à servir se trouve dans `dist/`.** Il fonctionne sans compilation, sans clé d’API, sans compte utilisateur et sans serveur de données. Le relief, les photos, les polices et les informations cadastrales sont livrés localement. Les liens documentaires ouvrent les sites d’origine.

## Lancer la visite

Dans le dossier contenant ce README, avec Python 3 installé, exécuter la commande suivante.

```powershell
python -m http.server 8433 --bind 127.0.0.1 --directory dist
```

Ouvrir [la visite locale](http://127.0.0.1:8433/) dans un navigateur récent. Utiliser Ctrl+C dans le terminal pour arrêter le serveur. Si le port est déjà pris, choisir un autre numéro dans la commande et dans l’adresse.

L’ouverture de `index.html` par double-clic ne permet généralement pas de charger les modules JavaScript et les données. Le navigateur doit prendre en charge les modules ES, Fetch et `DecompressionStream('gzip')`. WebGL est nécessaire à la vue en relief. À défaut, un plan interactif conserve les lieux, les archives et le cadastre.

## Parcourir le village

| Action | Commande |
| --- | --- |
| Déplacer le point de vue | Glisser avec le bouton gauche, un doigt ou les touches directionnelles |
| Tourner et incliner | Glisser avec le bouton droit, maintenir Maj en glissant, ou utiliser Maj et les touches directionnelles. Sur écran tactile, pivoter et glisser à deux doigts |
| Zoomer | Molette, pincement, touches + et − ou boutons de zoom |
| Changer de secteur | **Nord**, **Bourg** ou **Sud** à gauche de la maquette et du comparateur |
| S’orienter | Boussole pour le nord, cible ou touche Début pour le bourg |
| Explorer un lieu | Cliquer sur son repère. Une vignette déplace la caméra, une seconde sélection ouvre la fiche |
| Changer la lumière | Bouton soleil pour passer du jour au couchant puis à la nuit |
| Fermer une fiche ou une fenêtre | Croix ou touche Échap |

La **visite guidée** suit le bourg, le manoir de Bareit, l’église Saint-Saturnin, la mairie, le PréhistoSite, l’ArchéoParc et la grotte du Pape. Les six vignettes sont calculées à partir de la maquette. La visite avance au rythme du lecteur. Sur mobile, faire défiler la bande des vues horizontalement.

Le **musée** réunit onze notices. Les boutons et les touches gauche et droite changent de document. L’icône dans la photographie permet de l’agrandir. Sur la quatrième notice, déplacer la séparation pour comparer les prises de vue aériennes de 1957 et de 2024. « Explorer les dates » ouvre le comparateur complet. La galerie est une exposition documentaire virtuelle. L’intérieur des salles du musée n’est pas modélisé.

Dans **Cadastre**, choisir une couche puis cliquer sur un élément. Rechercher une parcelle avec `AA 78`, `AA0078` ou `40054000AA0078`. La fiche donne la contenance cadastrale de 5 261 m². Choisir « Voir dans le village » pour survoler le secteur. La couche Bâtiments indique si la hauteur est issue de l’IGN ou estimée. Le bouton « Toute la commune » étend le plan aux limites communales.

### Relief et promenades

Le bouton **Relief** ouvre le profil du secteur courant. Au nord, il démarre sur la route de Gaujacq, au sud sur la route d’Amou et dans le bourg sur la rue du Musée. Le menu en haut à gauche donne accès aux sept trajets. Leurs [longueurs et sources](SOURCES.md#autres-rues-et-chemins) sont documentées séparément.

- Le bouton jaune lance ou suspend la promenade. Appuyer sur la vitesse pour passer de 5 à 12 puis 1,5 m/s. La lecture se suspend quand on quitte la fenêtre. Elle s’arrête au bout du trajet.
- **Demi-tour** inverse la vue et le sens de déplacement, donc le signe de la pente. La distance et le graphique restent orientés depuis l’origine du trajet. **Afficher RGE ALTI** ajoute une courbe orange en pointillés sur le profil vert LiDAR HD. L’écart maximal indiqué est calculé sur les points communs aux deux séries.
- En 3D, faire glisser le paysage ou utiliser Maj et les flèches pour regarder autour de soi pendant la promenade. **Recentrer** réoriente la vue vers la rue. Le bouton près de la croix réduit le panneau pour dégager la vue.
- En pause, copier l’adresse du navigateur pour partager la position et le sens de marche. Les liens de la rue du Musée conservent la forme `#pente/191`. Ailleurs, le nom du trajet précède la distance. Par exemple, [`#pente/amou/860/retour`](https://jamesleondufour.github.io/brassempouy3d/village/dist/#pente/amou/860/retour) permet de remonter du sud vers le village.

#### Rue du Musée

Glisser sur la courbe, utiliser la molette ou, lorsque le curseur a le focus, les flèches du clavier. Cinq boutons permettent d’atteindre directement le départ, Bareit, le [point bas](https://jamesleondufour.github.io/brassempouy3d/village/dist/#pente/132), la [montée la plus marquée](https://jamesleondufour.github.io/brassempouy3d/village/dist/#pente/191) et la [place de l’église](https://jamesleondufour.github.io/brassempouy3d/village/dist/#pente/320). **En hauteur** passe de 1,72 m à 7 m au-dessus du sol. Le lien dans la barre d’adresse enregistre la distance parcourue depuis le départ. Échap ou la croix ramène à la vue précédente.

Sur ce tronçon de 320 m, on descend d’abord depuis le manoir. Du point bas à la place, on gagne 9,66 m en 188 m, soit 5,14 % de pente moyenne. L’écran indique l’altitude du sol et la pente locale sur 30 m. Seul le graphique amplifie les hauteurs. La caméra suit le terrain à échelle réelle. Sans WebGL, la position est indiquée sur le plan. Les [mesures et contrôles croisés](SOURCES.md#relief) précisent les limites du modèle.

### Évolution du village et de ses abords

Les boutons [Nord](https://jamesleondufour.github.io/brassempouy3d/village/dist/#nord), Bourg et [Sud](https://jamesleondufour.github.io/brassempouy3d/village/dist/#sud) déplacent la caméra 3D ou recentrent les deux photos sur le même secteur. Passer de **Village 3D** à **Évolution** reprend le secteur et les dernières dates choisies dans l’onglet. Revenir à la 3D par le bouton **Village 3D** pour retrouver le secteur de la comparaison.

[Comparer 1957 et 2024](https://jamesleondufour.github.io/brassempouy3d/village/dist/#evolution/1957/2024) · [Comparer les vues satellites de 2014 et 2025](https://jamesleondufour.github.io/brassempouy3d/village/dist/#evolution/s2014/s2025) · [Centrer sur le manoir](https://jamesleondufour.github.io/brassempouy3d/village/dist/#evolution/1957/2024/aa98)

1. Ouvrir **Évolution**. La poignée verticale sépare deux clichés. Faire glisser la poignée vers la droite dévoile la première vue. Au clavier, utiliser les flèches sur la poignée, Début ou Fin.
2. Choisir **Aérien** ou **Satellite**. La frise du bas, ses repères et les flèches gauche et droite changent la première date. La seconde reste fixe. Le bouton de lecture avance de cliché en cliché jusqu’au plus récent. La lecture peut être mise en pause.
3. Choisir chaque date dans son menu en haut de la carte. Les deux menus proposent les deux sources, ce qui permet aussi une comparaison mixte. Décocher **Comparer** pour afficher un seul cliché sur toute la largeur.
4. Utiliser les boutons de zoom, la molette ou le pincement. Glisser sur les images pour les déplacer ensemble ou utiliser les flèches haut et bas hors des curseurs. Appuyer plusieurs fois sur **−** pour voir les trois secteurs d’un seul tenant. Le bouton « AA 98 » cadre les bâtiments du manoir. La cible recentre le bourg. Échap revient à la visite.
5. Pour partager, copier l’adresse du navigateur. Les clés des satellites commencent par `s`. La comparaison accepte les suffixes `/aa98`, [`/nord`](https://jamesleondufour.github.io/brassempouy3d/village/dist/#evolution/1957/2024/nord) et [`/sud`](https://jamesleondufour.github.io/brassempouy3d/village/dist/#evolution/s2014/s2025/sud). Exemple de vue unique, [la photographie de 1974](https://jamesleondufour.github.io/brassempouy3d/village/dist/#evolution/1974/seul).

La frise propose dix photographies aériennes IGN (1957, 1974, 2002, 2007, 2009, 2012, 2015, 2018, 2021 et 2024) et douze couvertures satellites SPOT (chaque année de 2014 à 2025). Chaque cran correspond à une image disponible. Les écarts de temps sont irréguliers. Il n’y a ni interpolation des bâtiments ni reconstitution des années manquantes. La couche 1980–1995 ne couvre pas ce bourg. Le cadrage commun mesure environ 920 × 2 200 m. À chaque date, trois bandes jointives de 733 m de haut couvrent le nord, le bourg et le sud. Les variations de saison, d’ombre, de résolution et de calage des vols anciens doivent être prises en compte lors de la comparaison.

### Manoir de Bareit · AA 98

Le [raccourci du manoir](https://jamesleondufour.github.io/brassempouy3d/village/dist/#bareit) ouvre la vue aérienne. Cliquer sur le repère pour accéder aux vues côté rue, côté cour et sur le porche. « AA 98 » affiche les 3 667 m² de la parcelle 40054000AA0098. Le plan permet aussi de rechercher `AA98` puis de revenir à la vue 3D dédiée. La photo de rue est la onzième notice du musée.

### Partager un lieu, un document ou une parcelle

Le bouton « Copier le lien » figure dans chaque fiche et en tête du musée. Si le navigateur refuse l’accès au presse-papiers, une adresse sélectionnable le remplace. Dans le cadastre, copier l’adresse du navigateur après avoir sélectionné une parcelle. Un lien de lieu ouvre la vue prédéfinie. Le zoom et les déplacements libres restent propres au visiteur.

- Pour le manoir, ouvrir la [façade côté rue](https://jamesleondufour.github.io/brassempouy3d/village/dist/#bareit/rue), la [cour](https://jamesleondufour.github.io/brassempouy3d/village/dist/#bareit/cour), le [porche](https://jamesleondufour.github.io/brassempouy3d/village/dist/#bareit/porche), le [cliché des lucarnes](https://jamesleondufour.github.io/brassempouy3d/village/dist/#archives/11) ou la [parcelle AA 98](https://jamesleondufour.github.io/brassempouy3d/village/dist/#cadastre/AA98).
- Les autres lieux ont les raccourcis `#eglise`, `#mairie`, `#musee`, `#archeoparc` et `#grottes`. Le musée photographique utilise `#archives/1` à `#archives/11`. Les liens fonctionnent aussi quand on change d’adresse dans le même onglet.

### Le carnet de la Dame

Choisir **Jouer** ou ouvrir [le jeu](https://jamesleondufour.github.io/brassempouy3d/village/dist/#jeu). Une promenade fictive relie sept haltes. On observe les lucarnes à Bareit, on recompose la carte postale rue du Musée, on retrouve des paires à la mairie, on règle l’horloge de l’église, on complète une étiquette au musée, on vise une cible à l’ArchéoParc et on ouvre le carnet des fouilles près de la grotte. Les quatre chiffres gagnés s’affichent dans le carnet.

- Les flèches, ZQSD, WASD ou le joystick déplacent le personnage dans la direction de la vue. Maintenir Maj avec ZQSD ou WASD pour courir. Les points dorés indiquent le chemin. Le petit plan suit la caméra avec un repère nord. Cliquer dessus change son échelle.
- En 3D, glisser horizontalement pour tourner à 360° et verticalement pour incliner la vue. Au clavier, maintenir Maj avec les flèches. Zoomer par pincement, à la molette ou avec + et −. La caméra raccourcit sa distance à proximité des façades et tient compte du relief. Certains obstacles proches peuvent encore masquer les bords de la vue.
- **R** replace la caméra derrière le personnage. **V** alterne entre **Rue**, **Balade** et **Survol**. **L** passe du jour au couchant puis à la nuit. **F** arrête le mouvement, masque les commandes et les traces, et garde la rotation et le zoom. Appuyer à nouveau sur **F** ou Échap pour reprendre.
- L’indicateur sous le carnet affiche l’altitude du sol sous les pieds et la différence de hauteur entre le joueur et sa prochaine halte. Il disparaît en mode photo et sur les plus petits écrans en paysage. La foulée raccourcit dans les montées et les fortes descentes.
- « Suivre » ou E ramène sur le chemin puis conduit à l’activité. La caméra suit les virages. Une rotation manuelle permet de reprendre le contrôle de son orientation. « Arrêter » rend la main. À proximité, « Examiner » ou E ouvre l’énigme. C, Échap ou l’emblème ouvrent le carnet. La croix du jeu quitte la partie. Les énigmes incluent des indices et peuvent être retentées.
- La visée manuelle remplace le défi chronométré. Avec la réduction des animations, le déplacement assisté devient immédiat et la visée manuelle est sélectionnée.
- Le stockage local du navigateur conserve uniquement le nombre d’étapes terminées sous la clé `brassempouy-carnet-v1`. Une partie reprise repart du début du trajet en cours. Après la septième réussite, « Rejouer » remet le compteur à zéro. Sans stockage, la progression ne persiste pas après le rechargement.
- On peut quitter le parcours pour explorer les secteurs nord et sud à pied, puis rejoindre la prochaine halte avec « Suivre ». Les collisions concernent les emprises bâties et les limites du terrain de jeu. La liaison avec les grottes est virtuelle. En dehors de WebGL, le parcours et les énigmes fonctionnent sur le plan. Les itinéraires de jeu ne donnent aucun droit d’accès aux propriétés privées ni au site archéologique.

### Avions 3D

Le lien **Avions 3D** sous **Jouer** lance le [Spitfire](https://jamesleondufour.github.io/brassempouy3d/village/dist/#avion). Le [F-14 Tomcat](https://jamesleondufour.github.io/brassempouy3d/village/dist/#f14) et le [paramoteur](https://jamesleondufour.github.io/brassempouy3d/village/dist/#paramoteur) sont aussi accessibles directement. Ce jeu d’arcade nécessite WebGL. Les boutons du haut ou **V** permettent de choisir FPS, Personnage, Spitfire, F-14 Tomcat ou Paramoteur. Changer d’appareil conserve la position en vol. Les dégâts sont temporaires et disparaissent en quittant le jeu.

- Piloter avec le joystick ou les flèches. Maintenir **Maj** ou toucher le compteur pour accélérer. Les ailes du F-14 se replient à grande vitesse.
- En paramoteur, **E** ou **Planer** coupe le moteur. Utiliser **E**, **Relancer**, la commande de montée ou l’accélérateur pour le redémarrer. Le jeu maintient automatiquement une hauteur minimale au-dessus du village.
- **C** change de caméra entre poursuite, vue du pilote et plongée. Glisser pour regarder autour de soi. **H** masque ou réaffiche les commandes.
- **Espace** ou **TIR** pour tirer, **B** ou **Bombe** pour larguer, **R** ou **Retour** pour refaire une approche du village.

## Ce qui est mesuré et ce qui est interprété

- Les 556 empreintes du plan cadastral alimentent la maquette. Le clocher, la nef et le musée utilisent trois emprises spécifiques. Le manoir de Bareit, son porche et ses annexes font l’objet d’un modèle particulier sur quatre emprises. Pour le reste du bâti, les pans sont calculés hors ligne à partir du squelette droit des contours. Le rendu utilise les altitudes IGN du bas et du haut du toit lorsqu’elles sont cohérentes avec le relief. Les seuils des maisons et les soubassements suivent le terrain devant chaque façade. Les pentes des toits sont bornées et les cheminées, corniches, soubassements, menuiseries et plantations sont stylisés.
- Pour chaque empreinte, le script cherche le bâtiment IGN dont le recouvrement est maximal. Il retient sa hauteur si le recouvrement dépasse 35 % de la surface cadastrale et si l’attribut est renseigné. On obtient 436 correspondances avec hauteur et 120 estimations. Les estimations valent 3 m pour une construction légère ou de moins de 80 m² et 5,8 m pour les autres.
- Les hauteurs des monuments spéciaux sont adaptées à leur silhouette. Leurs volumes, les toits, les fenêtres, les cheminées, les couleurs des murs, le mobilier, l’entrée de la grotte, les animaux et les abris sont dessinés par le code. Leur apparence et leur position fine ne constituent pas un relevé architectural.
- Les zones boisées proviennent de la BD TOPO®. Au nord et au sud, la couleur et le contraste local de la photographie IGN de 2024 guident le placement des haies et des arbres dans les prés. Certaines ombres et cultures peuvent être confondues avec de la végétation. La position individuelle des arbres, les plantations décoratives, la couleur des parcelles et les largeurs de chaussée sont indicatives. Les façades et le relief sont plus détaillés sur l’axe nord-sud du village. Les maisons des communes voisines ne sont pas incluses.
- L’échelle représente le voisinage du centre de la vue. La perspective fait varier l’échelle dans la maquette. Le cadastre est un plan indicatif, sans valeur de bornage, sans données de propriétaires ni itinéraire de randonnée. Pour une visite sur place, consulter le [PréhistoSite](https://www.prehistoire-brassempouy.fr/).

## Données géographiques

Le [cadastre Etalab](https://cadastre.data.gouv.fr/datasets/cadastre-etalab) est issu du plan cadastral informatisé de la DGFiP. Les huit couches GeoJSON consolidées du [millésime du 1er septembre 2026 pour la commune 40054](https://cadastre.data.gouv.fr/data/etalab-cadastre/2026-09-01/geojson/communes/40/40054/) sont reprises intégralement en nombre d’entités. Le fichier du site contient les attributs des sources et des géométries reprojetées et arrondies. Les exports techniques bruts et les matrices nominatives ne sont pas inclus.

| Couche | Entités | Usage |
| --- | ---: | --- |
| Bâtiments | 556 | Volumes et plan au sol |
| Parcelles | 954 | Recherche, surfaces et contours |
| Sections | 13 | Découpage cadastral |
| Feuilles | 13 | Numéros de feuilles et échelles |
| Lieux-dits | 33 | Noms et emprises |
| Subdivisions fiscales | 314 | Sous-ensembles de parcelles |
| Commune | 1 | Périmètre administratif du cadastre |
| Préfixes de section | 1 | Préfixe de la commune |

**IGN, Géoplateforme.** Les couches WFS `BDTOPO_V3:batiment` et `BDTOPO_V3:zone_de_vegetation` fournissent les hauteurs et les zones de végétation. Le service [WMS raster](https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetCapabilities) fournit le MNT LiDAR HD et le RGE ALTI® en BIL flottant, les orthophotographies `ORTHOIMAGERY.ORTHOPHOTOS` et `ORTHOIMAGERY.ORTHOPHOTOS.1950-1965`. Les vues du musée couvrent les mêmes 2,2 km que les [66 extraits datés et les trois détails du bourg](SOURCES.md). Consultation des services le 24 décembre 2026. Attribution DGFiP, Etalab et IGN sous [Licence Ouverte 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/).

**© [contributeurs d’OpenStreetMap](https://www.openstreetmap.org/copyright).** Extrait du 24 décembre 2026, routes, chemins, plans d’eau et stationnements via [l’API cartographique](https://api.openstreetmap.org/api/0.6/map?bbox=-0.749,43.602,-0.657,43.669). Les positions de repères ont aussi été recoupées sur OSM. La base dérivée `dist/data/osm.bin` est distribuée séparément sous [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Les tracés sont simplifiés. Le script de conversion est fourni.

## Architecture et performances

| Fichier | Responsabilité |
| --- | --- |
| `dist/index.html`, `style.css`, `embleme.svg` | Structure, commandes, apparence et adaptation aux écrans |
| `dist/app.js` | Caméra, gestes, navigation, fiches, galerie et chargement |
| `dist/contenu.js` | Lieux, prises de vue, collection, crédits et pictogrammes |
| `dist/terrain.js` | Lecture des données, interpolation du relief, textures et implantation des arbres |
| `dist/maquette.js` | Maillage des volumes, des édifices particuliers et du paysage |
| `dist/bareit.js` | Manoir, pavillon à passage voûté, jardin et dépendances |
| `dist/jeu.js`, `jeu.css`, `camera-jeu.js` | Déplacements, caméra orbitale, carnet et sauvegarde |
| `dist/pente.js`, `pente.css`, `data/pente.json`, `data/traces.bin` | Profils, vues à hauteur de marche et comparaison IGN |
| `scripts/voies.py` | Axes des six autres promenades et bandes de terrain à pas de 1 m |
| `scripts/profil.py` | Échantillonnage et comparaison des altitudes |
| `dist/parcours.js`, `enigmes.js` | Personnage 3D, tracés, collisions et activités |
| `scripts/toitures.py` | Squelettes droits, triangulation contrainte et contrôle des surfaces |
| `scripts/test-jeu.mjs` | Partie complète sur DOM simulé |
| `scripts/test-liens.mjs` | Liens directs et changements de vue sans rechargement sur DOM simulé |
| `dist/rendu.js` | Projection, shaders WebGL, ambiances lumineuses, ombres et filtrage du terrain, des maisons et des bois hors champ |
| `dist/evolution.js`, `evolution.css` | Frise, curseur de comparaison, lecture, zoom synchronisé et liens datés |
| `scripts/epoques.py` | Vérification des dates de vol, téléchargement des 66 images de 22 millésimes et des trois extraits plus détaillés |
| `dist/plan.js` | Cadastre Canvas 2D, recherche et sélection |
| `scripts/donnees.py` | Acquisition et conversion géographique |
| `scripts/archives.py` | Téléchargement des vues existantes et de leurs miniatures |
| `scripts/verifier.mjs` | Tests reproductibles sur le site livré |

Le premier chargement représente environ **515 ko** en additionnant les tailles des fichiers nécessaires avant compression HTTP. Le mode jeu ajoute environ 48 ko de code et de styles à la demande. Les sept profils et leurs commandes ajoutent environ 36 ko à l’ouverture de Relief. Le jeu cadastral détaillé, environ 203 ko, est demandé à l’ouverture du plan. Le comparateur charge son code (15 ko) à l’ouverture. Il ne demande que les bandes visibles des dates sélectionnées et anticipe la date suivante en lecture automatique. Chaque bande en noir et blanc pèse environ 2 à 2,37 Mo. Chaque bande satellite pèse moins de 80 ko. Au dézoom maximal, une comparaison charge les trois bandes de chacune des deux dates. Au zoom, un extrait du centre plus détaillé peut être chargé pour 2018, 2021 et 2024. La galerie utilise des miniatures et appelle les vues détaillées à la demande. La totalité de `dist/` pèse environ 29,62 Mo, photos et licences comprises. Ces valeurs mesurent les fichiers, pas la mémoire vidéo ou le temps de rendu sur un appareil donné.

Le rendu ne dépend d’aucune bibliothèque 3D externe. Les surfaces sont construites au lancement. Les sommets utilisent 16 octets par position et couleur. Deux cartes d’ombres sont calculées au démarrage, l’une pour le bourg et l’autre pour l’ensemble de l’axe nord-sud. Pour réduire le travail de la carte graphique, le moteur écarte les portions de terrain et les constructions hors du champ de la caméra. Les arbres sont regroupés par secteurs de 300 m. Le rendu se fait pendant les transitions et en réponse aux interactions, avec une limite de 2,95 millions de pixels. La préférence système de réduction des animations supprime les vols de caméra.

Le repère métrique local a pour origine 43,6344° N et 0,6947° O. Les abscisses croissent vers l’est, les ordonnées géographiques locales Z vers le sud. La conversion locale utilise 80 700 m par degré de longitude et 111 111 m par degré de latitude. L’axe Y vertical est exprimé par rapport à 124 m. Les quatre grilles de terrain se raccordent par interpolation.

| Grille | Source | Taille | Pas horizontal | Unité de stockage des hauteurs |
| --- | --- | --- | --- | --- |
| `street` · rue du Musée | LiDAR HD | 97 × 337 | 1 m | 2 cm |
| `near` · bourg | LiDAR HD lissé | 181 × 181 | 4 m | 10 cm |
| `axis` · axe nord-sud | LiDAR HD lissé | 161 × 371 | 6 m | 20 cm |
| `far` · alentours | RGE ALTI® lissé | 241 × 241 | 30 m | 20 cm |

Ces unités décrivent le codage des mesures. Chaque ligne commence par une altitude suivie de différences successives. Les changements de résolution sont progressifs. Ces choix conviennent à la visualisation communale.

Les six autres itinéraires et les chemins de l’ArchéoParc utilisent des bandes à pas de 1 m. Dans `strips`, chaque série contient Z, X de départ en mètres puis une altitude et des différences en unités de 2 cm. Les cellules qui les touchent sont subdivisées. Les cellules voisines reprennent les mêmes sommets aux raccords. Le reste du territoire conserve ses grilles plus espacées.

Les fichiers `.bin` contiennent du JSON UTF-8 compressé en gzip. Les contours cadastraux et OSM alternent X et Z en décimètres. Les champs et bois de la maquette utilisent le mètre. Chaque ligne du fichier distinct `pente.json` contient X, Z et les deux altitudes absolues LiDAR HD et RGE ALTI®, en centimètres. Les six séries de `traces.bin` suivent le même format avec une quatrième valeur RGE ALTI® présente un point sur dix. Une entrée de `buildings` contient l’index de l’empreinte, la hauteur en décimètres, l’orientation en milliradians, le contour, un indicateur de provenance IGN, la toiture, les deux altitudes de toit en décimètres relatifs et la catégorie d’usage (0 par défaut, 1 agricole ou industriel, 2 construction légère). Une toiture contient les triplets X, Z et distance au contour en centimètres des nœuds intérieurs, les indices des triangles et les paires d’indices des arêtes. Les sommets de bord précèdent les nœuds intérieurs. Le calcul de secours triangule à plat si le squelette reste invalide après une seconde tentative. Aucune des 556 empreintes de cette version n’a nécessité ce repli.

## Reproduire et actualiser les données

La génération des données est facultative. Les ressources déjà produites sont livrées. Pour les régénérer, se placer dans ce dossier avec Python 3.11 ou supérieur et un accès réseau. Procédure PowerShell testable sous Windows.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe scripts/donnees.py
.\.venv\Scripts\python.exe scripts/profil.py
.\.venv\Scripts\python.exe scripts/archives.py
.\.venv\Scripts\python.exe scripts/epoques.py
```

Le script `profil.py` reconstitue les tracés OSM et interroge le LiDAR IGN tous les 2 m. Le RGE ALTI® est demandé tous les 2 m rue du Musée et tous les 20 m ailleurs. L’option `--comparer` ajoute les contrôles Open Topo Data et Open-Meteo tous les 20 m sur la rue du Musée. Les réponses intermédiaires sont mises en cache dans `.cache/`, hors publication. Pour interroger à nouveau les services, renommer ce répertoire avant de relancer. Le script des archives conserve les photos déjà présentes. Celui des époques vérifie les graphes de mosaïquage et conserve les extractions existantes dans `dist/data/epoques/`. Pour actualiser une date, sauvegarder et déplacer ses trois bandes et son éventuel extrait détaillé avant de relancer le script. Pour remplacer un cliché du musée, sauvegarder et déplacer le fichier et sa miniature. Les services IGN et OSM évoluent, de sorte qu’un nouveau téléchargement peut changer les résultats.

Pour un nouveau millésime cadastral, actualiser la constante `CAD`, renouveler le cache et contrôler sur le plan les indices 44 à 47, 136, 137 et 145 avant d’adapter les exceptions de `maquette.js` et `plan.js`. Les numéros d’ordre des bâtiments sont propres à cette extraction. Reporter les nouveaux comptes, les dates et les sources dans les tests, les crédits et cette documentation.

## Vérification et mise en ligne

Avec Node.js 22 récent ou 24, sans installation npm, lancer les vérifications depuis ce dossier.

```powershell
node scripts/verifier.mjs
node scripts/test-destruction.mjs
Get-ChildItem dist/*.js | ForEach-Object { node --check $_.FullName }
```

Le test vérifie les huit effectifs, l’unicité des références parcellaires, AA 78 et AA 98, les maillages de toit, les trajets du jeu, les 436 hauteurs, les quatre grilles de relief, les raccords des 435 876 triangles du sol, les 1 805 points des sept profils, 560 positions de caméra en jeu, les 66 bandes et les trois zooms, les coordonnées du maillage, la projection de la flèche sur trois formats, les photos et le budget de chargement initial. Il ne remplace pas un essai graphique.

Pour la recette manuelle, passer du nord au sud dans les deux séries, dézoomer jusqu’à voir les trois secteurs et vérifier les raccords en glissant. Vérifier le bourg, la rotation, les six vues, les sept étapes guidées, les trois ambiances, la galerie et le curseur avant/après. Essayer une recherche correcte puis une référence absente. Sélectionner une parcelle au clic, revenir en 3D, redimensionner la fenêtre et essayer une largeur de 390 pixels.

Pour simuler une partie complète, installer la dépendance de test jsdom en dehors du site puis lancer le scénario. La bibliothèque n’est jamais chargée par la visite.

```powershell
npm.cmd install --prefix "$env:TEMP\brassempouy-verif-jeu" --ignore-scripts --no-audit --no-fund jsdom@26
$env:NODE_PATH="$env:TEMP\brassempouy-verif-jeu\node_modules"
node scripts/test-jeu.mjs
node scripts/test-liens.mjs
```

[GitHub Pages](https://jamesleondufour.github.io/brassempouy3d/) publie la racine de la branche `main`. Le point d’entrée redirige vers `village/dist/` en conservant les raccourcis `#nord`, `#sud`, `#bareit`, `#evolution`, `#pente/191` et `#jeu`. Contrôler le déploiement après chaque envoi.

Pour un autre hébergement, déposer **le contenu de `dist/`** à la racine d’un serveur statique en conservant ses sous-dossiers. Servir les modules en JavaScript et les `.bin` en binaire sans déclarer leur compression interne comme `Content-Encoding: gzip`. Le code décompresse lui-même cette couche. Le fichier `.openai/hosting.json` identifie le déploiement privé Sites. Ne pas exposer `.cache/` ou le dossier de travail complet.

## Histoire, images et licences

Les sources éditoriales et les crédits individuels figurent dans [SOURCES.md](SOURCES.md) et dans la rubrique d’information du site. Les deux exemples de navigation fournis, [Living BLC](https://livingblc.be/) et [LivEye](https://liveye.azarox.fi/), ont servi de références pour le survol et les changements de point de vue. Les fichiers de la maquette sont propres à Brassempouy.
