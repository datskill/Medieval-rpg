import { ENCOUNTERS } from '../src/engine/data';
import { createParty, invest, levelUp } from '../src/engine/progression';
import { careful, naive, play } from './bot';

export const BUILD: Record<string, string[]> = {
  paysan: [],
  sergent: ['bouclier', 'mur', 'bouclier', 'provocation', 'provocation', 'mur', 'ligne'],
  louvetier: ['epieu', 'battue', 'miseAMort', 'epieu', 'battue', 'miseAMort', 'battue'],
  herboriste: ['belladone', 'cataplasme', 'sels', 'cataplasme', 'tisane', 'belladone', 'tisane'],
  jongleur: ['passepasse', 'chant', 'chant', 'passepasse', 'moquerie', 'passepasse', 'moquerie'],
};

export function partyAt(level: number, spend = true) {
  const party = createParty();
  for (const h of party) for (let l = 1; l < level; l++) { levelUp(h); if (spend) invest(h, BUILD[h.classId][l - 1]); }
  return party;
}

export function table(n = 400) {
  return ENCOUNTERS.map((e, i) => {
    const level = Math.min(8, i + 1);
    const run = (bot: typeof careful, spend: boolean) => {
      let win = 0, rounds = 0, hp = 0, downs = 0;
      for (let k = 0; k < n; k++) {
        const s = play(partyAt(level, spend), i, k * 7919 + i, bot);
        if (s.outcome === 'victoire') win++;
        rounds += s.round;
        hp += s.heroes.reduce((a, h) => a + h.hp / h.maxHp, 0) / 4;
        downs += s.heroes.filter((h) => h.hp <= 0).length;
      }
      return { win: win / n, rounds: rounds / n, hp: hp / n, downs: downs / n };
    };
    return { title: e.title, careful: run(careful, true), naive: run(naive, false) };
  });
}
