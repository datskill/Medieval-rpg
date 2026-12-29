# RPG médiéval : document de conception

Un paysan devient quelqu’un grâce à un métier, dans une France du XIIIe siècle où les légendes sont vraies. Le jeu est solo, en pixel art, et se joue dans le navigateur sur ordinateur et mobile.

## Vision et boucle de jeu

Le joueur dirige une équipe de quatre personnages, explore en vue du dessus et combat au tour par tour en face-à-face. La magie est rare et crainte : elle passe par le folklore, pas par des boules de feu à chaque coin de rue.

Une sortie type suit toujours le même cycle :

1. Dormir et manger à l’auberge, y entendre une rumeur ou prendre une quête.
2. Explorer la région, récolter et combattre.
3. Rapporter matériaux, butin et expérience.
4. Vendre, fabriquer, s’équiper.
5. Dormir de nouveau pour valider les niveaux gagnés.

Tous les chiffres de ce document sont des valeurs de départ, à régler pendant les tests.

## Races

La race se choisit à la création du héros. Elle modifie trois caractéristiques et donne un trait unique, sans jamais interdire une classe.

| Race | Force | Adresse | Esprit | Trait |
| --- | --- | --- | --- | --- |
| Humain | 0 | 0 | 0 | +10 % d’expérience |
| Nain | +10 % | +10 % | -20 % | Objets en métal de meilleure qualité |
| Sang-de-géant | +20 % | -10 % | -10 % | +10 % de PV, mais consomme deux rations |
| Lutin | -20 % | +20 % | 0 | +10 % de chances de butin |
| Sang-fée | -10 % | -10 % | +20 % | Affaiblissements plus courts d’un tour ; perd 10 % d’Esprit en armure de fer |

### Avantages d’artisanat

Chaque race aide au bourg ou à la récolte. L’avantage vaut pour toute l’équipe et se cumule si deux personnages partagent la même race.

| Race | Avantage |
| --- | --- |
| Humain | 15 % de mieux sur les prix, à l’achat comme à la vente |
| Nain | 20 % de chances d’obtenir la rareté au-dessus sur le métal |
| Sang-de-géant | Un minerai ou une peau de plus à chaque récolte |
| Lutin | 20 % de chances d’obtenir la rareté au-dessus sur les tenues légères et les accessoires |
| Sang-fée | 25 % de chances de préparer un remède de plus |

Sur un objet déjà rare, le coup de chance rend la moitié des matériaux.

### Descriptifs affichés en jeu

**Humain.** « Ni le plus fort, ni le plus habile, mais il apprend vite. Partout chez lui, ou presque. » À l’aise dans toutes les classes.

**Nain.** « Son peuple a creusé la montagne avant que les rois n’y posent leurs bornes. Il se fie au fer, à la roche et à son flair ; les prières et les astres le laissent froid. » Bon combattant et bon chasseur, mauvais en ésotérisme.

**Sang-de-géant.** « On raconte que son aïeul enjambait les rivières. Lui se contente de baisser la tête aux portes, et de vider les marmites. » Taillé pour la force brute, peu agile.

**Lutin.** « Petit, vif, et toujours là où on ne l’attend pas. Si votre bourse a disparu, demandez-lui poliment. » Excellent dans les classes d’adresse, faible au corps-à-corps lourd.

**Sang-fée.** « Une ancêtre venue de l’eau, dont la famille ne parle jamais. Il voit ce que les autres devinent, et le fer lui brûle la peau. » Doué pour l’ésotérisme, fragile ailleurs.

## Classes

Chaque rôle compte une classe physique et une classe ésotérique. Le héros choisit la sienne à la fin du prologue, et ce choix est définitif. La spécialisation arrive au niveau 10 et se change gratuitement à l’auberge.

| Classe | Rôle | Caractéristique | Spécialisations |
| --- | --- | --- | --- |
| Sergent d’armes | Tank | Force | Banneret / Geôlier |
| Pénitent | Tank | Esprit | Martyr / Exorciste |
| Louvetier | DPS | Adresse | Piégeur / Maître de meute |
| Alchimiste | DPS | Esprit | Artificier / Empoisonneur |
| Rebouteux | Soigneur | Force | Chirurgien / Ranimeur |
| Herboriste | Soigneur | Esprit | Apothicaire / Sorcier |
| Jongleur | Soutien | Adresse | Troubadour / Goliard |
| Devin | Soutien | Esprit | Astrologue / Jeteur de sorts |

