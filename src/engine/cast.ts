import type { Journey } from './journey';
import type { Cast } from './story';

/** Vue de la partie dont l'histoire a besoin. */
export function castOf(j: Journey): Cast {
  const h = j.party[0];
  return { story: j.story!, trade: h.classId, name: h.name, gender: h.gender ?? 'm', race: h.race, partyIds: j.party.map((x) => x.id), zone: j.zone ?? 'pays', beaten: j.trip.defeated, nights: j.nights };
}
