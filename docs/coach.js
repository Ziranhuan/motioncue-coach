import {degrees,stages,time} from './motion.js';

const plans={
  timing:{
    title:'让摆臂和蹬地连成一个动作',
    cue:'双手往后摆时屈髋屈膝。双臂一向前摆，就顺势伸髋、伸膝，连贯做完，中间不停顿。',
    retest:'慢放后摆到起跳的片段。看手腕开始前移时，膝盖是否也随之伸展。',
    drills:[
      ['原地摆臂','2 组 × 4 次','双脚不离地，屈膝时双臂后摆，起身时双臂向前上方摆。'],
      ['摆臂提踵','2 组 × 3 次','保持同样节奏，身体伸展时顺势提起脚跟，再缓慢放下。'],
      ['轻跳复拍','2 次','只跳一小段，双脚轻落，站稳后再重复。保留第二次的侧面视频。']
    ]
  },
  extend:{
    title:'先练从屈膝到蹬地的连续伸展',
    cue:'双臂向前上方摆动时，让髋部跟着向前上方移动，双脚一起推地。自然伸展，别刻意锁死膝盖。',
    retest:'对比后摆和起跳画面，观察髋和膝是否连贯打开，中途有没有再次下蹲。',
    drills:[
      ['慢速半蹲起身','1 组 × 5 次','双脚踩稳，臀部稍向后坐，再平稳起身。'],
      ['半蹲接提踵','2 组 × 3 次','双臂向前摆，连续伸髋、伸膝、提踵，保持一拍再放下。'],
      ['短距离复拍','2 次','轻松向前小跳，双脚落稳。用相同机位拍下完整动作。']
    ]
  },
  landing:{
    title:'先练双脚轻落，再稳住身体',
    cue:'双脚落地时让髋、膝一起自然弯曲，手臂向前保持平衡。落地后停两秒，观察是否需要补步。',
    retest:'拍到落地后两秒，检查双脚能否轻落并站稳。不要为了追求更小的膝角刻意深蹲。',
    drills:[
      ['原地缓冲','1 组 × 5 次','从站立轻轻屈髋屈膝，脚掌踩稳，双臂向前。'],
      ['提踵接半蹲','2 组 × 3 次','轻提脚跟，再放下脚跟，顺势屈髋屈膝并保持两秒。'],
      ['轻跳定格','2 次','向前小跳一小步的距离，双脚轻落后停两秒，拍下最后一次。']
    ]
  }
};
const prep='先充分热身，选择平整防滑的场地。按舒适节奏练习，组间休息 45 至 60 秒，出现疼痛或不适就停止。';
const reshoot={
  title:'先补拍一次完整动作', cue:'固定侧面机位，画面留出起跳和落地的空间。确保全身、手腕和双脚清晰可见。',
  retest:'从预摆前拍到落地站稳后两秒，画面内只保留一名练习者。',drills:[],
};
const diff=(a,b)=>{
  if(a==null||b==null)return '缺少角度';
  const d=Math.round(b)-Math.round(a);
  return d===0?'角度相同':(d>0?'增大 ':'减小 ')+Math.abs(d)+'°';
};

export function report(data,series,side){
  const {frames,steps,fps,generic}=data;
  const [front,back,take,peak,land]=steps;
  const rows=steps.map((i,k)=>({i,phase:generic?'画面 '+(k+1):stages[k],time:time(i/fps),angles:series.map(s=>s[i])}));
  const [knees,hips]=series;
  const limb=side?'右':'左';
  const coverage=Math.round(100*frames.filter((_,i)=>knees[i]!=null&&hips[i]!=null).length/frames.length);
  const base={rows,limb,coverage,prep,focus:2};
  const missing=rows.some(r=>r.angles[0]==null||r.angles[1]==null);
  if(generic||missing||coverage<65){
    return {...base,...reshoot,reason:generic?'没有识别到完整跳跃，动作图选取了五帧可见画面。':
      '关键阶段的髋膝数据不完整，暂时无法判断练习重点。',items:[]};
  }
  const leg=knees[take]-knees[back];
  const hip=hips[take]-hips[back];
  const cushion=knees[peak]-knees[land];
  // The thresholds route practice topics only. They are not technique norms or scores.
  const focus=cushion<15?4:2;
  const key=focus===4?'landing':leg<30||hip<30?'extend':'timing';
  const reason=key==='landing'?
    '从腾空到落地取样帧，'+limb+'膝夹角由 '+degrees(knees[peak])+' 变为 '+degrees(knees[land])+'。先回看触地后的屈膝过程，确认是不是取帧偏早。':
    '从后摆到起跳，'+limb+'膝夹角由 '+degrees(knees[back])+' 变为 '+degrees(knees[take])+'，髋夹角由 '+degrees(hips[back])+' 变为 '+degrees(hips[take])+'。'+
    (key==='timing'?'这两处都有伸展，下一步把注意力放在手臂配合上。':'先回看蹬地时髋、膝的伸展顺序。');
  const items=[
    ['前摆至后摆',diff(knees[front],knees[back]),'膝夹角变化。注意手臂后摆时，髋部有没有随之向后坐。',1],
    ['后摆至起跳',((take-back)/fps).toFixed(2)+' 秒','两帧之间的时间。髋夹角'+diff(hips[back],hips[take])+'，膝夹角'+diff(knees[back],knees[take])+'。',2],
    ['起跳至腾空',diff(hips[take],hips[peak]),'髋夹角变化。回看双腿开始向前收的时刻。',3],
    ['腾空至落地',diff(knees[peak],knees[land]),'膝夹角变化。落地取样帧可能晚于双脚首次触地。',4],
  ];
  return {...base,...plans[key],key,reason,items,focus};
}

