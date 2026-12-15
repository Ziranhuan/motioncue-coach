import {joints,stages,clamp,angle,time,degrees,observation} from './motion.js';
import {skeleton,graph} from './graphics.js';
import {report,downloadReport} from './coach.js';
import {poseDiagram} from './diagram.js';
import {waitFor,localVideo,frameAt,sample,storage} from './analyze.js';

const $=id=>document.getElementById(id);
const icon=name=>'<svg class="icon-svg" aria-hidden="true"><use href="./icons.svg#'+name+'"/></svg>';
document.querySelectorAll('i[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
const v=$('video'), modal=$('modal'), player=$('player');
const examples={
  '3':{name:'示例视频 01',steps:[29,49,66,71,84]},
  '1':{name:'示例视频 02',steps:[38,62,76,80,92]}
};
let current, series=[], side=1, bones=true, pos=0, generation=0, anim, objectURL, toastTimer;
let busy=false,joint=0,showTrail=true,photoMode=true,hipPath,poseKey;
const last=()=>current.frames.length-1;
const at=i=>i/current.fps;
const aspect=()=>v.videoWidth/v.videoHeight;
const label=i=>current.generic?'画面 '+(i+1):stages[i];
const nearest=()=>current.steps.reduce((m,x,i)=>Math.abs(x-pos)<Math.abs(current.steps[m]-pos)?i:m,0);
const values=i=>series.map(row=>row[i]);
const tell=message=>{
  clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,3500);
};
function button(name,fn,kind='primary'){
  const b=document.createElement('button');b.className=kind;b.textContent=name;b.onclick=fn;return b;
}
function dialog(title,content,actions=[]){
  v.pause();$('dialogTitle').textContent=title;$('body').innerHTML=content;
  $('dialogActions').replaceChildren(...actions);
  if(!modal.open)modal.showModal();
}
const close=()=>modal.close();
$('close').onclick=close;
modal.addEventListener('click',e=>{if(e.target===modal&&e.clientX<modal.getBoundingClientRect().left)close()});
$('help').onclick=()=>dialog('拍摄与分析说明',
  '<p><strong>固定侧面机位</strong><br>横屏拍摄一次完整跳跃，保持头部、双手和双脚在画面内。光线充足、背景简洁时更容易识别。</p>'+
  '<p><strong>数据来源</strong><br>关节角度是基于视频画面估算的二维夹角。遮挡、镜头倾斜和画面模糊会影响结果。跳跃阶段为估计位置，不能用于正式测评或医学诊断。</p>'+
  '<p><strong>视频隐私</strong><br>视频在当前设备分析。选择保留的记录存于此浏览器，清除网站数据会同时清除记录。</p>',
  [button('知道了',close)]);

const panels=joints.map(({name,color},k)=>{
  const el=document.createElement('div');
  el.className='metric';el.style.setProperty('--color',color);
  el.innerHTML='<button class="metric-head" title="在画面中标注'+name+'" aria-pressed="'+(k===joint)+'"><span class="dot"></span>'+name+'<output></output></button>'+
    '<div class="plot" tabindex="0" role="slider" aria-label="'+name+'曲线回放" aria-valuemin="0">'+
    '<span class="axis" style="top:5px">180°</span><span class="axis" style="top:50%">90°</span>'+
    '<span class="axis" style="top:calc(100% - 5px)">0°</span><canvas></canvas></div><div class="xaxis"></div>';
  $('charts').append(el);
  const head=el.querySelector('button');
  head.onclick=()=>{joint=k;render()};
  const plot=el.querySelector('.plot');
  const move=e=>{
    if(!current||busy)return;
    joint=k;
    const box=plot.getBoundingClientRect();
    seek(Math.round((e.clientX-box.left-5)/(box.width-10)*last()));
  };
  plot.onpointerdown=e=>{plot.setPointerCapture(e.pointerId);move(e)};
  plot.onpointermove=e=>{if(plot.hasPointerCapture(e.pointerId))move(e)};
  return {head,plot,canvas:plot.querySelector('canvas'),output:el.querySelector('output'),axis:el.querySelector('.xaxis'),color};
});

function calculate(){
  hipPath=current.generic?null:current.frames.slice(current.steps[1],current.steps[4]+1).map(f=>f?.[23+side]);
  $('trail').hidden=current.generic||!hipPath.some(p=>p&&!(p[2]<.4));
  series=joints.map(j=>current.frames.map(f=>angle(f,j.ids,side,aspect())));
  for(const panel of panels){
    panel.plot.setAttribute('aria-valuemax',last());
    panel.axis.replaceChildren(...[0,.25,.5,.75,1].map(f=>{
      const s=document.createElement('span');s.textContent=(f*at(last())).toFixed(1)+'s';return s;
    }));
  }
}

