const icons={
 game:'M8 6h8c3 0 4 3 5 7l1 5c0 3-3 3-5 1l-2-3H9l-2 3c-2 2-5 2-5-1l1-5c1-4 2-7 5-7ZM6 11h4m-2-2v4m7-1h.1m2-2h.1',
 manor:'M2 21h20M4 20V9l3-4 3 4v11m0-10h10v10M4 9h6m-3 3v2m6-1v1m4-1v1m-3 6v-3h2v3M10 10l2-4h6l2 4',
 history:'M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v5l4 2',
 cube:'M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
 map:'M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3ZM9 2v17M15 5v17',
 museum:'M2 9h20L12 3ZM5 12v6M10 12v6M14 12v6M19 12v6M2 21h20',
 church:'M12 2v5M10 4h4M7 21V10l5-4 5 4v11M7 13l-5 3v5h20v-5l-5-3M11 21v-4a1 1 0 0 1 2 0v4M12 11v1',
 tree:'M8 3 3 11h2l-4 6h14l-4-6h2ZM8 17v4M17 17a5 5 0 0 0 5-5c0-3-3-9-5-9-1 0-2 2-3 4M17 17v4',
 flag:'M5 22V3m0 1c6-5 8 4 15 0v10c-7 4-9-5-15 0',
 cave:'M2 20 5 9l6-5 7 3 4 13ZM7 20l2-7 3-2 3 3 2 6',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM11 11h1v5h1M12 7v.3',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 expand:'M3 9V3h6M15 3h6v6M3 15v6h6M15 21h6v-6',
 shrink:'M9 3v6H3M21 9h-6V3M3 15h6v6M15 21v-6h6',
 sun:'M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 1v2M12 21v2M1 12h2M21 12h2M4.2 4.2l1.5 1.5M18.3 18.3l1.5 1.5M4.2 19.8l1.5-1.5M18.3 5.7l1.5-1.5',
 sunset:'M2 17h20M6 21h12M6 14a6 6 0 1 1 12 0M12 2v2M4 5l2 2M18 7l2-2',
 moon:'M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z',
 locate:'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM12 2v3M2 12h3M12 19v3M19 12h3M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
 close:'M6 6l12 12M6 18 18 6',
 play:'M7 4 20 12 7 20Z',pause:'M8 5v14M16 5v14',
 gallery:'M2 5h20v15H2zM2 17l5-5 4 4 5-6 6 7M7 9h.1',
 pin:'M19 10c0 6-7 12-7 12s-7-6-7-12a7 7 0 1 1 14 0ZM14 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
 check:'M5 12l5 5L20 7'
}
export const icon=name=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="${name==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`
export const places=[
 {title:'Le bourg',icon:'pin',view:[-4,27,.95,.58,232],image:1,
  label:'Chalosse · Landes',text:'Sur la crête, les maisons se serrent de part et d’autre de la rue du Musée. Suivez la ligne des toits vers le nord. Elle conduit au clocher qui domine la vallée des Luys.'},
 {title:'L’église',name:'Église Saint-Saturnin',icon:'church',view:[-14,-3,-.68,.52,116,14],anchor:[-18.5,-1,34],image:6,
  label:'Patrimoine · XIIᵉ siècle',text:'Regardez sous la tour. Son porche s’ouvre sur la place. Aussi appelée Saint-Sernin, cette église classée monument historique conserve une partie romane qui remonte au XIIᵉ siècle.'},
 {title:'Le musée',name:'PréhistoSite',icon:'museum',view:[30,55,1.05,.48,78],anchor:[32,56,10],image:0,
  label:'Musée · Maison de la Dame',text:'Pierre et Éric Raffy ont imaginé une pyramide inachevée à flanc de colline. Le musée réunit des objets issus des fouilles et des moulages, dont celui de la Dame à la capuche. L’original est conservé à Saint-Germain-en-Laye.'},
 {title:'L’ArchéoParc',name:'ArchéoParc',icon:'tree',view:[116,25,2.4,.58,152],anchor:[61,14,4],image:5,
  label:'PréhistoSite · Plein air',text:'En contrebas du musée, des habitats reconstitués et des animaux grandeur nature évoquent les paysages du Paléolithique. Des médiateurs y montrent comment tailler le silex ou produire une braise par percussion.'},
 {title:'Les grottes',name:'Grotte du Pape',icon:'cave',view:[-1932,550,-.31,.40,76],anchor:[-1932,550,10],image:0,
  label:'Site archéologique · 1894',text:'Dans cette grotte, Édouard Piette et Joseph de Laporterie ont découvert la Dame à la capuche en 1894. Le sentier depuis le musée mesure 3,5 km à l’aller. La visite du site protégé se fait avec un guide du PréhistoSite.'},
 {title:'La mairie',name:'Mairie',icon:'flag',view:[-43,40,2.62,.65,92],anchor:[-41,41,9],image:7,
  label:'Vie du village',text:'La mairie occupe l’ancien château du comte de Poudenx. Depuis la cour, passez sous le porche en pierre pour retrouver le parvis de la Maison de la Dame.'},
 {title:'Le manoir',name:'Manoir de Bareit',icon:'manor',view:[35,294,-2.28,.61,91,3],anchor:[25.7,279.4,9.3],image:10,
  label:'Rue du Musée · AA 98',text:'Sur l’angle de la rue, une tourelle relie la façade aux volets rouges et l’aile à trois lucarnes. La partie la plus ancienne du manoir remonte à 1750. Passez côté cour pour repérer le porche surmonté d’une chambre. La propriété est privée.'}
]
export const tour=[0,6,1,5,2,3,4]
export const visit='https://www.prehistoire-brassempouy.fr/decouvrir-le-prehistosite/'
export const sources=[
 [visit+'le-musee','PréhistoSite de Brassempouy'],[visit+'l-archeoparc','ArchéoParc'],[visit+'le-site-archeologique-des-grottes-du-pape','Grottes du Pape'],
 ['https://musee-archeologienationale.fr/collection/objet/la-dame-la-capuche','Musée d’Archéologie nationale'],
 ['https://www.cc-luys.fr/la-communaute-de-communes/les-16-communes/brassempouy','Coteaux et Vallées des Luys'],
 ['https://services.darkou.fr/amopa40/bal/bal-38.pdf#page=8','AMOPA Landes'],
 ['https://cadastre.data.gouv.fr/datasets/cadastre-etalab','DGFiP et Etalab, cadastre de septembre 2026'],
 ['https://geoservices.ign.fr/','IGN, BD TOPO®, RGE ALTI® et vues aériennes'],
 ['https://www.data.gouv.fr/datasets/mnt-lidar-hd','IGN, terrain LiDAR HD et profil de la rue du Musée'],
 ['https://www.openstreetmap.org/copyright','© les contributeurs d’OpenStreetMap, ODbL'],
 ['https://www.etalab.gouv.fr/licence-ouverte-open-licence/','Licence Ouverte 2.0'],
 ['https://www.bareit.fr/','Manoir de Bareit · Histoire et photographies du domaine'],
 ['https://remonterletemps.ign.fr/','IGN · Remonter le temps et photographies aériennes historiques'],
 ['https://dinamis.data-terra.org/diffusion-open-data-couvertures-france/','SPOT 6-7 © Airbus · DINAMIS, orthorectification IGN']
]
export const photos=[
 ['fouilles.jpg','À l’entrée de la grotte','Vers 1897','Deux hommes posent sous le surplomb de la grotte du Pape à la fin des fouilles de Piette et Laporterie. Trois ans plus tôt, les deux chercheurs y avaient mis au jour la Dame à la capuche.','Attribuée à Louis de Laporterie','Grotte du Pape à Brassempouy, fin des fouilles de Piette et Laporterie, vers 1897.jpg'],
 ['bourg.jpg','Dans la rue du bourg','Vers 1900–1920','Sur cette carte postale, les lignes des façades et des toits convergent vers le clocher. Le relief de la colline a laissé peu de place aux rues transversales.','Marcel Delboy','Brassempouy (Landes) - Bourg.jpg'],
 ['planche.png','La Dame de face et de profil','1909','Le rapport de la Smithsonian Institution juxtapose deux vues du visage. Sur le profil, on distingue le quadrillage qui a donné son nom à la Dame à la capuche.','George Grant MacCurdy','Smithsonian Report (1909), 0655.png'],
 ['../data/ancien.png','La colline vue du ciel','29 juin 1957 et 21 août 2024','Faites glisser le séparateur pour suivre les limites des champs et la rue du Musée. Ouvrez la frise pour explorer les autres vols de l’IGN et les images satellites SPOT.','IGN · Géoplateforme',null],
 ['dame.jpg','Un visage dans l’ivoire','Cliché de 2012','Sculptée dans de l’ivoire de mammouth, la tête mesure seulement 3,65 cm. Des tresses, une résille ou une capuche ? Les entailles du quadrillage laissent plusieurs interprétations possibles.','BastienM','Dame de Brassempouy.jpg','3.0'],
 ['parvis.jpg','La Dame en plein air','2007','Cette reproduction monumentale du musée permet de lire de loin les lignes du petit visage gravettien. Observez le front, les arcades et l’absence de bouche dessinée.','Jibi44','Brassempouy 2.JPG','3.0'],
 ['eglise.jpg','La tour-porche','2010','Les baies jumelées, l’horloge et la flèche de pierre se superposent au-dessus du passage. Comparez cette vue avec la carte postale du bourg.','Mimajo37','Brassempouy 01.JPG','3.0'],
 ['mairie.jpg','Le passage de la mairie','2006','Au-delà de l’arche de la mairie, des silhouettes de statuettes préhistoriques ponctuent le parvis. Le musée se trouve juste en contrebas.','PePeEfe','Brassempouy Mairie Maison de la Dame.JPG','3.0'],
 ['campagne.jpg','Le village sur sa crête','2026','Depuis le sud, le clocher est visible au-dessus des toits de tuiles. Au premier plan, les pentes descendent vers les champs et les bosquets.','BotaFlo','Brassempouy panorama-village 20260704 172549.jpg','CC0'],
 ['moulage.jpg','Sur le parvis du musée','Maison de la Dame','Trois reproductions se dressent au-dessus des gradins. Elles rappellent que les fouilles de Brassempouy ont livré neuf statuettes, dont la célèbre Dame à la capuche.','Julien 31','Brassempouy dc.jpg','3.0'],
 ['bareit.jpg','Les volets de Bareit','4 juillet 2026','Depuis la rue du Musée, on distingue les corbeaux sous la corniche de la tourelle, les ouvertures étroites et les trois frontons triangulaires des lucarnes. Comparez-les à la maquette de la parcelle AA 98.','BotaFlo','Brassempouy batiment-144 Rue du Musee 20260704 205259.jpg','CC0']
]
export const link=(url,label)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`
export function credit([,,,,author,file,licence]){
  if (!file) return link('https://remonterletemps.ign.fr/',author)+' · '+link(sources[9][0],'Licence Ouverte 2.0')
  const url='https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(file.replaceAll(' ','_'))
  return link(url,author)+' · '+(licence==='CC0'?link('https://creativecommons.org/publicdomain/zero/1.0/','CC0'):licence?link('https://creativecommons.org/licenses/by-sa/'+licence+'/','CC BY-SA '+licence):'Domaine public')
}