export function downloadReport(data,r,pics,logo){
  const c=document.createElement('canvas');c.width=1200;c.height=3000;
  const ctx=c.getContext('2d'),lime='#b1fa41',light='#f5f7f5',gray='#c6cccd';
  ctx.fillStyle='#101214';ctx.fillRect(0,0,c.width,c.height);
  const print=(str,x,y,size=26,color=light,weight=500,width=1090)=>{
    ctx.fillStyle=color;ctx.font=weight+' '+size+'px "Microsoft YaHei",sans-serif';ctx.fillText(str,x,y,width);
  };
  let y=104;
  const para=(s,size=27,color=gray)=>{
    ctx.font='500 '+size+'px "Microsoft YaHei",sans-serif';
    let row='';
    for(const ch of s){
      if(ctx.measureText(row+ch).width>1084){print(row,55,y,size,color);row='';y+=size+13}
      row+=ch;
    }
    print(row,55,y,size,color);y+=size+20;
  };
  ctx.drawImage(logo,55,53,61,50);
  ctx.font='italic 800 48px Barlow';ctx.fillStyle=light;ctx.fillText('MotionCue',133,y-5);
  print('动见   /   立定跳远训练报告',670,y-7,32,light,600,478);
  y+=60;print(data.name,55,y,25,gray,500,685);print(r.limb+'侧    髋膝可读帧占比 '+r.coverage+'%',790,y,24,gray,500,350);
  y+=83;print(r.title,55,y,41,lime,700);y+=54;para(r.reason);para(r.cue,27,light);
  y+=22;print('动作分解',55,y,33,light,700);
  const cols=[575,780,978],colors=[lime,'#5cd9ff','#ffab65'];
  ['膝关节','髋关节','肘关节'].forEach((s,k)=>print(s,cols[k],y,24,colors[k]));
  y+=22;
  r.rows.forEach(({phase,time,angles},k)=>{
    const pic=pics[k],ratio=pic.width/pic.height,w=Math.min(234,128*ratio);
    ctx.fillStyle='#1b1f20';ctx.fillRect(45,y,1110,150);
    ctx.drawImage(pic,66+(234-w)/2,y+(150-w/ratio)/2,w,w/ratio);
    print(phase,340,y+66,30,light,600);print(time,340,y+107,22,gray);
    angles.forEach((n,j)=>print(degrees(n),cols[j],y+90,36,colors[j],600));
    y+=157;
  });
  y+=42;
  if(r.drills.length){
    print('本次练习',55,y,33,light,700);y+=50;
    for(const [name,dose,desc] of r.drills){
      print(name,55,y,28,lime,600);print(dose,380,y,26,light);y+=44;para(desc,26);
    }
    para(r.prep,24);
  }
  y+=12;print(r.drills.length?'复拍时看什么':'补拍要点',55,y,30,lime,600);y+=48;para(r.retest,27,light);
  y+=15;para('角度为单侧二维估计。取帧、遮挡和机位都会影响读数。练习量可调整，报告不作医学判断。',22);
  const out=document.createElement('canvas');out.width=c.width;out.height=y+28;
  out.getContext('2d').drawImage(c,0,0);
  const a=document.createElement('a');a.download='MotionCue-'+Date.now()+'.png';
  a.href=out.toDataURL('image/png');a.click();
}
