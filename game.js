(()=> {
'use strict';
const c=document.getElementById('game'),x=c.getContext('2d'),W=960,H=540;
const keys={left:false,right:false,jump:false,fire:false};
document.querySelectorAll('[data-key]').forEach(b=>{
 const k=b.dataset.key;
 const on=e=>{e.preventDefault();keys[k]=true;};
 const off=e=>{e.preventDefault();keys[k]=false;};
 b.addEventListener('pointerdown',on);
 ['pointerup','pointercancel','pointerleave'].forEach(t=>b.addEventListener(t,off));
});
let running=false,score=0,stage=1,health=3,frame=0,player,shots=[],foes=[],drops=[],particles=[],boss=null;
const ground=455, rnd=(a,b)=>Math.random()*(b-a)+a;
let cam=0,levelLength=3400,notice='',noticeT=0,shake=0;
// Lightweight synthesized sound effects (no external audio files required).
let audioCtx=null, soundOn=false, musicTimer=null, musicStep=0;
// Original synthesized 8-bit action soundtrack (no copyrighted recording).
const melody=[659,784,988,784,698,880,1047,880,659,784,988,1175,1047,880,784,659];
function musicVoice(freq,duration,volume,wave='square'){
 if(!audioCtx||audioCtx.state!=='running')return;
 try{const o=audioCtx.createOscillator(),g=audioCtx.createGain(),t=audioCtx.currentTime;
  o.type=wave;o.frequency.setValueAtTime(freq,t);g.gain.setValueAtTime(.0001,t);
  g.gain.linearRampToValueAtTime(volume,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
  o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+duration+.02);
 }catch(e){}
}
function musicTick(){
 if(!soundOn||!audioCtx||audioCtx.state!=='running')return;
 const i=musicStep%16;musicVoice(melody[i],.16,.022,'square');
 if(i%4===0){const bass=[110,130.81,98,146.83][Math.floor(i/4)];musicVoice(bass,.34,.055,'triangle');
  musicVoice(58,.10,.08,'sine');}
 if(i===4||i===12)musicVoice(185,.055,.018,'sawtooth');
 musicStep++;
}
function startMusic(){
 audioReady();if(!audioCtx)return;
 const resume=audioCtx.state==='suspended'?audioCtx.resume():Promise.resolve();
 resume.then(()=>{if(!soundOn||musicTimer)return;musicStep=0;musicTick();musicTimer=setInterval(musicTick,190);}).catch(()=>{});
}
function stopMusic(){if(musicTimer){clearInterval(musicTimer);musicTimer=null;}}
function audioReady(){
 try{
  const AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return false;
  if(!audioCtx)audioCtx=new AC();
  if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});
  return true;
 }catch(e){return false;}
}
function tone(freq=440,duration=.09,wave='square',volume=.07,slide=0){
 if(!soundOn||!audioCtx||audioCtx.state!=='running')return;
 try{
  const o=audioCtx.createOscillator(),g=audioCtx.createGain(),t=audioCtx.currentTime;
  o.type=wave;o.frequency.setValueAtTime(freq,t);
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(35,freq+slide),t+duration);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.012);
  g.gain.exponentialRampToValueAtTime(.0001,t+duration);
  o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+duration+.02);
 }catch(e){}
}
function sfx(name){if(!audioCtx||!soundOn)return;
 if(name==='jump'){tone(260,.16,'triangle',.055,380);}
 else if(name==='shot'){tone(150,.055,'square',.045,-75);tone(620,.035,'sawtooth',.012,-250);}
 else if(name==='enemy'){tone(105,.09,'square',.025,-45);}
 else if(name==='hit'){tone(95,.2,'sawtooth',.06,-55);}
 else if(name==='boom'){tone(70,.34,'sawtooth',.075,-50);tone(48,.24,'triangle',.04,-20);}
 else if(name==='boss'){tone(95,.28,'sawtooth',.05,120);tone(65,.4,'triangle',.04,-25);}
 else if(name==='power'){tone(520,.1,'sine',.04,250);tone(780,.15,'sine',.035,180);}
}
function reset(){
 player={x:85,y:ground-58,vx:0,vy:0,w:34,h:58,face:1,on:true,inv:0,weapon:1,cool:0,walk:0};
 shots=[];foes=[];drops=[];particles=[];boss=null;cam=0;frame=0;shake=0;
 levelLength=3000+stage*450;
 for(let i=0;i<9+stage*3;i++){
  const xx=350+i*235+rnd(-45,45);
  foes.push({x:xx,home:xx,y:ground-48,w:36,h:48,hp:stage===3?3:2,
   cd:rnd(45,110),type:i%4===0?'heavy':'scout',dir:Math.random()<.5?-1:1,
   speed:i%4===0?1.0:1.5,alert:false,anim:rnd(0,6)});
 }
}
function start(){audioReady();tone(440,.08,'sine',.025,180);score=0;stage=1;health=3;reset();running=true;document.getElementById('overlay').style.display='none';}
document.getElementById('start').onclick=start;
function text(t,xx,yy,size=22,col='white',align='left'){
 x.fillStyle=col;x.font=`900 ${size}px system-ui`;x.textAlign=align;x.fillText(t,xx,yy);x.textAlign='left';
}
function rect(a,b,w,h,col){x.fillStyle=col;x.fillRect(a,b,w,h);}
function roundRect(a,b,w,h,r,col){
 x.fillStyle=col;x.beginPath();x.roundRect(a,b,w,h,r);x.fill();
}
function burst(a,b,col,n=10){
 for(let i=0;i<n;i++)particles.push({x:a,y:b,vx:rnd(-4,4),vy:rnd(-5,2),life:rnd(18,36),max:36,col,size:rnd(2,6)});
}
function shoot(){
 if(player.cool>0)return;
 sfx('shot');
 player.cool=player.weapon===2?8:13;
 shots.push({x:player.x+player.w/2+player.face*27,y:player.y+27,
  vx:player.face*(player.weapon===2?14:12),vy:0,from:'p',life:90,damage:player.weapon===2?2:1,
  color:player.weapon===2?'#62eaff':'#ffe16a'});
 burst(player.x+player.w/2+player.face*28,player.y+28,'#ffe16a',2);
}
function hurt(){
 if(player.inv>0)return;
 health--;player.inv=100;shake=10;sfx('hit');burst(player.x+16,player.y+25,'#ff654e',20);
 if(health<=0){running=false;endScreen('MISSION FAILED');}
}
function endScreen(title){
 document.getElementById('overlay').style.display='flex';
 document.querySelector('#overlay h1').textContent=title;
 document.querySelector('#overlay p').innerHTML=`SCORE: ${score}<br>STAGE: ${stage}`;
 document.getElementById('start').textContent='PLAY AGAIN';
}
function nextStage(){
 if(stage<3){stage++;reset();notice='STAGE '+stage;noticeT=120;}
 else{running=false;endScreen('MISSION COMPLETE!');}
}
function spawnBoss(){
 boss={x:levelLength-300,y:ground-145,w:124,h:140,hp:stage===1?30:stage===2?42:58,
 max:stage===1?30:stage===2?42:58,cd:55,phase:0,anim:0,dir:-1};
 notice='⚠ BOSS INCOMING';noticeT=120;shake=8;sfx('boss');
}
function update(){
 frame++;
 player.vx=(keys.right?4.8:0)-(keys.left?4.8:0);
 if(player.vx)player.face=Math.sign(player.vx);
 player.x=Math.max(0,Math.min(levelLength-100,player.x+player.vx));
 if(player.vx)player.walk+=Math.abs(player.vx)*.12;
 if(keys.jump&&player.on){player.vy=-18.0;player.on=false;sfx('jump');burst(player.x+16,ground-4,'#b9c98a',9);}
 player.vy+=.48;player.y+=player.vy;
 if(player.y+player.h>=ground){player.y=ground-player.h;player.vy=0;player.on=true;}
 if(keys.fire)shoot();
 if(player.cool>0)player.cool--;
 if(player.inv>0)player.inv--;
 if(player.x>levelLength-550&&!boss)spawnBoss();

 // Enemy AI: patrol, detect player, approach, jump occasionally, and fire aimed shots.
 foes.forEach(f=>{
  f.anim+=.12;f.cd--;
  const dx=player.x-f.x, dist=Math.abs(dx);
  if(dist<430)f.alert=true;
  if(f.alert&&dist<360){
   f.dir=dx>0?1:-1;
   if(dist>88)f.x+=f.dir*f.speed*(f.type==='heavy'?.8:1.25);
  }else{
   f.x+=f.dir*f.speed*.55;
   if(f.x<f.home-65||f.x>f.home+65)f.dir*=-1;
  }
  f.x=Math.max(f.home-90,Math.min(f.home+90,f.x));
  if(f.cd<=0&&dist<520){
   const aim=Math.atan2((player.y+26)-(f.y+20),dx);
   const speed=f.type==='heavy'?5.1:4.4;
   shots.push({x:f.x+18,y:f.y+20,vx:Math.cos(aim)*speed,vy:Math.sin(aim)*speed,from:'e',life:130,damage:1,color:'#ff654e'});sfx('enemy');
   f.cd=f.type==='heavy'?105:Math.max(58,105-stage*10);
  }
  if(dist<28&&Math.abs((player.y+player.h)-(f.y+f.h))<45)hurt();
 });
 // Boss movement and escalating attack patterns.
 if(boss){
  boss.anim+=.08;boss.phase+=.025;boss.cd--;
  boss.y=ground-boss.h-8+Math.sin(boss.phase)*13;
  boss.x=Math.max(levelLength-410,Math.min(levelLength-190,boss.x+Math.sin(boss.phase*.7)*.65));
  if(boss.cd<=0){
   const cx=boss.x+boss.w/2, cy=boss.y+70;
   if(boss.hp>boss.max*.55){
    for(let i=-1;i<=1;i++){
     const a=Math.atan2((player.y+25)-cy,(player.x+15)-cx)+i*.22;
     shots.push({x:cx,y:cy,vx:Math.cos(a)*5.2,vy:Math.sin(a)*5.2,from:'e',life:150,damage:1,color:'#ff4f55'});sfx('enemy');
    }
    boss.cd=52;
   }else{
    for(let i=0;i<7;i++){
     const a=Math.PI+(i-3)*.19;
     shots.push({x:cx,y:cy,vx:Math.cos(a)*6,vy:Math.sin(a)*6,from:'e',life:150,damage:1,color:'#ffb347'});sfx('enemy');
    }
    boss.cd=36;
   }
   shake=5;
  }
  if(Math.abs(player.x-boss.x)<90&&Math.abs(player.y-boss.y)<100)hurt();
 }
 // Move projectiles and resolve collisions.
 shots.forEach(s=>{
  s.x+=s.vx;s.y+=s.vy;s.life--;
  if(s.from==='e'){
   if(Math.abs(s.x-(player.x+17))<22&&Math.abs(s.y-(player.y+27))<27){s.life=0;hurt();}
  }else{
   foes.forEach(f=>{
    if(s.life>0&&s.x>f.x&&s.x<f.x+f.w&&s.y>f.y&&s.y<f.y+f.h){
     f.hp-=s.damage;s.life=0;burst(s.x,s.y,'#ffe16a',5);
     if(f.hp<=0){f.dead=true;score+=f.type==='heavy'?160:100;sfx('boom');burst(f.x+18,f.y+20,'#ff9b52',18);
      if(Math.random()<.22)drops.push({x:f.x,y:ground-25,type:Math.random()<.45?'heart':'rapid'});}
    }
   });
   if(boss&&s.life>0&&s.x>boss.x&&s.x<boss.x+boss.w&&s.y>boss.y&&s.y<boss.y+boss.h){
    boss.hp-=s.damage;s.life=0;burst(s.x,s.y,'#fff08a',5);
    if(boss.hp<=0){score+=1500;sfx('boom');burst(boss.x+60,boss.y+70,'#ff6b30',55);boss=null;shots=shots.filter(q=>q.from==='p');nextStage();}
   }
  }
 });
 foes=foes.filter(f=>!f.dead);
 shots=shots.filter(s=>s.life>0&&s.x>-40&&s.x<W+cam+120&&s.y>-40&&s.y<H+40);
 drops.forEach(d=>{if(Math.abs(d.x-player.x)<32&&Math.abs(d.y-player.y)<55){
  if(d.type==='heart')health=Math.min(5,health+1);else player.weapon=2;
  d.got=true;score+=50;sfx('power');burst(d.x,d.y,'#6cecff',10);
 }});
 drops=drops.filter(d=>!d.got);
 particles.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.13;p.life--;});
 particles=particles.filter(p=>p.life>0);
 if(!boss&&player.x>levelLength-240&&stage<=3)nextStage();
 cam=Math.max(0,Math.min(levelLength-W,player.x-300));
 document.getElementById('score').textContent='SCORE '+score;
 document.getElementById('stage').textContent='STAGE '+stage;
 document.getElementById('health').textContent='❤'.repeat(Math.max(0,health));
 if(noticeT>0)noticeT--;
 if(shake>0)shake*=.82;
}
function drawBackground(){
 const sky=x.createLinearGradient(0,0,0,H);
 sky.addColorStop(0,stage===3?'#180f2e':stage===2?'#39233d':'#142d50');
 sky.addColorStop(.62,stage===3?'#70434a':stage===2?'#9a6652':'#4c7c70');
 sky.addColorStop(1,'#263c3c');x.fillStyle=sky;x.fillRect(0,0,W,H);
 // soft moon / sun and drifting clouds
 x.globalAlpha=.22;x.fillStyle=stage===3?'#ff8c7a':'#ffe7a2';x.beginPath();x.arc(790,115,42,0,Math.PI*2);x.fill();x.globalAlpha=1;
 for(let i=0;i<6;i++){
  let px=((i*230-cam*.12+frame*.18)%1250+1250)%1250-100;
  roundRect(px,90+(i%3)*38,95,15,8,'#d8e5df22');
  roundRect(px+18,82+(i%3)*38,42,18,9,'#d8e5df22');
 }
 // layered mountain silhouettes
 for(let layer=0;layer<3;layer++){
  const par=[.12,.25,.43][layer],col=['#263d55','#294b59','#315d5b'][layer];
  x.fillStyle=col;
  for(let i=0;i<8;i++){
   const px=((i*190-cam*par)%1500+1500)%1500-120;
   x.beginPath();x.moveTo(px,ground-65);x.lineTo(px+92,190+layer*48+(i%2)*22);x.lineTo(px+205,ground-65);x.fill();
  }
 }
 // forest silhouettes
 for(let i=0;i<24;i++){
  const px=((i*76-cam*.58)%1100+1100)%1100-40;
  const h=65+(i%4)*24;
  rect(px,ground-h,10,h,'#174d43');rect(px+4,ground-h-18,4,24,'#237057');
  if(i%2===0){rect(px-13,ground-h+22,13,6,'#1c604b');rect(px+10,ground-h+34,12,6,'#1c604b');}
 }
 // ground, layered dirt and road details
 rect(0,ground,W,H-ground,'#344b37');rect(0,ground,W,9,'#b49a5c');
 rect(0,ground+9,W,7,'#202f2a');
 for(let i=0;i<24;i++){
  let px=((i*58-cam)%1100+1100)%1100;
  rect(px,ground+25,28,3,'#647448');rect(px+12,ground+55,17,3,'#293d30');
 }
 // Perspective runway bands create a stronger 3D side-scroller sense of depth.
 x.fillStyle='#172a25';x.beginPath();x.moveTo(0,ground+68);x.lineTo(W,ground+42);x.lineTo(W,H);x.lineTo(0,H);x.closePath();x.fill();
 for(let i=0;i<12;i++){let px=((i*112-cam*.8)%1200+1200)%1200-80;let y=ground+82+(i%3)*18; x.globalAlpha=.16;x.fillStyle='#a7bd72';x.beginPath();x.moveTo(px,y);x.lineTo(px+56,y-3);x.lineTo(px+72,y+5);x.lineTo(px+10,y+9);x.fill();x.globalAlpha=1;}
}
function drawEnemy(f){
 const a=f.x-cam, bob=Math.sin(f.anim)*2, heavy=f.type==='heavy';
 // shadow
 x.globalAlpha=.25;x.beginPath();x.ellipse(a+18,ground-2,22,5,0,0,Math.PI*2);x.fillStyle='#000';x.fill();x.globalAlpha=1;
 // beveled 2.5D armor: dark extrusion, highlights and side shading
 roundRect(a-2,f.y+5,39,43,7,'#17232d');
 // boots, legs, armor
 rect(a+4, f.y+38+bob,11,9,'#1a2631');rect(a+22,f.y+38-bob,11,9,'#1a2631');
 rect(a+5,f.y+22,27,19,heavy?'#734b42':'#9ba99a');
 rect(a+2,f.y+9,32,19,heavy?'#a75a48':'#c3c8ad');
 rect(a+3,f.y+10,5,17,heavy?'#d77b5e':'#e2e4c8');rect(a+29,f.y+11,4,16,'#303b43');
 rect(a+7,f.y+28,22,3,'#ffffff30');
 rect(a+5,f.y+2,25,13,heavy?'#583b3a':'#596d66');
 rect(a+9,f.y+7,17,5,'#202e3b');rect(a+20,f.y+8,5,3,'#ff4b42');
 rect(a+(f.dir>0?25:-8),f.y+25,20,6,'#293c4a');
 if(heavy){rect(a+1,f.y+18,34,7,'#d48b54');}
 // tiny health pip for damaged units
 if(f.hp<(heavy?3:2)){rect(a+4,f.y-7,28,3,'#2a2525');rect(a+4,f.y-7,28*Math.max(0,f.hp)/(heavy?3:2),3,'#83e18c');}
}
function drawPlayer(){
 if(!player)return;
 const px=player.x-cam,py=player.y,step=Math.sin(player.walk)*4;
 if(player.inv>0&&Math.floor(player.inv/5)%2===1)return;
 x.globalAlpha=.28;x.beginPath();x.ellipse(px+17,ground-2,23,5,0,0,Math.PI*2);x.fillStyle='#000';x.fill();x.globalAlpha=1;
 // beveled 2.5D commando suit with side extrusion and metallic highlights
 roundRect(px-3,py+1,38,56,7,'#101c2b');
 // legs animate when walking
 rect(px+5,py+42,11,13,'#172a3d');rect(px+20,py+42,11,13,'#172a3d');
 rect(px+4,py+53+step,13,5,'#111d2b');rect(px+20,py+53-step,13,5,'#111d2b');
 rect(px+5,py+20,25,25,'#e8a92f');rect(px+8,py+25,20,13,'#bd7c28');
 rect(px+6,py+21,5,22,'#ffe07a');rect(px+27,py+22,4,21,'#8b5527');rect(px+11,py+19,17,3,'#fff0a0');
 // head and helmet
 rect(px+7,py+4,23,19,'#d99b72');rect(px+4,py,29,8,'#f0c94e');
 rect(px+5,py+2,4,15,'#fff0a0');rect(px+27,py+3,5,14,'#8b6a2b');
 rect(px+19,py+10,13,5,'#1a3045');
 // backpack
 rect(px,py+21,7,19,'#526c42');
 // arms + rifle facing direction
 rect(px+(player.face>0?24:0),py+23,12,8,'#d99b72');
 const gunX=px+(player.face>0?31:-21);
 rect(gunX,py+24,31,7,'#182b3c');rect(gunX+(player.face>0?25:0),py+25,7,4,'#ffe16a');
 rect(gunX+7,py+31,7,5,'#394c5b');
}
function drawBoss(){
 if(!boss)return;
 const a=boss.x-cam,b=boss.y+Math.sin(boss.anim*2)*3;
 // boss shadow and armor silhouette
 x.globalAlpha=.35;x.beginPath();x.ellipse(a+62,ground-2,68,10,0,0,Math.PI*2);x.fillStyle='#000';x.fill();x.globalAlpha=1;
 roundRect(a+9,b+5,106,127,18,'#472d3c');
 roundRect(a+12,b+12,102,116,16,'#241f31');
 roundRect(a+17,b+20,90,78,12,'#9b4c46');
 rect(a+19,b+24,7,68,'#e18a68');rect(a+99,b+26,6,65,'#572f3b');
 roundRect(a+25,b+28,74,31,8,'#c47b54');
 rect(a+35,b+38,18,8,'#ffdf75');rect(a+72,b+38,18,8,'#ffdf75');
 rect(a+42,b+67,42,8,'#402d36');
 roundRect(a+1,b+65,24,43,8,'#6d3d42');roundRect(a+99,b+65,24,43,8,'#6d3d42');
 rect(a+25,b+100,23,31,'#303447');rect(a+76,b+100,23,31,'#303447');
 rect(a+33,b+127,22,8,'#171f2d');rect(a+72,b+127,22,8,'#171f2d');
 // glowing core
 x.globalAlpha=.75+Math.sin(frame*.2)*.2;x.fillStyle='#ffb14d';x.beginPath();x.arc(a+62,b+80,9,0,Math.PI*2);x.fill();x.globalAlpha=1;
 // boss health bar
 roundRect(310,82,340,17,8,'#17202b');roundRect(313,85,334,11,6,'#4a242c');
 roundRect(313,85,334*Math.max(0,boss.hp/boss.max),6,'#ef554c');
 text('BOSS',480,72,16,'#ffe1a0','center');
}
function draw(){
 x.save();
 if(shake>1){x.translate(rnd(-shake,shake),rnd(-shake,shake));}
 x.clearRect(0,0,W,H);drawBackground();
 foes.forEach(drawEnemy);drawBoss();drawPlayer();
 shots.forEach(s=>{
  const a=s.x-cam;
  x.save();x.shadowBlur=s.from==='p'?12:8;x.shadowColor=s.color||'#fff';
  roundRect(a,s.y,s.from==='p'?19:13,5,2,s.color||(s.from==='p'?'#ffe66b':'#ff604e'));x.restore();
 });
 drops.forEach(d=>{
  const a=d.x-cam;
  x.save();x.shadowBlur=14;x.shadowColor=d.type==='heart'?'#ff526e':'#48eaff';
  roundRect(a,d.y,23,23,6,d.type==='heart'?'#e94e65':'#36c7db');x.restore();
  text(d.type==='heart'?'♥':'⚡',a+3,d.y+18,17,'white');
 });
 particles.forEach(p=>{
  x.globalAlpha=Math.max(0,p.life/p.max);rect(p.x-cam,p.y,p.size,p.size,p.col);x.globalAlpha=1;
 });
 if(noticeT>0){x.globalAlpha=Math.min(1,noticeT/20);text(notice,W/2,150,31,'#ffe07a','center');x.globalAlpha=1;}
 x.restore();
}
const soundBtn=document.getElementById('soundToggle');
function setSoundLabel(){
 if(soundBtn)soundBtn.textContent=soundOn?'🔊 SOUND ON':'🔇 SOUND OFF';
}
if(soundBtn){
 setSoundLabel();
 soundBtn.addEventListener('pointerdown',()=>{audioReady();},{passive:true});
 soundBtn.addEventListener('click',()=>{
  audioReady();
  soundOn=!soundOn;
  setSoundLabel();
  if(soundOn){
   // Start music directly after the user's tap so iOS Safari permits playback.
   startMusic();
   if(audioCtx&&audioCtx.state==='suspended')audioCtx.resume().then(()=>{
    tone(660,.16,'sine',.12,220);setTimeout(()=>tone(880,.18,'sine',.10,120),110);
   }).catch(()=>{});
   else {tone(660,.16,'sine',.12,220);setTimeout(()=>tone(880,.18,'sine',.10,120),110);}
  }else{stopMusic();}
 });
}
// iOS Safari may suspend WebAudio after app switching; unlock/resume on the next real touch.
['pointerdown','touchstart'].forEach(evt=>document.addEventListener(evt,()=>{
 if(audioCtx&&audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});
},{passive:true}));
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&audioCtx&&audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});
});
function loop(){if(running)update();draw();requestAnimationFrame(loop);}
loop();
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js'));
})();