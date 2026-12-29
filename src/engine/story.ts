import { START, type Point, type Spawn } from './map';
import type { ClassId, Gender, RaceId } from './types';

/** Étapes du chapitre 1 couvertes par ce lot. */
export type Stage = 'panier' | 'consul' | 'metier' | 'enquetes' | 'synthese' | 'lames' | 'fin';
const STAGES: Stage[] = ['panier', 'consul', 'metier', 'enquetes', 'synthese', 'lames', 'fin'];

export type MateId = 'aubree' | 'gaucelm' | 'melisende' | 'peirol';
export type ShopId = 'forge' | 'marche' | 'simples';
/** Quêtes d'introduction : les commerces, et l'auberge. */
export type SideId = ShopId | 'auberge';
export type NpcId = MateId | 'mere' | 'consul' | ShopId;
export const SHOPS: { id: ShopId; name: string; pos: Point }[] = [
  { id: 'forge', name: 'Bérengère', pos: { x: 11, y: 48 } },
  { id: 'marche', name: 'Estève', pos: { x: 18, y: 48 } },
  { id: 'simples', name: 'Sœur Agnès', pos: { x: 10, y: 54 } },
];
/** Les commerces ouvrent une fois le métier choisi. */
export const shopsOpen = (s: Story) => !['panier', 'consul', 'metier'].includes(s.stage);
export type CaseState = 'attente' | 'encours' | 'faite';
export type PlaceId = 'panier' | `cas-${MateId}` | 'lames';

export interface Story {
  stage: Stage;
  cases: Record<MateId, CaseState>;
  /** Dialogues à jouer dès le retour sur la carte. Sauvegardés, donc jamais perdus. */
  queue: DialogueId[];
  /** Avancement des quêtes d'introduction, voir side.ts. */
  side: Partial<Record<SideId, number>>;
  lastSide?: SideId;
  /** Explications déjà données : fatigue, puis épuisement. */
  tips?: ('fatigue' | 'epuise')[];
}
export const newStory = (): Story => ({
  stage: 'panier', cases: { aubree: 'attente', gaucelm: 'attente', melisende: 'attente', peirol: 'attente' }, queue: ['intro'], side: {},
});
export const isValidStory = (s: Story) => STAGES.includes(s?.stage) && !!s.cases && MATES.every((m) => !!s.cases[m.id]) && Array.isArray(s.queue);

export interface Mate { id: MateId; name: string; trade: ClassId; pos: Point; place: Point; caseName: string; task: string; clue: string }
export const MATES: Mate[] = [
  { id: 'aubree', name: 'Aubrée', trade: 'sergent', pos: { x: 23, y: 44 }, place: { x: 14, y: 38 }, caseName: 'La ronde', task: "Retrouver le garde disparu, à l'ouest des champs", clue: 'Le garde a été ligoté. Un drac ne fait pas de nœuds.' },
  { id: 'gaucelm', name: 'Gaucelm', trade: 'louvetier', pos: { x: 11, y: 50 }, place: { x: 12, y: 30 }, caseName: 'La mauvaise piste', task: "Examiner les traces du drac, à l'ouest de la forêt", clue: 'Les empreintes sont sculptées : toutes ont la même griffe ébréchée.' },
  { id: 'melisende', name: 'Mélisende', trade: 'herboriste', pos: { x: 28, y: 52 }, place: { x: 25, y: 28 }, caseName: 'La fleur de trop', task: 'Trouver la fleur de vase, au cœur de la forêt', clue: "Une fleur de rivière pousse là où quelqu'un a disparu. Personne ne l'a plantée." },
  { id: 'peirol', name: 'Peirol', trade: 'jongleur', pos: { x: 26, y: 51 }, place: { x: 31, y: 32 }, caseName: 'La langue bien pendue', task: "Écouter les routiers, à l'est de la forêt", clue: "Les routiers parlent d'une mine où il manque toujours des bras." },
];
export const mate = (id: MateId) => MATES.find((m) => m.id === id)!;

/** Ce que l'histoire a besoin de savoir de la partie. */
export interface Cast { story: Story; trade: ClassId; name: string; gender: Gender; race: RaceId; partyIds: string[] }

