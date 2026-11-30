// Shared by the school, the map room and its offline download.
function createKoreanNarrator(host) {
  const synth = host.speechSynthesis;
  let active = null;
  // Start discovery before the learner presses play. Some engines fill the
  // voice list asynchronously; selection reads its current contents per line.
  synth?.getVoices?.();

  function koreanVoices() {
    const offline = host.navigator?.onLine === false;
    const voices = (synth?.getVoices?.() || []).filter(v =>
      /^ko(?:[-_]|$)/i.test(v.lang) && (!offline || v.localService));
    const score = v => {
      const name = v.name + " " + v.voiceURI;
      const natural = /natural|neural|enhanced|premium|wavenet|자연|고품질|고급/i.test(name);
      return Number(natural) * 10 + Number(Boolean(v.default)) * 2 + Number(v.localService);
    };
    return voices.sort((a,b) => score(b) - score(a));
  }

  function spokenText(text) {
    return String(text)
      .replace(/(-?\d+(?:\.\d+)?)\s*m\/s/g,"초속 $1미터")
      .replace(/초속\s*(\d+(?:\.\d+)?)\s*m(?![a-z/])/gi,"초속 $1미터")
      .replace(/(-?\d+(?:\.\d+)?)\s*°C/g,"섭씨 $1도")
      .replace(/(\d+(?:\.\d+)?)\s*hPa/gi,"$1헥토파스칼")
      .replace(/(\d+(?:\.\d+)?)\s*km/g,"$1킬로미터")
      .replace(/실험\s*A/g,"실험 에이").replace(/실험\s*B/g,"실험 비")
      .replace(/(\d+(?:\.\d+)?)\s*%/g,"$1퍼센트")
      .replace(/\s+·\s+/g,", ").replace(/\bKST\b/g,"한국 시간");
  }

  function stop() {
    if (!active) return;
    active = null;
    synth?.cancel();
  }

  function speak(text, speaker = "모리") {
    stop();
    if (!text || !synth || !host.SpeechSynthesisUtterance) return;
    const voices = koreanVoices();
    const bright = speaker === "몽실" || speaker === "구름 씨앗";
    const alternate = voices.find(v => v.name !== voices[0]?.name &&
      (!v.voiceURI || v.voiceURI !== voices[0]?.voiceURI));
    const preferred = (bright && alternate) || voices[0];
    const fallback = voices.find(v => v.localService && v !== preferred);
    const phrase = spokenText(text);
    function play(voice, retry) {
      const utterance = new host.SpeechSynthesisUtterance(phrase);
      utterance.lang = "ko-KR";
      if (voice) utterance.voice = voice;
      utterance.rate = bright ? 0.98 : 0.94;
      utterance.pitch = bright ? 1.08 : 0.98;
      active = utterance;
      utterance.onend = () => { if (active === utterance) active = null; };
      utterance.onerror = e => {
        if (active !== utterance) return;
        active = null;
        if (retry && fallback && !["interrupted","canceled","not-allowed"].includes(e.error))
          play(fallback, false);
      };
      try { synth.speak(utterance); } catch { if (active === utterance) active = null; }
    }
    play(preferred, true);
  }
  return {speak, stop, spokenText, busy: () => Boolean(active)};
}
window.badaNarrator = createKoreanNarrator(window);
