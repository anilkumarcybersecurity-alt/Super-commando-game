(()=> {
'use strict';
const c=document.getElementById('game'),x=c.getContext('2d'),W=960,H=540;
const keys={left:false,right:false,jump:false,fire:false,crouch:false,aimUp:false,reload:false};
document.querySelectorAll('[data-key]').forEach(b=>{
 const k=b.dataset.key;
 const on=e=>{e.preventDefault();keys[k]=true;};
 const off=e=>{e.preventDefault();keys[k]=false;};
 b.addEventListener('pointerdown',on);
 ['pointerup','pointercancel','pointerleave'].forEach(t=>b.addEventListener(t,off));
});
// Desktop keyboard fallback and iPhone virtual movement stick.
const keyMap={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'jump',KeyW:'aimUp',ArrowUp:'aimUp',ArrowDown:'crouch',KeyS:'crouch',KeyR:'reload',KeyJ:'fire'};
addEventListener('keydown',e=>{const k=keyMap[e.code];if(k){e.preventDefault();keys[k]=true;}});
addEventListener('keyup',e=>{const k=keyMap[e.code];if(k){e.preventDefault();keys[k]=false;}});
const stick=document.getElementById('stick'),stickNub=document.getElementById('stickNub');let stickPointer=null;
function moveStick(e){const r=stick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,dx=e.clientX-cx,dy=e.clientY-cy,max=r.width*.32,len=Math.hypot(dx,dy)||1,k=Math.min(1,max/len),nx=dx/len*k;keys.left=nx<-.18;keys.right=nx>.18;stickNub.style.transform=`translate(${nx*max}px,${dy/len*k*max}px)`;}
stick.addEventListener('pointerdown',e=>{e.preventDefault();stickPointer=e.pointerId;stick.setPointerCapture(stickPointer);moveStick(e)});
stick.addEventListener('pointermove',e=>{if(e.pointerId===stickPointer)moveStick(e)});
function releaseStick(){stickPointer=null;keys.left=keys.right=false;stickNub.style.transform=''}
stick.addEventListener('pointerup',releaseStick);stick.addEventListener('pointercancel',releaseStick);

let running=false,paused=false,score=0,stage=1,health=3,frame=0,player,shots=[],foes=[],drops=[],particles=[],boss=null;
let unlockedStage=1; try{unlockedStage=Math.max(1,Math.min(10,Number(localStorage.getItem('sc-v20-unlocked')||1)));}catch(e){}
const weaponNames=['AK RIFLE','MACHINE GUN','SHOTGUN'];
const ground=455, rnd=(a,b)=>Math.random()*(b-a)+a;
let cam=0,levelLength=3400,notice='',noticeT=0,shake=0;
// iPhone-friendly WebAudio engine: create/resume only from a direct user tap.
let audioCtx=null, soundOn=false, musicTimer=null, musicStep=0;
const melody=[659,784,988,784,698,880,1047,880,659,784,988,1175,1047,880,784,659];
function audioReady(){
 try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;if(!audioCtx)audioCtx=new AC();return true;}catch(e){return false;}
}
function voice(freq,dur,vol,wave='square',when){
 if(!audioCtx)return;
 try{const t=when??audioCtx.currentTime,o=audioCtx.createOscillator(),g=audioCtx.createGain();
  o.type=wave;o.frequency.setValueAtTime(freq,t);g.gain.setValueAtTime(.0001,t);
  g.gain.linearRampToValueAtTime(vol,t+.018);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+dur+.03);
 }catch(e){}
}
function tone(freq=440,duration=.1,wave='square',volume=.07,slide=0){
 if(!soundOn||!audioCtx||audioCtx.state!=='running')return;
 const t=audioCtx.currentTime;voice(freq,duration,volume,wave,t);
 if(slide) {try{const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=wave;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(Math.max(35,freq+slide),t+duration);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(volume,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+duration+.02);}catch(e){}}
}
function musicTick(){if(!soundOn||!audioCtx||audioCtx.state!=='running')return;const i=musicStep%16,t=audioCtx.currentTime;
 voice(melody[i],.17,.035,'square',t);if(i%4===0){voice([110,130.8,98,146.8][Math.floor(i/4)],.34,.075,'triangle',t);voice(58,.09,.045,'sine',t);}if(i===4||i===12)voice(185,.06,.025,'sawtooth',t);musicStep++;}