export const casesDone = (s: Story) => MATES.filter((m) => s.cases[m.id] === 'faite').length;
export const activeCase = (s: Story): Mate | undefined => MATES.find((m) => s.cases[m.id] === 'encours');
/** Le compagnon du même métier que le héros reste au bourg. */
export const staysHome = (c: Cast): Mate | undefined => MATES.find((m) => m.trade === c.trade);
export const openCases = (c: Cast) => MATES.filter((m) => m.trade !== c.trade && c.story.cases[m.id] === 'attente');

// ---------- Ce qui est présent sur la carte ----------

export interface Npc { id: NpcId; name: string; pos: Point }
export function npcs(c: Cast): Npc[] {
  const list: Npc[] = [
    { id: 'mere', name: 'Mère', pos: { x: 29, y: 45 } },
    { id: 'consul', name: 'Consul', pos: { x: 18, y: 52 } },
  ];
  for (const s of SHOPS) list.push({ id: s.id, name: s.name, pos: s.pos });
  for (const m of MATES) if (!c.partyIds.includes(m.id)) list.push({ id: m.id, name: m.name, pos: m.pos });
  return list;
}

export interface Place { id: PlaceId; label: string; pos: Point; dialogue: DialogueId }
export function places(c: Cast): Place[] {
  const { stage } = c.story;
  if (stage === 'panier') return [{ id: 'panier', label: 'Le panier', pos: { x: 26, y: 34 }, dialogue: 'lieu-panier' }];
  if (stage === 'lames') return [{ id: 'lames', label: 'Les gardes de la mine', pos: { x: 19, y: 20 }, dialogue: 'lieu-lames' }];
  const m = stage === 'enquetes' ? activeCase(c.story) : undefined;
  return m ? [{ id: `cas-${m.id}`, label: m.caseName, pos: m.place, dialogue: `lieu-${m.id}` }] : [];
}

/** Points à signaler au joueur : où aller maintenant. */
export function goals(c: Cast): Point[] {
  const { story } = c;
  const at = (id: NpcId) => npcs(c).filter((n) => n.id === id).map((n) => n.pos);
  if (story.queue.length) return [];
  switch (story.stage) {
    case 'consul': case 'synthese': return at('consul');
    case 'metier': return MATES.map((m) => m.pos);
    case 'enquetes': return activeCase(story) ? places(c).map((p) => p.pos) : openCases(c).map((m) => m.pos);
    case 'fin': return [];
    default: return places(c).map((p) => p.pos);
  }
}

export function objective(c: Cast): string {
  const { story } = c;
  const run = activeCase(story);
  switch (story.stage) {
    case 'panier': return "Cherche Azalaïs du côté de la forêt, au nord";
    case 'consul': return 'Préviens le consul, sur la place du bourg';
    case 'metier': return 'Choisis un métier auprès des gens du bourg';
    case 'enquetes': return run ? run.task : `Trouve de l'aide au bourg (${casesDone(story)} sur 3)`;
    case 'synthese': return 'Rapporte les trois indices au consul';
    case 'lames': return 'Fais parler les gardes, au nord de la forêt';
    case 'fin': return 'À suivre : la mine';
  }
}

/** Le pont reste barré pendant tout ce lot. */
export const bridgeClosed = (s: Story | undefined) => !!s;

/** Monstres libres présents selon l'étape. Aucun ne rôde à côté d'un lieu de l'histoire. */
export function storySpawns(c: Cast, all: Spawn[]): Spawn[] {
  const { stage } = c.story;
  if (stage === 'panier' || stage === 'consul' || stage === 'metier') return [];
  const spots = places(c).map((p) => p.pos);
  return all.filter((s) => s.y > 12 && !s.boss && (stage === 'fin' || s.level <= 4)
    && spots.every((p) => Math.hypot(p.x - s.x, p.y - s.y) > 6));
}

// ---------- Combats de l'histoire ----------

export type FightId = PlaceId;
export function storyFight(id: FightId, c: Cast): Spawn {
  const level = 1 + casesDone(c.story);
  const at = places(c).find((p) => p.id === id)?.pos ?? START;
  const make = (title: string, monsters: Spawn['monsters'], lv = level): Spawn => ({ id: `histoire-${id}`, title, monsters, level: lv, ...at });
  switch (id) {
    case 'panier': return make('Un loup au bord du champ', ['loup'], 1);
    case 'cas-aubree': return make('Les loups de la ronde', ['loup', 'loup']);
    case 'cas-gaucelm': return make('La meute dérangée', ['loup', 'loup']);
    case 'cas-melisende': return make('Le guetteur', ['routier']);
    case 'cas-peirol': return make('Deux ivrognes et leur chien', ['routier', 'loup']);
    case 'lames': return make('Les gardes de la mine', ['routier', 'routier'], 5);
  }
}

