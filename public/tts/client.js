import {validateSpeech} from "./engine.js";
export {voices, maxLength} from "./engine.js";

let worker;
let nextId = 0;
const pending = new Map();

function startWorker() {
  const instance = new Worker(new URL("./worker.js", import.meta.url), {type:"module"});
  instance.onmessage = ({data}) => {
    const job = pending.get(data.id);
    if (!job) return;
    if (data.progress) {
      job.onProgress?.(data.progress);
      return;
    }
    pending.delete(data.id);
    if (data.error) job.reject(new Error(data.error));
    else job.resolve(data.blob);
  };
  instance.onerror = () => {
    instance.terminate();
    worker = null;
    for (const job of pending.values()) job.reject(new Error("브라우저에서 음성 생성기를 열지 못했어요."));
    pending.clear();
  };
  return instance;
}

/** Generate an audio/mpeg Blob in a browser. Multiple requests run in order. */
export async function synthesize(input, {onProgress} = {}) {
  const speech = validateSpeech(input);
  worker ??= startWorker();
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, {resolve, reject, onProgress});
    worker.postMessage({id, input:speech});
  });
}
