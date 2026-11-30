function bootVoyage(data){
  const root=document.getElementById("typhoon-voyage");if(!root||root.dataset.ready)return;
  const layout=root.outerHTML;
  const styleEl=document.getElementById("typhoon-voyage-style");
  function currentStyles(){
    if(styleEl)return styleEl.textContent;
    try{
      const rules=document.getElementById("typhoon-voyage-stylesheet")?.sheet?.cssRules;
      if(rules?.length)return Array.from(rules,rule=>rule.cssText).join("\n");
    }catch{}
    return data.css;
  }
  root.dataset.ready="true";
  if(window.self===window.top&&!root.parentElement?.closest("[data-page]")){
    document.documentElement.classList.add("voyage-only");
    if(!document.querySelector('meta[name="viewport"]')){const m=document.createElement("meta");m.name="viewport";m.content="width=device-width,initial-scale=1,viewport-fit=cover";document.head.appendChild(m);}
  }
  const w=weatherField(data.land);
  function download(kind="zip"){
    const single=kind==="html"||kind==="open";
    const css=currentStyles();
    const blob=single?new Blob([makePortable(data,css,layout)],{type:"text/html;charset=utf-8"}):zipFiles(sourceFiles(data,css,layout));
    const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;
    if(kind==="open"){a.target="_blank";a.rel="noopener noreferrer";}else a.download=single?"typhoon-voyage.html":"typhoon-voyage-source.zip";
    a.hidden=true;root.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  if(window.parent!==window){document.documentElement.classList.add("voyage-only");}
  window.TyphoonVoyage=voyageApp(root,data.land,data.records,w,cycloneModel(w),drawAtlas,lessonBook(),sectionDrawing,download);
}
bootVoyage(voyageData);