function render(i=pos){
  if(!current||busy||$('analysis').hidden)return;
  pos=clamp(i,0,last());
  const phase=nearest(),frame=current.frames[pos];
  const shown=values(pos);
  $('seek').value=pos;
  $('seek').setAttribute('aria-valuetext',time(at(pos)));
  player.style.setProperty('--progress',pos/last()*100+'%');
  $('now').textContent=time(at(pos));
  $('phase').textContent=frame?label(phase):'未识别到人体';
  $('phaseIndex').hidden=!frame;
  $('phaseIndex').textContent='0'+(phase+1);
  $('cueTitle').textContent=current.generic?'画面观察':['前摆 · 双臂同步','后摆 · 屈髋蓄力','起跳 · 摆臂蹬地','腾空 · 收腿','落地 · 屈膝缓冲'][phase];
  $('tip').textContent=observation(phase,shown,side,current.generic,joint);
  const key=[generation,phase,side,joint].join('-');
  if(key!==poseKey){
    const i=current.steps[phase];
    $('cuePose').replaceChildren(poseDiagram(current.frames[i],aspect(),side,joint,series[joint][i]!=null));
    poseKey=key;
  }
  skeleton($('overlay'),v,bones&&frame,aspect(),side,joint,shown[joint],showTrail&&frame&&hipPath);
  panels.forEach((p,k)=>{
    p.head.setAttribute('aria-pressed',joint===k);
    p.output.textContent=degrees(shown[k]);
    p.plot.setAttribute('aria-valuenow',pos);
    p.plot.setAttribute('aria-valuetext',time(at(pos))+' '+degrees(shown[k]));
    graph(p.canvas,series[k],pos,p.color);
  });
  Array.from($('strip').children).forEach((b,k)=>b.setAttribute('aria-pressed',k===phase));
  $('earlier').disabled=pos<=current.steps[0];$('later').disabled=pos>=current.steps[4];
  $('prev').disabled=pos===0;$('next').disabled=pos===last();
}
function seek(i){
  if(!current||busy)return;
  const target=clamp(i,0,last());
  v.pause();v.currentTime=Math.min(at(target)+.0001,v.duration-.001);
  render(target);
}

function sync(_,metadata){
  if(!current||busy||v.paused)return;
  const t=metadata?.mediaTime??v.currentTime;
  const frame=clamp(Math.floor(t*current.fps+.001),0,last());
  if(!v.seeking)render(frame);
  anim=v.requestVideoFrameCallback?v.requestVideoFrameCallback(sync):requestAnimationFrame(sync);
}
function playState(){
  $('play').innerHTML=icon(v.paused?'Play':'Pause');
  $('play').title=v.paused?'播放':'暂停';
  $('play').setAttribute('aria-label',$('play').title);
  if(anim!=null){
    if(v.cancelVideoFrameCallback)v.cancelVideoFrameCallback(anim);
    else cancelAnimationFrame(anim);
    anim=null;
  }
}
v.onseeked=()=>{if(v.paused)render()};
v.onplay=()=>{playState();sync()};
v.onpause=playState;
v.onended=()=>render(last());
function toggle(){
  if(!current||busy)return;
  if(!v.paused){v.pause();return}
  if(pos===last())v.currentTime=0;
  v.play().catch(()=>tell('暂时无法播放，请重新选择视频。'));
}
$('play').onclick=toggle;
$('stage').onclick=e=>{if(!e.target.closest('button'))toggle()};
$('prev').onclick=()=>seek(pos-1);$('next').onclick=()=>seek(pos+1);
$('seek').oninput=e=>seek(Number(e.target.value));
$('earlier').onclick=()=>seek(current.steps.findLast(n=>n<pos)??0);
$('later').onclick=()=>seek(current.steps.find(n=>n>pos)??last());
$('speed').onchange=()=>v.playbackRate=Number($('speed').value);
$('loop').onclick=()=>{v.loop=!v.loop;$('loop').setAttribute('aria-pressed',v.loop)};
$('bones').onclick=()=>{bones=!bones;$('bones').setAttribute('aria-checked',bones);render()};
$('trail').onclick=()=>{showTrail=!showTrail;$('trail').setAttribute('aria-checked',showTrail);render()};
$('side').onclick=e=>{
  if(e.target.dataset.side==null||!current||busy)return;
  side=Number(e.target.dataset.side);
  for(const b of $('side').children)b.setAttribute('aria-pressed',Number(b.dataset.side)===side);
  calculate();render();
};
const fullIcon=()=>{
  const active=!!document.fullscreenElement||player.classList.contains('expanded');
  $('full').innerHTML=icon(active?'Minimize':'Maximize');$('full').title=active?'退出全屏':'全屏回放';
  $('full').setAttribute('aria-label',$('full').title);
};
$('full').onclick=async()=>{
  if(document.fullscreenElement)await document.exitFullscreen();
  else if(player.classList.contains('expanded'))player.classList.remove('expanded');
  else try{await player.requestFullscreen()}catch{player.classList.add('expanded')}
  fullIcon();
};
document.addEventListener('fullscreenchange',fullIcon);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){player.classList.remove('expanded');fullIcon()}
  if(modal.open||$('analysis').hidden||/INPUT|SELECT/.test(e.target.tagName)||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();seek(pos+(e.key==='ArrowRight'?1:-1))}
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}
});
new ResizeObserver(()=>render()).observe($('stage'));
new ResizeObserver(()=>render()).observe($('charts'));