### Descriptifs affichés en jeu

**Sergent d’armes.** « Il n’a pas de blason, seulement un bouclier et l’habitude de rester debout. » Attire les coups et protège ses alliés.

**Pénitent.** « Il porte ses fautes et prend volontiers les vôtres. » Encaisse à la place du groupe et devient plus protecteur à mesure qu’il est blessé.

**Louvetier.** « On le paie pour les loups. Il a cessé de dire ce qu’il chasse d’autre. » Inflige de lourds dégâts à une cible grâce à ses pièges, son épieu et son chien.

**Alchimiste.** « Il cherchait l’or. Il a trouvé ce qui brûle, ce qui ronge et ce qui fume. » Touche plusieurs ennemis et laisse des dégâts qui durent.

**Rebouteux.** « Ça va craquer. Après, ça ira mieux. » Soigne une personne d’un geste puissant et remet les blessés sur pied.

**Herboriste.** « Tout ce qui pousse guérit ou tue. Elle sait doser. » Soigne tout le groupe dans la durée et dissipe les poisons.

**Jongleur.** « Il fait rire les seigneurs et trébucher leurs gardes. » Renforce ses alliés et déconcentre l’ennemi.

**Devin.** « Il ne prédit que le pire, et se trompe rarement. » Anticipe les attaques et affaiblit les monstres.

### Affinités entre races et classes

L’affinité vient directement du bonus de la race sur la caractéristique de la classe.

| Classe | Humain | Nain | Sang-de-géant | Lutin | Sang-fée |
| --- | --- | --- | --- | --- | --- |
| Sergent d’armes | Neutre | Bonne | Excellente | Mauvaise | Faible |
| Pénitent | Neutre | Mauvaise | Faible | Neutre | Excellente |
| Louvetier | Neutre | Bonne | Faible | Excellente | Faible |
| Alchimiste | Neutre | Mauvaise | Faible | Neutre | Excellente |
| Rebouteux | Neutre | Bonne | Excellente | Mauvaise | Faible |
| Herboriste | Neutre | Mauvaise | Faible | Neutre | Excellente |
| Jongleur | Neutre | Bonne | Faible | Excellente | Faible |
| Devin | Neutre | Mauvaise | Faible | Neutre | Excellente |

Excellente = +20 %, Bonne = +10 %, Neutre = 0, Faible = -10 %, Mauvaise = -20 %.

### Ce que voit le joueur

- **Au choix de la race :** le descriptif, les bonus, les malus, le trait et la liste des classes avec leur affinité, pour ne pas choisir à l’aveugle.
- **Au choix de la classe :** le descriptif, le rôle, deux sorts en aperçu et l’affinité avec sa race, avec la raison en une phrase. Exemple : « Faible : un sang-de-géant perd 10 % d’Adresse. »

## Combat

Un combat normal dure 3 à 5 tours et se gagne en réagissant aux intentions de l’ennemi, sans placement ni grille. Les monstres sont visibles sur la carte ; le contact ouvre l’écran de face-à-face, monstres en haut, équipe en bas.

### Déroulé d’un tour

1. Chaque monstre annonce son action et sa cible.
2. Le joueur change s’il le souhaite les sorts équipés, gratuitement.
3. Chaque personnage agit une fois, dans l’ordre voulu : attaque de base ou l’un de ses deux sorts.
4. Les monstres agissent.

### Règles

- **Recharge :** un sort utilisé devient indisponible pendant 1 à 3 tours. Le déséquiper n’annule pas l’attente.
- **Puissance :** dégâts, soins et protections dépendent de la caractéristique de la classe.
- **Mise à terre :** un personnage à 0 PV est hors combat. Il se relève avec 1 PV après la victoire.
- **Fuite :** possible à chaque tour, sauf contre un boss. Elle coûte de la fatigue.
- **Répéter :** un bouton rejoue les actions du tour précédent, pour les combats faciles.
- **Défaite :** réveil à la dernière auberge avec 10 % d’argent en moins. Objets, expérience et quêtes sont conservés.

