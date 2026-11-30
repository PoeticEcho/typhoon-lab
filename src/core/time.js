export function elapsedTime(hours) {
  const minutes = Math.round(hours * 60);
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  return hh + "시 " + mm + "분";
}
