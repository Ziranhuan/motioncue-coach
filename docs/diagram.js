import {joints} from './motion.js';

// Normalize only position and scale so that the measured angle stays unchanged.
export function poseDiagram(frame,aspect,side,joint,valid,photo){
  const canvas=document.createElement('canvas');
  canvas.width=360;canvas.height=430;canvas.setAttribute('aria-hidden','true');
  const c=canvas.getContext('2d');c.scale(2,2);
  const color=joints[joint].color;
  const mark=(p,r,fill,edge,w=1.5)=>{
    if(!p)return;
    c.beginPath();c.arc(...p,r,0,Math.PI*2);c.fillStyle=fill;c.fill();
    if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke()}
  };
  const draw=(a,b,tone,width)=>{
    if(!a||!b)return;
    c.strokeStyle=tone;c.lineWidth=width;c.lineCap='round';
    c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
  };
  if(!photo)draw([9,202],[171,202],'#475053',1);
  if(!frame){
    c.fillStyle='#abb1b3';c.font='18px sans-serif';c.textAlign='center';
    c.fillText('未识别',90,110);
    return canvas;
  }
  const ids=[0,7,8,11,12,13,14,15,16,23,24,25,26,27,28,29,30,31,32];
  const p=frame.map(([x,y,v],i)=>ids.includes(i)&&!(v<.4)?[x*aspect,y]:null);
  const points=p.filter(Boolean);
  if(points.length<3)return canvas;
  const xs=points.map(a=>a[0]),ys=points.map(a=>a[1]);
  const cx=(Math.min(...xs)+Math.max(...xs))/2,max=Math.max(...ys);
  const scale=Math.min(146/(Math.max(...xs)-Math.min(...xs)),174/(max-Math.min(...ys)));
  if(!Number.isFinite(scale))return canvas;
  const q=p.map(a=>a&&[90+(a[0]-cx)*scale,196+(a[1]-max)*scale]);
  if(photo){
    const zoom=Math.max(180/aspect,215,Math.min(scale,350));
    const left=Math.min(0,Math.max(180-aspect*zoom,90-cx*zoom));
    const top=Math.min(0,Math.max(215-zoom,108-(Math.min(...ys)+max)*zoom/2));
    c.drawImage(photo,left,top,aspect*zoom,zoom);
    c.fillStyle='#09121935';c.fillRect(0,0,180,215);
    const coords=p.map(a=>a&&[left+a[0]*zoom,top+a[1]*zoom]);
    for(const [a,b] of [[11,23],[11,13],[13,15],[23,25],[25,27],[27,31]]){
      draw(coords[a+side],coords[b+side],'#102319a8',4);
      draw(coords[a+side],coords[b+side],'#f4f8e9',2);
    }
    for(const id of [11,13,15,23,25,27,31])mark(coords[id+side],2.8,'#fff','#28332b',1);
    if(valid){
      const [a,b,d]=joints[joint].ids.map(i=>coords[i+side]);
      draw(a,b,color,3.5);draw(b,d,color,3.5);
      mark(b,9,color+'4d',color,1.8);mark(b,3,'#fff','#14200f',1);
    }
    return canvas;
  }
  const mid=(a,b)=>a&&b?[(a[0]+b[0])/2,(a[1]+b[1])/2]:a||b;
  const shoulder=mid(q[11],q[12]),head=mid(q[7],q[8])||q[0];
  draw(shoulder,head,'#88959a',6);
  draw(q[11],q[12],'#a0a9ab',6);draw(q[23],q[24],'#a0a9ab',6);
  for(const k of [1-side,side]){
    const tone=side===k?'#d7e1e1':'#667277';
    for(const [a,b,w] of [[11,23,9],[11,13,5],[13,15,4],[23,25,8],[25,27,6],[27,29,4],[29,31,5]]){
      draw(q[a+k],q[b+k],tone,w);
    }
    for(const i of [11,13,23,25,27])mark(q[i+k],3.5,tone,'#1a1d20',1);
  }
  mark(head,10,'#d7e1e1','#1a1d20');
  const [a,b,d]=joints[joint].ids.map(i=>q[i+side]);
  if(!valid||!a||!b||!d)return canvas;
  draw(a,b,color,5);draw(b,d,color,5);
  const from=Math.atan2(a[1]-b[1],a[0]-b[0]),to=Math.atan2(d[1]-b[1],d[0]-b[0]);
  c.beginPath();c.moveTo(...b);c.arc(...b,17,from,to,Math.sin(to-from)<0);c.closePath();
  c.fillStyle=color+'38';c.fill();c.lineWidth=1.4;c.strokeStyle=color;c.stroke();
  mark(b,5.4,'#141618',color,2.5);mark(a,3.4,color);mark(d,3.4,color);
  return canvas;
}
