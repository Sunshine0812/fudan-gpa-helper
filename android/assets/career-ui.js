'use strict';
(function(){
const P=FudanProgram;
let filter='required',limit=40;
const expandedGroups=new Set(),expandedMore=new Set();
const statusNames={passed:'已通过',reading:'在读',required:'待修必修',optional:'待修选修',failed:'未通过',unknown:'待核实'};
const statusOrder={reading:0,failed:1,required:2,optional:3,unknown:4,passed:5};
const number=v=>v==null?'—':String(Number(Number(v).toFixed(2)));
function setFilter(next,scroll=false){filter=next;limit=40;renderCareer();if(scroll)$('careerCourseSection').scrollIntoView({behavior:'smooth',block:'start'});}
function buildGroupIndex(p){
 const children=new Map(),parentNames=new Set();
 for(const g of p.groups){
  if(g.parent){parentNames.add(g.parent);if(!children.has(g.parent))children.set(g.parent,[]);children.get(g.parent).push(g.name);}
 }
 const descendantNames=name=>{
  const seen=new Set([name]),stack=[name];
  while(stack.length){
   const cur=stack.pop();
   for(const ch of children.get(cur)||[]){if(!seen.has(ch)){seen.add(ch);stack.push(ch);}}
  }
  return seen;
 };
 const coursesByGroup=new Map();
 for(const g of p.groups){
  const names=descendantNames(g.name),map=new Map();
  for(const c of p.courses){
   if(c.groups.some(gn=>names.has(gn))&&!map.has(c.code))map.set(c.code,c);
  }
  const list=[...map.values()].sort((a,b)=>(statusOrder[a.status]??9)-(statusOrder[b.status]??9)||a.code.localeCompare(b.code));
  const reading=list.filter(c=>c.status==='reading');
  const readingCredits=Number(reading.reduce((s,c)=>s+(c.credits||0),0).toFixed(2));
  coursesByGroup.set(g.name,{list,readingCount:reading.length,readingCredits});
 }
 return {parentNames,coursesByGroup};
}
function drawerCourseRow(c){
 const item=el('div','career-drawer-item');
 const top=el('div','career-drawer-top');
 top.append(el('strong','',c.name),el('span','career-status '+c.status,statusNames[c.status]||'待核实'));
 item.append(top);
 const meta=[];
 meta.push(c.code+' · '+number(c.credits)+' 学分'+(c.required===true?' · 必修':c.required===false?' · 选修':''));
 if(c.grade&&c.grade!=='--')meta.push('成绩 '+c.grade);
 item.append(el('div','career-drawer-sub',meta.join(' · ')));
 if(c.recommended||c.prereq){
  const tags=[];if(c.recommended)tags.push('官方建议：'+c.recommended);if(c.prereq)tags.push('官方先修：'+c.prereq);
  item.append(el('div','career-drawer-official',tags.join(' · ')));
 }
 return item;
}
function groupCard(g,index,scope,compact=false){
 const key=scope+':'+g.name,infoData=index.coursesByGroup.get(g.name)||{list:[],readingCount:0,readingCredits:0};
 const isOpen=expandedGroups.has(key),isOk=g.status==='是'||g.status==='通过';
 const row=el('article','career-group'+(compact?' compact':'')+(isOpen?' open':''));
 const head=el('button','career-group-head');head.type='button';head.setAttribute('aria-expanded',String(isOpen));
 const top=el('div','career-group-top'),titleWrap=el('div','career-group-title');
 titleWrap.append(el('span','career-chevron',isOpen?'▾':'▸'),el('strong','',g.name));
 const status=el('span',isOk?'career-ok':'career-gap',g.status||'未注明');
 top.append(titleWrap,status);head.append(top);
 const info=el('div','career-group-info');
 const leftSpan=el('span','',number(g.completed)+' / '+number(g.credits)+' 学分');
 info.append(leftSpan);
 const badges=el('div','career-group-badges');
 if(infoData.readingCount>0)badges.append(el('span','career-reading-pill','在读 '+infoData.readingCount+' 门 · '+number(infoData.readingCredits)+' 分'));
 const parts=[];
 if(g.missingCredits!=null)parts.push('缺 '+number(g.missingCredits)+' 分');
 if(g.missingCourses!=null)parts.push('缺 '+g.missingCourses+' 门');
 if(g.ruleText)parts.push(g.ruleText);
 if(parts.length)badges.append(el('span','',parts.join(' · ')));
 if(badges.childNodes.length)info.append(badges);
 head.append(info);
 if(g.credits>0&&g.completed!=null){
  const track=el('div','career-group-track');
  const donePct=Math.max(0,Math.min(100,g.completed/g.credits*100));
  const readPct=infoData.readingCredits>0?Math.max(0,Math.min(100-donePct,infoData.readingCredits/g.credits*100)):0;
  const fillDone=el('i','bar-done');fillDone.style.width=donePct+'%';track.append(fillDone);
  if(readPct>0){const fillRead=el('i','bar-reading');fillRead.style.width=readPct+'%';track.append(fillRead);}
  head.append(track);
 }
 head.onclick=()=>{if(expandedGroups.has(key))expandedGroups.delete(key);else expandedGroups.add(key);renderCareer();};
 row.append(head);
 if(isOpen){
  const drawer=el('div','career-group-drawer');
  if(!infoData.list.length){
   const isLeaf=!g.root&&!index.parentNames.has(g.name);
   drawer.append(el('div','career-group-hint',isLeaf?'暂未读取到该模块的课程明细（请确认已在桌面版展开该课程组后再读取）':'该汇总条目下暂无已读取的课程明细'));
  }else{
   const showAll=expandedMore.has(key),cap=showAll?infoData.list.length:12;
   for(const c of infoData.list.slice(0,cap))drawer.append(drawerCourseRow(c));
   if(infoData.list.length>cap){
    const more=el('button','career-group-link','展开该模块全部 '+infoData.list.length+' 门课程');
    more.type='button';more.onclick=()=>{expandedMore.add(key);renderCareer();};
    drawer.append(more);
   }
  }
  row.append(drawer);
 }
 return row;
}
function courseCard(c,p){
 const row=el('article','career-course'),top=el('div','career-course-top'),name=el('strong','',c.name),badge=el('span','career-status '+c.status,statusNames[c.status]||'待核实');
 top.append(name,badge);row.append(top);
 const sub=el('div','career-course-sub');
 sub.append(el('span','',c.code+' · '+number(c.credits)+' 学分'+(c.required===true?' · 必修':c.required===false?' · 选修':'')));
 if(c.grade&&c.grade!=='--')sub.append(el('span','','成绩 '+c.grade));
 row.append(sub);
 if(c.groups.length)row.append(el('div','career-course-group',c.groups.join(' / ')));
 if(c.recommended||c.prereq){
  const official=el('div','career-official');
  const tags=[];
  if(c.recommended)tags.push('官方建议学期：'+c.recommended);
  if(c.prereq)tags.push('官方先修：'+c.prereq);
  official.textContent=tags.join(' · ');
  row.append(official);
 }
 if(c.note)row.append(el('div','career-course-group','教务备注：'+c.note));
 return row;
}
function matches(c){if(filter==='all')return true;if(filter==='required')return c.required===true&&(c.status==='required'||c.status==='failed');if(filter==='unknown')return c.status==='unknown'||(c.status==='failed'&&c.required!==true);return c.status===filter;}
function renderCareer(){
 const planVisible=$('careerPanelPlan')&&!$('careerPanelPlan').hidden;
 const p=state.program;
 $('careerEmpty').hidden=!!p;$('careerContent').hidden=!p;
 if(planVisible){$('careerSub').textContent='目标、成绩情景与决策分析';if(!p)return;}
 else if(!p){$('careerSub').textContent='培养方案与毕业进度';return;}
 const m=p.meta,s=P.summary(p),total=m.total,done=m.completed;
 const donePct=total>0&&done!=null?Math.max(0,Math.min(100,done/total*100)):null;
 const readPct=total>0&&donePct!=null&&s.readingCredits>0?Math.max(0,Math.min(100-donePct,s.readingCredits/total*100)):0;
 if(!planVisible)$('careerSub').textContent=[m.cohort?m.cohort+' 级':'',m.major||'培养方案'].filter(Boolean).join(' · ');
 $('careerEarned').textContent=number(done);$('careerTotal').textContent=number(total);$('careerAudit').textContent=m.audit||'审核状态未识别';
 const badge=$('careerReadingBadge');
 if(s.readingCredits>0){badge.hidden=false;badge.textContent='+'+number(s.readingCredits)+' 在读';}else{badge.hidden=true;}
 $('careerProgress').style.width=(donePct??0)+'%';
 $('careerProgressReading').style.width=readPct+'%';
 $('careerLegendDone').textContent='已通过 '+number(done)+' 分';
 $('careerLegendReading').textContent='正在修读 '+number(s.readingCredits)+' 分';
 $('careerPercent').textContent=donePct==null?'进度未知':donePct.toFixed(1)+'%'+(readPct>0?'（含在读 '+(donePct+readPct).toFixed(1)+'%）':'');
 $('careerRemaining').textContent=total!=null&&done!=null?'距应修学分 '+Math.max(0,total-done).toFixed(1).replace(/\.0$/,'')+' 分':'总学分信息待核实';
 $('careerMeta').textContent=[m.standard,m.healthHours!=null?'心理健康实践学时：'+number(m.healthHours):''].filter(Boolean).join(' · ');
 $('careerPassed').textContent=s.passed;$('careerReading').textContent=s.reading;$('careerReadingCredits').textContent=number(s.readingCredits)+' 学分在读';$('careerRequired').textContent=s.required+s.failedRequired;$('careerRequiredCredits').textContent=number(s.requiredCredits)+' 学分未修'+(s.failedRequired?' · '+s.failedRequired+' 门未通过':'');
 $('careerNotice').textContent='当前快照：'+p.courses.length+' 门去重课程。'+(p.partial?'检测到可能存在未展开模块；':'')+'培养方案完成情况仅支持桌面版查询；在读学分不计入已通过。';
 const index=buildGroupIndex(p);
 const groupbox=$('careerGroups'),all=$('careerGroupsAll');groupbox.replaceChildren();all.replaceChildren();
 let main=[...p.groups.filter(g=>g.root&&!/整体/.test(g.name)),...p.groups.filter(g=>!g.root&&g.level===1)];if(!main.length)main=p.groups.filter(g=>!g.root&&g.credits>0).slice(0,5);
 if(!main.length)groupbox.append(el('div','empty-line','暂未识别到模块审核条目'));
 else for(const g of main.slice(0,8))groupbox.append(groupCard(g,index,'main'));
 for(const g of p.groups)all.append(groupCard(g,index,'all',true));
 const query=$('careerSearch').value.trim().toLowerCase(),items=p.courses.filter(c=>matches(c)&&(!query||[c.name,c.code,c.prereq,c.recommended,...c.groups].join(' ').toLowerCase().includes(query)));
 if(filter==='required')items.sort((a,b)=>(a.status==='failed'?0:1)-(b.status==='failed'?0:1)||a.code.localeCompare(b.code));
 document.querySelectorAll('[data-career-filter]').forEach(b=>{b.classList.toggle('active',b.dataset.careerFilter===filter);b.setAttribute('aria-pressed',String(b.dataset.careerFilter===filter));});
 $('careerListCount').textContent=items.length+' 门';const list=$('careerCourses');list.replaceChildren();if(!items.length)list.append(el('div','empty-line','没有符合条件的课程'));else for(const c of items.slice(0,limit))list.append(courseCard(c,p));$('careerMore').hidden=items.length<=limit;
 const d=new Date(p.importedAt);$('careerImportedAt').textContent=Number.isNaN(d.getTime())?'导入时间未知':'最近导入：'+d.toLocaleString('zh-CN');
}
window.renderCareer=renderCareer;
$('importProgram').onclick=$('importProgramEmpty').onclick=()=>AndroidLocal.openProgramPortal();
document.querySelectorAll('[data-career-filter]').forEach(b=>b.onclick=()=>setFilter(b.dataset.careerFilter,b.closest('.career-metrics')!==null));
$('careerSearch').oninput=()=>{limit=40;renderCareer();};$('careerMore').onclick=()=>{limit+=40;renderCareer();};
})();
