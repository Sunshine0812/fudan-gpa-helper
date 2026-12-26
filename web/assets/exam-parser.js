(function(root){
'use strict';
const tidy=s=>String(s??'').replace(/\s+/g,' ').trim(),compact=s=>String(s??'').replace(/\s/g,'');
const pad=n=>String(n).padStart(2,'0');
function isoDate(s){const m=String(s).match(/(20\d{2})[-/.年](\d{1,2})[-/.月](\d{1,2})(?:日)?/);if(!m)return null;const d=m[1]+'-'+pad(m[2])+'-'+pad(m[3]);return root.FudanSchedule.parseDate(d)?d:null;}
function timeOf(s){const m=String(s).match(/(?:^|[^\d])(\d{1,2}):(\d{2})(?::\d{2})?/);return m&&Number(m[1])<24&&Number(m[2])<60?pad(m[1])+':'+m[2]:null;}
function parseDateTime(raw, dateField='', timeField='', type=''){
 const source=tidy([raw,dateField,timeField].filter(Boolean).join(' '));
 const date=isoDate(source);if(!date)return null;
 const matches=[...source.matchAll(/(?:^|[^\d])(\d{1,2}):(\d{2})(?::\d{2})?/g)].map(m=>Number(m[1])<24&&Number(m[2])<60?pad(m[1])+':'+m[2]:null).filter(Boolean);
 const dates=[...source.matchAll(/20\d{2}[-/.年]\d{1,2}[-/.月]\d{1,2}(?:日)?/g)].map(m=>isoDate(m[0])).filter(Boolean);
 const deadline=/^\s*[~～]|截止|提交截至/.test(raw)&&!(/\d{1,2}:\d{2}(?::\d{2})?\s*[-~～—至]\s*(?:20\d{2}[-/]\d{1,2}[-/]\d{1,2}\s*)?\d{1,2}:\d{2}/.test(source))||/论文|作业|提交/.test(type)&&matches.length<2;
 const start=matches[0]||'',end=matches[1]||'',endDate=dates[1]||date;
 if(endDate<date||(endDate===date&&start&&end&&end<start))return null;
 return {date,start,end,endDate,kind:deadline?'deadline':'exam',raw:source};
}
function parseExams(grids){
 const events=[],warnings=[];
 for(let gi=0;gi<grids.length;gi++){const grid=grids[gi];let h=null,ri=-1;
 for(let i=0;i<Math.min(grid.length,15);i++){
 const hdr=grid[i].map(compact),col=(...names)=>hdr.findIndex(s=>names.includes(s)),contains=(fn)=>hdr.findIndex(fn);
 const m={name:col('课程名称','课程名'),code:col('课程代码','课程序号','课程编号','课程序号','课程号'),raw:contains(s=>/考试时间.*论文|考试时间.*截止|考核时间|^考试时间$|^论文提交截止时间$|^截止时间$/.test(s)),date:col('考试日期','考核日期','截止日期'),time:col('考试时间段','时间段','具体时间','考试时间'),type:col('考试方式','考试类型','考核方式','考核类型'),room:col('考试地点','考场','考试教室','考核地点','地点'),campus:col('考试校区','考场校区'),teacher:col('教师','任课教师','授课教师')};
 if(m.name>=0&&(m.raw>=0||m.date>=0)){h=m;ri=i;break;}
 }
 if(!h)continue;
 let body=grid.slice(ri+1);if(!body.length){const width=grid[ri].length;body=grids.filter((g,i)=>i!==gi&&g.length&&g.every(r=>r.length===width)&&!g.some(r=>r.some(c=>compact(c)==='课程名称'))).flat();}for(const row of body){
 const get=k=>h[k]<0?'':tidy(row[h[k]]),name=get('name');if(!name||name==='课程名称')continue;
 const raw=get('raw'),dateField=get('date'),timeField=h.time===h.raw?'':get('time'),type=get('type');if(!raw&&!dateField&&!timeField)continue;
 const parsed=parseDateTime(raw,dateField,timeField,type);
 if(!parsed){if(!/^(未安排|待定|无|—|-|暂无|未公布)$/.test(raw))warnings.push('考核时间待核实：'+name);continue;}
 events.push({...parsed,name,code:get('code'),type,room:get('room'),campus:get('campus'),teacher:get('teacher')});
 }
 }
 const unique=new Map();for(const e of events)unique.set([e.code||e.name,e.date,e.start,e.end,e.kind].join('|'),e);
 return {exams:[...unique.values()],warnings:[...new Set(warnings)]};
}
function parseDetailText(raw){
 const text=String(raw??'').trim(),codes=[...text.matchAll(/\b[A-Z]{2,8}\d{4,}\.\d{1,4}\b/gi)];
 if(codes.length!==1)return null;
 const codeMatch=codes[0],code=codeMatch[0].toUpperCase(),name=tidy(text.slice(0,codeMatch.index)).replace(/^[\d.、\s]+/,'');
 if(!name||name.length>120)return null;
 const tail=text.slice(codeMatch.index+codeMatch[0].length),dateMatch=tail.match(/20\d{2}[-/.年]\d{1,2}[-/.月]\d{1,2}(?:日)?/);
 if(!dateMatch)return null;
 const mode=tail.slice(0,dateMatch.index).match(/[（(]\s*([^）)]+)\s*[）)]/);
 const type=tidy(mode?.[1]||tail.slice(0,dateMatch.index).replace(/期末|期中/g,''));
 const rest=tail.slice(dateMatch.index),campusMatch=rest.match(/(邯郸校区|枫林校区|江湾校区|张江校区)/);
 const scheduleText=tidy(campusMatch?rest.slice(0,campusMatch.index):rest.split(/请携带|考生须知|备注/)[0]);
 const parsed=parseDateTime(scheduleText,'','',type);
 if(!parsed)return null;
 const campus=campusMatch?.[1]||'';
 let room=campusMatch?tidy(rest.slice(campusMatch.index+campus.length).split(/请携带|考生须知|待考试时核查|备注/)[0]):'';
 if(/^[-—–\s]+$/.test(room))room='';
 return {...parsed,name,code,type,campus,room,teacher:''};
}
function parseDetailPage(grids,bodyText=''){
 const map=new Map();
 function put(e){if(!e)return;const k=[e.code,e.date,e.start,e.kind].join('|'),old=map.get(k);if(!old||(!old.room&&e.room)||(!old.end&&e.end))map.set(k,e);}
 for(const grid of grids)for(const row of grid)put(parseDetailText(row.join('\n')));
 const lines=String(bodyText).split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const starts=[];for(let i=0;i<lines.length;i++)if(/\b[A-Z]{2,8}\d{4,}\.\d{1,4}\b/i.test(lines[i]))starts.push(i);
 for(let j=0;j<starts.length;j++){const i=starts[j],end=starts[j+1]??lines.length;
  let chunk=lines.slice(i,end).join('\n').split(/查看已结束|查看未结束/)[0];
  if(/^\s*[A-Z]{2,8}\d{4,}\.\d{1,4}\b/i.test(chunk)&&i>0&&!/20\d{2}[-/]|校区|请携带|期末|期中/.test(lines[i-1]))chunk=lines[i-1]+'\n'+chunk;
  put(parseDetailText(chunk));
 }
 return {exams:[...map.values()],warnings:[]};
}
root.FudanExamParser={parseDateTime,parseExams,parseDetailText,parseDetailPage,isoDate,timeOf};
if(typeof module!=='undefined'&&module.exports)module.exports=root.FudanExamParser;
})(globalThis);
