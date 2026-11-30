import {markComplete,saveBook} from "../core/storage.js";

export function showVoyage(app, mode) {
  const frame=document.createElement("iframe");
  frame.title=mode==="mission"?"미션 5 · 내 태풍의 한살이":mode==="observed"?"북서태평양 실제 태풍":"내 태풍 비교 실험";
  frame.className="voyage-frame";
  frame.allowFullscreen=true;
  frame.src="./voyage/index.html";
  function complete(event){
    if(!app.book.complete.includes(4))return;
    markComplete(app.book,5);
    app.book.sessions.voyageFinding={peak:event.detail.peak,h:event.detail.h};
    saveBook(app.book);
  }
  function ready(){
    const win=frame.contentWindow,lab=win.TyphoonVoyage;
    if(!lab)return;
    win.badaNarrator = window.badaNarrator;
    lab.useSchoolProgress(app.book.complete);
    win.document.getElementById("typhoon-voyage").addEventListener("voyage-complete",complete);
    win.document.getElementById("typhoon-voyage").addEventListener("voyage-world",()=>app.go("lab"));
    win.document.getElementById("typhoon-voyage").addEventListener("voyage-home",()=>app.go("home",{focusMissions:true}));
    lab.actions(mode==="mission"?"schoolMission":mode==="observed"?"observed":"mine");
  }
  frame.addEventListener("load",ready);app.main.replaceChildren(frame);
  return {destroy(){frame.removeEventListener("load",ready);frame.remove();}};
}
