import {tutorialScenes} from "../src/content/tutorial.js";
import {missions} from "../src/content/missions.js";

const lines = [];
function line(text, speaker = "모리") {
  if (!lines.some(l => l.text === text && l.speaker === speaker))
    lines.push({text, speaker, id:"line-" + String(lines.length+1).padStart(2,"0")});
}
for (const scene of tutorialScenes) {
  line(scene.line,scene.speaker);
  line(scene.reply,scene.replySpeaker);
  line(scene.answer);
}
for (const m of missions.slice(0,4)) {
  line(m.story);
  line(m.story + " " + m.names.join(", "));
  line(m.prompt, "몽실");
  line(m.prompt + " 실험 A, " + m.names[0] + ". 실험 B, " + m.names[1], "몽실");
  line(m.reasonPrompt, "몽실");
  line(m.reasonPrompt + " " + m.reason.join(", "), "몽실");
  line(m.hint);
  line(m.result);
}
line("첫 관찰을 담았어. 이제 다른 조건도 골라 봐!");
line("좋아! 우리 바다에서 무슨 일이 생길까?","몽실");
export default lines;
