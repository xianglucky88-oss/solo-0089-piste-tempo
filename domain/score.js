export function addPoint(score, point) {
  return score.map((total, side) => total + Number(point === side));
}
