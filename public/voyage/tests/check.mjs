import fs from "node:fs";
import vm from "node:vm";
const ctx=vm.createContext({});
for(const file of ["data","atmosphere","cyclone","atlas","lessons","room","export"]){vm.runInContext(fs.readFileSync(new URL("../src/"+file+".js",import.meta.url),"utf8"),ctx);}
const result=vm.runInContext("const w=weatherField(voyageData.land);checkModel(w,cycloneModel(w),voyageData.records)",ctx);
const u=vm.runInContext("const m=cycloneModel(w);uiHarness(voyageApp.toString(),w,m,voyageData.records,lessonBook())",ctx);
const a=vm.runInContext("atlasHarness(drawAtlas.toString(),voyageData.land,w,m)",ctx);
console.log(result.count+u.length+a.length+" checks passed", result.example);

