/* Confetti + Easter eggs. No idle loops; respects reduced motion. */
export const reducedMotion=()=>window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
export function confetti(n=70){
  if(reducedMotion())return;
  const c=document.createElement('canvas');c.className='confetti-canvas';
  c.width=innerWidth;c.height=innerHeight;document.body.appendChild(c);
  const g=c.getContext('2d'),cols=['#F26B3A','#F5C542','#7ED957','#6FA8DC','#fff'];
  const ps=Array.from({length:n},()=>({x:innerWidth/2+(Math.random()-.5)*160,y:innerHeight*0.35,vx:(Math.random()-.5)*9,vy:-Math.random()*9-4,s:5+Math.random()*6,r:Math.random()*6.28,col:cols[Math.floor(Math.random()*cols.length)]}));
  let t0=performance.now();
  (function frame(t){const dt=Math.min(32,t-t0);t0=t;g.clearRect(0,0,c.width,c.height);
    let alive=false;ps.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=0.35;p.r+=0.1;if(p.y<c.height+20)alive=true;
      g.save();g.translate(p.x,p.y);g.rotate(p.r);g.fillStyle=p.col;g.fillRect(-p.s/2,-p.s/2,p.s,p.s*0.6);g.restore();});
    if(alive&&t<performance.now()+1)requestAnimationFrame(frame);else c.remove();})(t0);
  setTimeout(()=>c.remove(),2600);
}
let taps={};
export function eggTap(key,need,fn){const now=Date.now();const e=taps[key]||{n:0,t:0};
  e.n=now-e.t>2500?1:e.n+1;e.t=now;taps[key]=e;
  if(e.n>=need){e.n=0;try{navigator.vibrate&&navigator.vibrate([20,40,20])}catch{}fn();return true}return false}
export const EGGS={
  floyd:{title:'CEO Floyd was here 👑',body:'You found it. CEO Floyd was here — and he says: no zero days. One test, then flex.'},
  streak:{title:'Streak secret 🔥',body:'Seven taps, zero excuses. Your streak is watching you back.'},
  konami:{title:'Stride mode unlocked 🎮',body:'Up up down down… classic. Now go unlock a real badge.'}};
