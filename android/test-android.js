const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync('assets/'+f,'utf8');
const cell=(text,rowSpan=1,colSpan=1)=>({innerText:text,rowSpan,colSpan});
const header=['课程序号','课程名称','学分','是否含A+成绩','是否允许P/NP','成绩记录方式','考试时间/论文提交截止时间','考试方式','考试地点'];
const list=[header,['DEMO10001.01','示例甲',3,'是','否','等级制','2027-01-05 08:30:00-2027-01-05 10:30:00','闭卷','示例考场'],['DEMO10002.01','示例乙',2,'否','是','等级制','~2026-12-31 18:00:00','论文',''],['DEMO10003.01','示例丙',1,'否','否','两级制','','','']].map(row=>({cells:row.map(x=>cell(x))}));
const grid=[
 {cells:['节次','周一','周二','周三','周四','周五','周六','周日'].map(x=>cell(x))},
 {cells:[cell('1'),cell('示例甲\n(DEMO10001.01)\n示例教师(1~16，邯郸校区 A101)',2),cell(''),cell(''),cell(''),cell(''),cell(''),cell('')]},
 {cells:[cell('2'),cell(''),cell(''),cell(''),cell(''),cell(''),cell('')]},
 {cells:[cell('3'),cell(''),cell('示例乙\n(DEMO10002.01)\n教师甲(3-15(单)，江湾校区 B101)\n教师乙(2-16(双)，枫林校区 C101)'),cell(''),cell(''),cell(''),cell(''),cell('')]}
];
const ctx=vm.createContext({location:{hostname:'fdjwgl.fudan.edu.cn',protocol:'https:',pathname:'/student/for-std/course-table',hash:''},document:{querySelectorAll:q=>q==='table'?[{rows:list},{rows:grid}]:q==='select'?[{selectedOptions:[{textContent:'2026-2027 学年 第一学期'}]}]:[]}});
const files=['calendar-data.js','schedule-core.js','gpa-core.js','parser-core.js','grade-parser.js','schedule-parser.js','exam-parser.js','geometry-parser.js'];
const capture='(function(){'+files.map(read).join('\n')+'\nreturn JSON.stringify('+read('capture.js').trim().replace(/;\s*$/,'')+');})()';
const captured=JSON.parse(vm.runInContext(capture,ctx));
assert.equal(captured.courses.length,3);assert.equal(captured.schedule.length,3);assert.equal(captured.schedule[0].end,2);assert.equal(captured.exams.length,2);assert.equal(captured.exams[0].start,'08:30');assert.equal(captured.exams[0].end,'10:30');assert.equal(captured.exams[0].room,'示例考场');assert.equal(captured.exams[1].kind,'deadline');assert.equal(captured.term,'2026-2027 学年 第一学期');
let json='',alerts=[],navigated='';const app=vm.createContext({AndroidLocal:{readState:()=>json,saveState:s=>{json=s},exportJson:()=>{}},document:{addEventListener(){}},prompt:(_,name)=>name,alert:m=>alerts.push(m),navigate:n=>{navigated=n}});
vm.runInContext('window=globalThis',app);for(const f of ['calendar-data.js','schedule-core.js','gpa-core.js','android-adapter.js'])vm.runInContext(read(f),app);
(async()=>{
 await app.mobileImport(JSON.stringify(captured));let stored=JSON.parse(json),term=stored.terms.find(t=>t.name===captured.term);assert(term);assert.equal(term.schedule.firstMonday,'2026-09-07');assert.equal(term.schedule.entries.length,3);assert.equal(term.schedule.exams.length,2);assert.equal(navigated,'schedule');
 const s=term.schedule;const view=app.FudanSchedule.agenda(s,'2026-09-13');assert.equal(view.days[0].week,2);assert.equal(view.days[1].week,2);assert.equal(view.days[2].entries[0].teacher,'教师乙');
 const exams=app.FudanSchedule.agenda(s,'2026-12-30');assert.equal(exams.days[1].exams[0].kind,'deadline');assert.equal(exams.days[6].exams[0].name,'示例甲');assert.equal(exams.days[6].examWeek,true);
 assert.equal(app.FudanCalendar.times(3,4),'09:55–11:35');
 assert.equal(app.FudanCalendar.find('2026-2027学年第二学期').firstMonday,'2027-02-22');
 await app.mobileImport(JSON.stringify(captured));stored=JSON.parse(json);term=stored.terms.find(t=>t.name===captured.term);assert.equal(term.schedule.exams.length,2);assert.equal(term.schedule.entries.length,3);
 const unknown=ctx.FudanParser.parseTables([[['课程名称','学分','成绩记录方式'],['示例无权限字段',2,'等级制']]]);assert.equal(unknown.courses.length,1);assert.equal(unknown.courses[0].pn,false);assert.equal(unknown.courses[0].methodKnown,false);
 const split=ctx.FudanExamParser.parseExams([[header],...[[list[1].cells.map(c=>c.innerText)]]]);assert.equal(split.exams.length,1);
 console.log('PASS: automatic official calendar, Sunday week boundary, clock times, exams and deadlines, split table, incomplete P/NP fields, schedule merging');
})().catch(e=>{console.error(e);process.exitCode=1});