### Niveaux et points de sort

Chaque niveau augmente les caractéristiques de base et donne un point de sort par personnage. Le joueur l’utilise à l’auberge, au moment où le niveau est validé.

- **Caractéristiques :** +2 dans celle de la classe, +1 dans les deux autres, +5 % de PV maximum. Le bonus ou le malus de race s’applique au total.
- **Point de sort :** apprendre un nouveau sort, ou améliorer d’un rang un sort connu.
- **Rang 2 :** effet augmenté de 25 %, ou un bonus propre au sort s’il n’a pas de valeur chiffrée.
- **Rang 3, le maximum :** recharge réduite d’un tour, ou effet augmenté de 25 % si elle est déjà de 1.

Au niveau 8, un personnage a reçu 7 points. Tout apprendre en coûte 4 et tout améliorer 12 : il faut donc choisir entre polyvalence et sorts puissants.

**Redistribution :** gratuite et illimitée à l’auberge, pour encourager à tester différents builds. Tous les points d’un personnage lui sont rendus ; il garde ses deux sorts de départ au rang 1. La classe, elle, reste définitive.

### Icônes et descriptifs

- **Sorts :** une icône et un nom court. Pendant la recharge, l’icône s’assombrit et affiche les tours d’attente.
- **Effets :** des icônes sous la barre de vie, avec les tours restants. Cadre vert pour un bonus, rouge pour un malus.
- **Descriptif :** au survol de la souris sur PC, par un appui long sur mobile. Un appui long ne lance jamais le sort.

### Sorts des quatre premières classes

Chaque personnage débute avec les deux premiers sorts de sa classe. Les quatre autres s’apprennent avec des points de sort, dans l’ordre voulu.

| Classe | Sort | Effet | Recharge |
| --- | --- | --- | --- |
| Sergent d’armes | Provocation | Tous les ennemis le ciblent ce tour | 2 |
| Sergent d’armes | Mur de bois | Réduit de moitié les dégâts qu’il subit ce tour | 1 |
| Sergent d’armes | Coup de bouclier | Dégâts légers, annule l’action annoncée | 3 |
| Sergent d’armes | Interposition | Subit les coups destinés à un allié | 1 |
| Sergent d’armes | Riposte | Rend une partie des coups reçus ce tour | 2 |
| Sergent d’armes | Tenir la ligne | Protège toute l’équipe ce tour | 3 |
| Louvetier | Coup d’épieu | Gros dégâts sur une cible | 1 |
| Louvetier | Piège à loup | Blesse le prochain ennemi qui attaque | 2 |
| Louvetier | Lâcher le chien | Saignement pendant 3 tours | 2 |
| Louvetier | Marque de chasse | La cible subit plus de dégâts pendant 2 tours | 3 |
| Louvetier | Mise à mort | Dégâts doublés sous 30 % de PV | 3 |
| Louvetier | Battue | Dégâts moyens sur tous les ennemis | 3 |
| Herboriste | Cataplasme | Soigne un allié | 1 |
| Herboriste | Tisane | Soigne toute l’équipe pendant 3 tours | 3 |
| Herboriste | Antidote | Dissipe poison et saignement | 1 |
| Herboriste | Belladone | Empoisonne un ennemi pendant 3 tours | 2 |
| Herboriste | Écorce de saule | Réduit les dégâts subis par un allié pendant 2 tours | 2 |
| Herboriste | Sels de vie | Relève un allié à terre avec 30 % de PV | 3 |
| Jongleur | Chant de marche | Équipe : dégâts augmentés pendant 2 tours | 3 |
| Jongleur | Moquerie | Réduit les dégâts d’un ennemi pendant 2 tours | 2 |
| Jongleur | Tour de passe-passe | Détourne une attaque vers une autre cible | 2 |
| Jongleur | Refrain | Réduit d’un tour les recharges d’un allié | 2 |
| Jongleur | Poudre aux yeux | Un ennemi a une chance sur deux de rater | 2 |
| Jongleur | Berceuse | Endort un ennemi jusqu’au prochain coup reçu, 2 tours au plus | 3 |

## Équipe

L’équipe est fixe : le héros et trois compagnons écrits, un par rôle manquant. Leur race et leur classe sont imposées par l’histoire ; le joueur choisit leur équipement, leurs sorts et leur spécialisation.

