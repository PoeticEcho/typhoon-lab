import test from "node:test";
import assert from "node:assert/strict";
import {installRecordedVoice} from "../src/core/recorded-voice.js";
import {readFileSync} from "node:fs";
import lines from "../tools/narration-lines.mjs";

test("every scripted line has a packaged voice matching both text and speaker", () => {
  const tracks = JSON.parse(readFileSync(new URL("../src/content/voice-tracks.json",import.meta.url)));
  for (const line of lines) {
    const track = tracks.find(t => t.speaker === line.speaker && t.text === line.text);
    assert.ok(track);
    assert.ok(readFileSync(new URL("../public/voices/" + track.id + ".mp3",import.meta.url)).length > 4000);
  }
});
test("skipped audio cannot revive its old line; missing and device-mode lines use native speech", async () => {
  const spoken = [], storage = new Map();
  let player;
  const host = {document:{baseURI:"https://sea.test/"},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    Audio:class {constructor(){player=this;} pause(){} play(){return Promise.resolve();}},
    badaNarrator:{speak:(...args)=>spoken.push(args),stop(){},busy:()=>false}};
  installRecordedVoice(host,[{id:"one",text:"안녕?",speaker:"모리"},{id:"two",text:"안녕!",speaker:"몽실"}]);
  const voice = host.badaNarrator;
  voice.speak("안녕?");
  const stale = player.onerror;
  voice.speak("안녕!", "몽실");
  stale();
  assert.equal(spoken.length,0);
  assert.ok(voice.busy());
  assert.equal(player.src,"https://sea.test/voices/two.mp3");
  player.onerror();
  assert.deepEqual(spoken.pop(),["안녕!","몽실"]);
  voice.speak("다른 대사");
  assert.deepEqual(spoken.pop(),["다른 대사","모리"]);
  voice.setRecorded(false);
  voice.speak("안녕?");
  assert.deepEqual(spoken.pop(),["안녕?","모리"]);
});
