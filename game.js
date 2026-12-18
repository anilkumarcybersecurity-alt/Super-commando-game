(()=> {
const c=document.getElementById('game'),x=c.getContext('2d'),W=960,H=540;
const keys={left:false,right:false,jump:false,fire:false};
document.querySelectorAll('[data-key]').forEach(b=>{
 const k=b.dataset.key; const on=e=>{e.preventDefault();keys[k]=true};
 const off=e=>{e.preventDefault();keys[k]=false};
 b.addEventListener('pointerdown',on);['pointerup','pointercancel','pointerleave'].forEach(t=>b.addEventListener(t,off));
});
let running=false,score=0,stage=1,health=3,frame=0,player,shots=[],foes=[],drops=[],particles=[],boss=null,ground=455,cam=0,levelLength=2600,notice='',noticeT=0;
const rnd=(a,b)=>Math.random()*(b-a)+a;
function reset(){player={x:80,y:ground-54,vx:0,vy:0,w:34,h:54,face:1,on:true,inv:0,weapon:1,cool:0};shots=[];foes=[];drops=[];particles=[];boss=null;cam=0;frame=0;levelLength=2600+stage*500;
 for(let i=0;i<10+stage*3;i++)foes.push({x:350+i*220+rnd(-50,50),y:ground-42,w:32,h:42,hp:stage===3?3:2,cd:rnd(20,100),type:i%4===0?'heavy':'soldier'});
}
function start(){score=0;stage=1;health=3;reset();running=true;document.getElementById('overlay').style.display='none';}
document.getElementById('start').onclick=start;
function text(t,xx,yy,size=22,col='white'){x.fillStyle=col;x.font=`bold ${size}px system-ui`;x.fillText(t,xx,yy)}
function rect(a,b,w,h,col){x.fillStyle=col;x.fillRect(a,b,w,h)}
function burst(a,b,col,n=9){for(let i=0;i<n;i++)particles.push({x:a,y:b,vx:rnd(-4,4),vy:rnd(-5,2),life:rnd(15,32),col});}
function shoot(){if(player.cool>0)return;player.cool=player.weapon===2?9:15;shots.push({x:player.x+player.w/2+player.face*22,y:player.y+23,vx:player.face*12,from:'p',life:90,damage:player.weapon===2?2:1});}
function hurt(){if(player.inv>0)return;health--;player.inv=95;burst(player.x,player.y,'#ff6b45',18);if(health<=0){running=false;endScreen('MISSION FAILED');}}
function endScreen(title){document.getElementById('overlay').style.display='flex';document.querySelector('#overlay h1').textContent=title;document.querySelector('#overlay p').innerHTML=`SCORE: ${score}<br>STAGE: ${stage}`;document.getElementById('start').textContent='PLAY AGAIN';}
function nextStage(){if(stage<3){stage++;reset();notice='STAGE '+stage;noticeT=110;}else{running=false;endScreen('MISSION COMPLETE!');}}
function update(){
 frame++;player.vx=(keys.right?4.2:0)-(keys.left?4.2:0);if(player.vx)player.face=Math.sign(player.vx);player.x=Math.max(0,Math.min(levelLength-100,player.x+player.vx));
 if(keys.jump&&player.on){player.vy=-12;player.on=false;}player.vy+=.58;player.y+=player.vy;if(player.y+player.h>=ground){player.y=ground-player.h;player.vy=0;player.on=true;}
 if(keys.fire)shoot();if(player.cool>0)player.cool--;if(player.inv>0)player.inv--;
 if(player.x>levelLength-520&&!boss){boss={x:levelLength-300,y:ground-110,w:100,h:110,hp:20+stage*8,max:20+stage*8,cd:50};notice='BOSS INCOMING';noticeT=100;}
 shots.forEach(s=>{s.x+=s.vx;s.life--;});
 foes.forEach(f=>{f.cd--;if(Math.abs(f.x-player.x)<450&&f.cd<=0){shots.push({x:f.x,y:f.y+18,vx:f.x>player.x?-4.5:4.5,from:'e',life:100,damage:1});f.cd=rnd(70,130);}if(Math.abs(f.x-player.x)<30&&Math.abs(f.y-player.y)<40)hurt();});
 if(boss){boss.cd--;if(boss.cd<=0){for(let i=-1;i<=1;i++)shots.push({x:boss.x,y:boss.y+45,vx:-5,vy:i*2,from:'e',life:130,damage:1});boss.cd=48;}}
 shots.forEach(s=>{if(s.from==='e'){s.y+=(s.vy||0);if(Math.abs(s.x-player.x)<24&&Math.abs(s.y-(player.y+25))<28){s.life=0;hurt();}}
 else {foes.forEach(f=>{if(s.life>0&&s.x>f.x&&s.x<f.x+f.w&&s.y>f.y&&s.y<f.y+f.h){f.hp-=s.damage;s.life=0;burst(s.x,s.y,'#ffd45a',4);if(f.hp<=0){score+=100;burst(f.x,f.y,'#ff914d',14);f.dead=true;if(Math.random()<.18)drops.push({x:f.x,y:ground-18,type:Math.random()<.5?'heart':'rapid'});}}});if(boss&&s.x>boss.x&&s.x<boss.x+boss.w&&s.y>boss.y&&s.y<boss.y+boss.h){boss.hp-=s.damage;s.life=0;burst(s.x,s.y,'#ffe27a',4);if(boss.hp<=0){score+=1000;burst(boss.x+50,boss.y+50,'#ff6b30',45);boss=null;nextStage();}}}});
 foes=foes.filter(f=>!f.dead);shots=shots.filter(s=>s.life>0&&s.x>-20&&s.x<W+cam+100);
 drops.forEach(d=>{if(Math.abs(d.x-player.x)<30&&Math.abs(d.y-player.y)<50){if(d.type==='heart')health=Math.min(5,health+1);else player.weapon=2;d.got=true;score+=50;}});drops=drops.filter(d=>!d.got);
 particles.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.15;p.life--;});particles=particles.filter(p=>p.life>0);
 if(!boss&&player.x>levelLength-300)nextStage();
 cam=Math.max(0,Math.min(levelLength-W,player.x-260));
 document.getElementById('score').textContent='SCORE '+score;document.getElementById('stage').textContent='STAGE '+stage;document.getElementById('health').textContent='❤'.repeat(Math.max(0,health));
 if(noticeT>0)noticeT--;
}
function draw(){
 x.clearRect(0,0,W,H);
 let sky=x.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#142d50');sky.addColorStop(1,'#4c7c70');x.fillStyle=sky;x.fillRect(0,0,W,H);
 // stars / distant mountains
 for(let i=0;i<9;i++){let px=((i*180-cam*.18)%1100+1100)%1100-50;x.fillStyle='#294c5b';x.beginPath();x.moveTo(px,ground-70);x.lineTo(px+85,180+(i%3)*35);x.lineTo(px+180,ground-70);x.fill();}
 for(let i=0;i<18;i++){let px=((i*90-cam*.55)%1100+1100)%1100-30;rect(px,ground-95-(i%3)*15,12,95+(i%3)*15,'#1b5548');rect(px+4,ground-110-(i%3)*15,4,30,'#286d55');}
 rect(0,ground,W,H-ground,'#344b37');rect(0,ground,W,8,'#9b8652');
 for(let i=0;i<24;i++){let px=((i*55-cam)%1050+1050)%1050;rect(px,ground+25,30,3,'#526b3d');}
 foes.forEach(f=>{let a=f.x-cam;rect(a,f.y, f.w,f.h,f.type==='heavy'?'#9e5942':'#b6b9a1');rect(a+5,f.y+8,22,9,'#263d47');rect(a+9,f.y+10,5,4,'#ff4d42');rect(a+4,f.y+f.h-5,10,7,'#1a2632');rect(a+20,f.y+f.h-5,10,7,'#1a2632');});
 if(boss){let a=boss.x-cam;rect(a,boss.y,boss.w,boss.h,'#823d3d');rect(a+12,boss.y+18,76,30,'#b66b4b');rect(a+24,boss.y+28,15,9,'#ffef8a');rect(a+62,boss.y+28,15,9,'#ffef8a');rect(a+22,boss.y+70,58,18,'#342b36');rect(560,70,300,12,'#222');rect(560,70,300*boss.hp/boss.max,12,'#ef5146');text('BOSS',560,60,15);}
 // High-contrast player sprite: draw last and keep visible during normal play.
 if(player){
   const px=player.x-cam, py=player.y;
   if(player.inv<=0 || Math.floor(player.inv/5)%2===0){
     // outline + boots
     rect(px-3,py-3,40,60,'#101820');
     rect(px+4,py+43,11,11,'#182638');
     rect(px+21,py+43,11,11,'#182638');
     // legs and body
     rect(px+5,py+30,10,16,'#315b9a');
     rect(px+20,py+30,10,16,'#315b9a');
     rect(px+5,py+17,25,22,'#f2b632');
     // head, helmet and face visor
     rect(px+7,py+2,23,18,'#d99b72');
     rect(px+4,py,29,8,'#e9c64f');
     rect(px+19,py+8,13,5,'#172c46');
     // arm and clearly visible rifle
     rect(px+(player.face>0?25:-1),py+21,12,8,'#d99b72');
     rect(px+(player.face>0?31:-20),py+23,31,7,'#172b3c');
     rect(px+(player.face>0?56:-23),py+24,8,5,'#ffe16a');
   }
 }
 shots.forEach(s=>{let a=s.x-cam;rect(a,s.y,s.from==='p'?17:12,5,s.from==='p'?'#ffe66b':'#ff604e');});
 drops.forEach(d=>{let a=d.x-cam;rect(a,d.y,20,20,d.type==='heart'?'#e94e65':'#49d9f0');text(d.type==='heart'?'♥':'⚡',a,d.y+16,17);});
 particles.forEach(p=>{x.globalAlpha=Math.max(0,p.life/30);rect(p.x-cam,p.y,5,5,p.col);x.globalAlpha=1;});
 if(noticeT>0)text(notice,W/2-90,130,30,'#ffe07a');
 if(!running&&health>0)text('PAUSED',W/2-50,250,26);
}
function loop(){if(running)update();draw();requestAnimationFrame(loop);}
loop();
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js'));
})();