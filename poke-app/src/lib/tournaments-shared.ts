// Poke KBT · src/lib/tournaments-shared.ts
// Partes de los torneos que usan tanto el servidor como el navegador.
/** Tamaño del cuadro: la potencia de 2 igual o mayor que el número de inscritos. */
export const bracketSize = (n: number) => { let s = 2; while (s < n) s *= 2; return s; };
export const roundName = (round: number, rounds: number) => {
  const left = rounds - round;
  return left === 0 ? "Final" : left === 1 ? "Semifinales" : left === 2 ? "Cuartos de final" : `Ronda ${round}`;
};
