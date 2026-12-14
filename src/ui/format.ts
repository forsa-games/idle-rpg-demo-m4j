// Formatação de números da interface (abreviação + valor exato no tooltip).
const BR = (n: number, d = 1) => n.toFixed(d).replace('.', ',');
/** 12.345 · 1,2 mi · 3,4 bi · 5,6 tri · 7,8 qa */
export function fmtNum(n: number) {
  const a = Math.abs(n);
  if (a >= 1e15) return `${BR(n / 1e15)} qa`;
  if (a >= 1e12) return `${BR(n / 1e12)} tri`;
  if (a >= 1e9) return `${BR(n / 1e9)} bi`;
  if (a >= 1e6) return `${BR(n / 1e6)} mi`;
  if (a >= 1e4) return `${BR(n / 1e3)} mil`;
  return Math.round(n).toLocaleString('pt-BR');
}
/** valor exato (para tooltip) */
export const fmtExact = (n: number) => Math.round(n).toLocaleString('pt-BR');
