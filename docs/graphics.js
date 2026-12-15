import {clamp, degrees} from './motion.js';

function scaleCanvas(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio,2);
  if(!w||!h)return;
  if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  }
  const c=canvas.getContext('2d');
  c.setTransform(dpr,0,0,dpr,0,0);
  c.clearRect(0,0,w,h);
  return {c,w,h};
}
function line(c,points,stroke,width){
  c.strokeStyle=stroke;c.lineWidth=width;c.beginPath();
  points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();
}
function dot(c,x,y,r,fill,stroke,width=1){
  c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}

export function skeleton(canvas,video,frame,aspect,side,knee) {
  if(video.readyState<2||video.seeking)return;
  const ctx=scaleCanvas(canvas);
  if(!ctx)return;
  const {c,w,h}=ctx;
  const vw=Math.min(w,h*aspect),vh=vw/aspect;
  c.drawImage(video,(w-vw)/2,(h-vh)/2,vw,vh);
  if(!frame)return;
  const pts=frame.map(p=>p&&p[2]<.4?null:[p[0]*vw+(w-vw)/2,p[1]*vh+(h-vh)/2]);
  const s=clamp(w/740,.62,1.5),lime='#b1fa41';
  c.lineCap='round';c.lineJoin='round';
  const link=(a,b,color,width)=>{
    if(!a||!b)return;
    line(c,[a,b],'rgba(8,28,9,.35)',width+1.6*s);line(c,[a,b],color,width);
  };
  for(const [a,b] of [[11,12],[23,24]])link(pts[a],pts[b],lime,2*s);
  for(const k of [1-side,side]){
    const color=k===side?lime:'rgba(186,255,84,.72)';
    for(const [a,b] of [[11,13],[13,15],[11,23],[23,25],[25,27],[27,29],[29,31],[27,31]]){
      link(pts[a+k],pts[b+k],color,(k===side?3.1:2)*s);
    }
    for(const id of [11,13,15,23,25,27,31]){
      const p=pts[id+k];
      if(p)dot(c,...p,(k===side?4.5:3.1)*s,k===side?'#f8ffed':color,'#264013',s);
    }
  }
  const a=pts[25+side];
  if(knee==null||!a)return;
  const [x,y]=a,dir=x<w*.66?1:-1;
  const lx=clamp(x+dir*90*s,32*s,w-32*s),ly=clamp(y-34*s,42*s,h-23*s);
  dot(c,x,y,8*s,'#b1fa412e',lime,1.6*s);
  line(c,[[x+dir*7*s,y-4*s],[lx-dir*46*s,ly],[lx,ly]],lime,1.5*s);
  c.beginPath();c.roundRect(lx-27*s,ly-14*s,54*s,28*s,5*s);c.fillStyle='#10170de8';c.fill();
  c.font='600 '+Math.max(12,s*17)+'px Barlow, sans-serif';c.textBaseline='middle';c.textAlign='center';
  c.fillStyle=lime;c.fillText(degrees(knee),lx,ly);
}

export function graph(canvas,series,position,color){
  const ctx=scaleCanvas(canvas);if(!ctx)return;
  const {c,w,h}=ctx;
  const px=i=>5+i/(series.length-1)*(w-10),py=v=>5+(1-v/180)*(h-10);
  c.setLineDash([3,4]);
  for(const n of [0,90,180])line(c,[[4,py(n)],[w-4,py(n)]],'#3a4042',1);
  c.setLineDash([]);
  const shade=c.createLinearGradient(0,0,0,h);
  shade.addColorStop(0,color+'38');shade.addColorStop(1,color+'02');
  let path=[];
  const flush=()=>{
    if(!path.length)return;
    c.lineJoin='round';line(c,path,color,2);
    c.lineTo(path.at(-1)[0],h-4);c.lineTo(path[0][0],h-4);c.closePath();c.fillStyle=shade;c.fill();path=[];
  };
  for(let i=0;i<series.length;i++){
    if(series[i]==null)flush();else path.push([px(i),py(series[i])]);
  }
  flush();
  const x=px(position),v=series[position];
  c.setLineDash([3,3]);line(c,[[x,0],[x,h]],'#e2e6e6bb',1.2);c.setLineDash([]);
  if(v!=null)dot(c,x,py(v),4.1,color,'#f8faf8',1.6);
}

