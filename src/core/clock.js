import { simulate } from "./simulation.js";
let worker = null,
  counter = 0;
const waiting = new Map();
function direct(list) {
  return list.map((q) => simulate(q.run, q.hour));
}
export function framesFor(requests) {
  if (typeof Worker === "undefined") return Promise.resolve(direct(requests));
  if (!worker) {
    try {
      worker = new Worker(new URL("./worker.js", import.meta.url), {
        type: "module",
      });
      worker.onmessage = ({ data }) => {
        const request = waiting.get(data.id);
        if (!request) return;
        waiting.delete(data.id);
        request.resolve(data.error ? direct(request.requests) : data.frames);
      };
      worker.onerror = () => {
        worker?.terminate();
        worker = null;
        for (const request of waiting.values())
          request.resolve(direct(request.requests));
        waiting.clear();
      };
    } catch {
      return Promise.resolve(direct(requests));
    }
  }
  const id = ++counter;
  return new Promise((resolve) => {
    waiting.set(id, { resolve, requests });
    worker.postMessage({ id, requests });
  });
}
