const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});
for(const f of ['calendar-data.js','schedule-core.js','reminder-core.js','program-core.js','gpa-core.js'])vm.runInContext(fs.readFileSync('assets/'+f,'utf8'),ctx);
const R=ctx.FudanReminder,G=ctx.FudanGpa;
// Legacy state without reminders field migrates safely with reminders disabled by default
const legacy=G.migrate({version:2,active:'t1',terms:[{id:'t1',name:'2026-2027 学年 第一学期',courses:[]}],target:3.9,remaining:0});
assert.equal(legacy.reminders.enabled,false);assert.equal(legacy.reminders.course,true);assert.equal(legacy.reminders.exam,true);assert.equal(legacy.reminders.leadMinutes,30);
// Build upcoming reminders for a Monday in Week 1 of 2026-2027 Term 1 (firstMonday = 2026-09-07)
const state=G.migrate({
 version:2,active:'t1',
 reminders:{enabled:true,course:true,exam:true,leadMinutes:30},
 terms:[{
  id:'t1',name:'2026-2027 学年 第一学期',courses:[],
  schedule:{
   entries:[
    {name:'高等数学A',code:'MATH1001',teacher:'王老师',campus:'邯郸',room:'H3108',day:1,start:1,end:2,weeks:[1,2],weekText:'1-2'},
    {name:'大学物理',code:'PHYS1001',teacher:'李老师',campus:'邯郸',room:'H4201',day:1,start:3,end:4,weeks:[1],weekText:'1'}
   ],
   exams:[
    {name:'线性代数期中',date:'2026-09-08',start:'13:30',end:'15:30',campus:'邯郸',room:'H2101',kind:'exam',type:'笔试'},
    {name:'形势与政策论文',date:'2026-09-09',start:'23:59',end:'',campus:'',room:'',kind:'deadline',type:'论文提交'},
    {name:'普通物理B · 示例作业',code:'PHYS10002.01',date:'2026-09-10',start:'23:59',end:'',campus:'',room:'已提交',kind:'deadline',type:'作业已交(可访问截止)',source:'elearning',assignmentId:'99001:88001',submitted:true}
   ]
  }
 }]
});
// Set now = 2026-09-07 07:45 local time -> 08:00 class triggerAt (07:30) is in the past so skipped; 09:55 class triggerAt (09:25) is included!
const nowMs=new Date(2026,8,7,7,45,0,0).getTime();
const items=R.buildUpcoming(state,nowMs,10);
assert.equal(items.length,4); // 9/7 09:55 PHYS, 9/8 13:30 exam, 9/9 23:59 deadline, 9/14 08:00 MATH (week 2)
assert.equal(items[0].kind,'course');assert(items[0].title.includes('30 分钟后上课：大学物理'));
assert.equal(items[0].eventAt-items[0].triggerAt,30*60000);
assert.equal(items[0].triggerAt,new Date(2026,8,7,9,25,0,0).getTime());
assert.equal(items[1].kind,'exam');assert(items[1].title.includes('30 分钟后考试：线性代数期中'));
assert.equal(items[1].triggerAt,new Date(2026,8,8,13,0,0,0).getTime());
assert.equal(items[2].kind,'deadline');assert(items[2].title.includes('30 分钟后截止：形势与政策论文'));
assert.equal(items[3].kind,'course');assert(items[3].title.includes('高等数学A'));
// Verify all 8 configurable lead-time presets (1min, 5min, 10min, 15min, 20min, 30min, 1h, 2h) and invalid fallback
assert.deepEqual(Array.from(R.LEAD_OPTIONS),[1,5,10,15,20,30,60,120]);
assert.equal(R.formatLead(1),'1 分钟');assert.equal(R.formatLead(60),'1 小时');assert.equal(R.formatLead(120),'2 小时');
assert.equal(R.normalizeConfig({enabled:true,leadMinutes:999}).leadMinutes,30);
state.reminders.leadMinutes=1;
const oneMin=R.buildUpcoming(state,nowMs,10);
assert.equal(oneMin.length,5); // now 08:00 MATH triggers at 07:59 (> 07:45), so it IS included!
assert.equal(oneMin[0].title,'1 分钟后上课：高等数学A');
assert.equal(oneMin[0].triggerAt,new Date(2026,8,7,7,59,0,0).getTime());
state.reminders.leadMinutes=120;
const twoHour=R.buildUpcoming(state,nowMs,10);
assert.equal(twoHour[0].title,'2 小时后上课：大学物理');
assert.equal(twoHour[0].triggerAt,new Date(2026,8,7,7,55,0,0).getTime());
state.reminders.leadMinutes=30;
// Toggle off courses -> only exam & deadline remain
state.reminders.course=false;
const examOnly=R.buildUpcoming(state,nowMs,10);
assert.equal(examOnly.length,2);assert(examOnly.every(x=>x.kind!=='course'));
// Disabled -> empty
state.reminders.enabled=false;
assert.equal(R.buildUpcoming(state,nowMs,10).length,0);
console.log('PASS: configurable lead-time reminders (1m-2h), past-trigger skip, multi-week schedule, toggles and legacy migration');
