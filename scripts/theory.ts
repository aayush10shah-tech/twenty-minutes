/**
 * The textbook answer for the average wait in a line with `c` registers, random arrivals and random service
 * (M/M/c, the Erlang C formula). Used only to check the simulator.
 */
export function erlangWait(arrivalsPerSecond: number, secondsEach: number, c: number): number {
  const load = arrivalsPerSecond * secondsEach; // registers kept busy on average
  let term = 1;
  let sum = 1;
  for (let k = 1; k < c; k += 1) {
    term *= load / k;
    sum += term;
  }
  const busy = ((term * load) / c) * (c / (c - load));
  const chanceOfWaiting = busy / (sum + busy);
  return (chanceOfWaiting * secondsEach) / (c - load);
}

/** One register, every student exactly the same time (M/D/1). */
export const fixedWait = (arrivalsPerSecond: number, secondsEach: number) => {
  const load = arrivalsPerSecond * secondsEach;
  return (load * secondsEach) / (2 * (1 - load));
};
