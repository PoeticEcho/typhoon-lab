import { simulate } from "./simulation.js";
self.onmessage = ({ data }) => {
  const { id, requests } = data;
  try {
    self.postMessage({
      id,
      frames: requests.map((q) => simulate(q.run, q.hour)),
    });
  } catch {
    self.postMessage({ id, error: true });
  }
};
