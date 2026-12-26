(function(root){
'use strict';
const LEAD_OPTIONS=[1,5,10,15,20,30,60,120];
function formatLead(mins){
 const n=Number(mins);
 if(n===60)return '1 小时';
 if(n===120)return '2 小时';
 return (Number.isFinite(n)&&n>0?Math.round(n):30)+' 分钟';
}
function normalizeConfig(raw){
 const r=raw&&typeof raw==='object'?raw:{};
 const lead=Number(r.leadMinutes);
 return {
  enabled:r.enabled===true,
  course:r.course!==false,
  exam:r.exam!==false,
  leadMinutes:LEAD_OPTIONS.includes(lead)?lead:30
 };
}
function parseClock(hm){
 const m=String(hm||'').trim().match(/^(\d{1,2}):(\d{2})$/);
 if(!m)return null;
 const h=Number(m[1]),min=Number(m[2]);
 return h>=0&&h<=23&&min>=0&&min<=59?[h,min]:null;
}
function localEpoch(isoDate,hm){
 const d=String(isoDate||'').match(/^(\d{4})-(\d{2})-(\d{2})$/),t=parseClock(hm);
 if(!d||!t)return null;
 return new Date(Number(d[1]),Number(d[2])-1,Number(d[3]),t[0],t[1],0,0).getTime();
}
function isoOf(ms){
 const d=new Date(ms);
 return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function buildUpcoming(state,nowMs=Date.now(),days=14){
 const cfg=normalizeConfig(state?.reminders);
 if(!cfg.enabled||!Array.isArray(state?.terms))return [];
 const S=root.FudanSchedule,C=root.FudanCalendar;
 if(!S||!C)return [];
 const leadMs=cfg.leadMinutes*60000,leadText=formatLead(cfg.leadMinutes),out=[],seen=new Set();
 const baseDay=new Date(nowMs);baseDay.setHours(0,0,0,0);
 for(const term of state.terms){
  const sc=S.applyCalendar(term.schedule,term.name);
  if(!sc.entries.length&&!sc.exams.length)continue;
  for(let offset=0;offset<days;offset++){
   const iso=isoOf(baseDay.getTime()+offset*86400000);
   const day=S.agenda(sc,iso).days[0];
   if(!day)continue;
   if(cfg.course&&!day.examWeek&&sc.firstMonday){
    for(const e of day.entries||[]){
     const startClock=C.periods[e.start-1]?.[0];
     if(!startClock)continue;
     const eventAt=localEpoch(iso,startClock);
     if(eventAt==null)continue;
     const triggerAt=eventAt-leadMs;
     if(triggerAt<=nowMs)continue;
     const endClock=C.periods[e.end-1]?.[1]||'';
     const timeText=endClock?startClock+'–'+endClock:startClock;
     const loc=[e.campus,e.room].filter(Boolean).join(' · ')||'地点待核实';
     const title=leadText+'后上课：'+e.name;
     const body=[timeText,loc,e.teacher].filter(Boolean).join(' · ');
     const key='course|'+eventAt+'|'+e.name;
     if(seen.has(key))continue;seen.add(key);
     out.push({id:key,kind:'course',title,body,triggerAt,eventAt});
    }
   }
   if(cfg.exam){
    for(const ex of day.exams||[]){
     if(!ex.start||ex.submitted===true||/已交/.test(ex.type||''))continue;
     const eventAt=localEpoch(iso,ex.start);
     if(eventAt==null)continue;
     const triggerAt=eventAt-leadMs;
     if(triggerAt<=nowMs)continue;
     const label=ex.kind==='deadline'?'截止':'考试';
     const timeText=ex.end?ex.start+'–'+ex.end:ex.start;
     const loc=[ex.campus,ex.room].filter(Boolean).join(' · ')||(ex.kind==='deadline'?'请按时提交':'考场待核实');
     const title=leadText+'后'+label+'：'+ex.name;
     const body=[timeText,ex.type,loc].filter(Boolean).join(' · ');
     const key='exam|'+eventAt+'|'+ex.name;
     if(seen.has(key))continue;seen.add(key);
     out.push({id:key,kind:ex.kind||'exam',title,body,triggerAt,eventAt});
    }
   }
  }
 }
 out.sort((a,b)=>a.triggerAt-b.triggerAt||a.title.localeCompare(b.title));
 return out.slice(0,64);
}
root.FudanReminder={LEAD_OPTIONS,formatLead,normalizeConfig,buildUpcoming};
if(typeof module!=='undefined'&&module.exports)module.exports=root.FudanReminder;
})(globalThis);
