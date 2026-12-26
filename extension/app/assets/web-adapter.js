'use strict';
(function(){
const KEY='fudanGpaV2',listeners=[],timers=[];
const extStorage=(window.chrome&&window.chrome.runtime&&window.chrome.runtime.id&&window.chrome.storage)?window.chrome.storage:null;
function load(){try{return JSON.parse(localStorage.getItem(KEY)||'null');}catch{return null;}}
function persist(json){localStorage.setItem(KEY,json);}

function clearTimers(){while(timers.length)clearTimeout(timers.pop());}
function webNotify(title,body){
 if(typeof Notification==='undefined'||Notification.permission!=='granted')return false;
 try{new Notification(title,{body,icon:'icon-192.png'});return true;}catch{return false;}
}

function openImportModal(defaultTab){
 const dlg=document.getElementById('webImportDialog');
 if(!dlg)return;
 const kindSel=document.getElementById('webImportKind');
 if(kindSel&&defaultTab)kindSel.value=defaultTab;
 if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','');
}

function parseHtmlToTables(htmlText){
 const doc=new DOMParser().parseFromString(htmlText,'text/html');
 const tables=Array.from(doc.querySelectorAll('table')).map(table=>
  Array.from(table.rows).map(row=>Array.from(row.cells).map(cell=>({
   text:cell.textContent||'',rawText:cell.textContent||'',
   rowSpan:cell.rowSpan||1,colSpan:cell.colSpan||1
  })))
 );
 const roleTables=Array.from(doc.querySelectorAll('[role=table],[role=grid]')).filter(t=>t.tagName!=='TABLE').map(table=>
  Array.from(table.querySelectorAll('[role=row]')).map(row=>Array.from(row.querySelectorAll('[role=columnheader],[role=rowheader],[role=cell],[role=gridcell]')).map(cell=>({
   text:cell.textContent||'',rawText:cell.textContent||'',
   rowSpan:Number(cell.getAttribute('aria-rowspan'))||1,colSpan:Number(cell.getAttribute('aria-colspan'))||1
  })))
 );
 tables.push(...roleTables);
 return {tables,bodyText:doc.body?.textContent||''};
}

function parseTsvToTables(text){
 const rows=String(text||'').split(/\r?\n/).map(l=>l.trimEnd()).filter(Boolean).map(l=>
  (l.includes('\t')?l.split('\t'):l.split(/\s{2,}/)).map(c=>({text:c.trim(),rawText:c.trim(),rowSpan:1,colSpan:1}))
 );
 return rows.length?[rows]:[];
}

function parseWebPayload(rawInput,hintKind){
 const trimmed=String(rawInput||'').trim();
 if(!trimmed)throw new Error('请先粘贴教务表格/HTML 内容或选择本地文件');
 // 1. Direct JSON backup or capture payload
 if(trimmed.startsWith('{')){
  const obj=JSON.parse(trimmed);
  if(Array.isArray(obj.terms)||Array.isArray(obj.courses)){
   return {__fullBackup:true,data:obj};
  }
  if(obj.kind&&['courses','grades','exams','program'].includes(obj.kind))return obj;
 }
 // 2. HTML or TSV tables
 const isHtml=/<(?:table|tr|td|th|div|html|body)\b/i.test(trimmed);
 const parsed=isHtml?parseHtmlToTables(trimmed):{tables:parseTsvToTables(trimmed),bodyText:trimmed};
 const tables=parsed.tables,grids=tables.map(rows=>rows.map(r=>r.map(c=>c.text)));
 const bodyText=parsed.bodyText;

 if(hintKind==='program'||(hintKind==='auto'&&/方案整体修读情况|计划完成情况|是否必修/.test(bodyText))){
  const pr=FudanProgram.parseProgram(tables,bodyText);
  if(pr.program&&(pr.program.courses.length||pr.program.groups.length)){
   return {kind:'program',program:pr.program,courses:[],schedule:[],exams:[],warnings:pr.warnings};
  }
 }
 if(hintKind==='exams'){
  const ex=FudanExamParser.parseDetailPage(grids,bodyText);
  const ex2=ex.exams.length?ex:FudanExamParser.parseExams(grids);
  if(ex2.exams.length)return {kind:'exams',courses:[],schedule:[],exams:ex2.exams,warnings:ex2.warnings};
 }
 const gradeRes=FudanGradeParser.parseGrades(grids);
 if(hintKind==='grades'&&gradeRes.courses.length){
  return {kind:'grades',courses:gradeRes.courses,schedule:[],exams:[],warnings:gradeRes.warnings};
 }
 const courseRes=FudanParser.parseTables(grids);
 const schRes=FudanScheduleParser.parseSchedule(tables,courseRes.courses);
 const examRes=FudanExamParser.parseExams(grids);
 if(courseRes.courses.length||schRes.entries.length){
  return {kind:'courses',courses:courseRes.courses,schedule:schRes.entries,exams:examRes.exams,warnings:[...courseRes.warnings,...schRes.warnings,...examRes.warnings]};
 }
 if(gradeRes.courses.length){
  return {kind:'grades',courses:gradeRes.courses,schedule:[],exams:[],warnings:gradeRes.warnings};
 }
 if(examRes.exams.length){
  return {kind:'exams',courses:[],schedule:[],exams:examRes.exams,warnings:examRes.warnings};
 }
 const prFallback=FudanProgram.parseProgram(tables,bodyText);
 if(prFallback.program&&(prFallback.program.courses.length||prFallback.program.groups.length)){
  return {kind:'program',program:prFallback.program,courses:[],schedule:[],exams:[],warnings:prFallback.warnings};
 }
 throw new Error('未能从内容中识别出课程、成绩、考试或培养方案。建议直接导入 Android 导出的 JSON 备份，或在教务网页按 Ctrl+S 保存为完整 HTML 后上传。');
}

window.AndroidLocal={
 openPortal(){openImportModal('auto');},
 openExamPortal(){openImportModal('exams');},
 openProgramPortal(){openImportModal('program');},
 openGradePortal(){openImportModal('grades');},
 openElearningSettings(){window.open('https://elearning.fudan.edu.cn/profile/settings','_blank','noopener');},
 getElearningStatus(){return JSON.stringify({configured:false,auto:false,intervalHours:2,lastSync:0,lastMsg:'网页版受浏览器同源策略限制，eLearning 自动同步请使用 Android 版，或导出 JSON 备份导入网页版。'});},
 saveElearningToken(){alert('浏览器同源策略（CORS）限制网页直接携带令牌访问 eLearning 接口。建议在 Android 版完成 eLearning 同步后导出 JSON 备份，一键导入网页版。');},
 setElearningAuto(){},
 clearElearningToken(){},
 syncElearningNow(){openImportModal('auto');},
 formatLocal(){
  if(!confirm('将永久清空当前浏览器保存的全部学期、课程、成绩、课表、考试、培养方案及设置。确认继续？'))return;
  if(!confirm('再次确认：此操作无法撤销，确定恢复初始状态？'))return;
  clearTimers();
  localStorage.removeItem(KEY);
  sessionStorage.removeItem('fudanSplashPlayed');
  location.reload();
 },
 readState(){return localStorage.getItem(KEY)||'';},
 saveState(json){persist(json);},
 exportJson(json){
  const blob=new Blob([json],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='fudan-gpa-backup.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 },
 getReminderStatus(){
  const supported=typeof Notification!=='undefined';
  const perm=supported&&Notification.permission==='granted';
  return JSON.stringify({permission:perm,exactAlarm:true,sdk:0,web:true});
 },
 requestReminderPermission(){
  if(typeof Notification==='undefined'){alert('当前浏览器不支持桌面通知');return;}
  Notification.requestPermission().then(()=>{window.onReminderStatusChanged&&window.onReminderStatusChanged();});
 },
 openExactAlarmSettings(){},
 syncReminders(enabled,itemsJson){
  clearTimers();
  if(!enabled||typeof Notification==='undefined'||Notification.permission!=='granted')return 0;
  let arr=[];try{arr=JSON.parse(itemsJson||'[]');}catch{return 0;}
  const now=Date.now();let count=0;
  for(const item of arr){
   const delay=(item.triggerAt||0)-now;
   if(delay<=1000||delay>2147483000)continue;
   timers.push(setTimeout(()=>webNotify(item.title,item.body),delay));
   count++;
  }
  return count;
 },
 sendTestNotification(leadLabel){
  const label=leadLabel||'30 分钟';
  return webNotify('复旦绩点助手 Web · 测试提醒','浏览器通知正常，将在标签页保持开启时于课前/考前 '+label+' 提醒你。');
 }
};

window.chrome=window.chrome||{};
window.chrome.storage={
 local:{
  async get(keys){const result={};for(const key of [keys].flat())if(key===KEY){const s=load();if(s)result[key]=s;}return result;},
  async set(obj){if(!obj[KEY])return;const oldValue=load();persist(JSON.stringify(obj[KEY]));const newValue=obj[KEY];for(const listener of listeners)listener({[KEY]:{oldValue,newValue}},'local');}
 },
 onChanged:{addListener(fn){listeners.push(fn);}}
};

window.mobileImport=async function(raw){
 const r=typeof raw==='string'?JSON.parse(raw):raw;
 if(!r||!Array.isArray(r.courses)||!['courses','grades','exams','program'].includes(r.kind))return;
 if(r.kind==='program'){
  const state=FudanGpa.migrate(load()),program=FudanProgram.normalize(r.program);
  if(!program){alert('未识别到培养方案，请确认已保存或复制包含课程明细的完整页面。');return;}
  if(state.program&&program.courses.length<state.program.courses.length&&!confirm('本次读取的课程少于上次快照（'+program.courses.length+' / '+state.program.courses.length+'）。仍要替换旧快照吗？'))return;
  state.program=program;await chrome.storage.local.set({[KEY]:state});
  if(window.navigate)window.navigate('career');
  alert('培养方案已导入：'+program.courses.length+' 门去重课程、'+program.groups.length+' 个审核条目。');
  return;
 }
 const state=FudanGpa.migrate(load());let t=state.terms.find(x=>x.id===state.active);
 const detected=FudanCalendar.find(r.term)||(/20\d{2}-20\d{2} 学年 第[一二]学期/.test(r.term||'')?{name:r.term}:null);
 if(detected){const name=detected.name;t=state.terms.find(x=>x.name===name);if(!t){t={id:FudanGpa.makeId(),name,courses:[]};state.terms.push(t);}}
 const shouldChoose=!detected&&(r.kind==='courses'||r.kind==='exams'||r.courses.some(c=>!c.term));
 if(shouldChoose){
  const name=prompt(r.kind==='exams'?'确认考试信息所属学期（请输入学期名称）':'确认归属学期（请输入学期名称）',t.name);
  if(name===null||!name.trim())return;
  const canonical=FudanGpa.canonicalTerm(name);
  t=state.terms.find(x=>x.name===canonical);if(!t){t={id:FudanGpa.makeId(),name:canonical,courses:[]};state.terms.push(t);}
 }
 const groups=new Map();
 for(const c of r.courses){
  let dest=t;
  if(r.kind==='grades'&&c.term){const name=FudanGpa.canonicalTerm(c.term);dest=state.terms.find(x=>FudanGpa.canonicalTerm(x.name)===name);if(!dest){dest={id:FudanGpa.makeId(),name,courses:[]};state.terms.push(dest);}}
  if(!groups.has(dest.id))groups.set(dest.id,{dest,rows:[]});groups.get(dest.id).rows.push(c);
 }
 let added=0,updated=0,warnings=[];
 for(const {dest,rows} of groups.values()){const res=FudanGpa.mergeInto(dest,rows,r.kind);added+=res.added;updated+=res.updated;warnings.push(...res.warnings);}
 if(r.kind==='courses'&&Array.isArray(r.schedule)&&r.schedule.length)t.schedule=FudanSchedule.merge(t.schedule,r.schedule);
 if(Array.isArray(r.exams)&&r.exams.length)t.schedule=FudanSchedule.addExams(t.schedule,r.exams);
 t.schedule=FudanSchedule.applyCalendar(t.schedule,t.name);
 state.active=t.id;
 await chrome.storage.local.set({[KEY]:state});
 if((r.schedule?.length||r.exams?.length)&&window.navigate)window.navigate('schedule');
 alert('已新增 '+added+' 门，更新 '+updated+' 门，课表 '+(r.schedule?.length||0)+' 项，考试/截止 '+(r.exams?.length||0)+' 项。'+(warnings.length?'\n'+warnings.join('\n'):''));
};

document.addEventListener('DOMContentLoaded',()=>{
 const exp=document.getElementById('export');
 if(exp)exp.onclick=()=>{const s=load()||FudanGpa.newState();AndroidLocal.exportJson(JSON.stringify(s,null,2));};

 const closeBtn=document.getElementById('closeWebImport'),dlg=document.getElementById('webImportDialog');
 if(closeBtn&&dlg)closeBtn.onclick=()=>{if(dlg.close)dlg.close();else dlg.removeAttribute('open');};

 const runBtn=document.getElementById('webImportRun'),textEl=document.getElementById('webImportText'),kindEl=document.getElementById('webImportKind');
 if(runBtn&&textEl){
  runBtn.onclick=async()=>{
   try{
    const res=parseWebPayload(textEl.value,kindEl?.value||'auto');
    if(res.__fullBackup){
     const s=FudanGpa.migrate(res.data);
     if(!confirm('识别到完整 JSON 备份（'+s.terms.length+' 个学期），是否恢复并替换当前本地数据？'))return;
     await chrome.storage.local.set({[KEY]:s});
     textEl.value='';if(dlg?.close)dlg.close();
     alert('备份已恢复');
     return;
    }
    await window.mobileImport(res);
    textEl.value='';if(dlg?.close)dlg.close();
   }catch(e){alert(e.message);}
  };
 }

 const fileInput=document.getElementById('webImportFile');
 if(fileInput){
  fileInput.onchange=async()=>{
   const f=fileInput.files[0];if(!f)return;
   try{
    const content=await f.text();
    if(textEl)textEl.value=content;
    if(runBtn)runBtn.click();
   }catch(e){alert('读取文件失败：'+e.message);}
   finally{fileInput.value='';}
  };
 }

 // Bridge: receive one-click uploads from companion browser extension
 let lastUploadId=0;
 async function consumePendingUpload(packet){
  if(!packet||!packet.payload||packet.id===lastUploadId)return;
  lastUploadId=packet.id;
  if(extStorage)try{await extStorage.local.remove(['fudanPendingUpload']);}catch{}
  await window.mobileImport(packet.payload);
 }
 if(extStorage){
  extStorage.local.get(['fudanPendingUpload']).then(o=>{if(o?.fudanPendingUpload)consumePendingUpload(o.fudanPendingUpload);}).catch(()=>{});
  extStorage.onChanged.addListener((changes,area)=>{
   if(area==='local'&&changes.fudanPendingUpload?.newValue)consumePendingUpload(changes.fudanPendingUpload.newValue);
  });
 }
 window.addEventListener('message',ev=>{
  if(ev.source===window&&ev.data?.type==='FUDAN_GPA_EXT_UPLOAD'&&ev.data.payload){
   window.mobileImport(ev.data.payload);
  }
 });
});
})();