function startMusic(){if(!soundOn||!audioCtx)return;if(musicTimer)clearInterval(musicTimer);musicStep=0;musicTick();musicTimer=setInterval(musicTick,190);}
function stopMusic(){if(musicTimer){clearInterval(musicTimer);musicTimer=null;}}
function sfx(name){if(!soundOn||!audioCtx||audioCtx.state!=='running')return;
 if(name==='jump'){tone(260,.18,'triangle',.08,380);}else if(name==='shot'){tone(125,.075,'sawtooth',.075,-80);tone(720,.035,'square',.025,-300);}
 else if(name==='enemy'){tone(105,.11,'square',.05,-45);}else if(name==='hit'){tone(90,.22,'sawtooth',.085,-55);}
 else if(name==='boom'){tone(68,.38,'sawtooth',.10,-50);tone(48,.28,'triangle',.07,-20);}else if(name==='boss'){tone(92,.3,'sawtooth',.08,120);tone(62,.45,'triangle',.07,-25);}else if(name==='power'){tone(520,.12,'sine',.06,250);tone(780,.17,'sine',.05,180);}
}
function reset(){
 player={x:85,y:ground-58,vx:0,vy:0,w:38,h:58,face:1,on:true,inv:0,weapon:1,cool:0,walk:0,aim:0,recoil:0,crouch:false,ammo:30,reserve:120,reloadT:0};
 shots=[];foes=[];drops=[];particles=[];boss=null;cam=0;frame=0;shake=0;
 levelLength=3300+stage*520;
 for(let i=0;i<11+stage*3;i++){
  const xx=350+i*235+rnd(-45,45);
  foes.push({x:xx,home:xx,y:ground-48,w:36,h:48,hp:stage>=7?6:stage>=4?4:stage===3?3:2,
   cd:rnd(45,110),type:i%4===0?'heavy':'scout',dir:Math.random()<.5?-1:1,
   speed:i%4===0?1.0:1.5,alert:false,anim:rnd(0,6)});
 }
}
function start(){audioReady();tone(440,.08,'sine',.025,180);score=0;stage=1;health=3;paused=false;reset();running=true;document.getElementById('overlay').style.display='none';document.getElementById('pauseToggle').textContent='Ⅱ PAUSE';}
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
function reloadWeapon(){
 if(!player||player.reloadT>0||player.ammo>=30||player.reserve<=0)return;
 player.reloadT=48;keys.fire=false;notice='RELOADING';noticeT=48;tone(260,.08,'triangle',.035);
}
function shoot(){
 if(player.cool>0||player.reloadT>0)return;
 if(player.ammo<=0){reloadWeapon();return;}
 player.ammo--;document.getElementById('ammoHud').textContent='AMMO '+player.ammo+' / '+player.reserve;
 sfx('shot');player.recoil=5;
 player.cool=player.weapon===2?6:player.weapon===3?22:11;
 const pellets=player.weapon===3?3:1; for(let j=0;j<pellets;j++)shots.push({x:player.x+player.w/2+player.face*27,y:player.y+(player.crouch?34:27)+(keys.aimUp?-17:0)+(j-(pellets-1)/2)*5,
  vx:player.face*(player.weapon===2?15:player.weapon===3?11:12),vy:(keys.aimUp?-3.1:0)+(player.weapon===3?(j-1)*1.15:0),from:'p',life:90,damage:player.weapon===2?1:player.weapon===3?2:1,
  color:player.weapon===2?'#62eaff':player.weapon===3?'#ffb36b':'#ffe16a'});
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
function saveProgress(){try{localStorage.setItem('sc-v20-unlocked',String(Math.max(unlockedStage,Math.min(10,stage+1))));}catch(e){}}
function nextStage(){
 saveProgress(); if(stage<10){stage++;unlockedStage=Math.max(unlockedStage,stage);reset();notice='STAGE '+stage;noticeT=120;}
 else{running=false;saveProgress();endScreen('ULTIMATE VICTORY!');}
}
function spawnBoss(){
 const bossHP=[34,46,60,76,95,112,130,150,175,210][stage-1]||210;
 boss={x:levelLength-300,y:ground-145,w:124,h:140,hp:bossHP,
 max:bossHP,cd:55,phase:0,anim:0,dir:-1};
 notice='⚠ BOSS INCOMING';noticeT=120;shake=8;sfx('boss');
}
function update(){
 frame++;
 if(keys.reload){reloadWeapon();keys.reload=false;}
 player.crouch=!!keys.crouch;
 if(player.reloadT>0){player.reloadT--;if(player.reloadT===0){const take=Math.min(30-player.ammo,player.reserve);player.ammo+=take;player.reserve-=take;notice='MAGAZINE READY';noticeT=55;}}
 player.vx=(keys.right?4.8:0)-(keys.left?4.8:0);
 if(player.vx)player.face=Math.sign(player.vx);
 player.x=Math.max(0,Math.min(levelLength-100,player.x+player.vx));
 if(player.vx)player.walk+=Math.abs(player.vx)*.18;
 player.aim+=(player.aimTarget-player.aim)*.18; if(player.recoil>0)player.recoil--;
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
 if(!boss&&player.x>levelLength-240&&stage<=10)nextStage();
 cam=Math.max(0,Math.min(levelLength-W,player.x-300));
 document.getElementById('score').textContent='SCORE '+score;
 document.getElementById('stage').textContent='STAGE '+stage+' / 10';
 document.getElementById('health').textContent='❤'.repeat(Math.max(0,health));
 document.getElementById('ammoHud').textContent='AMMO '+player.ammo+' / '+player.reserve+(player.reloadT>0?' · RELOAD':'');
 if(noticeT>0)noticeT--;
 if(shake>0)shake*=.82;
}
function drawBackground(){
 const sky=x.createLinearGradient(0,0,0,H);
 sky.addColorStop(0,stage>=9?'#11182f':stage>=7?'#1c2440':stage>=5?'#180f2e':stage>=3?'#39233d':stage===2?'#39233d':'#142d50');
 sky.addColorStop(.62,stage>=9?'#80534c':stage>=7?'#596b70':stage>=5?'#70434a':stage>=3?'#9a6652':'#4c7c70');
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
 // Distant military vehicles add depth to the battlefield across later stages.
 if(stage>=2){
  const vx=((720-cam*.34+frame*.12)%1180+1180)%1180-100;
  x.globalAlpha=.55;roundRect(vx,ground-54,88,28,7,'#263a3a');roundRect(vx+15,ground-67,40,20,6,'#40564b');
  rect(vx+48,ground-63,38,5,'#263a3a');x.fillStyle='#182b2c';x.beginPath();x.arc(vx+20,ground-20,9,0,Math.PI*2);x.arc(vx+67,ground-20,9,0,Math.PI*2);x.fill();x.globalAlpha=1;
 }
 if(stage>=3){
  const hx=((1040-cam*.2+frame*.45)%1400+1400)%1400-120;
  x.globalAlpha=.45;roundRect(hx,ground-205,78,20,9,'#263b45');roundRect(hx+54,ground-201,28,12,6,'#344d58');
  rect(hx+27,ground-211,4,7,'#1a2c35');rect(hx-5,ground-214,100,3,'#1b2d35');rect(hx+8,ground-185,3,22,'#1b2d35');x.globalAlpha=1;
 }
 // ground, layered dirt and road details
 rect(0,ground,W,H-ground,'#344b37');rect(0,ground,W,9,'#b49a5c');
 rect(0,ground+9,W,7,'#202f2a');
 for(let i=0;i<24;i++){
  let px=((i*58-cam)%1100+1100)%1100;
  rect(px,ground+25,28,3,'#647448');rect(px+12,ground+55,17,3,'#293d30');
 }
 // Layered foliage silhouettes, rocks, grass tufts and atmospheric depth.
 for(let i=0;i<32;i++){
  const px=((i*47-cam*.72)%1120+1120)%1120-60,base=ground-8-(i%4)*5;
  x.fillStyle=i%3===0?'#18392f':i%3===1?'#24503b':'#315d42';
  x.beginPath();x.moveTo(px,base);x.lineTo(px+8,base-22-(i%5)*4);x.lineTo(px+14,base);x.lineTo(px+21,base-15);x.lineTo(px+28,base);x.fill();
 }
 for(let i=0;i<18;i++){const px=((i*83-cam*.9)%1100+1100)%1100-40;x.globalAlpha=.22;x.fillStyle='#a6a17b';x.beginPath();x.ellipse(px,ground+17,9,3,.1,0,Math.PI*2);x.fill();x.globalAlpha=1;}
 // Perspective runway bands create a stronger 3D side-scroller sense of depth.
 x.fillStyle='#172a25';x.beginPath();x.moveTo(0,ground+68);x.lineTo(W,ground+42);x.lineTo(W,H);x.lineTo(0,H);x.closePath();x.fill();
 for(let i=0;i<12;i++){let px=((i*112-cam*.8)%1200+1200)%1200-80;let y=ground+82+(i%3)*18; x.globalAlpha=.16;x.fillStyle='#a7bd72';x.beginPath();x.moveTo(px,y);x.lineTo(px+56,y-3);x.lineTo(px+72,y+5);x.lineTo(px+10,y+9);x.fill();x.globalAlpha=1;}
}
function drawAK(px,py,dir,scale=1){
 // Layered tactical rifle illustration: receiver, rail, sights, handguard, magazine and metallic edge highlights.
 x.save();x.translate(px,py);x.scale(dir*scale,scale);
 // stock and buffer assembly
 roundRect(-12,-3,18,9,2,'#242c2b');rect(-10,-1,13,2,'#7b887f');
 // receiver and upper rail
 roundRect(5,-7,34,13,3,'#172124');roundRect(9,-5,23,8,2,'#46534e');rect(8,-9,25,2,'#9ba69a');
 for(let i=0;i<7;i++)rect(9+i*3,-11,2,3,'#6f7b72');
 // barrel, gas block and muzzle brake
 rect(37,-4,22,4,'#11191d');rect(42,-7,9,3,'#303c3b');rect(57,-6,5,8,'#7b8984');
 rect(59,-7,2,10,'#c0c7bb');
 // handguard vent slots
 roundRect(20,-5,18,8,2,'#313d39');for(let i=0;i<5;i++)rect(22+i*3,-4,1,5,'#9aa398');
 // pistol grip and curved magazine
 x.fillStyle='#202a28';x.beginPath();x.moveTo(16,5);x.lineTo(25,5);x.lineTo(23,21);x.lineTo(18,18);x.closePath();x.fill();
 x.fillStyle='#343e39';x.beginPath();x.moveTo(29,5);x.lineTo(37,5);x.lineTo(35,19);x.quadraticCurveTo(32,24,28,17);x.closePath();x.fill();
 rect(30,8,5,8,'#7b897c');rect(6,4,7,3,'#9a7042');
 // optic, front sight and sling loop
 roundRect(14,-14,9,5,2,'#182123');rect(17,-17,3,4,'#a6b0a4');rect(51,-10,2,5,'#202827');
 x.strokeStyle='#b2bcb0';x.lineWidth=1;x.beginPath();x.moveTo(5,8);x.quadraticCurveTo(1,17,7,21);x.stroke();
 x.restore();
}
function drawEnemy(f){
 const a=f.x-cam,bob=Math.sin(f.anim)*2,heavy=f.type==='heavy',skin=heavy?'#805744':'#a8795e',shirt=heavy?'#493b39':'#34483b',pants=heavy?'#30343a':'#293b32';
 x.globalAlpha=.28;x.beginPath();x.ellipse(a+18,ground-2,24,7,0,0,Math.PI*2);x.fillStyle='#000';x.fill();x.globalAlpha=1;
 // combat boots and articulated legs
 roundRect(a+4,f.y+31+bob,13,14,3,pants);roundRect(a+21,f.y+31-bob,13,14,3,pants);
 roundRect(a+1,f.y+42+bob,17,7,3,'#171e22');roundRect(a+19,f.y+42-bob,17,7,3,'#171e22');
 roundRect(a+6,f.y+34+bob,9,6,2,'#596452');roundRect(a+22,f.y+34-bob,9,6,2,'#596452');
 // plate carrier, webbing and shoulder armour
 roundRect(a+2,f.y+14,34,27,6,shirt);roundRect(a+7,f.y+17,24,20,4,'#283a32');
 rect(a+10,f.y+20,4,13,'#718066');rect(a+25,f.y+20,3,13,'#718066');rect(a+18,f.y+18,3,18,'#a08a5d');
 roundRect(a,f.y+16,10,13,4,heavy?'#514c43':'#4c6048');roundRect(a+28,f.y+16,10,13,4,heavy?'#514c43':'#4c6048');
 // arms and gloves
 roundRect(a+1,f.y+24,8,13,3,shirt);roundRect(a+28,f.y+24,8,13,3,shirt);roundRect(a,f.y+34,9,6,2,'#202a27');roundRect(a+27,f.y+34,9,6,2,'#202a27');
 rect(a+14,f.y+10,9,7,skin);roundRect(a+9,f.y+1,20,17,5,skin);rect(a+12,f.y+7,6,3,'#172322');rect(a+22,f.y+7,5,3,'#172322');
 // ballistic helmet, NVG mount and face shadow
 roundRect(a+6,f.y-5,27,10,5,heavy?'#343c38':'#3f5947');roundRect(a+11,f.y-9,17,7,5,heavy?'#4c554a':'#64745a');rect(a+15,f.y-1,10,2,'#b8a36d');
 drawAK(a+(f.dir>0?29:7),f.y+27,f.dir,.82);
 if(f.hp<(heavy?3:2)){roundRect(a+3,f.y-15,30,4,2,'#17201e');roundRect(a+4,f.y-14,28*Math.max(0,f.hp)/(heavy?3:2),2,1,'#83e18c');}
}
function drawPlayer(){
 if(!player)return;const px=player.x-cam,py=player.y,step=player.crouch?0:Math.sin(player.walk)*4,low=player.crouch?12:0;
 if(player.inv>0&&Math.floor(player.inv/5)%2===1)return;
 x.globalAlpha=.32;x.beginPath();x.ellipse(px+19,ground-2,27,7,0,0,Math.PI*2);x.fillStyle='#000';x.fill();x.globalAlpha=1;
 // Boots, reinforced trousers and knee pads
 roundRect(px+5,py+39+step-low,13,14,3,'#182a2b');roundRect(px+21,py+39-step-low,13,14,3,'#182a2b');
 roundRect(px+6,py+43+step-low,11,6,2,'#596b56');roundRect(px+22,py+43-step-low,11,6,2,'#596b56');
 roundRect(px+1,py+51+step-low,18,7,3,'#111a20');roundRect(px+19,py+51-step-low,18,7,3,'#111a20');
 rect(px+4,py+52+step-low,11,2,'#a5b0a2');rect(px+22,py+52-step-low,10,2,'#a5b0a2');
 // Tactical plate carrier and layered fabric shading
 const bodyY=py+18-low*.35;
 roundRect(px+3,bodyY,33,28,7,'#263a32');roundRect(px+6,bodyY+3,27,22,5,'#52644b');
 roundRect(px+10,bodyY+4,19,19,4,'#303e39');rect(px+12,bodyY+6,4,14,'#81906d');rect(px+25,bodyY+6,3,14,'#81906d');
 rect(px+18,bodyY+3,3,22,'#b59b63');roundRect(px+7,bodyY+22,9,7,2,'#26342e');roundRect(px+24,bodyY+22,9,7,2,'#26342e');
 // Shoulder armour and radio pouch
 roundRect(px,bodyY+2,10,14,4,'#3e5547');roundRect(px+29,bodyY+2,10,14,4,'#3e5547');roundRect(px-3,bodyY+7,7,16,3,'#354a3c');
 // Neck, arms and gloves
 rect(px+15,py+15-low*.3,9,7,'#a97558');const armSwing=player.crouch?0:Math.sin(player.walk)*4,recoil=player.recoil>0?3:0;
 roundRect(px+1,bodyY+6+armSwing,9,17,4,'#455b48');roundRect(px+1,bodyY+18+armSwing,10,7,3,'#202b2a');
 roundRect(px+29,bodyY+5-recoil,10,16,4,'#455b48');roundRect(px+30,bodyY+17-recoil,10,7,3,'#202b2a');
 rect(px+3,bodyY+8+armSwing,5,8,'#a97558');rect(px+32,bodyY+7-recoil,5,8,'#a97558');
 // Face, balaclava shadow, goggles and helmet
 roundRect(px+9,py+4-low*.25,22,19,6,'#a97558');roundRect(px+10,py+10-low*.25,20,8,3,'#293638');
 roundRect(px+11,py+9-low*.25,8,5,2,'#9bc2bd');roundRect(px+22,py+9-low*.25,8,5,2,'#9bc2bd');rect(px+19,py+10-low*.25,3,4,'#172526');
 roundRect(px+5,py-2-low*.25,31,12,5,'#263d32');roundRect(px+10,py-7-low*.25,22,10,6,'#4b6250');
 rect(px+7,py+6-low*.25,29,3,'#172623');roundRect(px+17,py-3-low*.25,8,3,2,'#b2aa80');
 // Backpack, shoulder straps and side pouch
 roundRect(px-5,bodyY+1,9,23,3,'#293e35');rect(px-3,bodyY+5,5,13,'#728065');roundRect(px+31,bodyY+1,7,10,3,'#34483a');
 // Rifle held at the ready; barrel follows facing direction
 drawAK(px+(player.face>0?29:5),py+29-low*.25,player.face,1.02);
 // Directional muzzle flash and tracer bloom
 if(keys.fire&&player.cool>8){x.save();x.globalAlpha=.95;x.shadowBlur=18;x.shadowColor='#ffbd56';x.fillStyle='#fff5c2';x.beginPath();const mx=px+(player.face>0?91:-42);x.moveTo(mx,py+25-low*.25);x.lineTo(mx+player.face*17,py+19-low*.25);x.lineTo(mx+player.face*12,py+29-low*.25);x.lineTo(mx+player.face*18,py+34-low*.25);x.fill();x.restore();}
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
 // layered shoulder pauldrons, chest plates and helmet crest
 roundRect(a-2,b+54,34,42,10,'#633d42');roundRect(a+92,b+54,34,42,10,'#633d42');
 roundRect(a+31,b+24,62,39,9,'#713b45');
 rect(a+39,b+28,8,30,'#d28a65');rect(a+53,b+28,8,30,'#402c38');rect(a+67,b+28,8,30,'#d28a65');
 roundRect(a+39,b-1,47,23,10,'#3b3945');roundRect(a+49,b-8,27,12,6,'#8b5550');
 rect(a+56,b-12,13,5,'#f3b64d');
 // boss heavy cannon and animated barrel glow
 roundRect(a+102,b+72,35,17,5,'#252d34');rect(a+128,b+77,18,6,'#9ba69c');
 x.globalAlpha=.6+Math.sin(frame*.25)*.35;x.fillStyle='#ff714d';x.beginPath();x.arc(a+145,b+80,5,0,Math.PI*2);x.fill();x.globalAlpha=1;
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

const pauseBtn=document.getElementById('pauseToggle'), weaponBtn=document.getElementById('weaponToggle');
if(pauseBtn)pauseBtn.addEventListener('click',()=>{if(!running)return;paused=!paused;pauseBtn.textContent=paused?'▶ RESUME':'Ⅱ PAUSE';});
if(weaponBtn)weaponBtn.addEventListener('click',()=>{if(!player)return;player.weapon=player.weapon%3+1;weaponBtn.textContent='⚔ '+weaponNames[player.weapon-1];tone(520,.08,'triangle',.04,120);});

const soundBtn=document.getElementById('soundToggle');
function setSoundLabel(){if(soundBtn)soundBtn.textContent=soundOn?'🔊 SOUND ON':'🔇 SOUND OFF';}
if(soundBtn){setSoundLabel();soundBtn.addEventListener('click',()=>{
 soundOn=!soundOn;setSoundLabel();
 if(soundOn){
  if(audioReady()){
   // resume() is invoked directly in the trusted click event for iOS Safari.
   const resume=audioCtx.resume();
   Promise.resolve(resume).then(()=>{if(!soundOn)return;voice(880,.22,.12,'sine');voice(660,.18,.10,'triangle');startMusic();}).catch(()=>{});
  }
 }else{stopMusic();}
 });}
['pointerdown','touchstart'].forEach(evt=>document.addEventListener(evt,()=>{if(soundOn&&audioCtx&&audioCtx.state==='suspended')audioCtx.resume().then(startMusic).catch(()=>{});},{passive:true}));
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&soundOn&&audioCtx&&audioCtx.state==='suspended')audioCtx.resume().then(startMusic).catch(()=>{});});
function loop(){if(running&&!paused)update();draw();if(paused){x.save();x.fillStyle='#06111dbb';x.fillRect(0,0,W,H);text('PAUSED',W/2,H/2,42,'#ffd76a','center');x.restore();}requestAnimationFrame(loop);}
loop();
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js'));
})();