| Compagnon | Race | Classe | Personnalité | S’il ne rejoint pas l’équipe |
| --- | --- | --- | --- | --- |
| Aubrée | Sang-de-géant | Sergente d’armes | Loyale, lasse des seigneurs | Commande la garde du bourg |
| Gaucelm | Nain | Louvetier | Bourru, superstitieux malgré lui | Achète peaux et trophées |
| Mélisende | Sang-fée | Herboriste | Calme, cache ses origines | Vend remèdes et plantes |
| Peirol | Lutin | Jongleur | Bavard, menteur, courageux tard | Rapporte les rumeurs à l’auberge |

Le compagnon qui partage le rôle du héros reste au bourg et garde sa place dans l’histoire. Un héros Pénitent, par exemple, laisse Aubrée à la tête de la garde.

## Exploration

On se déplace en vue du dessus, en touchant l’endroit où aller. Sur PC, le clic, ZQSD et les flèches fonctionnent aussi.

- **Monstres :** chaque groupe affiche son niveau et son nombre. Il erre autour de son repaire, poursuit l’équipe si elle passe trop près et renonce si elle s’éloigne ou rentre au bourg.
- **Contact :** il lance le combat. Après une fuite, le groupe laisse un court répit.
- **Retour :** monstres et plantes reviennent après chaque nuit à l’auberge.
- **Récolte :** marcher sur une plante ou un minerai suffit à le ramasser.
- **Expérience :** elle s’accumule sur la route, et les niveaux gagnés se valident en dormant à l’auberge.

## Villes, auberge et fatigue

L’auberge est obligatoire parce qu’elle seule remet la fatigue à zéro et valide les niveaux. Une jauge unique, commune à l’équipe, remplace la faim et la soif.

### Fatigue

Elle va de 0 à 100 : +8 par combat, +5 à la première entrée dans chaque région d’une sortie, +5 par fuite.

| Fatigue | Effet |
| --- | --- |
| 0 à 49 | Aucun |
| 50 à 74 | PV maximum -10 % |
| 75 à 99 | PV maximum -25 % |
| 100 | PV maximum -40 %, quêtes et donjons refusés jusqu’au repos |

| Repos | Effet sur la fatigue | Soins | Limite |
| --- | --- | --- | --- |
| Repas de provisions | -10 | 30 % des PV | 3 fois par sortie |
| Bivouac | -30, sans descendre sous 30 | 50 % des PV | 1 fois par sortie, hors du bourg |
| Nuit à l’auberge | Remise à 0 | Tous les PV | Aucune, coûte 6 deniers |

Un repas ou un bivouac coûte une ration par personne, deux pour un sang-de-géant. Les blessures restent d’un combat à l’autre : c’est ce qui oblige à choisir quand rentrer.

Sans argent, le joueur dort dans l’étable : la fatigue tombe à 0 et les niveaux sont validés, mais il n’a pas de repas. Il ne peut donc jamais être bloqué.

### Repas et boissons

Chaque nuit donne droit à un plat et une boisson, actifs jusqu’à la nuit suivante. Exemples : potage (+5 % de PV), gibier (+5 % de dégâts), hypocras (+5 % de soins).

### Lieux d’une ville

- **Auberge :** repos, repas, coffre, points de sort, rumeurs, rencontres.
- **Marché :** achat, vente et spécialité locale.
- **Atelier :** fabrication et amélioration.
- **Panneau d’annonces :** quêtes secondaires.

## Équipement et artisanat

Les meilleurs objets se fabriquent ; les monstres donnent surtout des matériaux. Chaque personnage porte une arme, une tenue et un accessoire.

| Rareté | Couleur | Bonus | Matériau unique pour fabriquer | Accessible |
| --- | --- | --- | --- | --- |
| Commun | Blanc | 0 | Aucun | Dès le début |
| Peu commun | Vert | 1 | Un éclat d’argent | Dès la quête de la forge |
| Rare | Bleu | 2 | Un éclat d’argent et une larme de drac | Après la première larme, à la rivière |
| Épique | Violet | 3 | Un matériau de boss | Plus tard |
| Légendaire | À définir | 3 et un effet unique | Une relique de fin de chapitre | Plus tard |

