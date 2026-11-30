import assert from "node:assert/strict";
import test from "node:test";
import {createEngine, validateSpeech} from "../public/tts/engine.js";

test("voice IDs use the original defaults and reject invalid generation parameters", () => {
  assert.deepEqual(validateSpeech({text:"  안녕! ",voice:"mongsil"}), {text:"안녕!",voice:"mongsil",speed:1.03});
  assert.equal(validateSpeech({text:"안녕"}).speed,0.98);
  for (const input of [{text:" "},{text:"a".repeat(601)},{text:"안녕",voice:"toString"},{text:"안녕",speed:"1.0"}]) {
    assert.throws(() => validateSpeech(input), RangeError);
  }
});

test("parallel callers reuse the model, keep distinct voices, and preserve decimal units", async () => {
  let loads = 0;
  const calls = [];
  const generate = createEngine({
    device:"cpu",
    loadRuntime:async () => ({
      env:{},
      pipeline:async () => {
        loads++;
        return async (text, options) => {
          calls.push([text, options.speaker_embeddings.split("/").at(-1)]);
          return {audio:new Float32Array([0,0.4,-0.4]),sampling_rate:44100};
        };
      }
    }),
    loadEncoder:async () => ({
      Mp3Encoder:class {
        encodeBuffer() {return new Uint8Array([1]);}
        flush() {return new Uint8Array([2]);}
      }
    }),
  });
  const results = await Promise.all([
    generate({text:"실험 A의 바다는 27.5°C예요.", voice:"mori"}),
    generate({text:"따뜻한 바다야!", voice:"mongsil"}),
  ]);
  assert.equal(loads,1);
  assert.deepEqual(calls,[
    ["<ko>실험 에이의 바다는 섭씨 27.5도예요.</ko>","M1.bin"],
    ["<ko>따뜻한 바다야!</ko>","F1.bin"]
  ]);
  for (const result of results) {
    assert.equal(result.type,"audio/mpeg");
    assert.deepEqual([...new Uint8Array(await result.arrayBuffer())],[1,2]);
  }
});
