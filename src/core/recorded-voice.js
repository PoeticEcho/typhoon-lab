// Fixed lessons can use character voices even on devices with no Korean voice installed.
export function installRecordedVoice(host, tracks) {
  const native = host.badaNarrator;
  const key = "typhoon-bada:story-voices:1";
  const lookup = new Map(tracks.map(track => [track.speaker + "|" + track.text, track.id]));
  const player = new host.Audio();
  player.preload = "none";
  let active = 0;
  let sequence = 0;
  let recorded = true;
  try { recorded = host.localStorage.getItem(key) !== "device"; } catch {}
  function stop() {
    active = 0;
    player.onended = null;
    player.onerror = null;
    player.pause();
    native.stop();
  }
  function setRecorded(value) {
    stop();
    recorded = value;
    try { host.localStorage.setItem(key, value ? "story" : "device"); } catch {}
  }
  function speak(text, speaker = "모리") {
    stop();
    if (!text) return;
    const id = recorded && lookup.get(speaker + "|" + text);
    if (!id) { native.speak(text,speaker); return; }
    const token = ++sequence;
    active = token;
    const fail = () => {
      if (active !== token) return;
      stop();
      native.speak(text,speaker);
    };
    player.onended = () => { if (active === token) active = 0; };
    player.onerror = fail;
    player.src = new URL("./voices/" + id + ".mp3", host.document.baseURI).href;
    try { player.play()?.catch(fail); } catch { fail(); }
  }
  host.badaNarrator = {speak, stop, setRecorded, busy:() => Boolean(active) || native.busy(),
    get recorded() { return recorded; }};
}
