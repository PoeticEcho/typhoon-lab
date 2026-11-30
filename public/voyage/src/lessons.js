function lessonBook() {
  return [
    {title:"바다에서 하늘로",q:"어느 바다에서 물이 더 많이 증발했어?",a:"24°C 바다",b:"29°C 바다",ok:1,tag:"수온",hint:"같은 시간 동안 수면에서 올라온 점을 세어 보자.",why:"따뜻한 바다에서 물이 더 잘 증발했어. 점은 눈에 보이지 않는 수증기야."},
    {title:"구름을 키우자",q:"어느 공기에서 구름이 더 오래 남았어?",a:"촉촉한 공기",b:"마른 공기",ok:0,tag:"습도",hint:"구름 주위 공기 속 물기의 양이 달라.",why:"주변 공기가 촉촉하니 구름방울이 덜 증발해서 구름이 오래 남았어."},
    {title:"어디서 돌까?",q:"같은 씨앗의 회전이 어디서 잘 모였어?",a:"적도 위",b:"북위 16°",ok:1,tag:"위도",hint:"적도에서 조금 떨어지면 움직이는 공기가 더 잘 휘어.",why:"북위 16°에서 회전이 잘 모였어. 북반구에서 중심으로 모이는 바람은 반시계 방향으로 돌아."},
    {title:"기울어진 구름",q:"어느 쪽 구름이 아래쪽 중심 위에 남았어?",a:"바람 차이 작게",b:"바람 차이 크게",ok:0,tag:"바람 차이",hint:"아래쪽 화살표는 같아. 높은 곳의 화살표를 보자.",why:"위아래 바람 차이가 작을 때 구름이 중심 가까이에서 계속 자랐어."}
  ];
}
function sectionDrawing(canvas,index,choice){
  const r=canvas.getBoundingClientRect(),ww=Math.max(80,Math.round(r.width)),hh=Math.max(45,Math.round(r.height));const d=Math.min(2,window.devicePixelRatio||1);canvas.width=ww*d;canvas.height=hh*d;const g=canvas.getContext("2d");if(!g)return;
  g.scale(d,d);const water=hh*.79,cx=ww*.49,cy=hh*.46;
  const grad=g.createLinearGradient(0,0,0,hh);grad.addColorStop(0,"#d2e9ee");grad.addColorStop(1,"#fff8d7");g.fillStyle=grad;g.fillRect(0,0,ww,hh);
  g.fillStyle=index===0&&choice?"#5bbcc0":"#6baabd";g.fillRect(0,water,ww,hh-water);g.strokeStyle="#318596";g.beginPath();for(let x=0;x<=ww;x+=3){const y=water+1.5*Math.sin(x/12);if(x)g.lineTo(x,y);else g.moveTo(x,y);}g.stroke();
  const arrow=(x,y,dx,dy,col)=>{const n=Math.hypot(dx,dy)||1,ux=dx/n,uy=dy/n;g.strokeStyle=col;g.lineWidth=2.5;g.beginPath();g.moveTo(x,y);g.lineTo(x+dx,y+dy);g.moveTo(x+dx-7*ux-4*uy,y+dy-7*uy+4*ux);g.lineTo(x+dx,y+dy);g.lineTo(x+dx-7*ux+4*uy,y+dy-7*uy-4*ux);g.stroke();};
  const puff=(x,y,sz)=>{g.fillStyle="#fcffff";g.strokeStyle="#8aa8b0";g.lineWidth=1.2;for(let k=0;k<4;k++){g.beginPath();g.ellipse(x+(k-1.5)*sz*.48,y-Math.sin(k*1.01)*sz*.27,sz*.65,sz*(.38+.09*Math.sin(k)),0,0,7);g.fill();g.stroke();}};
  if(index===0){const n=choice?15:5;g.fillStyle="#227b87";for(let i=0;i<n;i++){const x=ww*.17+((i*43)%113)/113*ww*.64,y=water-4-(i%4)*hh*.105;g.beginPath();g.arc(x,y,2.5,0,7);g.fill();}arrow(ww*.82,water-4,0,-hh*.42,"#397d7c");}
  if(index===1){const moist=choice===0;puff(cx,cy,hh*(moist?.38:.14));g.fillStyle="#377f99";const n=moist?23:5;for(let i=0;i<n;i++){g.beginPath();g.arc(ww*(.08+(i*29%93)/112),hh*(.14+(i*13%64)/110),1.9,0,7);g.fill();}}
  if(index===2){g.fillStyle="#d3e9e7";g.fillRect(0,0,ww,hh);for(let i=0;i<8;i++){const a=i*Math.PI/4,r=hh*.31,x=cx+r*Math.cos(a),y=cy+r*Math.sin(a);if(choice)arrow(x,y,(Math.sin(a)*.9-Math.cos(a)*.45)*hh*.19,(-Math.cos(a)*.9-Math.sin(a)*.45)*hh*.19,"#257986");else arrow(x,y,-Math.cos(a)*hh*.17,-Math.sin(a)*hh*.17,"#7a8d8d");}puff(cx,cy,hh*.14);}
  if(index===3){g.strokeStyle="#748e8b";g.setLineDash([3,4]);g.beginPath();g.moveTo(cx,hh*.09);g.lineTo(cx,water);g.stroke();g.setLineDash([]);const offset=choice?ww*.18:ww*.018;for(let j=0;j<3;j++)puff(cx+offset*j/2,water-hh*(.14+j*.19),hh*.14);arrow(ww*.13,hh*.69,ww*.11,0,"#376e88");arrow(ww*.13,hh*.2,ww*(choice?.31:.14),0,"#7b5995");}
}

