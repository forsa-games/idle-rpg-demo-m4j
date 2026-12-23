// Status base dos monstros ficam em data/biomes.ts (por cenário).
// A força por fase vem de data/pace.ts (CURVE); aqui só a defesa, que cresce devagar.
/** +defesa por fase dos monstros comuns (× a defesa da definição). */
export const DEF_SCALE_PER_LEVEL = 0.02;
export const monsterDefMul = (level: number) => 1 + (level - 1) * DEF_SCALE_PER_LEVEL;
/** Defesa dos chefes por fase. */
export const bossDefMul = (g: number) => 1 + (g - 1) * 0.01;
