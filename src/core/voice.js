export function stopVoice() {
  window.badaNarrator?.stop();
}
export function talk(text, on = true, speaker = "모리") {
  if (on) window.badaNarrator?.speak(text, speaker);
  else stopVoice();
}
export function voiceBusy() {
  return window.badaNarrator?.busy() ?? false;
}