// ---------- Dialogues ----------

export type Speaker = 'heros' | 'recit' | 'aubergiste' | NpcId;
export type DialogueId =
  | `ferme-${ShopId}` | 'q-forge-0' | 'q-forge-1' | 'q-forge-2' | 'q-forge-3' | 'q-marche-0' | 'q-marche-1' | 'q-marche-2' | 'q-marche-3' | 'q-simples-0' | 'q-simples-1' | 'q-simples-2' | 'q-auberge-0' | 'q-auberge-1'
  | 'intro' | 'mere' | 'lieu-panier' | 'fin-panier' | 'consul-attente' | 'consul' | 'metier-choisi' | 'synthese-appel' | 'synthese' | 'lieu-lames' | 'fin-lames'
  | `metier-${MateId}` | `cas-${MateId}` | `lieu-${MateId}` | `fin-${MateId}` | `occupe-${MateId}` | `reste-${MateId}` | `avant-${MateId}`;

export interface Line { who: Speaker; text: string }
/** Une question du jeu : la réponse change le ton, jamais la suite. */
export interface Choice { options: { text: string; reply: Line[] }[] }
export type Beat = Line | Choice;
export const isChoice = (b: Beat): b is Choice => 'options' in b;

const L = (who: Speaker, text: string): Line => ({ who, text });
const ask = (...options: [string, ...Line[]][]): Choice => ({ options: options.map(([text, ...reply]) => ({ text, reply })) });