async function thumbnails(url,token){
  const other=await localVideo(url);
  try{
    for(const [k,i] of current.steps.entries()){
      if(token!==generation)return;
      await frameAt(other,at(i)+.0001);
      if(token!==generation)return;
      const b=document.createElement('button');b.className='frame';
      b.innerHTML='<span class="still"><canvas></canvas><em>0'+(k+1)+'</em></span><span class="caption"><b>'+label(k)+'</b><small>'+time(at(i))+'</small></span>';
      const canvas=b.querySelector('canvas');
      canvas.width=Math.min(960,v.videoWidth);canvas.height=Math.round(canvas.width/aspect());
      canvas.setAttribute('aria-hidden','true');
      canvas.getContext('2d').drawImage(other,0,0,canvas.width,canvas.height);
      const f=current.frames[i];
      if(f)canvas.style.objectPosition=clamp(f[23][0]*100,0,100)+'% center';
      b.onclick=()=>seek(i);b.setAttribute('aria-pressed',k===nearest());
      $('strip').append(b);
    }
  }finally{other.removeAttribute('src');other.load()}
}
function workspace(history=false){
  v.pause();
  $('report').hidden=true;
  $('reportTab').removeAttribute('aria-current');
  window.history.replaceState(null,'',location.pathname+location.search+(history?'#history':''));
  $('history').hidden=!history;$('analysis').hidden=history;
  $('title').textContent=history?'训练记录':'立定跳远';
  $('sourceWrap').hidden=$('export').hidden=history;
  $(history?'historyTab':'analysisTab').setAttribute('aria-current','page');
  $(history?'analysisTab':'historyTab').removeAttribute('aria-current');
  if(!history)render();
}
async function load(data){
  workspace();
  const token=++generation;
  busy=true;$('loading').hidden=false;$('loading').textContent='正在载入动作…';
  $('reportTab').disabled=$('toReport').disabled=$('export').disabled=true;$('strip').replaceChildren();$('ticks').replaceChildren();
  $('source').disabled=true;
  if(objectURL)URL.revokeObjectURL(objectURL);
  try{
    let url;
    if(typeof data==='string'){
      // Blob URLs keep frame seeking available on static hosts without byte ranges.
      const [clip,res]=await Promise.all(['mp4','json'].map(ext=>fetch('./media/jump'+data+'.'+ext)));
      if(!res.ok||!clip.ok)throw new Error('示例数据无法读取，请检查本地服务。');
      const blob=await clip.blob();
      if(token!==generation)return;
      objectURL=URL.createObjectURL(blob);url=objectURL;
      data={id:data,...examples[data],...await res.json()};
    }else{
      objectURL=URL.createObjectURL(data.file);url=objectURL;
    }
    if(token!==generation)return;
    const ready=waitFor(v,'loadeddata');v.src=url;await ready;
    if(token!==generation)return;
    current=data;
    $('source').querySelector('option[data-local]')?.remove();
    if(data.file){
      const opt=new Option(data.name,data.id);opt.dataset.local='true';$('source').add(opt);
    }
    $('source').value=data.id;
    $('duration').textContent=time(v.duration);
    $('speed').onchange();
    $('phaseHeading').textContent=data.generic?'时间取样':'动作分解';
    $('seek').max=last();
    for(const i of data.steps){
      const tick=document.createElement('span');tick.style.left=(i/last()*100)+'%';$('ticks').append(tick);
    }
    calculate();
    pos=data.steps[2];await frameAt(v,at(pos)+.0001);
    if(token!==generation)return;
    busy=false;$('loading').hidden=true;render();
    await thumbnails(url,token);
    if(token!==generation)return;
    $('reportTab').disabled=$('toReport').disabled=$('export').disabled=false;
    if(data.file&&!data.poster)data.poster=$('strip').children[2].querySelector('canvas').toDataURL('image/jpeg',.7);
    return true;
  }catch(err){
    if(token!==generation)return;
    busy=false;current=null;
    $('loading').hidden=false;$('loading').textContent=err.message+' 请切换视频重试。';
    return false;
  }finally{
    if(token===generation)$('source').disabled=false;
  }
}
$('source').onchange=e=>load(e.target.value);
$('analysisTab').onclick=()=>workspace();

