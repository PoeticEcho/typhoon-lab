export const toolGroups = [
  {name:'태풍 씨앗',tools:[
    ['formation','태풍 조건 모으기','storm','따뜻한 물과 촉촉한 공기, 작은 저기압을 함께 놓아. 시간을 흘려 씨앗이 자라는지 보자.'],
    ['low','저기압 씨앗','spiral','바람이 한곳으로 모이게 해. 따뜻하고 습한 바다에서는 태풍으로 자랄 수 있어.'],
    ['warm','따뜻한 물','sun','여기 바닷물을 데워. 태풍이 지나가면 에너지를 더 얻을 수 있어.'],
    ['moisture','촉촉한 공기','drop','구름 곁에 수증기를 더해. 구름이 자라는 데 도움이 돼.']]},
  {name:'바람과 기압',tools:[
    ['high','고기압','compass','태풍에서 조금 떨어진 곳에 놓아 주변 바람과 이동 경로를 바꿔 봐.'],
    ['low-shear','작은 바람 차이','align','위아래 바람 차이를 줄여 구름이 중심에 머물게 해.'],
    ['high-shear','큰 바람 차이','wind','위아래 바람 차이를 키워. 구름 꼭대기가 중심에서 밀려날 수 있어.'],
    ['updraft','상승 기류','sunup','위로 오르는 공기를 더해. 촉촉한 곳의 구름을 살펴봐.']]},
  {name:'물과 공기',tools:[
    ['cool','찬 바닷물','waves','경로 앞쪽의 바닷물을 식혀. 지나갈 때 풍속이 어떻게 달라질까?'],
    ['dry','마른 공기','wind','공기 속 물기를 줄여 구름이 마르는 모습을 관찰해.'],
    ['warm-air','따뜻한 공기','sun','바다 가까운 공기를 데워 상승을 도와.'],
    ['cold-air','찬 공기','drop','바다 가까운 공기를 식혀 상승이 어떻게 달라지는지 봐.']]},
  {name:'대기의 층',tools:[
    ['downdraft','하강 기류','layers','아래로 가라앉는 흐름을 더해 구름의 발달을 약하게 해.'],
    ['unstable-air','불안정한 공기','spark','촉촉한 공기가 더 쉽게 솟아 구름을 만들게 해.'],
    ['stable-air','안정된 공기','align','공기가 위아래로 섞이기 어려운 층을 놓아.'],
    ['inspect','지점 관측','map','지도를 눌러 좌표와 수온, 바람, 습도, 기압을 읽어.']]},
];
export const toolInfo=Object.fromEntries(toolGroups.flatMap(g=>g.tools.map(([id,label,icon,tip])=>[id,{id,label,icon,tip}])));
export const layerNames={wind:'바람',temp:'수온',humidity:'습도',pressure:'기압',shear:'바람 차이',rain:'강수량'};
export const climates=[
  {key:'warming',label:'지구 평균 기온 변화',unit:'°C',min:-2,max:4},
  {key:'enso',label:'열대 태평양 수온 편차',unit:'°C',min:-2,max:2},
  {key:'polar',label:'극지방 기온 변화',unit:'°C',min:-10,max:10},
];
export function coordinate(lon,lat){
  const n=(v,plus,minus)=>Math.abs(v).toFixed(1)+'°'+(v<0?minus:plus);
  return n(lat,'N','S')+' · '+n(lon,'E','W');
}
export function gridReading(grid,lon,lat){
  if(!grid)return null;
  const col=((Math.round((lon-grid.west)/grid.step)%grid.cols)+grid.cols)%grid.cols;
  const row=Math.max(0,Math.min(grid.rows-1,Math.round((lat-grid.south)/grid.step)));
  const i=row*grid.cols+col;
  return {temp:grid.temp[i],land:!!grid.land[i],humidity:grid.humidity[i],wind:Math.hypot(grid.u[i],grid.v[i]),pressure:grid.pressure[i],shear:grid.shear[i],rain:grid.rain?.[i],updraft:grid.updraft?.[i]};
}

