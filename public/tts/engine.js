export const model = "onnx-community/Supertonic-TTS-2-ONNX";
export const revision = "a9fadf0385d1e972d961a35aeb4ad77225c3bc89";
export const voices = Object.freeze({
  mori: Object.freeze({name:"모리", preset:"M1", speed:0.98}),
  mongsil: Object.freeze({name:"몽실", preset:"F1", speed:1.03}),
});
export const maxLength = 600;

export function validateSpeech(input) {
  if (typeof input?.text !== "string" || !input.text.trim())
    throw new RangeError("읽을 대사를 입력해 주세요.");
  const text = input.text.trim().normalize("NFC");
  if (text.length > maxLength) throw new RangeError("대사는 " + maxLength + "자까지 입력할 수 있어요.");
  const voice = input.voice ?? "mori";
  if (!Object.hasOwn(voices, voice)) throw new RangeError("voice는 mori 또는 mongsil이어야 해요.");
  const speed = input.speed ?? voices[voice].speed;
  if (!Number.isFinite(speed) || speed < 0.8 || speed > 1.2)
    throw new RangeError("속도는 0.8에서 1.2 사이의 숫자로 입력해 주세요.");
  return {text, voice, speed};
}

function spokenText(text) {
  return text.replace(/<[^<>]*>/g, " ").replace(/[<>]/g, " ")
    .replace(/(-?\d+(?:\.\d+)?)\s*m\/s/g, "초속 $1미터")
    .replace(/초속\s*(\d+(?:\.\d+)?)\s*m(?![a-z/])/gi, "초속 $1미터")
    .replace(/(-?\d+(?:\.\d+)?)\s*°C/g, "섭씨 $1도")
    .replace(/(\d+(?:\.\d+)?)\s*hPa/gi, "$1헥토파스칼")
    .replace(/(\d+(?:\.\d+)?)\s*km/g, "$1킬로미터")
    .replace(/실험\s*A\b/g, "실험 에이").replace(/실험\s*B\b/g, "실험 비")
    .replace(/(\d+(?:\.\d+)?)\s*%/g, "$1퍼센트")
    .replace(/\s+·\s+/g, ", ").replace(/\bKST\b/g, "한국 시간");
}

function speechChunks(text) {
  const pieces = spokenText(text).split(/(?<=[.!?。！？])\s+|\n+/u);
  const chunks = [];
  for (const piece of pieces) {
    let rest = piece.trim();
    while (rest.length > 110) {
      const space = rest.lastIndexOf(" ", 110);
      const end = space > 0 ? space : 110;
      chunks.push(rest.slice(0, end));
      rest = rest.slice(end).trimStart();
    }
    if (rest) {
      const previous = chunks.at(-1);
      if (previous && previous.length + rest.length < 110) chunks[chunks.length-1] = previous + " " + rest;
      else chunks.push(rest);
    }
  }
  if (!chunks.length) throw new RangeError("읽을 수 있는 문장을 입력해 주세요.");
  return chunks;
}

export function createEngine({loadRuntime, loadEncoder, device}) {
  let pendingModel, encoder;
  let queue = Promise.resolve();
  async function load(progress_callback) {
    if (!pendingModel) {
      pendingModel = loadRuntime().then(({pipeline, env}) => {
        env.allowLocalModels = false;
        if (device === "wasm") env.backends.onnx.wasm.numThreads = 1;
        return pipeline("text-to-speech", model, {device, dtype:"fp32", revision, progress_callback});
      }).catch(error => {
        pendingModel = null;
        throw error;
      });
    }
    return pendingModel;
  }

  async function generate(input, onProgress) {
    const {text, voice, speed} = validateSpeech(input);
    const chunks = speechChunks(text);
    const [{Mp3Encoder}, synth] = await Promise.all([
      encoder ??= loadEncoder().catch(error => { encoder = null; throw error; }),
      load(progress => onProgress?.({phase:"loading", ...progress}))
    ]);
    let mp3, rate;
    const bytes = [];
    for (const [index, chunk] of chunks.entries()) {
      onProgress?.({phase:"synthesizing", current:index+1, total:chunks.length});
      const {audio, sampling_rate} = await synth("<ko>" + chunk + "</ko>", {
        speed, num_inference_steps:5,
        speaker_embeddings:"https://huggingface.co/" + model + "/resolve/" + revision + "/voices/" + voices[voice].preset + ".bin",
      });
      if (!audio?.length || (rate && rate !== sampling_rate)) throw new Error("모델이 유효한 음성을 보내지 않았어요.");
      if (!mp3) {
        rate = sampling_rate;
        mp3 = new Mp3Encoder(1, rate, 64);
      } else {
        bytes.push(new Uint8Array(mp3.encodeBuffer(new Int16Array(Math.round(rate * 0.18)))));
      }
      const samples = Int16Array.from(audio, value => Math.round(32767 * Math.max(-1, Math.min(1, value))));
      for (let i = 0; i < samples.length; i += 1152) {
        bytes.push(new Uint8Array(mp3.encodeBuffer(samples.subarray(i, i+1152))));
      }
    }
    bytes.push(new Uint8Array(mp3.flush()));
    return new Blob(bytes, {type:"audio/mpeg"});
  }

  return (input, onProgress) => {
    const task = queue.then(() => generate(input, onProgress));
    queue = task.catch(() => {});
    return task;
  };
}
