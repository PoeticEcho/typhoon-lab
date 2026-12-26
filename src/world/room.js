import {journalList,stormReplay,ending} from "./journal.js";
import {worldClient} from "./client.js";
import {mapButton, mapScreen, readingText} from "./screen.js";
import {chooseTool, chooseDisplay, positionPanel, worldSettings} from "./panels.js";
import {gridReading, layerNames, toolInfo} from "./tools.js";
import {dialog,icon} from "../ui/dom.js";
import {saveBook} from "../core/storage.js";
import {elapsedTime} from "../core/time.js";
import {adultControls, challengeBadge, challengeDialog, challengeInfo, modeSwitch, observationCards, researchBadge, tabletConsole} from "./adult-panel.js";
import {challengeCount, challenges, researchUnlocked, surveyDifference} from "./challenges.js";
import {chooseBasin, openResearch} from "./research.js";
import {impactBadge, impactDialog, maemiApproachHour, maemiRecord, usd} from "./impact-panel.js";

const playbackRates = [1, 2, 4];

export function showWorld(app, adult=false, research=false) {
  let frame,closed=false,busy=0,playing=false,timer=0,layer="wind",wind=true,tool=adult?"inspect":"formation";
  const rates = research ? [...playbackRates, 8] : playbackRates;
  let rateIndex = 0, brush = 1;

  let contours=adult, surveyFirst=null, focusNatural=false;
  const sessionKey = research ? "researchWorld" : adult ? "adultWorld" : "world";
  const earned = {...app.book.sessions.adultStars};
  let point={lon:140,lat:16},note="바다를 톡 눌러 씨앗을 놓고, 재생을 눌러요.";
  let impactLoading = false;
  const ui=mapScreen(app,{mode:adult?"adult":"world",title:research?"자유 연구실":"세계 태풍 실험실",kicker:research?"어른 모드":"자유 실험",onPoint:tap,modes:modeSwitch(adult),
    toolbar:mapButton("재생","geo-play","play","primary")+mapButton("<span>×1</span>","playback-rate","clock")+(adult?mapButton("+1시간","geo-step"):"")+mapButton("도구","tools","flask")+mapButton("지도 색","display","layers")});
  const rateButton = ui.$('[data-action="playback-rate"]');
  const rateText = rateButton.querySelector("span");
  function showRate() {
    const rate = rates[rateIndex];
    rateText.textContent = "×" + rate;
    rateButton.setAttribute("aria-label", "재생 속도 " + rate + "배. 누르면 다음 속도로 변경");
  }
  showRate();
  let toastTimer=0,latestEnd=null,pairFirst=null;
  const controls=adult ? adultControls(ui.$(".geo-extra")) : null;
  if(research){
    ui.$(".geo-screen").classList.add("research-mode");
    ui.$(".geo-extra").insertAdjacentHTML("afterbegin",'<div class="research-strip">'+
      mapButton("해역 이동","research-basins","map")+mapButton("도구 1겹","research-brush","layers")+"</div>");
  }
  if(!adult)ui.$(".geo-extra").innerHTML='<div class="weather-tray" aria-label="태풍에 놓을 조건">'+
    [["formation","태풍 씨앗","seed"],["warm","따뜻한 물","plus"],["moisture","수증기","plus"],["cool","찬물","minus"],["pair","두 씨앗","pair"]]
      .map(([key,label,kind])=>'<button type="button" data-action="quick-'+key+'" class="'+kind+'" aria-pressed="false">'+icon(toolInfo[key]?.icon||'copy',22)+'<span>'+label+'</span>'+'</button>').join("")+'</div>';
  const toast=document.createElement("aside");toast.className="storm-toast";toast.setAttribute("role","status");toast.hidden=true;
  ui.$(".geo-chart").append(toast);
  const client=worldClient((tick,total)=>ui.summary("바다를 다시 그리는 중 · "+tick+" / "+total));
  const extras=(adult?mapButton("피해 집계","impact-report","notebook")+mapButton("도전 0/5","adult-challenges","spark")+
    (research?mapButton("도전 바다","lab-adult","compass"):mapButton("연구실","adult-research","lock")):
    mapButton("내 태풍 비교","regional","copy"))+
    mapButton(adult?"경로 기록":"기록","archive","notebook")+mapButton(adult?"설정":"세계 설정","settings","globe");
  ui.top(adult ? extras : mapButton("더보기","world-more","layers"));
  const impactButton=ui.$('[data-action="impact-report"]');
  const singleStep=ui.$('[data-action="geo-step"]');
  const badge=ui.$('[data-action="adult-challenges"]');
  const researchEntry=ui.$('[data-action="adult-research"]');
  const consolePanel=adult ? tabletConsole(ui.$(".geo-screen"),research) : null;
  let updateMeters;
  if(adult){
    const panel=document.createElement("div");
    panel.className="adult-observations";
    ui.$(".geo-chart").append(panel);
    updateMeters=observationCards(panel);
    ui.$(".geo-detail").insertAdjacentHTML("beforebegin", '<button type="button" class="geo-detail adult-follow" data-action="find-natural">자연 태풍 찾기</button>');
    challengeBadge(badge,earned);
    impactBadge(impactButton);
    if(researchEntry)researchBadge(researchEntry,earned);
    consolePanel.update(earned);
    note=research?"해역이나 도구를 골라 실험해 보세요.":"지도를 눌러 날씨를 읽거나, 도구를 골라 태풍을 키워 보세요.";
  }
  ui.map.center(140,18,63);
  function render(){
    if(!frame||closed)return;
    ui.map.set({...frame,layer,wind,moving:wind,point,contours});
    ui.tag((tool==="pair"?"두 씨앗":!adult&&tool==="formation"?"태풍 씨앗":toolInfo[tool].label)+" · "+elapsedTime(frame.elapsed));
    ui.key("모형 "+layerNames[layer]+(contours?" · 등압선 hPa":" · 선 끝이 바람이 가는 쪽"));
    for(const b of ui.$(".weather-tray").children){
      const pressed=String(b.dataset.action==="quick-"+tool);
      if(b.getAttribute("aria-pressed")!==pressed)b.setAttribute("aria-pressed",pressed);
    }
    if(adult){
      const value=reading(point.lon,point.lat);
      updateMeters(value,point);
      consolePanel.updateMeters(value,point);
      consolePanel.update(earned);
      challengeBadge(badge,earned);
      impactBadge(impactButton,frame.impact);
      singleStep.disabled = playing;
      if(researchEntry)researchBadge(researchEntry,earned);
    }
    ui.summary(note);ui.play(playing);
  }
  async function send(msg,after){
    busy++;
    try{
      const reply=await client.send(msg);if(closed)return;
      const previous=frame;
      frame=reply.frame;
      if(msg.type==="new"||msg.type==="undo"){latestEnd=null;toast.hidden=true;clearTimeout(toastTimer);pairFirst=null;surveyFirst=null;focusNatural=false;}
      if(focusNatural && frame.genesisSite){focusNatural=false;findNatural();}
      if(previous&&msg.type==="step"){
        const fresh=frame.storms.filter(s=>s.ended&&!previous.storms.some(p=>p.id===s.id&&p.ended));
        if(fresh.length){
          latestEnd=fresh.at(-1).id;const s=fresh.at(-1);
          toast.replaceChildren();const label=document.createElement("strong");
          label.textContent=s.name+" · "+ending[s.endReason];
          const detail=document.createElement("span");detail.textContent="최고 "+s.peakWind.toFixed(1)+" m/s · "+s.endedHour+"시간"+(s.mergedIntoId?" · "+s.mergedIntoId+"번에 합류":"");
          const replay=document.createElement("button");replay.dataset.action="last-replay";replay.textContent="다시보기";
          toast.append(label,detail,replay);
          if(adult){
            const damage=document.createElement("button");
            damage.dataset.action="last-impact";
            damage.textContent="피해 집계";
            toast.classList.add("storm-toast-impact");
            toast.append(damage);
          }
          toast.hidden=false;clearTimeout(toastTimer);
          toastTimer=setTimeout(()=>{toast.hidden=true;},8500);
        }
      }
      if(reply.result.ok){if(after)note=after;app.book.sessions[sessionKey]=frame.log;
        if(adult)award(frame.challenge);
        saveBook(app.book);
      } else note=reply.result.reason==="brush-limit"?"도구가 많이 놓였어요. 겹수를 줄이거나 배치를 되돌려 보세요.":"이 자리에 놓기 어려워. 바다 위 다른 위치를 골라 봐.";
      render();return reply.result.ok;
    }catch{if(!closed){pause();note="세계 지도를 불러오지 못했어. 탐험 기지에서 다시 열어 줘.";ui.summary(note);}}
    finally{busy--;}
  }
  function award(results) {
    const latest=challenges.filter(item=>results?.[item.id]&&!earned[item.id]);
    if(!latest.length)return;
    const previouslyUnlocked=researchUnlocked(earned);
    for(const item of latest)earned[item.id]=results[item.id];
    app.book.sessions.adultStars=earned;
    saveBook(app.book);
    note=latest.map(item=>"★ "+item.title).join(" · ");
    if(challengeCount(earned)===5)note+=" · 별 5개를 모두 모았어요!";
    else if(!previouslyUnlocked&&researchUnlocked(earned))note+=" · 자유 연구실이 열렸어요!";
  }
  function reading(lon,lat){
    const data=gridReading(frame.grid,lon,lat);
    if(!data)return data;
    const [u,v]=ui.map.windAt(lon,lat),wind=Math.hypot(u,v);
    const bearing=["동","북동","북","북서","서","남서","남","남동"][(Math.round(Math.atan2(v,u)/(Math.PI/4))+8)%8];
    return {...data,wind,direction:wind>=.2?bearing+"쪽으로":"거의 고요"};
  }
  function tap(lon,lat){
    if(!frame||closed||app.closeDialog)return;
    point={lon,lat};
    if(tool==="pair"){
      if(busy)return;
      if(gridReading(frame.grid,lon,lat)?.land){note="바다 위에 씨앗을 놓아 줘.";render();return;}
      if(pairFirst&&Math.abs(lon-pairFirst.lon)<.6&&Math.abs(lat-pairFirst.lat)<.6){note="두 번째 씨앗은 첫 번째에서 조금 떨어진 바다를 골라 봐.";render();return;}
      const first=!pairFirst;
      void send({type:"command",command:{kind:"place",tool:"formation",lon,lat}},first?"이제 같은 반구의 가까운 바다에 두 번째 씨앗을 놓아 봐.":"두 씨앗을 놓았어. 재생해서 각자 자라는지, 가까워지는지 살펴봐.").then(ok=>{if(closed||tool!=="pair")return;if(ok){pairFirst=first?{lon,lat}:null;if(!first)tool="inspect";render();}});return;
    }
    if(tool==="inspect"){
      const value=reading(lon,lat);
      note=readingText(value);
      if(adult && !earned.survey && value && !value.land){
        const sample={...point,temp:value.temp,tick:frame.log.tick};
        const difference=surveyDifference(surveyFirst,sample);
        if(difference!==null){
          note="같은 시각 두 바다의 수온 차이 "+difference.toFixed(1)+"°C";
          if(difference>=5)award({survey:"두 지점의 수온 차이 "+difference.toFixed(1)+"°C"});
        } else if(surveyFirst?.tick!==sample.tick){
          pause();
          surveyFirst=sample;
          note="첫 지점 "+value.temp.toFixed(1)+"°C · 같은 시각 다른 바다를 눌러 비교해 보세요.";
        } else note="첫 지점에서 30 km 이상 떨어진 바다를 골라 보세요.";
      }
      render();return;
    }
    const stacked=research && brush>1 && tool!=="formation";
    const command=stacked?{kind:"brush",tool,lon,lat,amount:brush}:{kind:"place",tool,lon,lat};
    void send({type:"command",command},toolInfo[tool].label+(stacked?" "+brush+"겹":"")+" 놓음 · 재생해서 이곳의 변화를 살펴봐.");
  }
  function pause(){playing=false;clearInterval(timer);timer=0;render();}
  function step(){if(!busy&&!app.closeDialog&&!document.hidden)void send({type:"step",ticks:4 * rates[rateIndex]});}
  function stepOneHour(){if(!busy&&!playing)void send({type:"step",ticks:4});}
  function play(){if(playing)return;playing=true;timer=setInterval(step,350);step();render();}
  async function openJournal(id) {
    try {
      const response=await client.send({type:"journal",idStorm:id});
      if(closed||app.closeDialog)return;
      if(id&&response.journal.storm)stormReplay(app,response.journal);
      else journalList(app,response.journal.list,openJournal);
    } catch { if(!closed)app.message("태풍 기록","기록을 불러오지 못했어요. 다시 시도해 주세요."); }
  }
  function sampleImpact() {
    if(frame.historic.some(item=>item.typhoonId===maemiRecord&&!item.finished)){
      const storm=frame.storms.find(item=>item.record?.typhoonId===maemiRecord&&!item.ended);
      if(storm)viewPoint(storm);
      play();
      return;
    }
    void send({type:"command",command:{kind:"historic",id:maemiRecord,offsetHours:maemiApproachHour}},"매미가 한반도에 다가오던 관측 위치에서 시작했어요. 피해 집계는 모형값입니다.").then(ok=>{
      if(!ok||closed)return;
      const storm=frame.storms.find(item=>item.record?.typhoonId===maemiRecord&&!item.ended);
      if(storm){
        point={lon:storm.lon,lat:storm.lat};
        ui.map.center(point.lon,point.lat,42);
      }
      controls.select(2);
      tool="inspect";
      rateIndex=rates.indexOf(4);
      showRate();
      play();
    });
  }
  async function showImpact(id) {
    if(impactLoading)return;
    pause();
    toast.hidden=true;
    impactLoading=true;
    impactButton.disabled=true;
    try {
      const {impact}=await client.send({type:"impact"});
      if(closed||app.closeDialog||!impact)return;
      impactDialog(app,impact,{
        replay:openJournal,
        sample:sampleImpact,
        history:recordId=>app.go("history",{recordId,impact:true}),
        city(city){
          controls.select(2);
          tool="inspect";
          point={lon:city.lon,lat:city.lat};
          ui.map.center(point.lon,point.lat,13);
          note=city.name+" · 누적 모의 피해 "+usd(city.loss)+" · 최고 지상풍 "+city.wind.toFixed(1)+" m/s";
          render();
        },
      },id);
    } catch { if(!closed)app.message("피해 집계","집계를 불러오지 못했어요. 다시 시도해 주세요."); }
    finally {
      impactLoading=false;
      if(!closed)impactButton.disabled=false;
    }
  }
  function viewPoint(s){point={lon:s.lon,lat:s.lat};ui.map.center(s.lon,s.lat,48);note=s.name+" · "+s.wind.toFixed(1)+" m/s";render();}
  function findNatural(){
    const storm=frame.storms.find(s=>s.natural&&!s.ended&&s.wind>=17) || frame.storms.find(s=>s.natural&&!s.ended);
    const candidate=frame.candidates.find(s=>s.id<0);
    const target=storm || candidate || (frame.genesis && frame.genesisSite);
    if(target){
      point={lon:target.lon,lat:target.lat};
      ui.map.center(point.lon,point.lat,18);
      note=storm?"자연 발생 제"+storm.id+"번 · 최대풍속 "+storm.wind.toFixed(1)+" m/s":
        "자연 발생 후보 해역 · 재생해서 소용돌이가 태풍으로 자랄 때까지 관찰해 보세요.";
    }else note=frame.genesis?"재생하고 자연 발생 후보가 나타나면 다시 찾아보세요.":"도전 목록이나 세계 설정에서 자연 발생을 켜세요.";
    render();
  }
  function selectTool(id){
    tool=id;pairFirst=null;surveyFirst=null;
    note=tool==="pair"?"첫 씨앗을 놓을 따뜻한 바다를 터치해.":toolInfo[tool].tip;
    render();
  }
  function focusChallenge(id){
    if(!frame){note="지도를 불러오는 중입니다. 잠시 뒤 다시 선택하세요.";ui.summary(note);return;}
    pause();
    if(id==="natural"){
      controls.select(1);
      selectTool("cool");
      if(frame.genesis){focusNatural=!frame.genesisSite;findNatural();play();}
      else void send({type:"command",command:{kind:"genesis",on:true}},"자연 발생을 켰어요. 발생 후보가 나타나면 지도로 이동합니다.")
        .then(ok=>{if(ok&&!closed){focusNatural=true;play();}});
    } else if(id==="survey"){
      controls.select(2);layer="temp";selectTool("inspect");
    } else {
      point={lon:140,lat:16};
      ui.map.center(point.lon,point.lat,id==="merge"?12:30);
      controls.select(0);selectTool(id==="merge"?"pair":"formation");
    }
  }
  function visibility(){if(document.hidden)pause();}
  function showChallenges(){pause();challengeDialog(app,earned,focusChallenge);}
  document.addEventListener("visibilitychange",visibility);
  void send({type:"start",log:app.book.sessions[sessionKey],adult});
  if(adult && !app.book.sessions.adultBriefed){
    app.book.sessions.adultBriefed=true;
    saveBook(app.book);
    challengeDialog(app,earned,focusChallenge);
  }
  return {action(a){
    if(ui.nav(a,()=>{ui.map.center(point.lon,point.lat,63);render();}))return;
    if(a==="world-more"){
      dialog(app,"더 해 볼까요?",'<div class="kid-options">'+extras+mapButton("큰 바람 차이 놓기","quick-high-shear","wind")+'</div>',
        (id,el,close)=>{close();app.active?.action?.(id);});
      return;
    }
    if(a==="regional"){app.go("experiment");return;}
    if(a==="playback-rate"){rateIndex=(rateIndex+1)%rates.length;showRate();return;}
    if(a==="adult-challenges"){showChallenges();return;}
    if(a==="adult-research"){pause();openResearch(app,earned,showChallenges);return;}
    if(a.startsWith("adult-card-")){
      const item=challenges.find(entry=>"adult-card-"+entry.id===a);
      if(item){pause();challengeInfo(app,earned,focusChallenge,item);}
      return;
    }
    if(a==="research-basins"){
      chooseBasin(app,({lon,lat,span,name})=>{
        point={lon,lat};
        ui.map.center(lon,lat,span);
        note=name+"으로 이동했어요.";
        render();
      });
      return;
    }
    if(a==="research-brush"){
      brush=brush%3+1;
      const button=ui.$('[data-action="research-brush"]');
      button.lastChild.textContent="도구 "+brush+"겹";
      note="기상 조건을 "+brush+"겹 놓습니다. 태풍 씨앗과 지점 관측은 한 번씩 적용해요.";
      render();return;
    }
    if(a.startsWith("adult-tools-")){controls.select(Number(a.slice(-1)));render();return;}
    if(!frame)return;
    if(a==="geo-play"){if(playing)pause();else play();return;}
    if(a==="geo-step"){stepOneHour();return;}
    if(a==="impact-report"||a==="last-impact"){void showImpact(a==="last-impact"?latestEnd:null);return;}
    if(a==="find-natural"){findNatural();return;}
    if(a==="archive"||a==="last-replay"){
      pause();toast.hidden=true;
      void openJournal(a==="archive"?null:latestEnd);return;
    }
    if(a.startsWith("quick-")){selectTool(a.slice(6));return;}
    if(a==="tools")chooseTool(app,tool,selectTool);
    if(a==="display")chooseDisplay(app,layer,wind,(l,v,c)=>{layer=l;wind=v;contours=c;render();},{adult,contours});
    if(a==="geo-info")positionPanel(app,{tool,point,reading:reading(point.lon,point.lat),storms:frame.storms,act:tap,adult,chooseStorm:id=>{const s=frame.storms.find(x=>x.id===id);if(s)viewPoint(s);}});
    if(a==="settings")worldSettings(app,frame,command=>void send({type:"command",command},"바다의 조건을 바꿨어."),id=>{
      pause();if(id==="undo"){void send({type:"undo"},"마지막 배치를 되돌렸어.");return;}
      dialog(app,"새 세계 만들기","<p>지금 세계에 놓은 도구와 경로를 지우고 새 바다에서 시작할까?</p>"+mapButton("새 바다 시작","confirm-world","globe"),(action,b,close)=>{if(action==="confirm-world"){close();point={lon:140,lat:16};ui.map.center(140,18,63);void send({type:"new",log:{seed:Math.floor(Math.random()*1e8),day:226}},"새 바다가 준비됐어.");}});
    });
  },destroy(){closed=true;clearInterval(timer);clearTimeout(toastTimer);document.removeEventListener("visibilitychange",visibility);client.close();ui.end();}};
}
