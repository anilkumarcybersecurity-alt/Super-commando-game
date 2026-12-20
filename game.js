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
 player={x:85,y:ground-58,vx:0,vy:0,w:34,h:58,face:1,on:true,inv:0,weapon:1,cool:0,walk:0,aim:0,recoil:0};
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
function shoot(){
 if(player.cool>0)return;
 sfx('shot');player.recoil=5;
 player.cool=player.weapon===2?6:player.weapon===3?22:11;
 const pellets=player.weapon===3?3:1; for(let j=0;j<pellets;j++)shots.push({x:player.x+player.w/2+player.face*27,y:player.y+27+(j-(pellets-1)/2)*5,
  vx:player.face*(player.weapon===2?15:player.weapon===3?11:12),vy:player.weapon===3?(j-1)*1.15:0,from:'p',life:90,damage:player.weapon===2?1:player.weapon===3?2:1,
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
 // Perspective runway bands create a stronger 3D side-scroller sense of depth.
 x.fillStyle='#172a25';x.beginPath();x.moveTo(0,ground+68);x.lineTo(W,ground+42);x.lineTo(W,H);x.lineTo(0,H);x.closePath();x.fill();
 for(let i=0;i<12;i++){let px=((i*112-cam*.8)%1200+1200)%1200-80;let y=ground+82+(i%3)*18; x.globalAlpha=.16;x.fillStyle='#a7bd72';x.beginPath();x.moveTo(px,y);x.lineTo(px+56,y-3);x.lineTo(px+72,y+5);x.lineTo(px+10,y+9);x.fill();x.globalAlpha=1;}
}
function drawAK(px,py,dir,scale=1){
 // Stylized cartoon AK-pattern game prop: bold silhouette, wood furniture and metallic highlights.
 x.save();x.translate(px,py);x.scale(dir*scale,scale);
 // stock and receiver
 roundRect(-7,-2,13,8,2,'#704326');rect(-5,-1,9,2,'#b47a3d');
 roundRect(5,-5,29,10,3,'#242c2b');rect(9,-3,18,3,'#66705e');rect(12,1,14,2,'#101a1b');
 // barrel, muzzle and gas tube
 rect(30,-3,18,3,'#161e20');rect(46,-4,4,5,'#8b948b');rect(18,-8,12,2,'#353e3b');
 // handguard ribs and magazine
 for(let i=0;i<4;i++)rect(12+i*4,-4,2,2,'#a2a58c');
 x.fillStyle='#79502e';x.beginPath();x.moveTo(18,4);x.lineTo(26,4);x.lineTo(23,20);x.lineTo(17,17);x.closePath();x.fill();
 rect(19,7,3,8,'#a56d3c');rect(7,7,5,3,'#303936');
 // sight and small highlight
 rect(7,-9,3,4,'#161e20');rect(39,-6,3,3,'#171d1e');rect(27,-2,5,1,'#c2c9b2');
 x.restore();
}
function drawEnemy(f){
 const a=f.x-cam,bob=Math.sin(f.anim)*2,heavy=f.type==='heavy';
 x.globalAlpha=.25;x.beginPath();x.ellipse(a+18,ground-2,23,6,0,0,Math.PI*2);x.fillStyle='#000';x.fill();x.globalAlpha=1;
 const skin=heavy?'#b87552':'#d99a70',shirt=heavy?'#60423b':'#526d43',pants=heavy?'#343c48':'#354b3b';
 // articulated boots and legs
 rect(a+5,f.y+31+bob,11,13,pants);rect(a+21,f.y+31-bob,11,13,pants);
 roundRect(a+1,f.y+42+bob,16,7,3,'#20252b');roundRect(a+19,f.y+42-bob,16,7,3,'#20252b');
 rect(a+4,f.y+43,8,2,'#6b7472');rect(a+22,f.y+43,8,2,'#6b7472');
 // torso armour, shoulder pads and webbing
 roundRect(a+3,f.y+14,30,25,6,shirt);roundRect(a+1,f.y+15,9,12,4,heavy?'#554c45':'#657d50');roundRect(a+27,f.y+15,9,12,4,heavy?'#554c45':'#657d50');
 roundRect(a+8,f.y+18,20,18,4,'#35483c');rect(a+10,f.y+20,4,13,'#82906a');rect(a+23,f.y+20,3,13,'#82906a');
 rect(a+15,f.y+18,3,18,'#c4a66a');rect(a+19,f.y+18,2,18,'#182b2a');
 // arms, gloves and neck
 rect(a+1,f.y+23,7,13,skin);rect(a+28,f.y+23,7,13,skin);roundRect(a,f.y+33,9,6,2,'#303b38');roundRect(a+27,f.y+33,9,6,2,'#303b38');
 rect(a+14,f.y+10,8,7,skin);
 // face, ears, eyes, nose and helmet with brim
 roundRect(a+9,f.y+1,19,17,5,skin);rect(a+7,f.y+7,3,7,skin);rect(a+27,f.y+7,3,7,skin);
 rect(a+13,f.y+7,3,2,'#172126');rect(a+22,f.y+7,3,2,'#172126');rect(a+18,f.y+9,2,4,'#a86448');rect(a+15,f.y+14,9,2,'#6f3e36');
 roundRect(a+6,f.y-5,27,10,5,heavy?'#3e5147':'#68794f');roundRect(a+11,f.y-9,17,7,5,heavy?'#536a58':'#8a9b61');
 rect(a+15,f.y-1,10,2,'#d1bd79');
 // rifle, angled slightly with the enemy's facing direction
 drawAK(a+(f.dir>0?29:7),f.y+27,f.dir,.78);
 if(f.hp<(heavy?3:2)){roundRect(a+3,f.y-15,30,4,2,'#20252b');roundRect(a+4,f.y-14,28*Math.max(0,f.hp)/(heavy?3:2),2,1,'#83e18c');}
}
function drawPlayer(){
 if(!player)return;const px=player.x-cam,py=player.y,step=Math.sin(player.walk)*4;
 if(player.inv>0&&Math.floor(player.inv/5)%2===1)return;
 x.globalAlpha=.28;x.beginPath();x.ellipse(px+19,ground-2,25,6,0,0,Math.PI*2);x.fillStyle='#000';x.fill();x.globalAlpha=1;
 // Boots and articulated trousers
 roundRect(px+5,py+39+step,12,14,3,'#26394c');roundRect(px+21,py+39-step,12,14,3,'#26394c');
 // Knee pads and animated boot highlights
 roundRect(px+6,py+43+step,10,5,2,'#40546a');roundRect(px+22,py+43-step,10,5,2,'#40546a');
 roundRect(px+1,py+51+step,17,7,3,'#101a25');roundRect(px+18,py+51-step,17,7,3,'#101a25');
 rect(px+4,py+52+step,10,2,'#7f8c8e');rect(px+21,py+52-step,10,2,'#7f8c8e');
 // Body silhouette, shoulder pads and detailed tactical vest
 roundRect(px+4,py+18,30,27,7,'#a77728');roundRect(px+1,py+19,10,13,4,'#4e6847');roundRect(px+28,py+19,10,13,4,'#4e6847');
 roundRect(px+8,py+21,23,22,5,'#526b43');rect(px+11,py+23,4,16,'#9aab70');rect(px+25,py+23,3,16,'#344a37');
 rect(px+17,py+21,3,20,'#d3b16b');rect(px+11,py+30,6,7,'#344936');rect(px+24,py+30,5,7,'#344936');
 // Neck and animated arms: the rear arm pumps while running; front arm braces the rifle.
 rect(px+15,py+15,9,7,'#b97a58');
 const armSwing=player.on?Math.sin(player.walk)*4:0, recoil=player.recoil>0?2:0;
 x.save();x.translate(px,py);
 roundRect(1,24+armSwing,9,15,4,'#526b43');roundRect(2,35+armSwing,9,7,3,'#394b43');
 roundRect(28,23-recoil,10,14,4,'#a77728');roundRect(30,34-recoil,10,7,3,'#394b43');
 rect(4,26+armSwing,4,8,'#d99a70');rect(32,25-recoil,4,8,'#d99a70');
 x.restore();
 // Face with expressive features
 roundRect(px+9,py+4,22,19,6,'#d99a70');rect(px+11,py+11,4,3,'#17212b');rect(px+25,py+11,4,3,'#17212b');
 rect(px+17,py+13,3,4,'#b66e50');rect(px+15,py+18,11,2,'#713f36');rect(px+8,py+10,2,7,'#d99a70');rect(px+30,py+10,2,7,'#d99a70');
 // Helmet, chin strap, visor and insignia
 roundRect(px+5,py-1,31,11,5,'#d1a83e');roundRect(px+10,py-5,22,9,6,'#e2c45d');
 rect(px+8,py+5,27,3,'#8b6c2b');rect(px+7,py+8,3,10,'#d1a83e');rect(px+31,py+8,3,8,'#d1a83e');
 roundRect(px+17,py+1,8,3,2,'#f3df91');
 // Backpack profile
 roundRect(px-3,py+22,8,18,3,'#354e3e');rect(px-1,py+25,4,10,'#82915c');
 // AK-style rifle held in front
 drawAK(px+(player.face>0?29:5),py+29,player.face,1.02);
 // bright muzzle flash when firing
 if(keys.fire&&player.cool>8){x.save();x.globalAlpha=.9;x.shadowBlur=12;x.shadowColor='#ffdc64';x.fillStyle='#fff2a3';x.beginPath();x.moveTo(px+(player.face>0?77:-28),py+27);x.lineTo(px+(player.face>0?88:-39),py+24);x.lineTo(px+(player.face>0?80:-31),py+31);x.fill();x.restore();}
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