export function dialogue(id: DialogueId, c: Cast): Beat[] {
  const f = c.gender === 'f';
  const e = f ? 'e' : '';
  const n = c.name;
  const home = staysHome(c);
  switch (id) {
    case 'intro': return [
      L('recit', "Languedoc, l'an 1230. La guerre est finie depuis un an. La moisson, elle, n'attend pas."),
      L('mere', `${n} ! Ta sœur n'est pas rentrée. Azalaïs glanait près de la forêt, et le soleil baisse.`),
      ask(
        ['Elle aura traîné en route.', L('mere', "Azalaïs ? Avec un panier plein et la faim au ventre ? Non. Il s'est passé quelque chose.")],
        ["J'y vais tout de suite.", L('mere', 'Prends la fourche. On a encore entendu les loups, cette nuit.')],
      ),
      L('mere', 'Suis le bord du champ, vers le nord. Et ne va pas jusqu\'à la rivière !'),
    ];
    case 'mere':
      if (c.story.stage === 'panier') return [L('mere', 'Le bord du champ, au nord. Dépêche-toi, je t\'en prie.')];
      if (c.story.stage === 'fin') return [L('mere', "Une mine ? Alors elle est vivante. Il faut qu'elle le soit.")];
      return [L('mere', "Je laisse sa place à table. Ramène-la, c'est tout ce que je demande.")];
    case 'lieu-panier': return [
      L('recit', "Le panier d'Azalaïs, renversé. Les épis sont trempés, et pourtant il n'a pas plu depuis des jours."),
      L('heros', "Il y a de la vase, là-dessus. La rivière est à une demi-lieue..."),
      L('recit', "Un grognement, dans les fourrés. Un loup efflanqué s'avance, seul."),
    ];
    case 'fin-panier': return [
      L('recit', "Le loup s'effondre. Autour du panier, de larges empreintes palmées filent vers le nord."),
      L('heros', "Ce n'est pas un loup qui a emporté Azalaïs."),
      L('heros', "Il faut prévenir le consul, au bourg."),
    ];
    case 'consul-attente':
      if (c.story.stage === 'panier') return [L('consul', "Ta sœur a disparu ? Regarde d'abord près de vos champs, avant d'alarmer tout le bourg.")];
      if (c.story.stage === 'metier') return [L('consul', "Aubrée garde la porte nord, Gaucelm loge à l'ouest, Mélisende près du jardin et Peirol traîne devant l'auberge.")];
      if (c.story.stage === 'enquetes') return [L('consul', 'Trois indices solides, et je convoque les hommes du bourg. Pas avant.')];
      if (c.story.stage === 'lames') return [L('consul', "Au nord de la forêt, là où le sentier se resserre. Et reviens entier" + (f ? ', petite.' : ', petit.'))];
      return [L('consul', 'Une mine, si près de chez nous... Reposez-vous. Il faudra y descendre.')];
    case 'consul': return [
      L('consul', `Encore une ? C'est la quatrième depuis la Saint-Jean. Et toujours cette vase. C'est le drac, mon pauvre enfant.`),
      ask(
        ['Le drac est un conte pour les petits.', L('consul', "Dis-le aux trois familles qui n'ont plus personne à enterrer.")],
        ['Alors il faut le chasser.', L('consul', "Avec quoi ? J'ai un garde, une porte et un seau percé.")],
      ),
      L('consul', "Personne n'ira pour toi. Mais personne ne t'empêchera d'y aller, si tu apprends à te défendre."),
      L('consul', `Quatre personnes, ici, ont un métier qui sert hors des murs. Va les voir. Choisis bien : on n'apprend qu'une fois.`),
    ];
    case 'metier-aubree': return [
      L('aubree', "Tu tiens ta fourche comme une chandelle. Mon métier, c'est de rester debout devant les autres."),
      L('aubree', "On attire les coups, on les encaisse, et ceux de derrière rentrent chez eux."),
    ];
    case 'metier-gaucelm': return [
      L('gaucelm', "Marche sans faire craquer les branches, ou va-t'en. Voilà. C'est déjà la moitié du métier."),
      L('gaucelm', "L'autre moitié, c'est l'épieu et les pièges. Une bête à la fois, et vite."),
    ];
    case 'metier-melisende': return [
      L('melisende', "Tu saignes un peu, là. Tiens. Tu vois ? Trois feuilles, et c'est fini."),
      L('melisende', "Je garde les gens en vie. Et quand il le faut, je sais aussi quelles racines font l'inverse."),
    ];
    case 'metier-peirol': return [
      L('peirol', `Un visage neuf ! ${f ? 'Une cliente' : 'Un client'} ? Non ? Dommage. J'enseigne aussi l'art de survivre sans frapper fort.`),
      L('peirol', "Une chanson, et tes amis cognent mieux. Une grimace, et l'ennemi frappe à côté. Tu verras, c'est très malhonnête."),
    ];
    case 'metier-choisi': return [
      L(home?.id ?? 'recit', {
        sergent: "Voilà ton bouclier. Il a déjà servi, il sait quoi faire. Je tiens la porte, toi, tiens les tiens.",
        louvetier: "Prends l'épieu de mon frère. Moi, je garde les bêtes d'ici. Ne le perds pas.",
        herboriste: "Garde la serpe propre, toujours. Je reste pour les malades du bourg. Tu es prêt" + e + ".",
        jongleur: "Trois balles, un sourire et aucun remords ! Je garde l'auberge à l'œil. Enfin, sa cave.",
        paysan: '',
      }[c.trade]),
      L('heros', "Je n'irai pas loin seul" + e + '. Les trois autres accepteront peut-être de m\'aider.'),
      L('recit', "L'auberge sert à dormir et à choisir ses sorts. Et une étoile bleue signale une quête secondaire : la forge, le marché, le jardin."),
    ];

    case 'q-forge-0': return [
      L('forge', "Bérengère. Le fer, le cuir, je travaille tout ce qui résiste. Tu veux une pièce à ta taille ? Alors apprends."),
      ask(
        ["Je n'ai jamais tenu un marteau.", L('forge', "Tant mieux. Tu n'as pas de mauvaises habitudes.")],
        ["Par quoi on commence ?", L('forge', "Par la matière. Toujours.")],
      ),
      L('forge', "Rapporte-moi un minerai de fer. Il en sort de terre au bord des champs, vers l'est."),
    ];
    case 'q-forge-1': return [
      L('forge', "Du bon minerai. Il ira dans mes clous. En échange, voilà de quoi fabriquer ta première pièce."),
      L('forge', "Choisis l'objet, regarde ce qu'il coûte, et frappe. Rien ne casse jamais, ici."),
    ];
    case 'q-forge-2': return [
      L('forge', "Pas mal, pour une première. C'est du commun : solide, et rien de plus."),
      L('forge', "Pour faire mieux, entasser du fer ne suffit pas. Il faut un éclat d'argent, un par pièce. Tiens, en voilà un."),
      L('forge', "Améliore une pièce avec, et choisis ce qu'elle t'apporte. Les routiers en ont parfois sur eux, et le minerai aussi."),
    ];
    case 'q-forge-3': return [
      L('forge', "Peu commun, et fait pour toi. Tu sais presque tout ce que je sais."),
      L('heros', 'Presque ?'),
      L('forge', "Mon maître parlait d'un travail plus fin encore, trempé dans une larme de drac. Je n'en ai jamais vu. Personne n'en a vu."),
    ];
    case 'q-marche-0': return [
      L('marche', "Estève, marchand honnête ! C'est écrit sur la charrette. Dis-moi, tu as de bonnes jambes ?"),
      ask(
        ["Ça dépend pour quoi.", L('marche', "Pour un sac de sel. Rien d'illégal. Cette fois.")],
        ["Combien tu paies ?", L('marche', "Ha ! Toi, tu iras loin. On verra ça à ton retour.")],
      ),
      L('marche', "Ce sel est pour la ferme de ta mère, à l'est du bourg. Livre-le, et je t'apprends à faire affaire."),
    ];
    case 'q-marche-1': return [
      L('mere', "Du sel ? Enfin ! Estève l'avait promis pour la Saint-Jean."),
      L('mere', "Prends ces deux peaux et cette étoffe. Vends-les-lui, et ne le laisse pas te raconter sa vie."),
    ];
    case 'q-marche-2': return [
      L('marche', "Livré, et sans trou dans le sac ! Bien. Maintenant, les affaires."),
      L('marche', "Vends-moi ce que tu as en trop, ou achète ce qui te manque. L'étal change chaque matin."),
    ];
    case 'q-marche-3': return [
      L('marche', "Topé ! Et voilà pour ta course : douze deniers. Ne le répète pas, on me prendrait pour quelqu'un de généreux."),
    ];
    case 'q-simples-0': return [
      L('simples', "Je suis sœur Agnès. Je soigne avec ce que Dieu fait pousser, et ma réserve est vide."),
      ask(
        ["Que te faut-il ?", L('simples', "Peu de chose. Deux sauges, et quelqu'un qui n'ait pas peur de se baisser.")],
        ["On t'a volé tes plantes ?", L('simples', "On me les a demandées. Quatre familles pleurent, ces temps-ci.")],
      ),
      L('simples', "Rapporte-moi deux sauges. Elles aiment le bord des champs, au nord du bourg."),
    ];
    case 'q-simples-1': return [
      L('simples', "Elles sont belles. On les broie, on ajoute un peu de graisse, et cela fait un baume."),
      L('simples', "Prépare-le toi-même. Les mains retiennent mieux que les oreilles."),
    ];
    case 'q-simples-2': return [
      L('simples', "Trois remèdes par combat, pas davantage. Et qui soigne ne frappe pas : choisis ton moment."),
      L('simples', "Prends aussi un antivenin et des sels forts, pour les mauvais jours. Que Dieu te garde."),
    ];
    case 'q-auberge-0': return [
      L('aubergiste', "Entre donc ! Ermessinde, patronne. Tu as les jambes qui tremblent et du sang sur la manche."),
      ask(
        ["Ce n'est rien.", L('aubergiste', "C'est ce que disent tous ceux qu'on me ramène sur une planche.")],
        ["J'ai connu des jours meilleurs.", L('aubergiste', "Et tu en connaîtras d'autres, si tu dors.")],
      ),
      L('aubergiste', "Chaque combat fatigue, chaque longue marche aussi. Quand on est épuisé, on encaisse moins bien, et on finit par tomber."),
      L('aubergiste', "Manger et bivouaquer aident à tenir. Mais seul un vrai lit remet d'aplomb. La première nuit, c'est pour moi."),
    ];
    case 'q-auberge-1': return [
      L('aubergiste', "Voilà une meilleure mine ! Dormir soigne tout, efface la fatigue et fixe ce que tu as appris."),
      L('aubergiste', "Regarde ta fatigue avant de t'éloigner. Et prends ces rations : sur la route, un repas vaut mieux qu'un regret."),
    ];
    case 'ferme-forge': return [L('forge', "Reviens quand tu auras un métier. Je ne forge pas pour une fourche.")];
    case 'ferme-marche': return [L('marche', "Tu n'as pas la tête de quelqu'un qui achète. Plus tard, peut-être ?")];
    case 'ferme-simples': return [L('simples', "Que Dieu te garde. Tu sembles avoir plus urgent que des tisanes.")];
    case 'avant-aubree': return [L('aubree', "La porte reste ouverte jusqu'à la nuit. Ne m'oblige pas à venir te chercher.")];
    case 'avant-gaucelm': return [L('gaucelm', 'Hm. Tu fais fuir le gibier.')];
    case 'avant-melisende': return [L('melisende', 'Attention à mes sauges, tu marches dessus.')];
    case 'avant-peirol': return [L('peirol', "Une pièce, et je te chante ta gloire. Deux, et j'attends que tu l'aies gagnée.")];

    case 'occupe-aubree': return [L('aubree', "Finis ce que tu as commencé. On ne laisse pas une ronde à moitié.")];
    case 'occupe-gaucelm': return [L('gaucelm', 'Une piste à la fois.')];
    case 'occupe-melisende': return [L('melisende', "Tu as déjà quelqu'un à aider. Reviens après, je ne bouge pas.")];
    case 'occupe-peirol': return [L('peirol', "Tu es déjà pris" + e + " ? On me l'avait dit : les meilleurs partent toujours.")];

    case 'reste-aubree': return [L('aubree', "Bouclier haut, pieds écartés. Tu t'en sors bien.")];
    case 'reste-gaucelm': return [L('gaucelm', "L'épieu te va. Je n'ai rien dit.")];
    case 'reste-melisende': return [L('melisende', 'Reviens quand ta besace est vide, ou quand ta tête est pleine.')];
    case 'reste-peirol': return [L('peirol', "On murmure des choses sur toi, à l'auberge. J'en ai inventé la moitié.")];

    case 'cas-aubree': return [
      L('aubree', "Un de mes gardes n'est pas rentré de sa ronde, à l'ouest des champs. Le consul dit : le drac. Moi, je dis : montre-moi."),
      ask(
        ["Je viens avec toi.", L('aubree', "C'est moi qui viens avec toi. Quelqu'un doit te ramener.")],
        ["Et la porte ?", L('aubree', "Elle est en chêne. Elle tiendra deux heures sans moi.")],
      ),
    ];
    case 'lieu-aubree': return [
      L('aubree', "Sa pique, cassée en deux. Et là... des loups. Ils ont faim, et nous sommes entre eux et le troupeau."),
      L('aubree', 'Derrière moi !'),
    ];
    case 'fin-aubree': return [
      L('recit', "Dans l'herbe, un bout de corde, tranché net."),
      L('aubree', "Un nœud de charretier. Mon garde a été ligoté. Un drac ne fait pas de nœuds."),
      ask(
        ["Des hommes, alors.", L('aubree', "Des hommes. J'aurais préféré le drac.")],
        ['Il est peut-être encore en vie.', L('aubree', "Alors on le retrouve. Lui et ta sœur.")],
      ),
      L('aubree', 'Je reste avec toi jusqu\'au bout.'),
    ];

    case 'cas-gaucelm': return [
      L('gaucelm', "On me paie pour des loups. Mais à l'ouest de la forêt, il y a des traces que je n'aime pas."),
      ask(
        ["Tu as peur du drac ?", L('gaucelm', "Mon grand-père l'a vu. Alors oui. Prends tes affaires.")],
        ["Qu'est-ce qui cloche ?", L('gaucelm', "Elles sont trop belles. Une bête, ça marche mal. Viens voir.")],
      ),
    ];
    case 'lieu-gaucelm': return [
      L('gaucelm', "Là. Cinq empreintes. Regarde la griffe du milieu : ébréchée, partout pareil."),
      L('gaucelm', "Chut. La meute est revenue. Elle n'a plus peur de rien, celle-là."),
    ];
    case 'fin-gaucelm': return [
      L('gaucelm', "C'est du bois. Une patte sculptée, au bout d'un bâton. On s'est moqué de moi."),
      ask(
        ["Quelqu'un veut qu'on croie au drac.", L('gaucelm', "Et qu'on n'aille pas regarder. Ça marchait.")],
        ['Ton grand-père aussi, alors ?', L('gaucelm', "Mon grand-père savait compter les griffes. Laisse-le tranquille.")],
      ),
      L('gaucelm', "Je veux voir la tête du sculpteur. Je viens."),
    ];

    case 'cas-melisende': return [
      L('melisende', "Une patiente m'a rapporté une fleur, cueillie dans la forêt. C'est une fleur de rivière. Elle n'a rien à faire là-bas."),
      ask(
        ["Une graine, portée par le vent ?", L('melisende', "Elle pousse dans la vase, sous l'eau. Le vent n'y descend pas.")],
        ['Tu veux que je t\'accompagne ?', L('melisende', "Je veux bien. Et j'aimerais que tu n'en parles à personne, pour l'instant.")],
      ),
    ];
    case 'lieu-melisende': return [
      L('melisende', "Elle est là. La terre est mouillée, tout autour. Et cette chaussure d'enfant..."),
      L('recit', "Un homme en capuche sort de derrière un tronc. Il surveillait l'endroit."),
    ];
    case 'fin-melisende': return [
      L('melisende', "Il ne savait rien de la fleur. Il en avait peur, lui aussi. Je l'ai vu dans ses yeux."),
      ask(
        ["Qui l'a plantée, alors ?", L('melisende', "Personne. C'est bien ce qui m'inquiète.")],
        ['Tu en sais plus que tu ne dis.', L('melisende', "Peut-être. Laisse-moi être sûre avant de te faire peur.")],
      ),
      L('melisende', "Je viens avec vous. Il y a quelque chose dans cette rivière, et ce n'est pas qu'une histoire d'hommes."),
    ];

    case 'cas-peirol': return [
      L('peirol', "J'ai une rumeur toute fraîche ! Des routiers, à l'est de la forêt, qui boivent du vin qu'ils ne peuvent pas payer."),
      ask(
        ["Et tu me la vends combien ?", L('peirol', "Cadeau. Je leur dois de l'argent, et je préférerais qu'ils l'oublient.")],
        ['Allons les écouter.', L('peirol', "Écouter, parfaitement ! De loin. De très loin.")],
      ),
    ];
    case 'lieu-peirol': return [
      L('recit', "Deux voix, derrière les arbres. « ... encore un qui a lâché. À la mine, il manque toujours des bras. »"),
      L('peirol', "La mine ? Quelle... atchoum !"),
      L('recit', 'Le chien se met à gronder.'),
    ];
    case 'fin-peirol': return [
      L('peirol', "Tu as vu ? Je les ai attirés. C'était mon plan depuis le début."),
      ask(
        ["Tu as éternué.", L('peirol', "Avec beaucoup de talent.")],
        ['Bien joué.', L('peirol', "On ne me dit jamais ça. Redis-le ? Non ? Tant pis.")],
      ),
      L('peirol', "Une mine où il manque des bras, et un bourg où il manque des gens. Même moi, je sais compter. Je te suis."),
    ];

    case 'synthese-appel': return [
      L('heros', 'Trois indices, et tous disent la même chose. Le consul doit entendre ça.'),
    ];
    case 'synthese': return [
      L('consul', 'Parle. Je t\'écoute.'),
      ...MATES.filter((m) => c.story.cases[m.id] === 'faite').map((m) => L(c.partyIds.includes(m.id) ? m.id : 'heros', m.clue)),
      ask(
        ["Le drac n'existe pas.", L('consul', "J'ai enterré l'affaire quatre fois, par peur d'un conte. Dieu me pardonne.")],
        ["Tout n'est pas expliqué.", L('consul', "Non. Mais commençons par les hommes : eux, on peut les arrêter.")],
      ),
      L('consul', "Une vieille mine d'argent, au nord. L'entrée est perdue depuis mon enfance. Ceux qui la gardent, eux, la connaissent."),
      L('consul', 'On a vu deux hommes armés là où le sentier se resserre, au nord de la forêt. Fais-les parler.'),
    ];
    case 'lieu-lames': return [
      L('recit', 'Deux routiers en armes barrent le sentier. Derrière eux, des traces de chariot.'),
      ask(
        ["Où est la mine ?", L('recit', "Le plus grand sourit et tire son épée. C'est une réponse.")],
        ["On cherche du travail.", L('recit', "« Tombez bien. On vous mettra les fers en arrivant. » Les épées sortent.")],
      ),
    ];
    case 'fin-lames': return [
      L('recit', "Le survivant lâche son arme. « L'entrée est sous les rochers, passé le pont. Le chef a la clé des fers. »"),
      L('heros', "Il y a une fille, Azalaïs. Elle est là-bas ?"),
      L('recit', "« Celle-là, ce n'est pas nous. On l'a trouvée au bord de l'eau, une fois. Le lendemain, il n'y avait plus que la vase. »"),
      L('heros', "Si ce n'est pas eux... alors qui ?"),
      L('recit', 'Fin de la première partie. À suivre : la mine.'),
    ];
  }
}

