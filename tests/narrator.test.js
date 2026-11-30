import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import vm from "node:vm";
const code = readFileSync(new URL("../public/voyage/src/narrator.js", import.meta.url), "utf8");

function platform(online=true) {
  const spoken=[];
  const natural={name:"Korean Natural",lang:"ko-KR",localService:false};
  const local={name:"설치 음성",lang:"ko-KR",localService:true};
  const window={
    navigator:{onLine:online},
    SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},
    speechSynthesis:{
      getVoices:()=>[{name:"English premium",lang:"en-US"},local,natural],
      speak:u=>spoken.push(u),
      cancel(){}
    }
  };
  vm.runInNewContext(code,{window});
  return {voice:window.badaNarrator,spoken,natural,local};
}
test("Korean natural voice reads wind, temperature and pressure with units",()=>{
  const {voice,spoken,natural}=platform();
  voice.speak("27m/s · 28°C · 985hPa");
  assert.equal(spoken[0].voice,natural);
  assert.equal(spoken[0].text,"초속 27미터, 섭씨 28도, 985헥토파스칼");
  assert.ok(voice.busy());
  spoken[0].onend();
  assert.ok(!voice.busy());
});
test("offline and failed remote voices use installed Korean narration without reviving canceled lines",()=>{
  const offline=platform(false);
  offline.voice.speak("바다");
  assert.equal(offline.spoken[0].voice,offline.local);
  const {voice,spoken,local}=platform();
  voice.speak("바다");spoken[0].onerror({error:"network"});
  assert.equal(spoken[1].voice,local);
  voice.stop(); spoken[0].onerror({error:"network"});
  assert.equal(spoken.length,2);assert.ok(!voice.busy());
});
test("Mongsil uses a different Korean voice when available and a distinct pitch and rate with one voice",()=>{
  const {voice,spoken,natural,local}=platform();
  voice.speak("바다","모리");
  voice.speak("구름","몽실");
  assert.equal(spoken[0].voice,natural);
  assert.equal(spoken[1].voice,local);
  const offline=platform(false);
  offline.voice.speak("바다","모리");
  offline.voice.speak("구름","몽실");
  assert.equal(offline.spoken[0].voice,offline.spoken[1].voice);
  assert.ok(offline.spoken[1].pitch > offline.spoken[0].pitch);
  assert.ok(offline.spoken[1].rate > offline.spoken[0].rate);
});
test("portable voyage HTML and modular source both contain the narrator",()=>{
  const script=name=>readFileSync(new URL("../public/voyage/src/"+name+".js",import.meta.url),"utf8");
  const ctx=vm.createContext({window:{},document:{getElementById:()=>null}});
  for(const name of ["data","narrator","atmosphere","cyclone","atlas","lessons","room","export","boot"])vm.runInContext(script(name),ctx);
  const files=vm.runInContext('sourceFiles(voyageData,"","<main></main>")',ctx);
  assert.match(files["index.html"],/src\/narrator.js/);
  assert.match(files["src/narrator.js"],/function createKoreanNarrator/);
  const portable=files["typhoon-voyage.html"].match(/<script>([\s\S]*)<\/script>/)[1];
  const offline=vm.createContext({window:{},document:{getElementById:()=>null}});
  vm.runInContext(portable,offline);
  assert.equal(typeof offline.window.badaNarrator.speak,"function");
});
