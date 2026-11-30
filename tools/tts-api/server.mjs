import {createServer} from "node:http";
import {createEngine, validateSpeech} from "../../public/tts/engine.js";

const generate = createEngine({
  loadRuntime: () => import("@huggingface/transformers"),
  loadEncoder: () => import("@breezystack/lamejs"),
  device:"cpu"
});
const port = Number(process.env.TTS_PORT || 8787);
let outstanding = 0;
function error(res, status, message) {
  res.writeHead(status, {"Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store"});
  res.end(JSON.stringify({error:message}));
}
createServer(async (req, res) => {
  if (req.url !== "/api/tts") return error(res, 404, "경로는 /api/tts예요.");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return error(res, 405, "POST로 대사를 보내 주세요.");
  }
  if (req.headers["content-type"]?.split(";")[0].trim().toLowerCase() !== "application/json")
    return error(res, 415, "Content-Type은 application/json이어야 해요.");
  const chunks = [];
  let size = 0;
  try {
    for await (const chunk of req) {
      size += chunk.length;
      if (size <= 8192) chunks.push(chunk);
    }
  } catch { return; }
  if (size > 8192) return error(res, 413, "요청 본문이 너무 커요.");
  let speech;
  try { speech = validateSpeech(JSON.parse(Buffer.concat(chunks).toString("utf8"))); }
  catch (cause) { return error(res, 400, cause instanceof RangeError ? cause.message : "JSON 본문을 확인해 주세요."); }
  if (outstanding >= 8) return error(res, 503, "대기 중인 대사가 많아요. 잠시 뒤 다시 요청해 주세요.");
  outstanding++;
  try {
    const mp3 = Buffer.from(await (await generate(speech)).arrayBuffer());
    res.writeHead(200, {"Content-Type":"audio/mpeg", "Content-Length":mp3.length,
      "Content-Disposition":'attachment; filename="' + speech.voice + '.mp3"', "Cache-Control":"no-store"});
    res.end(mp3);
  } catch (cause) {
    console.error(cause);
    error(res, 502, "음성 모델을 실행하지 못했어요. 서버 로그를 확인해 주세요.");
  } finally { outstanding--; }
}).listen(port, "127.0.0.1", () => console.log("POST http://127.0.0.1:" + port + "/api/tts"));
