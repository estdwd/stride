import { TOPICS } from './content.js';
/* Supplementary original JAMB-style questions generated locally from Stride
   topic cores + numeric generators. Merged into the cached 8,800 DB bank.
   Deterministic, validated in verify script: unique stems, 4 unique options. */
const rng=s=>{let x=s>>>0||1;return()=>((x=(x*1664525+1013904223)>>>0)/4294967296)};
const sh=(a,r)=>{const x=[...a];for(let i=x.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[x[i],x[j]]=[x[j],x[i]]}return x};
const KEYS=['a','b','c','d'];
function mcq(id,subject,question,correct,wrongs,expl,diff='medium'){
  const opts=sh([correct,...wrongs.slice(0,3)],rng(id.length*97+question.length));
  const q={id:'extra-'+id,subject,year:'extra',type:'mcq',difficulty:diff,question,explanation:expl,section:'Stride extra'};
  opts.forEach((o,i)=>{q['option_'+KEYS[i]]=String(o);if(String(o)===String(correct))q.answer=KEYS[i]});
  return q;
}
let cache=null;
export function extraQuestions(){
  if(cache)return cache;
  const out=[],seen=new Set();
  const add=q=>{const k=q.subject+'|'+q.question.toLowerCase();if(seen.has(k))return;
    const opts=[q.option_a,q.option_b,q.option_c,q.option_d];
    if(new Set(opts).size!==4||!q.answer)return;seen.add(k);out.push(q)};
  // Fact MCQs: 8 phrasings per topic core (220 cores)
  const forms=[
    t=>['Which statement about '+t.topic+' is correct?',t.simple],
    t=>[t.q,t.a],
    t=>['In '+t.subject+', '+t.topic+': choose the correct answer. '+t.q,t.a],
    t=>['A student says this about '+t.topic+'. Which is right?',t.simple],
    t=>['JAMB-style: '+t.q+' ('+t.topic+')',t.a],
    t=>['The key idea of '+t.topic+' is best stated as:',t.simple],
    t=>['Quick test — '+t.topic+': '+t.q,t.a],
    t=>['Which option correctly explains '+t.topic+'?',t.simple]];
  TOPICS.forEach((t,ti)=>{
    const same=TOPICS.filter(x=>x.subject===t.subject&&x.topic!==t.topic);
    forms.forEach((f,fi)=>{
      const [stem,correct]=f(t);
      const wrongs=sh(same,rng(ti*31+fi*7+3)).slice(0,3).map(x=>fi%2?x.a:x.simple);
      add(mcq(ti+'-'+fi,t.subject,stem,correct,wrongs,t.simple+' Answer: '+t.a,fi<2?'easy':fi<6?'medium':'hard'));
    });
  });
  // Numeric generators (computed answers)
  const R=rng(20261228);
  for(let i=0;i<160;i++){const a=2+Math.floor(R()*40),b=2+Math.floor(R()*30),c=a+b;
    add(mcq('m'+i,'Mathematics','If x + '+b+' = '+c+', what is x?',a,[a+1,a-1,b],c+' - '+b+' = '+a+'.','easy'));}
  for(let i=0;i<120;i++){const p=[5,10,15,20,25,40,50][i%7],n=40*(1+Math.floor(R()*12)),v=p*n/100;
    add(mcq('p'+i,'Mathematics','What is '+p+'% of '+n+'?',v,[v+5,Math.max(1,v-5),n-p],p+'/100 × '+n+' = '+v+'.','easy'));}
  for(let i=0;i<120;i++){const m=2+Math.floor(R()*20),a=2+Math.floor(R()*12),f=m*a;
    add(mcq('ph'+i,'Physics','A mass of '+m+' kg accelerates at '+a+' m/s². Force = ?',f+' N',[(f+m)+' N',(f-a)+' N',(m+a)+' N'],'F = ma = '+m+' × '+a+' = '+f+' N.'));}
  for(let i=0;i<100;i++){const v=2+Math.floor(R()*20),r=2+Math.floor(R()*10),cur=v*r;
    add(mcq('ohm'+i,'Physics','Current '+v+' A through '+r+' Ω. Voltage = ?',cur+' V',[(cur+v)+' V',(cur-r)+' V',(v+r)+' V'],'V = IR = '+v+' × '+r+' = '+cur+' V.'));}
  for(let i=0;i<100;i++){const mol=1+Math.floor(R()*5),mr=[18,44,58,80,100][i%5],mass=mol*mr;
    add(mcq('ch'+i,'Chemistry','How many moles in '+mass+' g of a substance with Mr = '+mr+'?',mol,[mol+1,Math.max(1,mol-1),mr],'Moles = mass ÷ Mr = '+mass+' ÷ '+mr+' = '+mol+'.'));}
  cache=out;return out;
}
export const EXTRA_COUNT=()=>extraQuestions().length;
