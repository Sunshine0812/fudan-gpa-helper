(function(root){
'use strict';
const core=root.FudanSchedule;
const tidy=s=>String(s??'').trim();
const compact=s=>String(s??'').replace(/\s/g,'');
const dayOf=s=>{const x=compact(s).match(/^(?:星期|周|礼拜)?([一二三四五六日天])(?:[（(]?\d{1,2}(?:月|[/.-])\d{1,2}(?:日)?[）)]?)?$/);if(x)return Math.min(7,'一二三四五六日天'.indexOf(x[1])+1);return null;};
const periodOf=s=>{const m=compact(s).match(/^(?:第)?(\d{1,2})(?:节|课时)?(?:[-~～—至](?:第)?(\d{1,2})(?:节|课时)?)?$/);if(!m||Number(m[1])<1||Number(m[2]||m[1])>24)return null;return [Number(m[1]),Number(m[2]||m[1])];};
const campusPattern=/(邯郸校区|江湾校区|枫林校区|张江校区)/;
function splitLocation(s){
 const m=campusPattern.exec(s);
 if(m)return {weekText:s.slice(0,m.index).replace(/[，,；;\s]+$/,''),campus:m[1],room:s.slice(m.index+m[1].length).replace(/^[，,：:\s]+/,'').trim()};
 const i=s.search(/[，,]\s*(?:教室|线上|在线|校内|[A-Z]{1,4}\d{2,})/);
 return i>=0?{weekText:s.slice(0,i),campus:'',room:s.slice(i+1).trim()}:{weekText:s,campus:'',room:''};
}
function groups(s){
 let out=[],offset=0;
 while(offset<s.length){const open=s.indexOf('(',offset);if(open<0)break;let depth=1,end=open+1;for(;end<s.length&&depth;end++){if(s[end]==='(')depth++;if(s[end]===')')depth--;}if(depth)break;
 const teacher=s.slice(offset,open).replace(/^[,，;；\s]+|[ ,，;；]+$/g,''),content=s.slice(open+1,end-1);out.push({teacher,content});offset=end;}
 return out;
}
function canonicalCode(s){return String(s??'').toUpperCase().replace(/\s/g,'').replace(/[^A-Z0-9.]/g,'');}
function courseLookup(courses=[]){const map=new Map();for(const c of courses){if(c.code)map.set(canonicalCode(c.code),c);}return map;}
function extractCodes(s,map){
 // A timetable code is normally parenthesized, but mobile innerText may collapse
 // whitespace, put the code on its own line, or omit layout delimiters entirely.
 const matches=[];
 const r=/\(?\s*([A-Z]{2,8}\s*\d{4,}(?:\s*\.\s*\d{1,4})?)\s*\)?/gi;
 for(const m of s.matchAll(r)){
  const code=canonicalCode(m[1]),known=map.get(code);
  const bracketed=m[0].trim().startsWith('(')&&m[0].trim().endsWith(')');
  const standalone=s.slice(0,m.index).split('\n').pop().trim()===''&&s.slice(m.index+m[0].length).split('\n')[0].trim()==='';
  if(known||bracketed||standalone)matches.push({i:m.index,end:m.index+m[0].length,code,known});
 }
 return matches;
}
function parseCard(text,day,start,end,lookup=new Map()){
 const s=String(text??'').replace(/（/g,'(').replace(/）/g,')').replace(/[\u200b\ufeff\u00a0]/g,' ').trim();
 const map=lookup instanceof Map?lookup:courseLookup(lookup);
 const matches=extractCodes(s,map),result=[];
 for(let j=0;j<matches.length;j++){
  const m=matches[j],next=matches[j+1],before=s.slice(j?matches[j-1].end:0,m.i),prefix=before.split(/\r?\n/).map(tidy).filter(Boolean).pop()||'';
  let name=m.known?.name||prefix.replace(/[()]+$/g,'').trim();if(!name||name.length>120)continue;
  let tail=s.slice(m.end,next?.i??s.length).trim();
  if(next?.known?.name&&tail.endsWith(next.known.name))tail=tail.slice(0,-next.known.name.length).trim();
  // Card text commonly uses "(teacher)(weeks, campus room)" as well as
  // "teacher(weeks, campus room)" and compact textContent without line breaks.
  const parts=groups(tail);let carryTeacher='',meaningful=0;
  for(const g of parts){
   let loc=splitLocation(g.content),weekList=core.weeks(loc.weekText);
   const locationEvidence=!!(loc.campus||loc.room),hasWeekSyntax=/\d{1,2}\s*(?:[-~～—至]|周|[,，])/g.test(g.content);
   if(!weekList.length&&!locationEvidence&&!hasWeekSyntax){
    if(g.content.trim().length<=90&&!/^[\d\s.-]+$/.test(g.content))carryTeacher=g.content.trim();
    else if(g.teacher)carryTeacher=g.teacher;continue;
   }
   const teacher=g.teacher||carryTeacher||m.known?.teacher||'';
   const e=core.cleanEntry({name,code:m.code,teacher,day,start,end,...loc,weeks:weekList});
   if(e){result.push(e);meaningful++;}if(g.teacher)carryTeacher=g.teacher;
  }
  if(!meaningful){
   const loc=splitLocation(tail);let w=core.weeks(loc.weekText);
   // Newly observed compact labels may include teacher name before week range.
   let teacher=m.known?.teacher||'';
   if(!w.length){const wm=loc.weekText.match(/(?:第)?\d{1,2}(?:\s*[-~～—至]\s*\d{1,2})?(?:\s*\((?:单|双)\))?(?:\s*[,，、]\s*\d{1,2}(?:\s*[-~～—至]\s*\d{1,2})?(?:\s*\((?:单|双)\))?)*(?:\s*周)?/);if(wm){const rest=loc.weekText.slice(0,wm.index).replace(/[\s,，;；()]+$/g,'');loc.weekText=wm[0];w=core.weeks(loc.weekText);if(rest)teacher=rest;}}
   if(w.length||loc.campus||loc.room){const e=core.cleanEntry({name,code:m.code,teacher,day,start,end,...loc,weeks:w});if(e)result.push(e);}
  }
 }
 return result;
}

function layout(rows){
 const matrix=[];const anchors=[];
 rows.forEach((row,ri)=>{if(!matrix[ri])matrix[ri]=[];let c=0;for(const cell of row){while(matrix[ri][c])c++;const rs=Math.max(1,Math.min(30,Number(cell.rowSpan)||1)),cs=Math.max(1,Math.min(20,Number(cell.colSpan)||1));const a={text:cell.text,rawText:cell.rawText,ri,c,rs,cs};anchors.push(a);for(let r=ri;r<ri+rs;r++){if(!matrix[r])matrix[r]=[];for(let k=c;k<c+cs;k++)matrix[r][k]=a;}c+=cs;}});
 return {matrix,anchors};
}
function gridEntries(rows,warnings,lookup){
 const {matrix,anchors}=layout(rows);let headers=null,hri=-1;
 for(let ri=0;ri<Math.min(matrix.length,12);ri++){const days=new Map();matrix[ri].forEach((a,c)=>{if(a?.ri===ri){const d=dayOf(a.text);if(d)days.set(c,d);}});if(days.size>=5){headers=days;hri=ri;break;}}
 if(!headers)return [];
 const first=Math.min(...headers.keys()),periods=new Map();
 for(let ri=hri+1;ri<matrix.length;ri++){for(let c=first-1;c>=0;c--){const p=periodOf(matrix[ri][c]?.text);if(p){periods.set(ri,p);break;}}}
 const out=[];
 for(const a of anchors){if(a.ri<=hri||!headers.has(a.c)||!tidy(a.text||a.rawText))continue;
 const p=periods.get(a.ri);if(!p)continue;let end=p[1];for(let ri=a.ri+1;ri<a.ri+a.rs;ri++){const pr=periods.get(ri);if(pr)end=Math.max(end,pr[1]);}
 let items=parseCard(a.text,headers.get(a.c),p[0],end,lookup);if(!items.length&&a.rawText)items=parseCard(a.rawText,headers.get(a.c),p[0],end,lookup);if(!items.length&&/[A-Z]{2,}\d{4,}/.test(a.text))warnings.push('课表卡片无法解析：'+tidy(a.text).slice(0,60));out.push(...items);}
 return out;
}
function listEntries(rows,warnings){
 const out=[];
 for(let ri=0;ri<rows.length;ri++){
 const h=rows[ri].map(x=>compact(x.text)),col=(...n)=>h.findIndex(x=>n.includes(x)),ix={name:col('课程名称','课程名'),code:col('课程编号','课程代码','课程序号','课程号'),teacher:col('教师','任课教师','授课教师'),campus:col('校区','上课校区'),room:col('教室','上课地点','教学地点'),day:col('星期','星期几','上课星期','周几'),period:col('节次','上课节次','上课时间'),week:col('周次','教学周','上课周次')};
 if(ix.name<0||ix.day<0||ix.period<0||ix.week<0)continue;
 for(const row of rows.slice(ri+1)){if(row.length!==h.length)continue;const get=k=>ix[k]<0?'':tidy(row[ix[k]]?.text),day=dayOf(get('day'))||(/^[1-7]$/.test(get('day'))?Number(get('day')):null),p=periodOf(get('period'));if(!day||!p||!get('name'))continue;const weekText=get('week'),e=core.cleanEntry({name:get('name'),code:get('code'),teacher:get('teacher'),campus:get('campus'),room:get('room'),day,start:p[0],end:p[1],weekText,weeks:core.weeks(weekText)});if(e)out.push(e);}
 break;
 }
 return out;
}
function parseSchedule(tables,courses=[]){
 const lookup=courseLookup(courses);
 const warnings=[],all=[];
 for(const rows of tables){all.push(...gridEntries(rows,warnings,lookup),...listEntries(rows,warnings));}
 const unique=new Map();for(const e of all)unique.set(core.key(e),e);
 const entries=[...unique.values()];if(!entries.length)warnings.push('未识别到带星期与节次的课表结构：请确认完整周课表已加载，或手动添加。');
 if(entries.some(e=>!e.weeks.length))warnings.push('部分课程周次未识别，将列于待核实区域，不自动排入日期。');
 return {entries,warnings:[...new Set(warnings)]};
}
root.FudanScheduleParser={parseSchedule,parseCard,courseLookup,canonicalCode,extractCodes,periodOf,dayOf};
if(typeof module!=='undefined'&&module.exports)module.exports=root.FudanScheduleParser;
})(globalThis);
