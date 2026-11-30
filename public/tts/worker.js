import {createEngine} from "./engine.js";

const generate = createEngine({
  loadRuntime: () => import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js"),
  loadEncoder: () => import("https://cdn.jsdelivr.net/npm/@breezystack/lamejs@1.2.7/dist/lamejs.js"),
  device:"wasm",
});
self.onmessage = async ({data:{id, input}}) => {
  try {
    const blob = await generate(input, progress => {
      const {phase, status, file, loaded, total, current} = progress;
      self.postMessage({id, progress:{phase, status, file, loaded, total, current}});
    });
    self.postMessage({id, blob});
  } catch (error) {
    self.postMessage({id, error:error instanceof RangeError ? error.message : "음성 생성에 실패했어요. 연결을 확인한 뒤 다시 시도해 주세요."});
  }
};
