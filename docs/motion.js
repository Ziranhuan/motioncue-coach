export const joints = [
  {name:'膝关节', ids:[23,25,27], color:'#b1fa41'},
  {name:'髋关节', ids:[11,23,25], color:'#5cd9ff'},
  {name:'肘关节', ids:[11,13,15], color:'#ffab65'},
];
export const stages = ['前摆','后摆','起跳','腾空','落地'];
export const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
export const time=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':')+'.'+String(Math.floor(t*100+.0001)%100).padStart(2,'0');
export const degrees=n=>n==null?'暂无':Math.round(n)+'°';
export function angle(frame, ids, side, aspect) {
  if (!frame) return null;
  const [a,b,c]=ids.map(i=>frame[i+side]);
  if ([a,b,c].some(p=>!p || p[2]<.4)) return null;
  const x=(a[0]-b[0])*aspect, y=a[1]-b[1], u=(c[0]-b[0])*aspect, v=c[1]-b[1];
  if (Math.hypot(x,y)*Math.hypot(u,v)<1e-6) return null;
  return Math.atan2(Math.abs(x*v-y*u),x*u+y*v)*180/Math.PI;
}

// Find a single jump by looking for a hip apex bracketed by lower poses.
// Camera movement or low visibility can make this ambiguous. Keep the timestamps in that case.
export function milestones(frames,fps){
  const n=frames.length;
  const visible=frames.flatMap((f,i)=>f?[i]:[]);
  const fallback={steps:Array.from({length:5},(_,i)=>visible.length>=5?
    visible[Math.round((visible.length-1)*i/4)]:Math.round((n-1)*i/4)),generic:true};
  const hip=frames.map(f=>f?(f[23][1]+f[24][1])/2:null);
  const foot=frames.map(f=>f?Math.max(f[31][1],f[32][1]):null);
  const at=(i)=>frames[i] && hip[i]!=null;
  let best=-1,peak=0,load=0,land=0;
  const span=Math.max(3,Math.round(fps*.55));
  for(let i=4;i<n-2;i++){
    if(!at(i))continue;
    let a=i,b=i;
    for(let j=Math.max(2,i-span);j<i;j++) if(at(j)&&hip[j]>hip[a])a=j;
    for(let j=i+1;j<Math.min(n,i+span+1);j++)if(at(j)&&hip[j]>hip[b])b=j;
    const lift=Math.min(foot[a],foot[b])-foot[i];
    const score=Math.min(hip[a],hip[b])-hip[i]+lift;
    if(score>best&&lift>.018&&i-a>=2&&b-i>=2&&Math.min(hip[a],hip[b])-hip[i]>.035){
      best=score;peak=i;load=a;land=b;
    }
  }
  if(best<.08) return fallback;
  let take=load+1;
  while(take<peak-1&&(!at(take)||foot[take]>foot[load]-.018))take++;
  const sign=Math.sign(frames[land][23][0]-frames[load][23][0])||1;
  const swing=i=>sign*(frames[i][15][0]+frames[i][16][0]-frames[i][11][0]-frames[i][12][0]);
  let back=load,front=0;
  for(let i=Math.max(1,load-span);i<take;i++)if(at(i)&&swing(i)<swing(back))back=i;
  for(let i=Math.max(0,back-Math.round(2*fps));i<back;i++)if(at(i)&&(!at(front)||swing(i)>swing(front)))front=i;
  const steps=[front,back,take,peak,land];
  return steps.every((v,i)=>at(v)&&(!i||v>steps[i-1]))?{steps,generic:false}:fallback;
}

export function observation(stage,values,side,generic){
  const label=side?'右':'左';
  const [knee,hip,elbow]=values;
  if (knee==null || hip==null)return '这一帧的髋部或膝部不够清晰。换到相邻画面，或切换到身体的另一侧查看。';
  if(generic)return '这一帧的'+label+'膝角度为 '+degrees(knee)+'。未识别到完整的跳跃，已从可见画面中选取五帧。';
  return [
    '此时'+label+'肘夹角为 '+degrees(elbow)+'。回看手臂前摆到最高点的时刻，观察两臂是否同步。',
    '此时'+label+'髋夹角为 '+degrees(hip)+'。慢放观察手臂向后摆动时，髋部和膝部是否同时弯曲。',
    '此时'+label+'膝夹角为 '+degrees(knee)+'。对照前后几帧，看看双臂向前上方摆动时，髋部和膝部是否同步伸展。',
    '此时'+label+'髋夹角为 '+degrees(hip)+'。对照起跳画面，观察双腿从向后伸展到向前收回的过程。',
    '此时'+label+'膝夹角为 '+degrees(knee)+'。回看双脚触地前后的画面，观察膝部弯曲和身体重心的变化。'
  ][stage];
}

