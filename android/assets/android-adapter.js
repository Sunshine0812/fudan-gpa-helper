'use strict';
(function(){
 const KEY='fudanGpaV2',listeners=[];
 function load(){try{return JSON.parse(AndroidLocal.readState()||'null');}catch{return null;}}
 window.chrome=window.chrome||{};
 window.chrome.storage={
 local:{
 async get(keys){const result={};for(const key of [keys].flat())if(key===KEY){const s=load();if(s)result[key]=s;}return result;},
 async set(obj){if(!obj[KEY])return;const oldValue=load();AndroidLocal.saveState(JSON.stringify(obj[KEY]));const newValue=obj[KEY];for(const listener of listeners)listener({[KEY]:{oldValue,newValue}},'local');}
 },
 onChanged:{addListener(fn){listeners.push(fn);}}
 };
 window.mobileImport=async function(raw){
 const r=typeof raw==='string'?JSON.parse(raw):raw;
  if(!r||!Array.isArray(r.courses)||!['courses','grades','exams','program'].includes(r.kind))return;
 if(r.kind==='program'){
  const state=FudanGpa.migrate(load()),program=FudanProgram.normalize(r.program);if(!program){alert('未识别到培养方案，请展开明细后重试。');return;}
  if(state.program&&program.courses.length<state.program.courses.length&&!confirm('本次读取的课程少于上次快照（'+program.courses.length+' / '+state.program.courses.length+'）。可能有模块未展开。仍要替换旧快照吗？'))return;
  state.program=program;await chrome.storage.local.set({[KEY]:state});if(window.navigate)window.navigate('career');alert('培养方案已导入：'+program.courses.length+' 门去重课程、'+program.groups.length+' 个审核条目。');return;
 }
 const state=FudanGpa.migrate(load());let t=state.terms.find(x=>x.id===state.active);
 const detected=FudanCalendar.find(r.term)||(/20\d{2}-20\d{2} 学年 第[一二]学期/.test(r.term||"")?{name:r.term}:null); if(detected){const name=detected.name; t=state.terms.find(x=>x.name===name);if(!t){t={id:FudanGpa.makeId(),name,courses:[]};state.terms.push(t);}} const shouldChoose=!detected&&(r.kind==='courses'||r.kind==='exams'||r.courses.some(c=>!c.term));
 if(shouldChoose){const name=prompt(r.kind==='exams'?'确认考试信息所属学期（请输入学期名称）':'本次未注明学期的课程归属（请输入学期名称）',t.name);if(name===null||!name.trim())return;const canonical=FudanGpa.canonicalTerm(name);t=state.terms.find(x=>x.name===canonical);if(!t){t={id:FudanGpa.makeId(),name:canonical,courses:[]};state.terms.push(t);}}
 const groups=new Map();for(const c of r.courses){let dest=t;if(r.kind==='grades'&&c.term){const name=FudanGpa.canonicalTerm(c.term);dest=state.terms.find(x=>FudanGpa.canonicalTerm(x.name)===name);if(!dest){dest={id:FudanGpa.makeId(),name,courses:[]};state.terms.push(dest);}}
 if(!groups.has(dest.id))groups.set(dest.id,{dest,rows:[]});groups.get(dest.id).rows.push(c);}
 let added=0,updated=0,warnings=[];for(const {dest,rows} of groups.values()){const res=FudanGpa.mergeInto(dest,rows,r.kind);added+=res.added;updated+=res.updated;warnings.push(...res.warnings);}
 if(r.kind==='courses'&&Array.isArray(r.schedule)&&r.schedule.length)t.schedule=FudanSchedule.merge(t.schedule,r.schedule);if(Array.isArray(r.exams)&&r.exams.length)t.schedule=FudanSchedule.addExams(t.schedule,r.exams);const portalDate=FudanSchedule.parseDate(r.termStart);if(portalDate&&[0,1].includes(portalDate.getDay())){t.schedule=FudanSchedule.normalize(t.schedule);t.schedule.portalStart=r.termStart;}t.schedule=FudanSchedule.applyCalendar(t.schedule,t.name);state.active=t.id;await chrome.storage.local.set({[KEY]:state});if((r.schedule?.length||r.exams?.length)&&window.navigate)window.navigate('schedule');alert('已新增 '+added+' 门，更新 '+updated+' 门，课表 '+(r.schedule?.length||0)+' 项，考试/截止 '+(r.exams?.length||0)+' 项。'+(warnings.length?'\n'+warnings.join('\n'):''));
 };
 document.addEventListener('DOMContentLoaded',()=>{
  const button=document.getElementById('export');button.onclick=()=>{const s=load()||FudanGpa.newState();AndroidLocal.exportJson(JSON.stringify(s,null,2));};
 });
})();