/** Dialogue à lancer quand on parle à quelqu'un. */
export function talk(npc: NpcId, c: Cast): DialogueId {
  const { story } = c;
  if (npc === 'mere') return 'mere';
  if (npc === 'consul') return story.stage === 'consul' ? 'consul' : story.stage === 'synthese' ? 'synthese' : 'consul-attente';
  // Une fois ouverts, les commerçants passent par side.ts.
  if (npc === 'forge' || npc === 'marche' || npc === 'simples') return `ferme-${npc}`;
  const m = mate(npc);
  if (story.stage === 'panier' || story.stage === 'consul') return `avant-${npc}`;
  if (story.stage === 'metier') return `metier-${npc}`;
  if (m.trade === c.trade) return `reste-${npc}`;
  if (activeCase(story)) return `occupe-${npc}`;
  return `cas-${npc}`;
}

/** Conséquence d'un dialogue terminé, pour l'interface. */
export type Outcome = { type: 'combat'; fight: FightId } | { type: 'metier'; trade: ClassId } | { type: 'rejoint'; mate: MateId } | { type: 'commerce'; shop: ShopId } | { type: 'auberge' } | null;

/** Applique la fin d'un dialogue à l'histoire. */
export function finish(id: DialogueId, story: Story): Outcome {
  if (story.queue[0] === id) story.queue.shift();
  switch (id) {
    case 'lieu-panier': return { type: 'combat', fight: 'panier' };
    case 'lieu-lames': return { type: 'combat', fight: 'lames' };
    case 'fin-panier': if (story.stage === 'panier') story.stage = 'consul'; return null;
    case 'consul': if (story.stage === 'consul') story.stage = 'metier'; return null;
    case 'synthese': if (story.stage === 'synthese') story.stage = 'lames'; return null;
    case 'fin-lames': if (story.stage === 'lames') story.stage = 'fin'; return null;
  }
  const [kind, who] = id.split('-') as [string, MateId];
  const m = MATES.find((x) => x.id === who);
  if (!m) return null;
  if (kind === 'metier') return { type: 'metier', trade: m.trade };
  if (kind === 'cas' && story.cases[who] === 'attente') { story.cases[who] = 'encours'; return { type: 'rejoint', mate: who }; }
  if (kind === 'lieu') return { type: 'combat', fight: `cas-${who}` };
  if (kind === 'fin' && story.cases[who] === 'encours') {
    story.cases[who] = 'faite';
    if (casesDone(story) >= 3) { story.stage = 'synthese'; story.queue.push('synthese-appel'); }
  }
  return null;
}

/** Le héros a choisi son métier. */
export function tradeChosen(story: Story) {
  if (story.stage !== 'metier') return;
  story.stage = 'enquetes';
  story.queue.push('metier-choisi');
}

/** Un combat de l'histoire est gagné : sa suite est mise en file, donc sauvegardée. */
export function fightWon(id: FightId, story: Story) {
  const next: DialogueId = id === 'panier' ? 'fin-panier' : id === 'lames' ? 'fin-lames' : `fin-${id.slice(4) as MateId}`;
  if (!story.queue.includes(next)) story.queue.push(next);
}
/** Expérience bonus d'une étape de l'histoire. */
export const STORY_XP: Record<string, number> = { panier: 12, lames: 60 };
export const storyXp = (id: FightId) => STORY_XP[id] ?? 30;
