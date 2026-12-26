(function(root){
'use strict';
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const parseDate=s=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(String(s)))return null;const [y,m,d]=s.split('-').map(Number),x=new Date(y,m-1,d,12);return iso(x)===s?x:null;};
const addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x;};
const monday=d=>addDays(d,-((d.getDay()+6)%7));
const today=()=>iso(new Date());
const weekday=d=>[7,1,2,3,4,5,6][d.getDay()];
const daysBetween=(a,b)=>Math.round((Date.UTC(a.getFullYear(),a.getMonth(),a.getDate())-Date.UTC(b.getFullYear(),b.getMonth(),b.getDate()))/86400000);
function weeks(spec){
 const _s=String(spec??'').trim().replace(/第|周|教学/g,'').replace(/[～~—–－至]/g,'-').replace(/[、，；;]/g,',').replace(/（/g,'(').replace(/）/g,')').replace(/\s/g,'');
 if(!_s)return [];
 // A trailing single/double restriction applies to the preceding range or to the whole list if not attached to an internal item.
 const global=!_s.includes(',')?(_s.match(/\((单|双)\)$/)?.[1]||''):'';
 const s=global?_s.replace(/\((单|双)\)$/,''):_s;
 const result=new Set();
 for(const part of s.split(',')){
  const m=part.match(/^(\d{1,2})(?:-(\d{1,2}))?(?:\((单|双)\))?$/);if(!m)return [];
  let a=Number(m[1]),b=Number(m[2]||m[1]),parity=m[3]||global;if(a<1||b<a||b>40)return [];
  for(let w=a;w<=b;w++)if(!parity||(parity==='单'?w%2===1:w%2===0))result.add(w);
 }
 return [...result].sort((a,b)=>a-b);
}
const key=e=>[e.code||e.name,e.day,e.start,e.end,e.teacher,e.campus,e.room,e.weeks.join(',')].join('|');
function cleanEntry(e){
 if(!e||!String(e.name||'').trim())return null;
 let day=Number(e.day),start=Number(e.start),end=Number(e.end??e.start);
 if(!Number.isInteger(day)||day<1||day>7||!Number.isInteger(start)||start<1||start>24||!Number.isInteger(end)||end<start||end>24)return null;
 const w=Array.isArray(e.weeks)?[...new Set(e.weeks.map(Number).filter(x=>Number.isInteger(x)&&x>=1&&x<=40))].sort((a,b)=>a-b):weeks(e.weekText);
 return {name:String(e.name).trim().slice(0,120),code:String(e.code||'').trim().slice(0,60),teacher:String(e.teacher||'').trim().slice(0,150),campus:String(e.campus||'').trim().slice(0,80),room:String(e.room||'').trim().slice(0,120),day,start,end,weeks:w,weekText:String(e.weekText||'').trim().slice(0,100)};
}
function cleanExam(e){if(!e||!parseDate(e.date)||!String(e.name||'').trim())return null;const safeTime=x=>/^([01]\d|2[0-3]):[0-5]\d$/.test(String(x??''))?String(x):'';return {name:String(e.name).slice(0,120),code:String(e.code||'').slice(0,60),date:e.date,start:safeTime(e.start),end:safeTime(e.end),endDate:parseDate(e.endDate)?e.endDate:e.date,kind:e.kind==='deadline'?'deadline':'exam',type:String(e.type||'').slice(0,60),teacher:String(e.teacher||'').slice(0,100),campus:String(e.campus||'').slice(0,80),room:String(e.room||'').slice(0,120),raw:String(e.raw||'').slice(0,200),source:String(e.source||'').slice(0,30),assignmentId:String(e.assignmentId||'').slice(0,60),submitted:e.submitted===true};}
const examKey=e=>e.assignmentId?('el|'+e.assignmentId):[e.code||e.name,e.date,e.start,e.end,e.kind].join('|');
function normalize(s){
 const first=parseDate(s?.firstMonday),date=parseDate(s?.selectedDate);
 const unique=new Map();for(const raw of Array.isArray(s?.entries)?s.entries:[]){const e=cleanEntry(raw);if(e)unique.set(key(e),e);}
 return {firstMonday:first?iso(monday(first)):'',selectedDate:date?iso(date):today(),entries:[...unique.values()],exams:[...new Map((Array.isArray(s?.exams)?s.exams:[]).map(cleanExam).filter(Boolean).map(e=>[examKey(e),e])).values()],calendarView:['month','week'].includes(s?.calendarView)?s.calendarView:'week',portalStart:parseDate(s?.portalStart)?s.portalStart:'',calendarSource:String(s?.calendarSource||''),importedAt:String(s?.importedAt||'')};
}
function merge(s,newEntries){const out=normalize(s),unique=new Map(out.entries.map(e=>[key(e),e]));for(const item of newEntries){const e=cleanEntry(item);if(e)unique.set(key(e),e);}out.entries=[...unique.values()];out.importedAt=new Date().toISOString();return out;}
function addExams(s,exams){const out=normalize(s),list=[...out.exams];for(const raw of exams){const e=cleanExam(raw);if(!e)continue;
 const i=list.findIndex(a=>(a.code&&e.code?a.code===e.code:a.name===e.name)&&a.date===e.date&&a.kind===e.kind&&a.start===e.start&&(a.end===e.end||!a.end||!e.end));
 if(i<0)list.push(e);else{const old=list[i],merged={...old};for(const [k,v] of Object.entries(e))if(v)merged[k]=v;list[i]=merged;}
 }out.exams=list;return out;}
function applyCalendar(s,termName){const out=normalize(s),c=root.FudanCalendar?.find(termName);const start=parseDate(out.portalStart);if(start&&[0,1].includes(start.getDay())){out.firstMonday=iso(start.getDay()===0?addDays(start,1):start);out.calendarSource="教务系统学期起始日期";}else if(c){out.firstMonday=c.firstMonday;out.calendarSource=c.source;}return out;}
function agenda(s, start){
 const normalized=normalize(s),anchor=parseDate(normalized.firstMonday),date=parseDate(start)||parseDate(normalized.selectedDate)||new Date();
 const days=Array.from({length:7},(_,i)=>{const d=addDays(date,i),day=weekday(d),week=anchor?Math.floor(daysBetween(d,addDays(anchor,-1))/7)+1:null;
 return {date:iso(d),day,week,examWeek:week===17||week===18,exams:normalized.exams.filter(e=>e.date===iso(d)).sort((a,b)=>a.start.localeCompare(b.start)),entries:anchor?normalized.entries.filter(e=>e.day===day&&e.weeks.includes(week)).sort((a,b)=>a.start-b.start||a.end-b.end):[]};});
 return {days,unknown:normalized.entries.filter(e=>!e.weeks.length),anchor:!!anchor};
}
root.FudanSchedule={iso,parseDate,addDays,monday,today,weekday,weeks,key,cleanEntry,normalize,merge,applyCalendar,addExams,cleanExam,examKey,agenda};
if(typeof module!=='undefined'&&module.exports)module.exports=root.FudanSchedule;
})(globalThis);
