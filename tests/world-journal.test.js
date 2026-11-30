import assert from "node:assert/strict";
import test from "node:test";
import {build} from "esbuild";
import {trackAt} from "../src/world/encounters.js";

test("a coupled pair produces a replayable end and the same encounter history after loading", async()=>{
  const bundle=await build({entryPoints:["src/world/engine.js"],bundle:true,write:false,format:"esm",platform:"node"});
  const engine=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].contents).toString("base64"));
  const world=engine.openWorld();
  for(const tool of ["warm","moisture","low","low"])
    assert.ok(engine.place(world,{kind:"place",tool,lon:140,lat:16}).ok);
  for(let hour=0;hour<100&&!world.state.stormArchive.length;hour++)engine.stepWorld(world,4);
  const archived=world.state.stormArchive.find(s=>s.endReason==="merged");
  assert.ok(archived,"two independent circulations merge in the running model");
  const journal=engine.worldJournal(world,archived.id);
  assert.equal(journal.merges[0].into,archived.mergedIntoId);
  assert.ok(journal.encounters.length&&journal.others.some(s=>s.id===archived.mergedIntoId));
  assert.equal(trackAt(journal.storm,0),null);
  assert.equal(trackAt(journal.storm,archived.endedHour).ended,true);
  assert.equal(journal.storm.track.at(-1).hour,archived.endedHour);
  const restored=await engine.restoreWorld(world.log);
  assert.deepEqual(engine.worldJournal(restored,archived.id),journal);
});

test("adult cyclone damage reconciles with storm scores and survives undo or restoration", async()=>{
  const bundle=await build({entryPoints:["src/world/engine.js"],bundle:true,write:false,format:"esm",platform:"node"});
  const engine=await import("data:text/javascript;base64,"+Buffer.from(bundle.outputFiles[0].contents).toString("base64"));
  const world=engine.openWorld(undefined,true);
  assert.ok(engine.place(world,{kind:"historic",id:"maemi-2003",offsetHours:192}).ok);
  for(let i=0;i<450&&!world.state.stormArchive.length;i++)engine.stepWorld(world,1);
  const report=engine.worldImpact(world);
  assert.ok(report.loss>0 && report.cityCount>0 && report.exposure>0);
  assert.equal(report.storms[0].recordId,"maemi-2003");
  assert.equal(report.storms[0].loss,report.loss);
  assert.deepEqual(report.storms[0].cities,report.cities);
  assert.ok(report.cities.every(city=>Number.isFinite(city.lon)&&city.wind>=17.2));
  const vendorScore=world.state.stormArchive[0]?.damageScore ?? world.state.storms[0].damageScore;
  assert.equal(report.loss, Math.round(vendorScore*4.12)*1000);
  assert.deepEqual(engine.worldImpact(await engine.restoreWorld(world.log,undefined,undefined,true)), report);
  const undone=await engine.restoreWorld({...world.log,commands:[]},undefined,undefined,true);
  assert.deepEqual(engine.worldImpact(undone),{loss:0,exposure:0,cityCount:0,cities:[],storms:[]});
});
