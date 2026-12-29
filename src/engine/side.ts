import { BASES, type Cost, type Material } from './gear';
import { addItem, RULES, type Journey } from './journey';
import { INN_DOOR, NODES, type ItemId, type Point } from './map';
import { SHOPS, shopsOpen, type DialogueId, type Outcome, type ShopId, type SideId } from './story';
import { owned, pay } from './town';

/** Étape d'une quête d'introduction. Absente : pas encore proposée. */
export const DONE = 9;
export interface SideQuest { shop: SideId; name: string; steps: Record<number, string>; done: string }
export const SIDE: SideQuest[] = [
  {
    shop: 'auberge', name: 'Une nuit au chaud', done: 'Tu sais que chaque combat fatigue, et où te reposer.',
    steps: { 1: "Dors à l'auberge pour effacer la fatigue" },
  },
  {
    shop: 'forge', name: 'La première pièce', done: 'Tu sais fabriquer et améliorer une pièce.',
    steps: { 1: 'Rapporte un minerai de fer à Bérengère', 2: 'Fabrique un objet à la forge', 3: "Fais une pièce peu commune avec l'éclat d'argent" },
  },
  {
    shop: 'marche', name: 'Le sel de la ferme', done: "Tu sais vendre et acheter chez Estève.",
    steps: { 1: 'Livre le sac de sel à ta mère, à la ferme', 2: 'Retourne voir Estève au marché', 3: "Vends ou achète quelque chose à l'étal" },
  },
  {
    shop: 'simples', name: 'Les mains retiennent', done: 'Tu sais préparer des remèdes.',
    steps: { 1: 'Rapporte deux sauges à sœur Agnès', 2: 'Prépare un remède au jardin' },
  },
];
export const stepOf = (j: Journey, shop: SideId) => j.story?.side?.[shop];
const set = (j: Journey, shop: SideId, step: number) => { j.story!.side = { ...j.story!.side, [shop]: step }; j.story!.lastSide = shop; };
export const sideStep = (j: Journey, q: SideQuest) => q.steps[stepOf(j, q.shop) ?? 0];
/** Quêtes secondaires en cours, la dernière avancée en tête. */
export const activeSides = (j: Journey) => SIDE.filter((q) => (stepOf(j, q.shop) ?? DONE) < DONE)
  .sort((a, b) => Number(b.shop === j.story?.lastSide) - Number(a.shop === j.story?.lastSide));

const NEED: Partial<Record<SideId, [Material, number]>> = { forge: ['fer', 1], simples: ['sauge', 2] };
const gathered = (j: Journey, shop: SideId) => { const n = NEED[shop]; return !!n && owned(j, n[0]) >= n[1]; };

/** Dialogue de quête à lancer avec un commerçant, ou null pour ouvrir sa boutique. */
export function shopTalk(shop: ShopId, j: Journey): DialogueId | null {
  if (!shopsOpen(j.story!)) return `ferme-${shop}`;
  const step = stepOf(j, shop);
  if (step === undefined) return `q-${shop}-0`;
  if (shop === 'marche') return step === 2 ? 'q-marche-2' : null;
  return step === 1 && gathered(j, shop) ? `q-${shop}-1` : null;
}
/** Une livraison attend la mère du héros. */
export const motherTalk = (j: Journey): DialogueId | null => (stepOf(j, 'marche') === 1 ? 'q-marche-1' : null);

const shopPos = (s: SideId): Point => (s === 'auberge' ? INN_DOOR : SHOPS.find((x) => x.id === s)!.pos);
/** L'aubergiste accueille le héros à sa première visite, une fois son métier choisi. */
export const innTalk = (j: Journey): DialogueId | null => (j.story && shopsOpen(j.story) && stepOf(j, 'auberge') === undefined ? 'q-auberge-0' : null);
/** Commerçants qui ont une quête à proposer. */
export const sideOffers = (j: Journey): Point[] => (j.story && shopsOpen(j.story) ? SIDE.filter((q) => stepOf(j, q.shop) === undefined).map((q) => shopPos(q.shop)) : []);

/** Où aller pour les quêtes secondaires en cours. */
export function sideGoals(j: Journey, mother: Point): Point[] {
  return activeSides(j).flatMap((q) => {
    if (q.shop === 'marche') return [stepOf(j, 'marche') === 1 ? mother : shopPos('marche')];
    const need = NEED[q.shop];
    if (!need || stepOf(j, q.shop) !== 1 || gathered(j, q.shop)) return [shopPos(q.shop)];
    // La plante ou le minerai le plus proche encore disponible, hors de la rive barrée.
    const near = NODES.filter((n) => n.item === need[0] && n.y > 12 && !j.trip.gathered.includes(n.id));
    return near.sort((a, b) => b.y - a.y).slice(0, 1).map(({ x, y }) => ({ x, y }));
  });
}

