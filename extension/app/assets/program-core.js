(function(root){
'use strict';
const tidy=s=>String(s??'').replace(/\s+/g,' ').trim(),compact=s=>tidy(s).replace(/\s/g,'');
const cleanHeader=s=>compact(s).replace(/[▲▼▴▾⇅↑↓]+/g,'');
const val=x=>{const s=compact(x);if(!/^\d+(?:\.\d+)?$/.test(s))return null;const n=Number(s);return Number.isFinite(n)&&n>=0&&n<=2000?n:null;};
const safe=(x,n=160)=>tidy(x).slice(0,n);
const codeKey=s=>safe(s,60).toUpperCase().replace(/\.\d+$/,'');
const statuses=['passed','reading','required','optional','failed','unknown'];
function expanded(row){const out=[];for(const cell of row){const x=typeof cell==='object'?cell:{text:cell};const span=Math.max(1,Math.min(30,Number(x.colSpan)||1));for(let i=0;i<span;i++)out.push({text:tidy(x.text),cell:x,rep:i>0});}return out;}
function expandTable(rows){
 const grid=[],spans=[];let mergedRowCount=0;
 for(const row of rows){
  const out=[];let col=0,hasMerge=false;
  const fillSpans=()=>{while(spans[col]&&spans[col].left>0){out.push({text:spans[col].text,cell:spans[col].cell,rep:true});spans[col].left--;col++;}};
  fillSpans();
  for(const raw of row){
   const x=typeof raw==='object'?raw:{text:raw};
   const cs=Math.max(1,Math.min(30,Number(x.colSpan)||1)),rs=Math.max(1,Math.min(100,Number(x.rowSpan)||1));
   if(cs>1||rs>1)hasMerge=true;
   const text=tidy(x.text);
   for(let i=0;i<cs;i++){out.push({text,cell:x,rep:i>0});if(rs>1)spans[col]={left:rs-1,text,cell:x};col++;}
   fillSpans();
  }
  if(hasMerge)mergedRowCount++;
  grid.push(out);
 }
 return {grid,mergedRowCount};
}
function headerWidth(row){
 const exp=expanded(row);let w=exp.length;
 while(w>0&&!compact(exp[w-1].text))w--;
 return w||exp.length;
}
function columns(row){
 const h=expanded(row).map(c=>cleanHeader(c.text));
 const col=(...labels)=>h.findIndex(x=>labels.includes(x));
 return {
  code:col('代码','课程代码','课程编号','课程号','课程序号'),
  name:col('名称','课程名称','课程名'),
  req:col('是否必修','必修','课程性质','课程属性','属性'),
  credits:col('学分','要求学分','应修学分'),
  done:col('完成学分','已完成学分','已修学分'),
  grade:col('成绩','总评成绩','课程成绩'),
  passed:col('是否通过','通过状态','通过情况','修读结果','审核结果'),
  reading:col('在读状态','修读状态','在读'),
  note:col('备注','说明'),
  recommended:col('建议修读学期','建议学期','推荐学期','建议修读时间','建议修读年级','开课学期'),
  prereq:col('先修课程','先修课','前置课程','先修要求','先修')
 };
}
const yn=s=>/^(是|通过|已通过|必修|Y|YES)$/i.test(compact(s))?true:/^(否|未通过|不通过|选修|N|NO)$/i.test(compact(s))?false:null;
const gradePresent=s=>!!compact(s)&&!/^(--+|—+|暂无|未出分|待定|无|未修读|未修)$/.test(compact(s));
function stateFor(pass,reading,grade,required,done){
 if(pass===true)return 'passed';
 if(/在读|在修|修读中|已选|正在修读|本学期修读/.test(reading)&&!/未在读|不在读/.test(reading))return 'reading';
 if(gradePresent(grade))return pass===false?'failed':'unknown';
 if((done||0)>0)return 'unknown';
 return required===true?'required':required===false?'optional':'unknown';
}
function parseGroupRule(label,status){
 const s=tidy(label+' '+(status||''));
 const choose=s.match(/(?:任选|选修|至少选修|至少修读)\s*\d+\s*[个组项门方向模块]+/);
 if(choose)return {rule:'choose',ruleText:choose[0]};
 if(/任选其一|选修其一|满足其一|以下方向任选|任选一个(?:方向|模块|子项)|二选一|三选一/.test(s))return {rule:'any',ruleText:'任选其一'};
 if(/所有子项均应满足|所有子项均须满足|均须满足要求|全部子项均应满足/.test(s))return {rule:'all',ruleText:'所有子项均应满足'};
 return {rule:'',ruleText:''};
}
function cleanCourse(e){
 const name=safe(e.name,160),code=codeKey(e.code);if(!name||!code)return null;
 const required=e.required===true?true:e.required===false?false:null,status=statuses.includes(e.status)?e.status:'unknown';
 return {code,name,required,credits:val(e.credits),completed:val(e.completed),grade:safe(e.grade,40),status,groups:[...new Set((Array.isArray(e.groups)?e.groups:[]).map(x=>safe(x,180)).filter(Boolean))].slice(0,12),recommended:safe(e.recommended,80),prereq:safe(e.prereq,120),note:safe(e.note,120)};
}
function normalize(p){
 if(!p||typeof p!=='object')return null;
 const map=new Map(),rank={passed:5,reading:4,failed:3,unknown:2,required:1,optional:1};
 for(const raw of Array.isArray(p.courses)?p.courses.slice(0,5000):[]){
  const e=cleanCourse(raw);if(!e)continue;const k=e.code,old=map.get(k);
  if(!old)map.set(k,e);
  else{
   const best=rank[e.status]>rank[old.status]?e:old,required=old.required===true||e.required===true?true:old.required===false&&e.required===false?false:null;
   map.set(k,{...best,status:best.status==='optional'&&required===true?'required':best.status,required,groups:[...new Set([...old.groups,...e.groups])].slice(0,12),recommended:best.recommended||old.recommended||e.recommended,prereq:best.prereq||old.prereq||e.prereq,note:best.note||old.note||e.note});
  }
 }
 const validRules=['all','any','choose'];
 const groups=(Array.isArray(p.groups)?p.groups.slice(0,2000):[]).map(g=>({
  name:safe(g.name,220),credits:val(g.credits),completed:val(g.completed),status:safe(g.status,100),
  missingCredits:val(g.missingCredits),missingCourses:val(g.missingCourses),
  level:Math.min(12,Math.max(0,Number(g.level)||0)),root:!!g.root,
  parent:safe(g.parent,220),rule:validRules.includes(g.rule)?g.rule:'',ruleText:safe(g.ruleText,60),
  courseCount:Math.max(0,Math.floor(Number(g.courseCount)||0))
 })).filter(g=>g.name);
 const m=p.meta||{},meta={cohort:/^20\d{2}$/.test(String(m.cohort))?String(m.cohort):'',major:safe(m.major,80),standard:safe(m.standard,120).replace(/\b\d{8,}\b/g,''),total:val(m.total),completed:val(m.completed),audit:safe(m.audit,30),healthHours:val(m.healthHours)};
 // Do not retain a name, student number, raw page, or source URL.
 if(!map.size&&!groups.length&&meta.total===null)return null;
 return {meta,groups,courses:[...map.values()],importedAt:safe(p.importedAt,40),partial:!!p.partial};
}
function extractMetaFromText(text,meta){
 if(!text||typeof text!=='string')return;
 const pick=(re,key,transform)=>{if(meta[key]!=null&&meta[key]!=='')return;const m=text.match(re);if(m&&m[1]){const v=transform?transform(m[1]):tidy(m[1]);if(v!=null&&v!=='')meta[key]=v;}};
 pick(/年级\s*[:：]\s*(20\d{2})\b/,'cohort');
 pick(/专业方向\s*[:：]\s*([^\n\r\t|；;]{2,60})/,'major');
 pick(/(?:^|[\n\r\t])专业\s*[:：]\s*([^\n\r\t|；;]{2,60})/,'major');
 pick(/审核标准\s*[:：]\s*([^\n\r\t]{2,100})/,'standard');
 pick(/(?:2\+X\+Y)?是否通过\s*[:：]\s*(通过|未通过|是|否)/,'audit');
 pick(/本科生心理健康实践学时\s*[:：]\s*(\d+(?:\.\d+)?)/,'healthHours',v=>Number(v));
 if(meta.total==null||meta.completed==null){
  const m=text.match(/(?:2\+X\+Y)?应修\/已修学分\s*[:：]?\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
  if(m){meta.total=Number(m[1]);meta.completed=Number(m[2]);}
 }
}
function parseProgram(tables,metaText=''){
 const meta={},groups=[],courses=[],warnings=[];let headerFound=false,group='',matchedColumns=null,mergedRowCount=0,candidateCourseRows=0,candidateGroupRows=0,splitBodyUsed=false;
 const stack=[];
 const fields={'年级':'cohort','专业方向':'major','专业':'major','审核标准':'standard','2+X+Y是否通过':'audit','本科生心理健康实践学时':'healthHours'};
 for(const rows of tables)for(const row of rows){
  const cells=row.map(c=>tidy(typeof c==='object'?c.text:c));
  for(let i=0;i<cells.length-1;i++){
   const k=compact(cells[i]),v=cells[i+1];
   if(fields[k]&&v)meta[fields[k]]=v;
   if(/^(?:2\+X\+Y)?应修\/已修学分$/.test(k)){const m=compact(v).match(/^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);if(m){meta.total=Number(m[1]);meta.completed=Number(m[2]);}}
  }
 }
 if(metaText)extractMetaFromText(metaText,meta);
 const isCourseCode=s=>/^[A-Za-z0-9][A-Za-z0-9._-]{2,59}$/.test(s)&&/\d/.test(s);
 for(const table of tables){
  let h=null,from=-1;
  for(let i=0;i<Math.min(table.length,25);i++){
   const test=columns(table[i]);
   if(test.code>=0&&test.name>=0&&test.req>=0&&test.credits>=0&&test.passed>=0){h=test;from=i+1;headerFound=true;matchedColumns=Object.fromEntries(Object.entries(test).filter(([,v])=>v>=0));break;}
  }
  if(!h)continue;
  let bodyTables=[table.slice(from)];
  // Some portals (e.g. Element-UI) split the sticky header and body into separate tables, sometimes with a trailing gutter th.
  if(!bodyTables[0].length){
   const width=headerWidth(table[from-1]);
   const nonHeader=t=>t!==table&&t.length&&!t.some(r=>{const c=columns(r);return c.code>=0&&c.name>=0&&c.req>=0;});
   let matched=tables.filter(t=>nonHeader(t)&&t.slice(0,8).some(r=>Math.abs(expanded(r).length-width)<=1));
   if(!matched.length)matched=tables.filter(t=>nonHeader(t)&&t.some(r=>expanded(r).some(c=>isCourseCode(c.text))));
   if(matched.length){splitBodyUsed=true;bodyTables=matched;}
  }
  for(const rawBody of bodyTables){
   const exp=expandTable(rawBody);mergedRowCount+=exp.mergedRowCount;
   for(const x of exp.grid){
    const get=k=>h[k]<0?'':x[h[k]]?.text||'',code=get('code'),name=get('name');
    if(isCourseCode(code)&&name&&name!==code){
     candidateCourseRows++;
     const required=yn(get('req')),pass=yn(get('passed')),reading=get('reading'),grade=get('grade'),done=val(get('done'));
     if(groups.length&&group===groups[groups.length-1].name)groups[groups.length-1].courseCount++;
     courses.push({code,name,required,credits:val(get('credits')),completed:done,grade,status:stateFor(pass,reading,grade,required,done),groups:group?[group]:[],recommended:get('recommended'),prereq:get('prereq'),note:get('note')});
     continue;
    }
    const first=x.map(c=>c.text).find(Boolean)||'',need=val(get('credits')),done=val(get('done')),status=get('passed');
    if(!first||(!status&&need===null)||/^(序号|代码|名称)$/.test(first))continue;
    const label=first.replace(/^[▼▾▶▸▽△\s]+/,'');if(label.length<2)continue;
    candidateGroupRows++;
    const isRoot=/方案整体修读情况|^2修读情况|^X修读情况|^Y修读情况/i.test(label);
    let level=0;if(!isRoot){const m=label.match(/^(\d+(?:\.\d+)+)/);level=m?Math.min(8,m[1].split('.').length+1):/^\([一二三四五六七八九十]+\)|^（[一二三四五六七八九十]+）/.test(label)?2:/^\d+/.test(label)?3:1;}
    while(stack.length&&stack[stack.length-1].level>=level)stack.pop();
    const parent=isRoot?'':(stack[stack.length-1]?.name||'');
    const ruleInfo=parseGroupRule(label,status);
    const g={name:label,credits:need,completed:done,status,missingCredits:val(status.match(/缺\s*(\d+(?:\.\d+)?)\s*分/)?.[1]),missingCourses:val(status.match(/缺\s*(\d+)\s*门/)?.[1]),level,root:isRoot,parent,rule:ruleInfo.rule,ruleText:ruleInfo.ruleText,courseCount:0};
    groups.push(g);stack.push(g);group=label;
    if(/方案整体修读情况/.test(label)){if(meta.total==null)meta.total=need;if(meta.completed==null)meta.completed=done;if(!meta.audit)meta.audit=status;}
   }
  }
 }
 if(!headerFound)warnings.push('未识别培养方案课程明细表，请展开修读情况并重新读取。');
 if(headerFound&&!courses.length)warnings.push('已识别方案审核信息，但未读取到课程明细。请展开所有课程组后重试。');
 const parentNames=new Set(groups.map(g=>g.parent).filter(Boolean));
 const emptyLeafGroups=groups.filter(g=>!g.root&&!parentNames.has(g.name)&&g.courseCount===0&&(g.credits||0)>0).length;
 const program=normalize({meta,courses,groups,partial:!headerFound||!courses.length,importedAt:new Date().toISOString()});
 return {program,warnings,headerFound,stats:{matchedColumns,mergedRowCount,candidateCourseRows,candidateGroupRows,splitBodyUsed,emptyLeafGroups}};
}
function summary(p){
 const c=p?.courses||[],s={passed:0,reading:0,required:0,optional:0,failed:0,unknown:0,readingCredits:0,requiredCredits:0,passedCredits:0,failedRequired:0};
 for(const e of c){s[e.status]++;if(e.status==='passed')s.passedCredits+=e.credits||0;if(e.status==='reading')s.readingCredits+=e.credits||0;if(e.required===true&&e.status==='required')s.requiredCredits+=e.credits||0;if(e.required===true&&e.status==='failed')s.failedRequired++;}
 s.readingCredits=Number(s.readingCredits.toFixed(2));s.requiredCredits=Number(s.requiredCredits.toFixed(2));s.passedCredits=Number(s.passedCredits.toFixed(2));
 return s;
}
function groupRuleFor(e,program){
 if(!program?.groups?.length||!e.groups?.length)return '';
 const matched=program.groups.filter(g=>e.groups.includes(g.name)&&(g.rule==='any'||g.rule==='choose'));
 return matched[0]?.ruleText||'';
}
function adviceDetail(e,program,date){
 const officialTerm=e.recommended||'',prereq=e.prereq||'',groupRule=groupRuleFor(e,program);
 if(e.status==='passed')return {source:'status',officialTerm,prereq,groupRule,text:'已通过，无需重复修读'};
 if(e.status==='reading')return {source:'status',officialTerm,prereq,groupRule,text:'本学期完成并等待正式审核'};
 if(officialTerm)return {source:'official',officialTerm,prereq,groupRule,text:'教务建议：'+officialTerm+(prereq?' · 先修：'+prereq:'')};
 if(e.status==='failed')return {source:'heuristic',officialTerm,prereq,groupRule,text:'下次开课优先核对重修或补考安排'+(prereq?' · 官方先修：'+prereq:'')};
 if(e.status==='unknown')return {source:'heuristic',officialTerm,prereq,groupRule,text:'先向院系确认实际修读状态'};
 if(e.required!==true){
  const ruleHint=groupRule?'（所属模块：'+groupRule+'）':'';
  return {source:'heuristic',officialTerm,prereq,groupRule,text:'按模块缺口选修，不必逐门全部修完'+ruleHint+(prereq?' · 官方先修：'+prereq:'')};
 }
 const name=e.name,d=new Date(date||Date.now()),y=d.getFullYear(),month=d.getMonth()+1,next=month>=8?(y+1)+' 春季':month<=2?y+' 春季':y+' 秋季';
 const suffix=prereq?' · 官方先修：'+prereq:'';
 if(/毕业论文|毕业设计|毕业实习|毕业考核/.test(name))return {source:'heuristic',officialTerm,prereq,groupRule,text:'毕业阶段，按院系统一安排'+suffix};
 if(/临床实习|生产实习|科研实习|专业实习|见习/.test(name))return {source:'heuristic',officialTerm,prereq,groupRule,text:'中高年级，完成前置课程后按院系安排'+suffix};
 if(/(?:Ⅱ|III|Ⅲ|[（(]下[）)]|二|II)$/.test(name)){
  const base=name.replace(/(?:Ⅱ|III|Ⅲ|[（(]下[）)]|二|II)$/,'').trim();
  const before=(program?.courses||[]).find(c=>c.code!==e.code&&c.name.startsWith(base)&&/(?:Ⅰ|I|[（(]上[）)]|一)$/.test(c.name));
  if(before&&before.status!=='passed'&&before.status!=='reading')return {source:'heuristic',officialTerm,prereq,groupRule,text:'先修前序课程（'+before.name+'），再于后续开课学期修读'+suffix};
  if(before)return {source:'heuristic',officialTerm,prereq,groupRule,text:'前序课程完成后，下一次开课优先考虑'+suffix};
 }
 if(/思想政治|思政|马克思|中国共产党|大学生|安全教育|体育|英语|普通物理|普通化学|大学数学|基础.*导论|程序设计/.test(name))return {source:'heuristic',officialTerm,prereq,groupRule,text:'建议 '+next+' 优先核对开课（若符合先修要求）'+suffix};
 return {source:'heuristic',officialTerm,prereq,groupRule,text:'按培养方案建议学期及先修条件安排，'+next+' 选课前核对'+suffix};
}
function advice(e,program,date){return adviceDetail(e,program,date).text;}
root.FudanProgram={parseProgram,normalize,summary,advice,adviceDetail};
})(globalThis);
