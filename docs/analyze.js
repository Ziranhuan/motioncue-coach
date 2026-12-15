import {milestones} from './motion.js';

export function waitFor(element,type,signal){
  return new Promise((resolve,reject)=>{
    const done=error=>{
      clearTimeout(timer);
      element.removeEventListener(type,success);
      element.removeEventListener('error',fail);
      signal?.removeEventListener('abort',cancel);
      if(error) reject(error);else resolve();
    };
    const success=()=>done(), fail=()=>done(new Error('视频解码失败，请使用浏览器支持的 MP4（H.264）视频。'));
    const cancel=()=>done(new DOMException('取消','AbortError'));
    const timer=setTimeout(fail,15000);
    element.addEventListener(type,success);
    element.addEventListener('error',fail);
    signal?.addEventListener('abort',cancel);
    if(signal?.aborted)cancel();
  });
}

export async function frameAt(v,t,signal){
  if(Math.abs(v.currentTime-t)<.0001&&v.readyState>=2&&!v.seeking)return;
  const ready=waitFor(v,'seeked',signal);
  v.currentTime=t;
  await ready;
}

export function localVideo(src,signal){
  const v=document.createElement('video');
  v.muted=true;v.playsInline=true;v.preload='auto';
  const ready=waitFor(v,'loadeddata',signal);
  v.src=src;
  return ready.then(()=>v);
}

export async function sample(file,signal,progress){
  const url=URL.createObjectURL(file);
  let model,v;
  try{
    v=await localVideo(url,signal);
    if(!Number.isFinite(v.duration)||v.duration<.6||v.duration>30)
      throw new Error('请选择 0.6 至 30 秒的单次跳跃视频。');
    progress('正在加载本地姿态模型',0);
    try{
      const {FilesetResolver,PoseLandmarker}=await import('./vendor/vision_bundle.mjs');
      const files=await FilesetResolver.forVisionTasks(new URL('./vendor/wasm',import.meta.url).href);
      signal.throwIfAborted();
      model=await PoseLandmarker.createFromOptions(files,{
        baseOptions:{modelAssetPath:new URL('./vendor/pose_landmarker_lite.task',import.meta.url).href,delegate:'CPU'},
        runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.48,minTrackingConfidence:.48
      });
    }catch{
      signal.throwIfAborted();
      throw new Error('姿态模型未能启动，请在支持 WebAssembly 的新版浏览器中重新打开网页。');
    }
    const n=Math.min(450,Math.ceil(v.duration*24)),fps=n/v.duration;
    const frames=[],canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    const scale=Math.min(1,720/Math.max(v.videoWidth,v.videoHeight));
    canvas.width=Math.round(v.videoWidth*scale);canvas.height=Math.round(v.videoHeight*scale);
    for(let i=0;i<n;i++){
      signal.throwIfAborted();
      await frameAt(v,i/fps,signal);
      ctx.drawImage(v,0,0,canvas.width,canvas.height);
      const result=model.detectForVideo(canvas,Math.round(i*1000/fps));
      const person=result.landmarks[0];
      frames.push(person&&[11,12,23,24,25,26].every(j=>person[j].visibility>.35)
        ?person.map(p=>[p.x,p.y,p.visibility]):null);
      result.close?.();
      progress('正在识别动作',Math.round((i+1)/n*100));
      if(i%5===0)await new Promise(r=>setTimeout(r,0));
    }
    if(frames.filter(Boolean).length<n*.35)throw new Error('可见的人体关键点太少。请固定机位，从侧面拍到一个人的全身和双脚。');
    return {frames,fps,...milestones(frames,fps),file,name:file.name,id:crypto.randomUUID(),created:Date.now()};
  }finally{
    model?.close();
    if(v){v.removeAttribute('src');v.load()}
    URL.revokeObjectURL(url);
  }
}

let open;
export async function storage(action,key){
  open??=new Promise((resolve,reject)=>{
    const r=indexedDB.open('MotionCue',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('sessions',{keyPath:'id'}).createIndex('date','created');
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  const db=await open;
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('sessions',action==='get'||action==='list'?'readonly':'readwrite');
    const table=tx.objectStore('sessions');
    const rows=[];
    let req;
    if(action==='list'){
      req=table.index('date').openCursor(null,'prev');
      req.onsuccess=()=>{
        const cursor=req.result;if(!cursor)return;
        const {name,id,created,poster}=cursor.value;
        rows.push({name,id,created,poster});cursor.continue();
      };
    }else req=table[action](key);
    tx.oncomplete=()=>resolve(action==='list'?rows:req.result);
    tx.onabort=()=>reject(tx.error);
  });
}

