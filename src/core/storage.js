import { MODEL_VERSION } from "./simulation.js";
const KEY = "typhoon-bada:fieldbook:1";
function clean(value) {
  const obj = value && typeof value === "object" ? value : {};
  const complete = [];
  for (let i = 1; i <= 5 && obj.complete?.includes(i); i++) complete.push(i);
  return {
    complete,
    entries: Array.isArray(obj.entries)
      ? obj.entries.filter((e) => e && e.key && e.a && e.b).slice(0, 8)
      : [],
    sound: obj.sound !== false,
    sessions:
      obj.sessions && typeof obj.sessions === "object" ? obj.sessions : {},
    tutorialSeen: obj.tutorialSeen === true,
  };
}
export function readBook() {
  try {
    return clean(JSON.parse(localStorage.getItem(KEY) || "null"));
  } catch {
    return clean(null);
  }
}
export function saveBook(book) {
  try {
    localStorage.setItem(KEY, JSON.stringify(book));
    return true;
  } catch {
    return false;
  }
}
export function markComplete(book, id) {
  if (id === book.complete.length + 1) book.complete.push(id);
  saveBook(book);
}
export function recordEntry(book, entry) {
  book.entries = [
    { ...entry, version: MODEL_VERSION, date: Date.now() },
    ...book.entries.filter((e) => e.key !== entry.key),
  ].slice(0, 8);
  saveBook(book);
}