$('upload').onclick=()=>{
  dialog('导入运动视频',
    '<p>选择一段侧面拍摄的立定跳远视频，时长不超过 30 秒，建议使用 MP4 格式。</p>'+
    '<p>视频在当前设备上分析，不会发送到服务器。</p>'+
    '<label><input type="checkbox" id="remember"> 在此浏览器保留视频和训练记录</label>',
    [button('取消',close,'secondary'),button('选择视频',()=>$('file').click())]);
};
$('file').onchange=async()=>{
  const file=$('file').files[0];if(!file)return;
  $('file').value='';
  const remember=$('remember').checked;
  const controller=new AbortController();
  dialog('分析视频','<p id="status">正在读取视频</p><progress max="100" value="0"></progress>',
    [button('取消分析',close,'secondary')]);
  const abort=()=>controller.abort();
  modal.addEventListener('close',abort,{once:true});
  try{
    const data=await sample(file,controller.signal,(message,pct)=>{
      $('status').textContent=message+' · '+pct+'%';modal.querySelector('progress').value=pct;
    });
    controller.signal.throwIfAborted();
    close();
    if(await load(data)){
      if(remember){
        try{await storage('put',data);tell('已保存到本机训练记录')}
        catch{tell('浏览器存储空间不足或不可用，本次视频未保存。')}
      }else tell('已完成本地分析，本次视频未保存。');
    }
  }catch(e){
    if(controller.signal.aborted)return;
    dialog('分析未完成','<p></p>',[button('重新选择',()=>$('upload').click())]);
    $('body').firstChild.textContent=e.message;
  }finally{modal.removeEventListener('close',abort)}
};
async function history(){
  workspace(true);
  $('records').innerHTML='<p class="empty">正在读取记录…</p>';
  try{
    const rows=await storage('list');
    $('records').replaceChildren();
    if(!rows.length)$('records').innerHTML='<p class="empty">本机还没有保存的训练记录。</p>';
    for(const r of rows){
      const entry=document.createElement('div');entry.className='record';
      entry.innerHTML='<div><b></b><small></small></div>';
      if(r.poster){
        const poster=new Image();poster.alt='';poster.src=r.poster;entry.prepend(poster);
      }
      entry.querySelector('b').textContent=r.name;
      entry.querySelector('small').textContent=new Date(r.created).toLocaleString('zh-CN');
      const open=button('复盘',async()=>{
        const data=await storage('get',r.id);
        if(data)load(data);else history();
      },'secondary');
      const del=button('',()=>dialog('删除训练记录？','<p>这将从此浏览器移除所选视频和分析数据，原始文件不受影响。</p>',
        [button('取消',close,'secondary'),button('删除',async()=>{
          await storage('delete',r.id);close();
          if(current?.id===r.id){await load('3')}
          history();
        })]),'icon');
      del.innerHTML=icon('Trash2');del.title='删除记录';del.setAttribute('aria-label','删除记录');
      entry.append(open,del);$('records').append(entry);
    }
  }catch{$('records').innerHTML='<p class="empty">本地存储不可用，请检查浏览器隐私设置。</p>'}
}
$('historyTab').onclick=history;
const finished=new Map();
function openFrame(i){
  workspace();seek(i);window.scrollTo(0,0);
}
function showReport(){
  if(!current||busy||$('reportTab').disabled)return;
  v.pause();
  $('report').hidden=false;
  $('analysis').hidden=$('history').hidden=$('sourceWrap').hidden=true;
  $('export').hidden=false;
  $('analysisTab').removeAttribute('aria-current');$('historyTab').removeAttribute('aria-current');
  $('reportTab').setAttribute('aria-current','page');
  window.history.replaceState(null,'',location.pathname+location.search+'#report');
  $('title').textContent='训练报告';
  const r=report(current,series,side);
  $('storyTitle').textContent=current.generic?'动作取样':'动作分解';
  [...$('poseMode').children].forEach((b,k)=>{
    b.setAttribute('aria-pressed',photoMode===(k===0));b.onclick=()=>{photoMode=k===0;showReport()};
  });
  $('report').style.setProperty('--joint',joints[joint].color);
  [...$('jointTabs').children].forEach((b,k)=>{
    b.setAttribute('aria-pressed',joint===k);b.onclick=()=>{joint=k;showReport()};
  });
  $('coverage').textContent=r.limb+'侧 · 髋膝可读帧占比 '+r.coverage+'%';
  $('swapSide').querySelector('span').textContent='切换到'+(side?'左':'右')+'侧';
  $('swapSide').onclick=()=>{$('side').children[1-side].click();showReport()};
  $('poses').replaceChildren(...r.rows.map(({i,phase,time,angles},k)=>{
    const b=button('',()=>openFrame(i),'pose');
    b.title='回看'+phase+' '+time;
    const image=photoMode?$('strip').children[k].querySelector('canvas'):null;
    b.classList.toggle('photo',!!image);
    b.classList.toggle('focus',!!r.key&&k===r.focus);
    b.append(poseDiagram(current.frames[i],aspect(),side,joint,angles[joint]!=null,image));
    const desc=document.createElement('span');desc.innerHTML='<b>'+phase+'</b><strong>'+degrees(angles[joint])+'</strong><small>'+time+'</small>';
    b.append(desc);return b;
  }));
  const end=r.rows[r.focus],start=r.rows[r.focus-1];
  const a=start.angles[joint],b=end.angles[joint];
  $('comparison').hidden=!r.key||a==null||b==null;
  if(!$('comparison').hidden){
    $('interval').textContent=start.phase+' → '+end.phase+' · '+at(end.i-start.i).toFixed(2)+' 秒';
    const change=Math.round(b)-Math.round(a);
    $('delta').innerHTML='<span>'+r.limb+joints[joint].name[0]+'</span><b>'+degrees(a)+' → '+degrees(b)+'</b><strong>'+(change>0?'+':'')+change+'°</strong>';
  }
  $('priority').textContent=r.title;$('evidence').textContent=r.reason;$('correction').textContent=r.cue;
  $('checkFrame').innerHTML=icon('Play')+'回看'+r.rows[r.focus].phase+' · '+r.rows[r.focus].time;
  $('checkFrame').onclick=()=>openFrame(current.steps[r.focus]);
  $('changes').replaceChildren(...r.items.map(([title,val,note,k])=>{
    const b=button('',()=>openFrame(current.steps[k]),'change');
    b.innerHTML='<span><b>'+title+'</b><strong>'+val+'</strong><small>'+note+'</small></span>'+icon('ChevronRight');
    return b;
  }));
  $('plan').hidden=$('detailsTitle').parentElement.hidden=!r.drills.length;
  const key=current.id+'-'+r.key;
  if(!finished.has(key))finished.set(key,new Set());
  const done=finished.get(key);
  const update=()=>{
    $('count').textContent='已完成 '+done.size+' / '+r.drills.length;
    $('planProgress').max=r.drills.length||1;$('planProgress').value=done.size;
  };
  $('drills').replaceChildren(...r.drills.map(([name,dose,desc],i)=>{
    const l=document.createElement('label');l.className='drill';
    l.innerHTML='<input type="checkbox"><span><b>'+name+'</b><strong>'+dose+'</strong><small>'+desc+'</small></span>';
    l.firstChild.checked=done.has(i);
    l.onchange=()=>{if(l.firstChild.checked)done.add(i);else done.delete(i);update()};
    return l;
  }));
  update();$('safety').textContent=r.prep;$('retest').textContent=r.retest;
}
$('toReport').onclick=$('reportTab').onclick=()=>{showReport();window.scrollTo(0,0)};
$('export').onclick=()=>{
  if(!current||busy)return;
  v.pause();
  downloadReport(current,report(current,series,side),[...$('strip').querySelectorAll('canvas')],document.querySelector('.brand img'));
};
const initial=location.hash;
load('3').then(ok=>{
  if(ok&&initial==='#report')showReport();
  if(ok&&initial==='#history')history();
});


