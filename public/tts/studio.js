import {maxLength, synthesize, voices} from "./client.js";

const byId = id => document.getElementById(id);
const form = byId("compose"), text = byId("text"), speed = byId("speed");
const asset = byId("asset"), original = byId("original"), player = byId("player"), download = byId("download");
const status = byId("status"), progress = byId("progress"), result = byId("result-info");
const loading = new Map();
let tracks = [], activeURL;
text.maxLength = maxLength;
function updateText() { byId("count").value = text.value.length + " / " + maxLength; }
function updateSpeed() { byId("pace").value = Number(speed.value).toFixed(2) + "×"; }
function chooseVoice(voice) {
  form.elements.voice.value = voice;
  speed.value = voices[voice].speed;
  updateSpeed();
}
text.addEventListener("input", updateText);
speed.addEventListener("input", updateSpeed);
form.addEventListener("change", event => {
  if (event.target.name === "voice") chooseVoice(event.target.value);
});
fetch("./tracks.json").then(response => {
  if (!response.ok) throw new Error();
  return response.json();
}).then(entries => {
  tracks = entries;
  for (const {id, speaker, text:line} of entries)
    asset.add(new Option(id + " · " + speaker + " · " + line.slice(0,34),id));
  asset.disabled = false;
}).catch(() => { asset.options[0].textContent = "기존 대사를 불러오지 못했어요."; });

asset.addEventListener("change", () => {
  const track = tracks.find(item => item.id === asset.value);
  original.hidden = !track;
  if (track) {
    text.value = track.text;
    chooseVoice(track.speaker === "몽실" ? "mongsil" : "mori");
    original.href = "../voices/" + track.id + ".mp3";
    original.target = "_blank";
    original.rel = "noopener";
  } else {
    text.value = "";
  }
  updateText();
});

function showProgress(event) {
  if (event.phase === "synthesizing") {
    progress.max = event.total;
    progress.value = event.current - 1;
    status.textContent = "음성 합성 중 · " + event.current + " / " + event.total + " 구간";
    return;
  }
  if (event.status === "progress" && event.total > 0) {
    loading.set(event.file, {loaded:event.loaded, total:event.total});
    const total = [...loading.values()].reduce((sum,file) => sum + file.loaded,0);
    status.textContent = "음성 모델 준비 중 · " + Math.round(total / 1_000_000) + " MB 읽음";
  }
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const voice = form.elements.voice.value, id = asset.value;
  const file = (id || voices[voice].preset.toLowerCase() + "-voice") + ".mp3";
  byId("make").disabled = true;
  byId("progress-box").hidden = false;
  progress.hidden = false;
  progress.removeAttribute("value");
  loading.clear();
  status.textContent = "음성 모델을 준비하고 있어요.";
  try {
    const mp3 = await synthesize({text:text.value, voice, speed:Number(speed.value)}, {onProgress:showProgress});
    if (activeURL) URL.revokeObjectURL(activeURL);
    activeURL = URL.createObjectURL(mp3);
    player.src = download.href = activeURL;
    download.download = file;
    player.hidden = download.hidden = false;
    result.textContent = voices[voice].name + " · " + file + " · " + Math.ceil(mp3.size / 1024) + " KB";
    progress.value = progress.max;
    status.textContent = "MP3를 만들었어요.";
    if (matchMedia("(max-width:675px)").matches) download.scrollIntoView({block:"nearest"});
  } catch (error) {
    progress.hidden = true;
    status.textContent = error.message;
  } finally {
    byId("make").disabled = false;
  }
});