/** Accessoire de la leçon, adapté au métier du héros. */
export const lessonBase = (j: Journey) => ({ force: 'bague1', adresse: 'lacet1', esprit: 'amulette1' })[
  ({ paysan: 'force', sergent: 'force', louvetier: 'adresse', jongleur: 'adresse', herboriste: 'esprit' } as const)[j.party[0].classId]];
const give = (j: Journey, cost: Cost) => (Object.entries(cost) as [ItemId, number][]).forEach(([id, n]) => addItem(j, id, n));

/** Effets d'un dialogue de quête secondaire. */
export function finishSide(id: DialogueId, j: Journey): Outcome {
  const kit = BASES.find((b) => b.id === lessonBase(j))!.cost;
  switch (id) {
    case 'q-auberge-0': set(j, 'auberge', 1); j.coins += RULES.innPrice; return { type: 'auberge' };
    case 'q-auberge-1': if (stepOf(j, 'auberge') === 1) { set(j, 'auberge', DONE); j.rations += 5; j.xp += SIDE_XP; } return null;
    case 'q-forge-0': set(j, 'forge', 1); return null;
    case 'q-marche-0': set(j, 'marche', 1); return null;
    case 'q-simples-0': set(j, 'simples', 1); return null;
    case 'q-forge-1':
      if (stepOf(j, 'forge') !== 1) return null;
      pay(j, { fer: 1 });
      give(j, kit); j.coins += 2;
      set(j, 'forge', 2);
      return { type: 'commerce', shop: 'forge' };
    case 'q-forge-2':
      if (stepOf(j, 'forge') !== 2) return null;
      give(j, { ...kit, argent: 1 }); j.coins += 2;
      set(j, 'forge', 3);
      return { type: 'commerce', shop: 'forge' };
    case 'q-forge-3': if (stepOf(j, 'forge') === 3) { set(j, 'forge', DONE); j.xp += SIDE_XP; } return null;
    case 'q-marche-1':
      if (stepOf(j, 'marche') !== 1) return null;
      give(j, { peau: 2, etoffe: 1 });
      set(j, 'marche', 2);
      return null;
    case 'q-marche-2': if (stepOf(j, 'marche') === 2) set(j, 'marche', 3); return { type: 'commerce', shop: 'marche' };
    case 'q-marche-3': if (stepOf(j, 'marche') === 3) { set(j, 'marche', DONE); j.coins += 12; j.xp += SIDE_XP; } return null;
    case 'q-simples-1': if (stepOf(j, 'simples') === 1) set(j, 'simples', 2); return { type: 'commerce', shop: 'simples' };
    case 'q-simples-2':
      if (stepOf(j, 'simples') !== 2) return null;
      set(j, 'simples', DONE); j.xp += SIDE_XP;
      j.remedies.antivenin = (j.remedies.antivenin ?? 0) + 1;
      j.remedies.reveil = (j.remedies.reveil ?? 0) + 1;
      return null;
    default: return null;
  }
}
export const SIDE_XP = 30;

/** Ce que le joueur vient de faire dans une boutique : la suite se raconte au retour sur la carte. */
export function shopEvent(j: Journey, what: 'fabrique' | 'peuCommun' | 'commerce' | 'remede' | 'nuit') {
  if (!j.story) return;
  const next: DialogueId | null = what === 'fabrique' && stepOf(j, 'forge') === 2 ? 'q-forge-2'
    : what === 'peuCommun' && stepOf(j, 'forge') === 3 ? 'q-forge-3'
      : what === 'commerce' && stepOf(j, 'marche') === 3 ? 'q-marche-3'
        : what === 'remede' && stepOf(j, 'simples') === 2 ? 'q-simples-2'
          : what === 'nuit' && stepOf(j, 'auberge') === 1 ? 'q-auberge-1' : null;
  if (next && !j.story.queue.includes(next)) j.story.queue.push(next);
}

/** Consigne affichée dans la boutique pendant la leçon. */
export function lesson(j: Journey, shop: ShopId): string | null {
  const told = j.story?.queue.some((q) => q.startsWith(`q-${shop}`));
  if (told) return shop === 'forge' && stepOf(j, 'forge') === 2 ? 'Bien joué ! Appuie sur « Partir » : Bérengère a quelque chose pour toi.' : 'Bien joué ! Appuie sur « Partir » pour terminer la quête.';
  const step = stepOf(j, shop);
  if (shop === 'forge' && step === 2) return 'Leçon : choisis le premier objet, puis « Fabriquer ». Un coût en vert : tu as tout ce qu\'il faut.';
  if (shop === 'forge' && step === 3) return "Leçon : améliore un objet. L'éclat d'argent le rend peu commun, et tu choisis son bonus.";
  if (shop === 'marche' && step === 3) return "Leçon : ouvre « Vendre » pour céder tes peaux, ou achète un article de l'étal.";
  if (shop === 'simples' && step === 2) return 'Leçon : prépare un baume avec tes deux sauges.';
  return null;
}