Chaque rareté exige un matériau unique, en plus de la matière ordinaire. Ces matériaux ne s’achètent pas et ne se vendent pas. Les routiers et les minerais donnent parfois un éclat d’argent.

Aucun objet rare n’apparaît avant le niveau 3, ni au marché ni dans le butin. Le coup de chance d’une race ne contourne jamais ces limites.

L’arme dépend du métier. Tenues et accessoires sont libres, mais les armures de fer coûtent de l’Adresse et de l’Esprit.

### Le bourg

- **Forge (Bérengère) :** armes, tenues et accessoires, cuir compris. La fabrication réussit toujours, et le joueur choisit la rareté et les bonus. Elle peut aussi améliorer un objet d’une rareté.
- **Marché (Estève) :** achat et vente. L’étal change après chaque nuit.
- **Jardin des simples (sœur Agnès) :** remèdes préparés par deux.

Le butin a des bonus tirés au hasard, toujours utiles à quelqu’un de l’équipe. Les objets de niveau supérieur se fabriquent à partir des niveaux 3 et 6.

### Remèdes en combat

Trois au plus par combat, et chacun prend l’action d’un personnage.

| Remède | Effet | Plantes |
| --- | --- | --- |
| Baume | Rend 40 % des PV à un allié | 2 sauges |
| Antivenin | Dissipe poison et saignement, rend 15 % des PV | 1 sauge, 1 racine |
| Tonique | +25 % de dégâts pendant 2 tours | 2 racines |
| Sels forts | Relève un allié avec 30 % de PV | 1 sauge, 1 fleur de vase |

### Sac et coffre

Aucun objet n’a de poids. L’équipe partage un sac généreux et dispose d’un coffre dans chaque auberge.

|  | Sac de l’équipe | Coffre |
| --- | --- | --- |
| Capacité | 100 emplacements | Illimitée |
| Empilement | 99 matériaux ou provisions identiques | Sans limite |
| Accès | Partout, hors combat | Dans toutes les auberges, avec le même contenu |

- **Atelier :** il utilise directement les matériaux du sac et du coffre.
- **Rangement rapide :** un bouton envoie tous les matériaux au coffre.
- **Objets de quête :** ils ont leur propre onglet et ne prennent pas de place.
- **Sac plein :** le butin en trop part au coffre, rien n’est perdu.

## Quêtes et chapitre 1

Quatre modèles suffisent au départ : livrer, chasser, récolter, enquêter. Chaque quête doit révéler un fait sur le chapitre, un lieu ou un personnage ; sinon, elle est retirée.

Un chapitre est principal ou secondaire, et peut couvrir une ou plusieurs zones.

### Chapitre 1 : Le Drac

Languedoc, vers 1230. La croisade contre les Albigeois vient de finir, et des hommes de guerre sans solde traînent sur les routes. Des villageois disparaissent près de la rivière, et tous accusent le drac.

1. **Prologue, la glaneuse.** Le héros, sans classe, vit aux champs. Sa sœur disparaît au bord de l’eau.
2. **Le métier.** Au bourg, il aide plusieurs habitants, découvre les rôles et choisit sa classe.
3. **Les compagnons.** Trois enquêtes courtes amènent chacune un compagnon.
4. **La fausse piste.** Les traces du drac sont truquées : des routiers enlèvent les gens pour les faire travailler dans une ancienne mine.
5. **La mine.** Premier donjon. Le chef des routiers tombe, les captifs sont libérés, mais la sœur n’est pas parmi eux.
6. **La rivière.** Les routiers avaient peur, eux aussi. Quelque chose vit bien dans l’eau, et c’est le boss final.

La sœur est retrouvée vivante, sans souvenir et changée. Ce mystère ouvre le fil rouge du chapitre 2.

### Le héros

- **Création :** nom libre, apparence homme ou femme sans effet sur les statistiques, et race. Il commence paysan, avec une fourche et deux gestes simples.
- **Métier :** quatre personnes du bourg l’enseignent. Chaque métier peut s’essayer sans risque avant le choix définitif.
- **Tenue :** elle change avec le métier.

### Les trois enquêtes

