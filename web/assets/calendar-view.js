(function(root){
'use strict';
const S=root.FudanSchedule;
const weekStart=d=>S.addDays(d,-d.getDay());
function monthStart(d){return new Date(d.getFullYear(),d.getMonth(),1,12);}
function shift(date,view,step){const d=S.parseDate(date);if(!d)return date;if(view==='day')return S.iso(S.addDays(d,step));if(view==='week')return S.iso(S.addDays(d,step*7));const n=new Date(d.getFullYear(),d.getMonth()+step,1,12),last=new Date(n.getFullYear(),n.getMonth()+1,0,12).getDate();n.setDate(Math.min(d.getDate(),last));return S.iso(n);}
function days(sc,date,view){const d=S.parseDate(date)||S.parseDate(S.today());if(view==='day')return S.agenda(sc,S.iso(d)).days.slice(0,1);const first=weekStart(view==='month'?monthStart(d):d),count=view==='month'?Math.ceil((monthStart(d).getDay()+new Date(d.getFullYear(),d.getMonth()+1,0,12).getDate())/7)*7:7;const out=[];for(let i=0;i<count;i+=7)out.push(...S.agenda(sc,S.iso(S.addDays(first,i))).days);return out;}
function minute(t){if(!/^\d{2}:\d{2}$/.test(t||''))return null;const [h,m]=t.split(':').map(Number);return h*60+m;}
function events(day,filter='all'){const out=[];
 if(filter!=='assessment')for(const e of day.entries){const a=root.FudanCalendar.periods[e.start-1],b=root.FudanCalendar.periods[e.end-1];out.push({kind:'course',name:e.name,item:e,date:day.date,start:a?.[0]||'',end:b?.[1]||'',location:[e.campus,e.room].filter(Boolean).join(' · '),teacher:e.teacher});}
 if(filter!=='course')for(const e of day.exams)out.push({kind:e.kind==='deadline'?'deadline':'exam',name:e.name,item:e,date:day.date,start:e.start,end:e.end,location:[e.campus,e.room].filter(Boolean).join(' · '),teacher:e.teacher});
 return out.sort((a,b)=>(minute(a.start)??1441)-(minute(b.start)??1441)||a.name.localeCompare(b.name));
}
function lanes(events){const result=[],ends=[];let max=1;for(const e of events){const start=minute(e.start);if(start===null)continue;const end=Math.max(start+30,minute(e.end)??start+30);let lane=ends.findIndex(x=>x<=start);if(lane<0)lane=ends.length;ends[lane]=end;max=Math.max(max,lane+1);result.push({...e,startMinute:start,endMinute:end,lane});}return {items:result,lanes:max};}
function lessonCount(day){const occupied=new Set();for(const e of day.entries)for(let p=e.start;p<=e.end;p++)occupied.add(p);return occupied.size;}
function lessonLanes(day){const sorted=day.entries.slice().sort((a,b)=>a.start-b.start||b.end-a.end),ends=[],items=[];for(const e of sorted){let lane=ends.findIndex(end=>end<e.start);if(lane<0)lane=ends.length;ends[lane]=e.end;items.push({entry:e,lane});}return {items,lanes:Math.max(1,ends.length)};}
function offlineExam(e){
 if(e.kind!=='exam')return false;
 const text=[e.type,e.campus,e.room,e.raw].join(' ');
 if(/线上|在线|网考|远程|腾讯会议|zoom|网络考试/i.test(text))return false;
 return /闭卷|开卷|笔试|口试|面试|实验|机考|实操|上机|现场|线下/.test(e.type||'')||!!String(e.room||'').replace(/[-—–\s]|待定|未公布|未安排/g,'')||!!String(e.campus||'').trim();
}
function examPeriod(e){
 const start=minute(e.start),end=minute(e.end),hits=[];
 if(start===null)return null;
 const point=end===null||end<=start||(e.endDate&&e.endDate!==e.date);
 root.FudanCalendar.periods.forEach(([a,b],i)=>{const p=minute(a),q=minute(b);if(point?start>=p&&start<q:start<q&&end>p)hits.push(i+1);});
 return hits.length?{start:hits[0],end:hits[hits.length-1]}:null;
}
function weekPlan(days){
 const regularRows=Math.max(14,...days.flatMap(day=>day.entries.map(e=>e.end)));
 const extra=days.some(day=>day.exams.some(e=>offlineExam(e)&&!examPeriod(e)));
 const columns=days.map(day=>{
  const blocks=day.entries.map(e=>({kind:'course',entry:e,start:e.start,end:e.end}));
  for(const e of day.exams.filter(offlineExam)){const p=examPeriod(e)||{start:regularRows+1,end:regularRows+1};blocks.push({kind:'exam',entry:e,...p});}
  blocks.sort((a,b)=>a.start-b.start||a.end-b.end);const groups=[];
  for(const e of blocks){const last=groups[groups.length-1];if(last&&e.start<=last.end){last.end=Math.max(last.end,e.end);last.items.push(e);}else groups.push({start:e.start,end:e.end,items:[e]});}
  return groups;
 });
 return {regularRows,rows:regularRows+(extra?1:0),extra,columns};
}
root.FudanCalendarView={weekStart,monthStart,shift,days,minute,events,lanes,lessonCount,lessonLanes,offlineExam,examPeriod,weekPlan};
})(globalThis);
