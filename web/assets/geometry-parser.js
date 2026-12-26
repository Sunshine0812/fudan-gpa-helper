(function(root){
'use strict';
function parseGeometry(doc,courses=[]){
 const diag=root.FudanGeometry.lastDiagnostic={dayHeaders:0,periodLabels:0,cardCandidates:0,placedCards:0,visualCodeCards:0,rawCodeCards:0,cardsWithWeekText:0,parsedCards:0};
 const P=root.FudanScheduleParser,lookup=P.courseLookup(courses);
 const nodes=Array.from(doc.querySelectorAll('div,span,td,th,p,li,[role=gridcell]')).slice(0,20000);
 const text=n=>String(n.innerText||'').trim(),raw=n=>String(n.textContent||'').trim(),rect=n=>n.getBoundingClientRect();
 const visible=n=>{const r=rect(n);return r.width>0&&r.height>0;};
 const labels=nodes.filter(n=>raw(n).length<=18&&visible(n)).map(n=>({n,t:text(n)||raw(n),r:rect(n)}));
 const days=labels.map(x=>({...x,d:P.dayOf(x.t)})).filter(x=>x.d);
 let best=[];
 for(const a of days){const row=days.filter(b=>Math.abs((b.r.top+b.r.bottom-a.r.top-a.r.bottom)/2)<16).sort((a,b)=>a.r.left-b.r.left);const unique=[...new Map(row.map(x=>[x.d,x])).values()];if(unique.length>best.length)best=unique;}
 diag.dayHeaders=best.length;if(best.length<5)return [];
 best.sort((a,b)=>a.r.left-b.r.left);
 const headerBottom=Math.max(...best.map(x=>x.r.bottom)),center=x=>(x.r.left+x.r.right)/2,dayLeft=best[0].r.left,leftBound=center(best[0]);
 const possible=labels.map(x=>({...x,p:P.periodOf(x.t)})).filter(x=>x.p&&x.r.top>=headerBottom-6&&x.r.right<=leftBound&&x.r.left<dayLeft).sort((a,b)=>a.r.top-b.r.top);
 const periods=[];for(const item of possible){if(!periods.length||item.p[0]>periods[periods.length-1].p[0]&&item.p[0]<=periods[periods.length-1].p[0]+2&&item.r.top>periods[periods.length-1].r.top+2)periods.push(item);if(periods.length>=14)break;}
 diag.periodLabels=periods.length;if(periods.length<3)return [];
 const last=periods[periods.length-1],pc=p=>(p.r.top+p.r.bottom)/2,avg=(pc(last)-pc(periods[0]))/Math.max(1,periods.length-1);
 const columnWidth=(center(best[best.length-1])-center(best[0]))/Math.max(1,best.length-1)||60;
 const cards=nodes.filter(n=>{const t=raw(n);if(t.length<8||t.length>800||!visible(n))return false;
 const codes=P.extractCodes(t.replace(/（/g,'(').replace(/）/g,')'),lookup);if(!codes.length||new Set(codes.map(c=>c.code)).size>1)return false;
 const r=rect(n);return r.top>=headerBottom-avg&&r.top<last.r.bottom+avg&&r.left>=dayLeft-columnWidth&&r.width<=columnWidth*1.65;});
 diag.cardCandidates=cards.length;const viable=[];
 for(const n of cards){const r=rect(n),cy=(r.left+r.right)/2;
 const closest=best.reduce((a,b)=>Math.abs(cy-center(b))<Math.abs(cy-center(a))?b:a);if(Math.abs(cy-center(closest))>columnWidth*.65)continue;
 let hits=periods.filter(p=>pc(p)>=r.top-3&&pc(p)<=r.bottom+3);
 if(!hits.length){const y=(r.top+r.bottom)/2,p=periods.reduce((a,b)=>Math.abs(y-pc(b))<Math.abs(y-pc(a))?b:a);if(Math.abs(y-pc(p))<=avg*.60)hits=[p];}
 if(!hits.length)continue;diag.placedCards++;
 const inner=text(n),outer=raw(n);
 if(P.extractCodes(inner.replace(/（/g,'(').replace(/）/g,')'),lookup).length)diag.visualCodeCards++;
 if(P.extractCodes(outer.replace(/（/g,'(').replace(/）/g,')'),lookup).length)diag.rawCodeCards++;
 if(/\d{1,2}\s*[-~～—至]\s*\d{1,2}|校区/.test(outer))diag.cardsWithWeekText++;
 const read=t=>P.parseCard(t,closest.d,hits[0].p[0],hits[hits.length-1].p[1],lookup);
 // textContent is essential when the portal uses CSS layout/hidden code labels.
 const a=read(inner),b=read(outer),quality=items=>items.reduce((score,e)=>score+(e.weeks.length?10:0)+(e.campus?3:0)+(e.room?3:0)+(e.teacher?2:0),0);
 const items=quality(b)>quality(a)?b:a.length?a:b;
 if(items.length)viable.push({n,items,r});
 }
 // A code-only child is ignored; prefer the complete outer card when its
 // extracted course metadata is equivalent and its period span is fuller.
 const chosen=[];
 for(const v of viable.sort((a,b)=>b.items.reduce((x,e)=>x+e.end-e.start+1,0)-a.items.reduce((x,e)=>x+e.end-e.start+1,0))){
 const items=v.items.filter(e=>!chosen.some(o=>o.code===e.code&&o.day===e.day&&o.start<=e.end&&e.start<=o.end&&o.teacher===e.teacher&&o.room===e.room&&o.weeks.join(',')===e.weeks.join(',')));
 chosen.push(...items);
 }
 diag.parsedCards=chosen.length;return chosen;
}
root.FudanGeometry={parseGeometry};
})(globalThis);