Le joueur choisit l’ordre, une enquête à la fois. Le compagnon l’accompagne dès qu’il accepte, donc les combats se jouent à deux, puis trois, puis quatre. Leur difficulté suit la taille de l’équipe.

| Compagnon | Enquête | Indice |
| --- | --- | --- |
| Aubrée | Un garde disparu à l’ouest des champs | Il a été ligoté : un drac ne fait pas de nœuds |
| Gaucelm | Des traces trop belles dans la forêt | Les empreintes sont sculptées dans du bois |
| Mélisende | Une fleur de rivière au cœur de la forêt | Personne ne l’a plantée |
| Peirol | Des routiers trop riches | Ils parlent d’une mine où il manque des bras |

### Dialogues

Deux ou trois bulles à la fois, toujours passables. Certaines réponses changent le ton de l’échange, jamais la suite de l’histoire.

### Quêtes secondaires du chapitre

- **Le sel du passeur** (livrer) : le passeur paie pour ne plus traverser la nuit.
- **Loups maigres** (chasser) : les loups fuient la rivière, et non l’inverse.
- **Fleurs de vase** (récolter) : une plante ne pousse que là où des gens ont disparu.

### Quêtes d’introduction du bourg

Tout personnage secondaire qui rend un service arrive par une courte quête, qui sert aussi de tutoriel. Cette règle vaut pour les prochains personnages.

| Quête | Personnage | Étapes | Ce qu’elle apprend |
| --- | --- | --- | --- |
| La première pièce | Bérengère | Rapporter un minerai, fabriquer un objet, puis en faire un peu commun | Forge, raretés et matériaux uniques |
| Le sel de la ferme | Estève | Livrer du sel à la mère du héros, puis vendre ou acheter | Marché |
| Les mains retiennent | Sœur Agnès | Cueillir deux sauges, puis préparer un remède | Récolte et remèdes |

Une étoile bleue signale les quêtes secondaires, une étoile dorée l’histoire. Le journal les range dans deux onglets.

La fatigue s’apprend en trois temps :

- **Après le premier combat :** une fiche explique ce qui fatigue, ce que ça coûte et comment se reposer. Toucher la jauge la rouvre.
- **À la première visite de l’auberge :** la patronne, Ermessinde, propose la quête « Une nuit au chaud ». Elle offre la nuit, puis cinq rations.
- **À 50 de fatigue :** une alerte propose de se reposer. Chaque victoire rappelle aussi la fatigue de l’équipe.

### La mine

Huit salles dessinées à la main, au-delà du pont. Le passeur, Barral, ouvre le passage une fois débarrassé du noyé qui frappe à sa porte.

- **Grilles :** deux leviers, un de chaque côté, ouvrent la voie du milieu jusqu’au chef.
- **Captifs :** trois à délivrer, chacun gardé par un groupe. Si les trois sont libres, ils retiennent l’arbalétrier du chef.
- **Coffres :** trois, à ouvrir une seule fois.
- **Retour des monstres :** tant que le chef vit, les salles se repeuplent après une nuit. Une fois le chef vaincu, la mine reste vide pour de bon.
- **Fin de jeu :** la mine reviendra en mode roguelite, à part de l’histoire.

### Les boss

| Boss | Particularité |
| --- | --- |
| Mercadier, chef des routiers | Il excite ses hommes, puis frappe toute l’équipe sous la moitié de ses PV |
| Le drac | Sous l’eau, il subit 70 % de dégâts en moins et annonce ses noyades. À mi-vie, il en sort : il frappe plus fort, mais subit 25 % de dégâts en plus |

Un boss ne s’endort qu’un tour. Le drac donne la première larme, donc accès aux pièces rares. Ensuite, les noyés en portent parfois une.

### Quêtes de la fin du chapitre

| Quête | Personnage | Récompense |
| --- | --- | --- |
| Loups maigres | Sancie, bergère | Un pourpoint peu commun, des peaux et des deniers |
| Le sel du passeur | Barral, passeur | La barque, qui relie la rivière et le bourg sans fatigue |
| Fleurs de vase | Sœur Agnès | Antivenins et sels forts, utiles contre le drac |

Après le drac, Azalaïs vit à la ferme. Ses paroles changent selon les nuits et annoncent le chapitre 2.

## Donjons, mode infini et ascension

