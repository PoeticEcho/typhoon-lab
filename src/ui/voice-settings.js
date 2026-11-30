import {art, btn, dialog} from "./dom.js";

export function openVoiceSettings(app) {
  const voice = window.badaNarrator;
  const examples = ["몽실아, 오늘은 구름 무리 하나를 따라가 볼까?", "좋아! 우리 바다에서 무슨 일이 생길까?"];
  const characters = ["모리", "몽실"];
  const resume = app.active?.pauseForSettings?.();
  voice.stop();
  const modal = dialog(app, "목소리 설정",
    '<p>모리와 몽실의 목소리를 들어 보고 골라 보세요.</p><div class="voice-modes">' +
    btn("이야기 목소리","recorded",{kind:"choice"}) + btn("기기 음성","native",{kind:"choice"}) +
    '</div><p class="voice-status" role="status"></p><div class="voice-samples">' +
    characters.map((name,i) => btn('<img src="' + art(i ? "mongsil" : "mori") + '" alt="">' + name + ' 듣기',"sample-" + i)).join("") +
    '</div><small>이야기 목소리는 Supertonic 2로 미리 만든 한국어 음성이에요. 실험 중에 달라지는 안내는 기기 음성으로 읽어요.</small>',
    action => {
      if (action === "native" || action === "recorded") {
        voice.setRecorded(action === "recorded");
        update();
      }
      else if (action.startsWith("sample-")) {
        const i = Number(action.slice(-1));
        voice.speak(examples[i],characters[i]);
      }
    }, () => {voice.stop(); resume?.();});
  function update() {
    modal.querySelector('[data-action="native"]').setAttribute("aria-pressed", String(!voice.recorded));
    modal.querySelector('[data-action="recorded"]').setAttribute("aria-pressed", String(voice.recorded));
    modal.querySelector(".voice-status").textContent = voice.recorded ? "모리와 몽실이 각자의 목소리로 읽어요." : "기기에서 제공하는 한국어 음성을 사용해요.";
  }
  update();
}
