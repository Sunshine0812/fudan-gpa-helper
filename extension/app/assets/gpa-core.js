(function(root){
'use strict';
const bands=[['F',0,0],['D−',100,100],['D',130,130],['C−',170,190],['C',200,220],['C+',230,260],['B−',270,290],['B',300,320],['B+',330,360],['A−',370,380],['A',400,400]];
const valid=bands.flatMap(([g,l,h])=>Array.from({length:h-l+1},(_,i)=>l+i));
const gn=s=>String(s??'').trim().toUpperCase().replace(/[-﹣－–—]/g,'−').replace(/＋/g,'+');
const isPN=g=>g==='P'||g==='NP';
const bounds=g=>g==='A+'?[400,400]:bands.find(b=>b[0]===g)?.slice(1);
const gradeOf=p=>bands.find(([g,l,h])=>p>=l-1e-7&&p<=h+1e-7)?.[0]||null;
const mid=g=>{const b=bounds(g);return b?(b[0]+b[1])/2:null;};
const opts=c=>c.binary?['P','NP']:[...(c.plus?['A+']:[]),...bands.slice().reverse().map(b=>b[0]),...(c.pn?['P','NP']:[])];
const now=new Date(), y=now.getFullYear(), m=now.getMonth();
const termName=m>=7?`${y}-${y+1} 学年 第一学期`:m===0?`${y-1}-${y} 学年 第一学期`:`${y-1}-${y} 学年 第二学期`;
const makeId=()=>globalThis.crypto?.randomUUID?.()||'id-'+Date.now()+'-'+Math.random().toString(36).slice(2);
function canonicalTerm(s){const t=String(s??'').trim();const m=t.match(/(20\d{2})\s*[-—–－/]\s*(20\d{2}).*?(?:第\s*)?([12一二])(?:\s*学期)?\s*$/);return m?`${m[1]}-${m[2]} 学年 ${['1','一'].includes(m[3])?'第一':'第二'}学期`:t;}
function normalizeActual(a){
 if(!a||typeof a!=='object')return null;
 const g=gn(a.g);if(isPN(g))return {g,point:null};
 const b=bounds(g);if(!b)throw Error('无效正式等级 '+g);
 const p=a.point===null||a.point===undefined||a.point===''?null:Number(a.point);
 if(p!==null&&(!Number.isFinite(p)||p<b[0]-1e-6||p>b[1]+1e-6))throw Error('正式绩点超出等级区间 '+g);
 return {g,point:p===null&&b[0]===b[1]?b[0]:p};
}
function normalize(items){
 const usedIds=new Set();let usedPN=false;
 const arr=items.map(r=>{
  if(!r||typeof r.name!=='string'||!r.name.trim()||r.c===''||!Number.isFinite(Number(r.c))||Number(r.c)<0||Number(r.c)>30)throw Error('课程名称或学分无效');
  const name=r.name.trim().slice(0,100),code=String(r.code||'').trim().slice(0,70),id=String(r.id||code||makeId());
  if(usedIds.has(id))throw Error('重复课程 ID：'+name);usedIds.add(id);
  const binary=r.binary===true,plus=!binary&&r.plus===true,pn=!binary&&r.pn===true;
  let point=valid.includes(r.point)?r.point:375,g=gn(r.g),actual=normalizeActual(r.actual);
  if(binary&&actual&&!isPN(actual.g))throw Error('两级制课程不能录入等级制实际成绩：'+name); if(binary)g=g==='NP'?'NP':'P';
  else if(!(isPN(g)&&pn))g=g==='A+'&&plus&&point===400?'A+':gradeOf(point);
  return {id,name,code,c:Number(r.c),binary,plus,pn,methodKnown:r.methodKnown!==false,g,point,actual};
 });
 usedPN=arr.some(c=>(!c.methodKnown||!c.binary)&&c.actual&&isPN(c.actual.g));
 for(const c of arr)if(!c.actual&&!c.binary&&isPN(c.g)){if(usedPN)c.g=gradeOf(c.point);else usedPN=true;}
 return arr;
}
function effective(c,actualOnly=false){
 if(c.actual){const a=c.actual;if(isPN(a.g))return {g:a.g,point:null,lo:null,hi:null,estimated:false};const [lo,hi]=bounds(a.g);return {g:a.g,point:a.point??(lo+hi)/2,lo:a.point??lo,hi:a.point??hi,estimated:a.point===null};}
 if(actualOnly)return null;return {g:c.g,point:isPN(c.g)?null:c.point,lo:c.point,hi:c.point,estimated:false};
}
function calculate(courses,actualOnly=false){
 let total=0,credits=0,weighted=0,low=0,high=0,converted=0,unknownPN=0,estimated=0,pending=0;
 for(const c of courses){if(!c.actual)pending++;const e=effective(c,actualOnly);if(!e)continue;total+=c.c;
 if(isPN(e.g)){if(c.methodKnown&&!c.binary)converted++;else if(!c.methodKnown)unknownPN++;continue;}
 credits+=c.c;weighted+=e.point*c.c/100;low+=e.lo*c.c/100;high+=e.hi*c.c/100;if(e.estimated)estimated++;}
 return {total,credits,weighted,low,high,converted,unknownPN,estimated,pending,gpa:credits?weighted/credits:null,lowGpa:credits?low/credits:null,highGpa:credits?high/credits:null};
}
function newState(){let term={id:makeId(),name:termName,courses:[]};return {version:2,active:term.id,terms:[term],target:3.9,remaining:0,reminders:{enabled:false,course:true,exam:true,leadMinutes:30},theme:'light',lang:'zh-CN'};}
function migrate(raw){
 if(!raw)return newState();
 if(Array.isArray(raw.courses)){let s=newState();s.terms[0].courses=normalize(raw.courses);s.target=Number.isFinite(raw.target)&&raw.target>=0&&raw.target<=4?raw.target:3.9;return s;}
 if(!Array.isArray(raw.terms)||!raw.terms.length)throw Error('备份缺少学期');
 const ids=new Set(),terms=raw.terms.map(t=>{const id=String(t.id||makeId());if(ids.has(id))throw Error('重复学期 ID');ids.add(id);return {id,name:canonicalTerm(t.name||'未命名学期').slice(0,80),courses:normalize(t.courses||[]),schedule:root.FudanSchedule?root.FudanSchedule.normalize(t.schedule):t.schedule};});
 return {version:2,active:terms.some(t=>t.id===raw.active)?raw.active:terms[0].id,terms,target:Number.isFinite(raw.target)&&raw.target>=0&&raw.target<=4?raw.target:3.9,remaining:Number.isFinite(raw.remaining)&&raw.remaining>=0?raw.remaining:0,program:root.FudanProgram?root.FudanProgram.normalize(raw.program):null,reminders:root.FudanReminder?root.FudanReminder.normalizeConfig(raw.reminders):{enabled:!!raw.reminders?.enabled,course:raw.reminders?.course!==false,exam:raw.reminders?.exam!==false,leadMinutes:30},theme:['light','dark','auto'].includes(raw.theme)?raw.theme:'light',lang:['zh-CN','zh-TW','en'].includes(raw.lang)?raw.lang:'zh-CN'};
}
const baseCode=s=>String(s||'').trim().toUpperCase().replace(/\.\d+$/,'');
function findMatch(courses,r){
 let exact=r.code?courses.filter(c=>c.code&&c.code.toUpperCase()===r.code.toUpperCase()&&c.c===r.c):[];
 if(exact.length===1)return exact[0];if(exact.length>1)return false;
 if(r.code){const b=courses.filter(c=>baseCode(c.code)===baseCode(r.code)&&c.c===r.c);if(b.length===1)return b[0];if(b.length>1)return false;}
 const names=courses.filter(c=>c.name.replace(/\s/g,'')===r.name.replace(/\s/g,'')&&c.c===r.c&&(!c.code||!r.code||baseCode(c.code)===baseCode(r.code)));
 return names.length===1?names[0]:names.length>1?false:null;
}
function mergeInto(term,rows,kind){
 const out=term.courses.map(c=>({...c})),warnings=[];let added=0,updated=0;
 for(const r of rows){const old=findMatch(out,r);
 if(old===false){warnings.push('匹配不唯一，已跳过：'+r.name);continue;} if(!old&&r.code&&out.some(c=>baseCode(c.code)===baseCode(r.code)&&c.c!==r.c)){warnings.push('同课程代码学分冲突，需人工核验：'+r.name);continue;}
 if(old&&((kind==='grades'&&old.binary&&!isPN(r.actual.g))||(kind==='courses'&&r.binary&&old.actual&&!isPN(old.actual.g)))){warnings.push('课程记分方式与成绩冲突，需核实：'+r.name);continue;} if(old){if(kind==='grades'){if(!(old.actual?.g===r.actual.g&&old.actual.point!==null&&r.actual.point===null))old.actual=r.actual;}else{Object.assign(old,{name:r.name,code:r.code||old.code,c:r.c,binary:r.binary,plus:r.plus,pn:r.pn,methodKnown:r.methodKnown!==false});}updated++;}
 else{out.push({...r,id:makeId(),g:r.binary?'P':'A−',point:375,methodKnown:kind==='courses'&&r.methodKnown!==false,actual:kind==='grades'?r.actual:null});added++;}
 }
 term.courses=normalize(out);return {added,updated,warnings};
}
function pnOptions(courses){
 const base=calculate(courses);if(base.converted||base.unknownPN||base.gpa===null)return [];
 return courses.filter(c=>!c.actual&&!c.binary&&c.pn&&!isPN(c.g)&&base.credits>c.c).map(c=>{let r=calculate(courses.map(x=>x.id===c.id?{...x,g:'P'}:x));return {name:c.name,c:c.c,point:c.point,gpa:r.gpa,delta:r.gpa-base.gpa};}).sort((a,b)=>b.delta-a.delta);
}
function sensitivities(courses){const r=calculate(courses);if(!r.credits)return [];return courses.filter(c=>!c.actual&&!isPN(c.g)&&c.point<400).map(c=>({name:c.name,c:c.c,delta:(400-c.point)/100*c.c/r.credits})).sort((a,b)=>b.delta-a.delta);}
function scenarios(courses){
 const make=shift=>courses.map(c=>{if(c.actual||isPN(c.g)||c.g==='A+'&&shift>0)return c;
 const index=bands.findIndex(b=>b[0]===(c.g==='A+'?'A':c.g));
 const next=bands[Math.min(bands.length-1,Math.max(0,index+shift))][0];
 return {...c,g:next,point:mid(next)};});
 return {conservative:calculate(make(-1)),baseline:calculate(courses),optimistic:calculate(make(1))};
}
function required(r,target,remaining){if(!(remaining>0))return null;return {value:(target*(r.credits+remaining)-r.weighted)/remaining,low:(target*(r.credits+remaining)-r.high)/remaining,high:(target*(r.credits+remaining)-r.low)/remaining};}
root.FudanGpa={bands,valid,gn,isPN,bounds,gradeOf,mid,opts,normalizeActual,normalize,effective,calculate,makeId,canonicalTerm,newState,migrate,findMatch,mergeInto,pnOptions,sensitivities,scenarios,required};
if(typeof module!=='undefined'&&module.exports)module.exports=root.FudanGpa;
})(globalThis);