Un seul générateur sert aux donjons et au mode infini : il assemble au hasard des salles dessinées à la main.

|  | Donjon | Mode infini : les Souterrains |
| --- | --- | --- |
| Longueur | 8 à 12 salles | Sans fin, difficulté croissante |
| Boss | Un, à la fin | Un tous les 5 étages |
| Sortie | Après le boss | Après chaque boss, avec tous les gains |
| Défaite | Règle normale | La moitié des gains de la descente est conservée |
| Fatigue | Règle normale | Figée pendant la descente, puis portée à 100 |
| Récompense | Recettes, matériau de boss | Expérience et matériaux selon la profondeur |

L’expérience vient donc des combats, des quêtes, des donjons, des Souterrains et, en petite quantité, de l’artisanat.

### Ascension sociale

Le rang monte avec l’histoire principale, pas avec le niveau.

| Rang | Ce qu’il ouvre |
| --- | --- |
| Vilain | Prologue, village |
| Compagnon | Classe, atelier, panneau d’annonces |
| Sergent | Donjons, Souterrains, nouvelles régions |
| Écuyer | Accès aux châteaux, chapitres nobles |
| Petit seigneur | Un domaine à aménager |

Le domaine reste un épilogue jouable : quelques bâtiments qui donnent des bonus, sans devenir un second jeu de gestion.

## Première version jouable

Elle contient le chapitre 1 complet, soit une à deux heures de jeu visées, et rien d’autre.

| Élément | Inclus | Reporté |
| --- | --- | --- |
| Races | Les 5 |  |
| Classes | Sergent d’armes, Louvetier, Herboriste, Jongleur | Les 4 autres, les spécialisations |
| Niveaux | 1 à 8 | 9 et plus |
| Lieux | Village, bourg, rivière et forêt, mine | Autres régions |
| Monstres | 6 et 2 boss |  |
| Quêtes | 6 étapes principales, 3 secondaires |  |
| Raretés | Commun, peu commun, rare | Épique, légendaire |
| Métiers | Forge (cuir compris), herboristerie | Cuisine |
| Stockage | Sac de l’équipe et coffre |  |
| Donjon | La mine, dessinée à la main | Génération aléatoire, Souterrains |
| Sauvegarde | Automatique dans le navigateur, avec export en fichier | Compte en ligne |

## Feuille de route

Chaque étape doit passer son critère avant de lancer la suivante.

| Étape | Contenu | Critère pour continuer |
| --- | --- | --- |
| 1. Cadrage | Ce document | Points à trancher réglés |
| 2. Prototype de combat | 4 classes, 3 monstres, graphismes provisoires, PC et mobile | Dix combats de suite restent amusants |
| 3. Prototype d’exploration | Une carte, le contact avec les monstres, l’auberge et la fatigue | L’auberge ne semble jamais être une corvée |
| 4. Première version jouable | Chapitre 1 complet | Une partie finie sans blocage, sur PC et mobile |
| 5. Donjons aléatoires | Générateur, puis Souterrains | On a envie de relancer une descente |
| 6. Profondeur | Spécialisations, 4 classes restantes, raretés hautes | Chaque classe est utile |
| 7. Nouvelles régions | Provence et sa Tarasque, Poitou et Mélusine | Un chapitre par région |
| 8. Domaine | Épilogue du petit seigneur |  |

L’étape 4 se fait en trois lots jouables :

1. **Le héros et l’histoire :** création, prologue, métier, compagnons, jusqu’aux gardes de la mine.
2. **Le bourg vivant :** équipement, raretés, marché, forge et herboristerie.
3. **La fin du chapitre :** la mine, le drac, les quêtes secondaires et l’équilibrage.

## Points à trancher

- [ ] **Titre du jeu.** Aucun pour l’instant.

## Choix validés

- **Re-spécialisation :** gratuite à l’auberge, comme la redistribution des points de sort. Seule la classe de base est définitive.

* **Changement de sort :** gratuit à chaque tour pour le prototype. S’il rend les combats trop faciles, un sort changé ne sera utilisable qu’au tour suivant.
* **Pixel art :** packs libres pour les prototypes, puis portraits originaux.
* **Technique :** TypeScript avec le moteur 2D Phaser, sans serveur.
* **Mobile :** orientation portrait.
