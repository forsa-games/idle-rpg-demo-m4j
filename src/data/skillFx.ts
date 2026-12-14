// Duração (s) da animação de cada habilidade — o motor usa como ttl do evento
// e o renderer (renderer/skillFx.ts) anima de 0 a 1 nesse tempo.
export const SKILL_FX_TTL: Record<string, number> = {
  // Espadachim
  bash: 0.45, whirl: 0.55, holy: 0.65, quake: 0.75, hammer: 0.75, consecrate: 0.95, judgment: 0.85, cataclysm: 0.95,
  conquest: 0.85, warcry: 0.9, divinewrath: 0.95, ragnarok: 1.05,
  // Mago
  fireball: 0.6, frostnova: 0.65, meteor: 0.85, storm: 0.95, comet: 0.85, prism: 0.95, starfall: 0.95, rift: 0.95,
  genesis: 0.95, voidstorm: 1.0, supernova: 1.05, blackhole: 1.1,
  // Arqueiro
  double: 0.45, rain: 0.85, snipe: 0.5, frenzy: 0.85, pierceshot: 0.6, volley: 0.75, deathmark: 0.75, shadowrain: 0.85,
  soulreap: 0.7, phantomvolley: 0.85, eclipseshot: 0.75, darksun: 1.0,
};
