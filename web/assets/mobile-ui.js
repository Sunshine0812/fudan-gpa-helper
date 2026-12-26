'use strict';
const S=FudanSchedule, labelDays=['周一','周二','周三','周四','周五','周六','周日'];
let scheduleEditing=null,allExams=false,calendarFilter='all'; const CV=FudanCalendarView;
function syncCalendarViewport(){const header=document.querySelector('.app-header'),nav=document.querySelector('.bottom-nav');document.documentElement.style.setProperty('--cal-top',(header?.getBoundingClientRect().height||64)+'px');document.documentElement.style.setProperty('--cal-bottom',(nav?.getBoundingClientRect().height||68)+'px');}
window.addEventListener('resize',syncCalendarViewport);if(window.ResizeObserver){const ro=new ResizeObserver(syncCalendarViewport);ro.observe(document.querySelector('.app-header'));ro.observe(document.querySelector('.bottom-nav'));}
if(window.visualViewport)window.visualViewport.addEventListener('resize',syncCalendarViewport);
let currentNav='home';
function navigate(name,keepDate=false){
 const isCareerGroup=name==='career'||name==='plan',wasCareerGroup=currentNav==='career'||currentNav==='plan';
 const changedTab=name!==currentNav;
 currentNav=name;
 const targetPage=isCareerGroup?'career':name;
 if(changedTab&&!keepDate&&(name==='schedule'||name==='agenda')){
  const sc=schedule();sc.selectedDate=S.today();
 }
 for(const page of document.querySelectorAll('.page'))page.hidden=page.id!=='page-'+targetPage;
 if(isCareerGroup){
  const prog=$('careerPanelProgram'),plan=$('careerPanelPlan');
  if(prog)prog.hidden=name!=='career';
  if(plan)plan.hidden=name!=='plan';
  for(const tab of document.querySelectorAll('.career-tabs button')){
   const active=tab.dataset.nav===name;
   tab.classList.toggle('active',active);tab.setAttribute('aria-selected',String(active));
  }
  const imp=$('importProgram');if(imp)imp.style.visibility=name==='career'?'visible':'hidden';
 }
 for(const b of document.querySelectorAll('.bottom-nav button')){b.classList.toggle('active',b.dataset.nav===targetPage);b.setAttribute('aria-current',b.dataset.nav===targetPage?'page':'false');}
 $('pageSubtitle').textContent=window.FudanI18n?FudanI18n.subtitleFor(name,state.lang):'学业总览';
 if(!(isCareerGroup&&wasCareerGroup))window.scrollTo(0,0);
 document.body.classList.toggle('calendar-mode',name==='schedule');document.body.classList.toggle('home-mode',name==='home');
 if(name==='schedule'||name==='agenda'||name==='home')renderSchedule();
 if(name==='schedule'||name==='home')syncCalendarViewport();
 if(isCareerGroup&&window.renderCareer)window.renderCareer();
}
window.navigate=navigate;
document.querySelectorAll('[data-nav]').forEach(b=>b.onclick=()=>navigate(b.dataset.nav));
document.querySelectorAll('[data-portal]').forEach(b=>b.onclick=()=>AndroidLocal.openPortal()); document.querySelectorAll('[data-exam-portal]').forEach(b=>b.onclick=()=>AndroidLocal.openExamPortal()); document.querySelectorAll('[data-grade-portal]').forEach(b=>b.onclick=()=>AndroidLocal.openGradePortal()); document.getElementById('formatLocal').onclick=()=>AndroidLocal.formatLocal();
function schedule(){const t=term();t.schedule=S.applyCalendar(t.schedule,t.name);return t.schedule;}
function scheduleSave(){const dialog=$('eventDialog');if(dialog?.open)dialog.close();save();renderSchedule();}
function briefDate(s){const d=S.parseDate(s);return d?String(d.getMonth()+1)+'月'+d.getDate()+'日':'—';}
function eventCard(e,compact=false){
 const row=el('article','course-event'),period=el('div','event-time'),details=el('div','event-info');
 period.append(el('strong','',e.start===e.end?'第'+e.start+'节':e.start+'–'+e.end+'节'),el('small','',FudanCalendar.times(e.start,e.end)||'时刻待核实'));
 details.append(el('strong','',e.name),el('span','',e.teacher||'教师待核实'),el('span','', [e.campus,e.room].filter(Boolean).join(' · ')||'地点待核实'));
 if(!compact)details.append(el('span','',e.weekText?e.weekText+' 周':e.weeks.length?e.weeks.join(',')+' 周':'周次待核实'));
 row.append(period,details);
 if(!compact){const buttons=el('div','event-actions'),edit=el('button','','编辑'),del=el('button','','删除');edit.onclick=()=>{const d=$('eventDialog');if(d?.open)d.close();navigate('agenda');editSchedule(e);};del.onclick=()=>{if(!confirm('删除该课表事件？'))return;const sc=schedule();sc.entries=sc.entries.filter(a=>S.key(a)!==S.key(e));scheduleSave();};buttons.append(edit,del);row.append(buttons);}
 return row;
}
function examCard(e){const row=el('article','course-event exam-event'),period=el('div','event-time'),details=el('div','event-info');period.append(el('strong','',e.kind==='deadline'?'截止':'考核'),el('small','',e.start+(e.end?'–'+e.end:'' )||'时间待定'));details.append(el('strong','',e.name),el('span','',briefDate(e.date)+' · '+(e.type|| (e.kind==='deadline'?'提交截止':'考试安排'))),el('span','',[e.campus,e.room].filter(Boolean).join(' · ')||'考场未公布/未提供'));const actions=el('div','event-actions'),del=el('button','','删除');del.onclick=()=>{if(confirm('删除该考核记录？')){const sc=schedule();sc.exams=sc.exams.filter(a=>S.examKey(a)!==S.examKey(e));scheduleSave();}};actions.append(del);row.append(period,details,actions);return row;}
function daySection(parent,day,withDate=true){
 const section=el('section','day-section'),heading=el('div','day-title');
 if(day.date)section.id='day-'+day.date;
 const title=(withDate?briefDate(day.date)+' · ':'')+labelDays[day.day-1];
 heading.append(el('span','',title),el('small','',day.week!==null&&withDate?'第 '+day.week+' 教学周 · '+day.entries.length+' 门':day.entries.length+' 门'));
 section.append(heading);
 if(!day.entries.length&&!day.exams?.length)section.append(el('div','empty-line',day.examWeek?'停课考试周 · 暂无已导入考核':'暂无已导入课程'));
 else {for(const e of day.exams||[])section.append(examCard(e));for(const e of day.entries)section.append(eventCard(e));}
 parent.append(section);
}
function eventDetails(e){
 const d=$('eventDialogBody');d.replaceChildren();
 d.append(el('p','calendar-detail-date',briefDate(e.date)+' · '+(e.start||'时间待定')+(e.end?'–'+e.end:'')));
 if(e.kind==='course')d.append(eventCard(e.item));else d.append(examCard(e.item));
 const dialog=$('eventDialog');if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
}
$('closeEvent').onclick=()=>{$('eventDialog').close();};
function eventButton(e,cls='calendar-event'){const b=el('button',cls+' '+e.kind);b.type='button';b.title=e.name+' '+(e.start||'')+' '+e.location;b.append(el('strong','',e.name));b.onclick=ev=>{ev.stopPropagation();eventDetails(e);};return b;}
function dailyPanel(parent,day){
 const section=el('section','day-section calendar-day-panel'),heading=el('div','day-title');
 heading.append(el('span','',briefDate(day.date)+' · '+labelDays[day.day-1]),el('small','',day.week>0?'第 '+day.week+' 教学周':''));
 section.append(heading);
 const events=CV.events(day,calendarFilter);
 if(!events.length)section.append(el('div','empty-line',day.examWeek?'停课考试周 · 暂无已导入考核':'没有符合筛选条件的日程'));
 for(const e of events)section.append(e.kind==='course'?eventCard(e.item):examCard(e.item));
 parent.append(section);
}
function openDay(date){setStart(date);navigate('agenda',true);}
function monthCalendar(parent,days,date){
 const grid=el('div','month-overview'),selected=S.parseDate(date);
 grid.style.setProperty('--month-weeks',String(days.length/7));
 for(const name of ['日','一','二','三','四','五','六'])grid.append(el('div','month-day-label',name));
 for(const day of days){const d=S.parseDate(day.date),n=CV.lessonCount(day),exam=day.exams.filter(e=>e.kind==='exam').length,due=day.exams.length-exam;
 const cell=el('button','month-day'+(d.getMonth()!==selected.getMonth()?' outside':'')+(day.date===date?' selected':'')+(day.date===S.today()?' today':'')+(n?' with-course level-'+(n<=2?1:n<=4?2:n<=6?3:4):'')+(exam?' has-exam':''));
 cell.type='button';cell.setAttribute('aria-label',day.date+' '+n+' 节课 '+exam+' 项考试 '+due+' 项截止');cell.append(el('strong','month-date',String(d.getDate())));
 if(n)cell.append(el('span','month-lessons',n+'节'));else cell.append(el('span','month-lessons blank','—'));
 if(exam||due){const marks=el('span','month-marks');if(exam)marks.append(el('span','exam-mark','考'+exam));if(due)marks.append(el('span','deadline-mark','截'+due));cell.append(marks);}
 cell.onclick=()=>openDay(day.date);grid.append(cell);}
 parent.append(grid);
}
function courseTone(code){let h=0;for(const c of String(code))h=(h*31+c.charCodeAt(0))>>>0;return h%6;}
function weekCalendar(parent,days,date){
 const plan=CV.weekPlan(days),table=el('div','period-table'),rows=plan.rows;
 table.style.setProperty('--period-count',String(rows));
 const head=el('div','period-head');head.append(el('div','period-axis-heading','课次'));
 for(const day of days){const d=S.parseDate(day.date),button=el('button','period-day-head'+(day.date===date?' selected':'')+(day.date===S.today()?' today':''));
 const exam=day.exams.filter(e=>e.kind==='exam').length,due=day.exams.length-exam;
 button.append(el('small','','周'+labelDays[day.day-1].slice(1)),el('strong','',String(d.getDate())));
 const markers=el('span','period-day-marks');if(exam)markers.append(el('span','exam-mark','考'+exam));if(due)markers.append(el('span','deadline-mark','截'+due));button.append(markers);
 button.setAttribute('aria-label',day.date+'，'+CV.lessonCount(day)+'节课，'+exam+'项考试，'+due+'项截止；查看日程');button.onclick=()=>openDay(day.date);head.append(button);}
 table.append(head);const body=el('div','period-body');
 const axis=el('div','period-axis');for(let p=1;p<=rows;p++){const n=el('div','period-number'+([6,11,plan.regularRows+1].includes(p)?' block-start':'')+(p>plan.regularRows?' extra-period':''),p>plan.regularRows?'其他':String(p));const t=FudanCalendar.periods[p-1];if(t)n.title='第'+p+'节 '+t.join('–');axis.append(n);}body.append(axis);
 for(let i=0;i<days.length;i++){const day=days[i],col=el('div','period-day'+(day.date===date?' selected':''));
 for(let p=1;p<=rows;p++){const background=el('div','period-background'+([6,11,plan.regularRows+1].includes(p)?' block-start':''));background.style.gridRow=String(p);background.style.gridColumn='1 / -1';col.append(background);}
 for(const group of plan.columns[i]){
 const main=group.items.find(x=>x.kind==='exam')||group.items[0],e=main.entry,isExam=main.kind==='exam',conflict=group.items.length>1;
 const b=el('button','period-course '+(isExam?'period-exam':'tone-'+courseTone(e.code||e.name))+(conflict?' period-conflict':'')+(group.start===group.end?' single-period':''));
 b.style.gridRow=group.start+' / '+(group.end+1);b.style.gridColumn='1';b.setAttribute('aria-label',group.items.map(x=>x.kind==='exam'?('考试 '+x.entry.name+' '+x.entry.start+'–'+x.entry.end):x.entry.name+' 第'+x.start+'至'+x.end+'节').join('；'));
 b.title=e.name+' '+(isExam?e.start+'–'+e.end:e.room);
 if(isExam)b.append(el('span','period-exam-tag','考'+(e.start?' '+e.start:'')));
 b.append(el('strong','',e.name));
 if(conflict)b.append(el('span','period-conflict-tag','+'+(group.items.length-1)+' 项'));
 else if(group.end>group.start&&e.room)b.append(el('small','',e.room));
 b.onclick=()=>{if(conflict){openDay(day.date);return;}eventDetails({kind:main.kind,name:e.name,item:e,date:day.date,start:isExam?e.start:FudanCalendar.periods[e.start-1]?.[0]||'',end:isExam?e.end:FudanCalendar.periods[e.end-1]?.[1]||''});};col.append(b);}
 body.append(col);}
 table.append(body);parent.append(table);
}
function renderSchedule(){
 const sc=schedule(),date=sc.selectedDate,view=sc.calendarView;
 $('todayDate').textContent=briefDate(S.today())+' · '+labelDays[S.weekday(new Date())-1];$('homeTarget').textContent=state.target.toFixed(2);
 $('scheduleDate').value=date;$('agendaDate').value=date;$('firstMonday').value=sc.firstMonday;
 $('scheduleStatus').textContent=sc.entries.length+' 项课程安排 · '+sc.exams.length+' 项考核';
 const days=CV.days(sc,date,view),d=S.parseDate(date),selected=S.agenda(sc,date).days[0],anchor=!!sc.firstMonday;const unit=view==='month'?'月':view==='day'?'天':'周';document.getElementById('prevWeek').setAttribute('aria-label','上一'+unit);document.getElementById('nextWeek').setAttribute('aria-label','下一'+unit);
 $('weekRange').textContent=view==='month'?d.getFullYear()+'年 '+(d.getMonth()+1)+'月':view==='week'?briefDate(days[0].date)+' – '+briefDate(days[6].date):d.getFullYear()+'年 '+briefDate(date);
 $('weekLabel').textContent=anchor&&selected.week>0?'第 '+selected.week+' 教学周 · '+labelDays[selected.day-1]:labelDays[selected.day-1];
 document.querySelectorAll('[data-calendar-view]').forEach(b=>{b.classList.toggle('active',b.dataset.calendarView===view);b.setAttribute('aria-pressed',String(b.dataset.calendarView===view));});
 document.querySelectorAll('[data-calendar-filter]').forEach(b=>{b.classList.toggle('active',b.dataset.calendarFilter===calendarFilter);b.setAttribute('aria-pressed',String(b.dataset.calendarFilter===calendarFilter));});
 const official=FudanCalendar.find(term().name),portal=!!sc.portalStart;$('calendarSource').textContent=portal?' · 已读取教务系统学期起始日期 '+sc.portalStart:official?' · 已自动匹配官方校历 '+official.name:' · 暂未收录此学年';$('anchorDetails').open=!anchor;$('firstMonday').disabled=!!official||portal;$('saveAnchor').disabled=!!official||portal;
 const ex=$('examList');ex.replaceChildren();const upcoming=sc.exams.filter(x=>allExams||x.date>=S.today()).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));if(!upcoming.length)ex.append(el('div','empty-line','暂无已导入考核'));for(const e of upcoming)ex.append(examCard(e));$('showAllExams').textContent=allExams?'仅看未来':'显示全部';
 const grid=$('calendarGrid');grid.replaceChildren();if(view==='month')monthCalendar(grid,days,date);else weekCalendar(grid,days,date);
 const foot=$('calendarFoot');foot.replaceChildren();
 if(!anchor){const warn=el('button','cal-foot-action','教学周未设置 · 点击设置');warn.onclick=()=>navigate('agenda');foot.append(warn);}
 else if(view==='week'){const exams=days.reduce((n,x)=>n+x.exams.filter(CV.offlineExam).length,0);foot.append(el('span','',days.reduce((n,x)=>n+CV.lessonCount(x),0)+'节课'),el('span','exam-mark','线下考核 '+exams),el('span','cal-foot-tip','点击卡片查看详情'));}
 else{const legend=el('span','month-intensity');for(let i=1;i<=4;i++)legend.append(el('i','level-'+i));foot.append(el('span','','课少'),legend,el('span','','课多'),el('span','cal-foot-tip','考 / 截 = 考试 / 截止'));}
 $('dayRange').textContent=d.getFullYear()+'年 '+briefDate(date);$('dayLabel').textContent=(anchor&&selected.week>0?'第 '+selected.week+' 教学周 · ':'')+labelDays[selected.day-1];
 const metric=$('agendaMetrics');metric.replaceChildren();const items=CV.events(selected,'all');for(const [kind,label] of [['course','课程'],['exam','考试'],['deadline','截止']]){const box=el('div',kind);box.append(el('strong','',String(items.filter(e=>e.kind===kind).length)),el('span','',label));metric.append(box);}
 const agenda=$('agenda');agenda.replaceChildren();dailyPanel(agenda,selected);
 if(!anchor&&sc.entries.length)agenda.append(el('div','empty-line','课程周次尚未绑定真实日期，请设置教学周日期。考试日期仍可正常显示。'));
 const unknown=sc.entries.filter(e=>!e.weeks.length);if(unknown.length&&calendarFilter!=='assessment'){const pending=el('details','white-card config-card');pending.append(el('summary','','周次待核实（'+unknown.length+'）'));for(const e of unknown)pending.append(eventCard(e));agenda.append(pending);}
 const todayBox=$('todaySchedule');todayBox.replaceChildren();const today=S.agenda(sc,S.today()).days[0],todayItems=CV.events(today,'all');$('todayCount').textContent=todayItems.length?'· '+todayItems.length+' 项':'';
 if(!anchor&&!sc.exams.length)todayBox.append(el('div','home-empty','请先导入课表或设置教学周日期'));
 else if(!todayItems.length)todayBox.append(el('div','home-empty','今日没有已导入的日程'));
 else for(const e of todayItems.slice(0,3)){const b=el('button','home-event '+e.kind),time=el('span','home-event-time',e.start||'待定'),txt=el('span','home-event-text');txt.append(el('strong','',e.name),el('small','',e.location||(e.kind==='deadline'?'提交截止':e.kind==='exam'?'考试':'地点待核实')));b.append(time,txt,el('span','home-event-kind',e.kind==='course'?'课':e.kind==='exam'?'考':'截'));b.onclick=()=>eventDetails(e);todayBox.append(b);}
 syncReminders();
 applyPreferences();
}
$('openToday').onclick=()=>openDay(S.today());
$('openTrend').onclick=()=>{navigate('plan');$('trendFull').scrollIntoView({block:'start'});};
window.renderSchedule=renderSchedule;
function setStart(date){const d=S.parseDate(date);if(!d)return;schedule().selectedDate=S.iso(d);scheduleSave();}
$('showAllExams').onclick=()=>{allExams=!allExams;renderSchedule();};
$('scheduleDate').onchange=()=>setStart($('scheduleDate').value);
$('todayWeek').onclick=()=>setStart(S.today());
$('todayDay').onclick=()=>setStart(S.today());
$('agendaDate').onchange=()=>setStart($('agendaDate').value);
$('prevDay').onclick=()=>setStart(CV.shift(schedule().selectedDate,'day',-1));
$('nextDay').onclick=()=>setStart(CV.shift(schedule().selectedDate,'day',1));
$('prevWeek').onclick=()=>setStart(CV.shift(schedule().selectedDate,schedule().calendarView,-1));
$('nextWeek').onclick=()=>setStart(CV.shift(schedule().selectedDate,schedule().calendarView,1));
document.querySelectorAll('[data-calendar-view]').forEach(b=>b.onclick=()=>{schedule().calendarView=b.dataset.calendarView;scheduleSave();});
document.querySelectorAll('[data-calendar-filter]').forEach(b=>b.onclick=()=>{calendarFilter=b.dataset.calendarFilter;renderSchedule();});
$('saveAnchor').onclick=()=>{const d=S.parseDate($('firstMonday').value);if(!d){alert('请选择第 1 教学周的周一');return;}if(S.weekday(d)!==1){alert('请选择星期一，避免周次偏移。');return;}schedule().firstMonday=S.iso(d);scheduleSave();};
function resetScheduleEditor(){scheduleEditing=null;for(const id of ['scName','scTeacher','scCampus','scRoom','scWeeks'])$(id).value='';$('scDay').value='1';$('scStart').value='1';$('scEnd').value='2';$('scAdd').textContent='添加事件';$('scCancel').hidden=true;$('scMessage').textContent='';}
function editSchedule(e){scheduleEditing={term:term().id,key:S.key(e)};const form=$('scName').closest('details');if(form)form.open=true;
 $('scName').value=e.name;$('scTeacher').value=e.teacher;$('scCampus').value=e.campus;$('scRoom').value=e.room;$('scDay').value=e.day;$('scStart').value=e.start;$('scEnd').value=e.end;$('scWeeks').value=e.weekText||e.weeks.join(',');$('scAdd').textContent='保存编辑';$('scCancel').hidden=false;$('scName').focus();}
