import {clamp, degrees, joints} from './motion.js';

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

export function skeleton(canvas,video,frame,aspect,side,joint,value,trail) {
  if(video.readyState<2||video.seeking)return;
  const ctx=scaleCanvas(canvas);
  if(!ctx)return;
  const {c,w,h}=ctx;
  const vw=Math.min(w,h*aspect),vh=vw/aspect;
  c.drawImage(video,(w-vw)/2,(h-vh)/2,vw,vh);
  const s=clamp(w/740,.62,1.5),lime='#b1fa41';
  c.lineCap='round';c.lineJoin='round';
  const project=p=>!p||p[2]<.4?null:[p[0]*vw+(w-vw)/2,p[1]*vh+(h-vh)/2];
  if(trail){
    const path=trail.map(project);
    c.beginPath();
    path.forEach((p,i)=>{
      if(!p)return;
      if(path[i-1])c.lineTo(...p);else c.moveTo(...p);
    });
    c.strokeStyle='#06121280';c.lineWidth=4*s;c.stroke();
    c.setLineDash([5*s,5*s]);c.strokeStyle='#9debff';c.lineWidth=2.2*s;c.stroke();c.setLineDash([]);
    for(const p of [path[0],path.at(-1)])if(p)dot(c,...p,3.5*s,'#091719','#9debff',1.8*s);
  }
  if(!frame)return;
  const pts=frame.map(project);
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
  const {ids,name,color}=joints[joint];
  const [a,b,d]=ids.map(id=>pts[id+side]);
  if(value==null||!a||!b||!d)return;
  const [x,y]=b,dir=x<w*.62?1:-1;
  const from=Math.atan2(a[1]-y,a[0]-x),to=Math.atan2(d[1]-y,d[0]-x);
  c.beginPath();c.moveTo(x,y);c.arc(x,y,19*s,from,to,Math.sin(to-from)<0);c.closePath();
  c.fillStyle=color+'52';c.fill();c.strokeStyle=color;c.lineWidth=1.5*s;c.stroke();
  const lx=clamp(x+dir*125*s,50*s,w-50*s),ly=clamp(y+(y<h*.36?37:-37)*s,58*s,h-21*s);
  dot(c,x,y,8*s,color+'22',color,1.8*s);
  const leader=[[x+dir*7*s,y],[lx-dir*65*s,ly],[lx,ly]];
  line(c,leader,'#0c151983',3*s);line(c,leader,color,1.6*s);
  c.beginPath();c.roundRect(lx-47*s,ly-17*s,94*s,34*s,5*s);c.fillStyle='#0e1517ef';c.fill();
  c.font='bold '+Math.max(10,s*13)+'px "Microsoft YaHei",sans-serif';c.textBaseline='middle';c.textAlign='center';
  c.fillStyle='white';c.fillText((side?'右':'左')+name[0],lx-23*s,ly,31*s);
  c.font='600 '+Math.max(13,s*21)+'px Barlow, sans-serif';c.fillStyle=color;c.fillText(degrees(value),lx+14*s,ly,48*s);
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
  if(v!=null){dot(c,x,py(v),8,color+'36');dot(c,x,py(v),4.1,color,'#f8faf8',1.6)}
}