$('scCancel').onclick=resetScheduleEditor;
$('scAdd').onclick=()=>{const text=$('scWeeks').value.trim(),w=S.weeks(text);if(text&&!w.length){$('scMessage').textContent='周次格式无效，例如 1-16、1,3,5、3-15(单)';return;}
 const sc=schedule(),old=scheduleEditing?.term===term().id?sc.entries.find(e=>S.key(e)===scheduleEditing.key):null;
 const e=S.cleanEntry({name:$('scName').value,code:old?.code||'',teacher:$('scTeacher').value,campus:$('scCampus').value,room:$('scRoom').value,day:Number($('scDay').value),start:$('scStart').valueAsNumber,end:$('scEnd').valueAsNumber,weekText:text,weeks:w});
 if(!e){$('scMessage').textContent='请填写课程名称及有效节次';return;}if(old)sc.entries=sc.entries.filter(x=>S.key(x)!==S.key(old));const key=S.key(e);if(!sc.entries.some(x=>S.key(x)===key))sc.entries.push(e);resetScheduleEditor();scheduleSave();};
$('clearSchedule').onclick=()=>{if(confirm('清空当前学期所有课表事件？（成绩不受影响）')){schedule().entries=[];scheduleSave();}};
renderSchedule();
function syncReminders(){
 const R=window.FudanReminder;if(!R||!$('remEnabled'))return;
 state.reminders=R.normalizeConfig(state.reminders);
 const cfg=state.reminders,leadText=R.formatLead(cfg.leadMinutes);
 $('remEnabled').checked=cfg.enabled;$('remCourse').checked=cfg.course;$('remExam').checked=cfg.exam;
 if($('remLead')){$('remLead').value=String(cfg.leadMinutes);$('remLead').disabled=!cfg.enabled;}
 if($('remHint'))$('remHint').textContent='提前 '+leadText+' · 本机触发';
 $('remCourse').disabled=!cfg.enabled;$('remExam').disabled=!cfg.enabled;
 const upcoming=R.buildUpcoming(state);
 let scheduled=upcoming.length,perm={permission:true,exactAlarm:true,sdk:0};
 try{
  if(window.AndroidLocal?.getReminderStatus)perm=JSON.parse(AndroidLocal.getReminderStatus());
  if(window.AndroidLocal?.syncReminders)scheduled=AndroidLocal.syncReminders(cfg.enabled&&perm.permission,JSON.stringify(upcoming));
 }catch{}
 $('remPermission').hidden=perm.permission;
 $('remExact').hidden=!(cfg.enabled&&perm.permission&&perm.sdk>=31&&!perm.exactAlarm);
 if(!cfg.enabled)$('remStatus').textContent='未开启。开启后将在上课与考试前 '+leadText+' 离线提醒。';
 else if(!perm.permission)$('remStatus').textContent='已开启开关，但尚未授予系统通知权限，请先授权。';
 else if(!scheduled)$('remStatus').textContent='已开启（提前 '+leadText+'）· 未来 14 天暂无待提醒的已导入课程或考试。';
 else $('remStatus').textContent='已开启（提前 '+leadText+'）· 已排程未来 14 天内 '+scheduled+' 条提醒'+(perm.sdk>=31&&!perm.exactAlarm?'（当前为节能近似提醒，可点击下方允许精准闹钟）':'（精准到分钟）');
}
window.onReminderStatusChanged=syncReminders;
if($('remEnabled')){
 $('remEnabled').onchange=()=>{
  state.reminders=FudanReminder.normalizeConfig({...state.reminders,enabled:$('remEnabled').checked});
  save();syncReminders();
  if(state.reminders.enabled&&window.AndroidLocal?.getReminderStatus){
   try{if(!JSON.parse(AndroidLocal.getReminderStatus()).permission)AndroidLocal.requestReminderPermission();}catch{}
  }
 };
 if($('remLead'))$('remLead').onchange=()=>{state.reminders=FudanReminder.normalizeConfig({...state.reminders,leadMinutes:Number($('remLead').value)});save();syncReminders();};
 $('remCourse').onchange=()=>{state.reminders=FudanReminder.normalizeConfig({...state.reminders,course:$('remCourse').checked});save();syncReminders();};
 $('remExam').onchange=()=>{state.reminders=FudanReminder.normalizeConfig({...state.reminders,exam:$('remExam').checked});save();syncReminders();};
 $('remPermission').onclick=()=>window.AndroidLocal?.requestReminderPermission?.();
 $('remExact').onclick=()=>window.AndroidLocal?.openExactAlarmSettings?.();
 $('remTest').onclick=()=>{
  if(!window.AndroidLocal?.sendTestNotification){alert('测试通知仅在 Android 客户端可用');return;}
  const leadText=FudanReminder.formatLead(state.reminders?.leadMinutes);
  if(!AndroidLocal.sendTestNotification(leadText)){AndroidLocal.requestReminderPermission?.();alert('尚未获得通知权限，请先在弹窗或系统设置中开启通知。');}
 };
}
function renderElearningStatus(){
 if(!$('elBadge'))return;
 let info={configured:false,auto:false,intervalHours:2,lastSync:0,lastMsg:''};
 try{if(window.AndroidLocal?.getElearningStatus)info=JSON.parse(AndroidLocal.getElearningStatus());}catch{}
 $('elBadge').textContent=info.configured?(info.auto?'已连接 · 自动同步':'已连接 · 手动'):'未配置';
 $('elClear').hidden=!info.configured;
 $('elAuto').checked=info.auto;$('elAuto').disabled=!info.configured;
 $('elInterval').value=String(info.intervalHours??2);$('elInterval').disabled=!info.configured||!info.auto;
 $('elSyncNow').disabled=!info.configured;
 if(info.configured){
  const t=info.lastSync?new Date(info.lastSync).toLocaleString('zh-CN'):'尚未同步';
  $('elStatus').textContent=(info.lastMsg||'已保存访问许可证')+'（最近同步：'+t+'）';
 }else{
  $('elStatus').textContent='在 eLearning「帐户 → 设置 → 允许添加的外部服务 → 新建访问许可证」生成令牌后粘贴至此，即可自动同步全学期作业截止时间（含可访问截止）并接入提醒。';
 }
}
window.onElearningSynced=function(raw){
 try{
  const res=typeof raw==='string'?JSON.parse(raw):raw;
  if(window.AndroidLocal?.readState){
   const fresh=JSON.parse(AndroidLocal.readState()||'null');
   if(fresh){state=FudanGpa.migrate(fresh);build();}
  }
  renderElearningStatus();
  if(res&&!res.ok&&res.error)alert(res.error);
  else if(res&&res.msg&&$('elStatus'))$('elStatus').textContent=res.msg+'（刚刚）';
 }catch{}
};
if($('elSave')){
 $('elSave').onclick=()=>{
  const tok=$('elToken').value.trim();
  if(!tok){alert('请先粘贴 eLearning 访问许可证');return;}
  if(!window.AndroidLocal?.saveElearningToken){alert('eLearning 同步仅在 Android 客户端可用');return;}
  $('elToken').value='';$('elStatus').textContent='正在验证并同步作业…';
  AndroidLocal.saveElearningToken(tok);
  renderElearningStatus();
 };
 $('elAuto').onchange=()=>{window.AndroidLocal?.setElearningAuto?.($('elAuto').checked,Number($('elInterval').value));renderElearningStatus();};
 $('elInterval').onchange=()=>{window.AndroidLocal?.setElearningAuto?.($('elAuto').checked,Number($('elInterval').value));renderElearningStatus();};
 $('elOpenSettings').onclick=()=>window.AndroidLocal?.openElearningSettings?.();
 $('elSyncNow').onclick=()=>{if(!window.AndroidLocal?.syncElearningNow)return;$('elStatus').textContent='正在同步 eLearning 作业…';AndroidLocal.syncElearningNow();};
 $('elClear').onclick=()=>{if(!confirm('清除本机保存的 eLearning 访问许可证并停止自动同步？'))return;window.AndroidLocal?.clearElearningToken?.();renderElearningStatus();};
 renderElearningStatus();
}
if($('syncHomeworkAgenda')){
 $('syncHomeworkAgenda').onclick=()=>{
  let info={configured:false};
  try{if(window.AndroidLocal?.getElearningStatus)info=JSON.parse(AndroidLocal.getElearningStatus());}catch{}
  if(!info.configured){navigate('profile');$('elearningCard')?.scrollIntoView({behavior:'smooth',block:'start'});alert('请先配置 eLearning 访问许可证即可一键同步作业');return;}
  AndroidLocal.syncElearningNow();
 };
}
function applyPreferences(){
 const I=window.FudanI18n;if(!I)return;
 state.theme=I.normalizeTheme(state.theme);
 state.lang=I.normalizeLang(state.lang);
 const resolved=I.resolveTheme(state.theme);
 document.documentElement.dataset.theme=resolved;
 for(const b of document.querySelectorAll('[data-theme-opt]')){
  const active=b.dataset.themeOpt===state.theme;
  b.classList.toggle('active',active);b.setAttribute('aria-checked',String(active));
 }
 if($('themeHint')){
  const labels={
   'zh-CN':{light:'白天模式',dark:'黑夜模式',auto:'随时间切换（当前：'+(resolved==='dark'?'黑夜':'白天')+'）'},
   'zh-TW':{light:'白天模式',dark:'黑夜模式',auto:'隨時間切換（目前：'+(resolved==='dark'?'黑夜':'白天')+'）'},
   'en':{light:'Day',dark:'Night',auto:'Auto by time ('+(resolved==='dark'?'Night':'Day')+')'}
  };
  $('themeHint').textContent=(labels[state.lang]||labels['zh-CN'])[state.theme];
 }
 if($('langSelect'))$('langSelect').value=state.lang;
 I.applyDom(state.lang);
 $('pageSubtitle').textContent=I.subtitleFor(currentNav,state.lang);
}
for(const b of document.querySelectorAll('[data-theme-opt]')){
 b.onclick=()=>{state.theme=b.dataset.themeOpt;applyPreferences();save();};
}
if($('langSelect')){
 $('langSelect').onchange=()=>{state.lang=$('langSelect').value;applyPreferences();save();};
}
applyPreferences();
(function initSplash(){
 const elSplash=$('splashScreen');if(!elSplash)return;
 const played=sessionStorage.getItem('fudanSplashPlayed');
 if(played){elSplash.classList.add('gone');return;}
 sessionStorage.setItem('fudanSplashPlayed','1');
 let closed=false;
 const close=()=>{
  if(closed)return;closed=true;
  elSplash.classList.add('done');
  setTimeout(()=>elSplash.classList.add('gone'),440);
 };
 elSplash.onclick=close;
})();
syncCalendarViewport();
