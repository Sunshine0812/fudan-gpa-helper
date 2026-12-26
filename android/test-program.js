const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const cell=(text,colSpan=1,rowSpan=1)=>({text,colSpan,rowSpan}),row=(...x)=>x.map(z=>typeof z==='object'?z:cell(z));
const group=(name,req,done,status)=>[cell(name,4),cell(req),cell(done),cell(''),cell(status),cell(''),cell('')];
const meta=[row('学号','99999999999','姓名','匿名测试','年级','2026','管理院系','示例学院'),row('专业方向','示例专业','学历层次','本科','学生类别','普通本科生'),row('2+X+Y应修/已修学分','169/0','2+X+Y是否通过','未通过'),row('本科生心理健康实践学时','8'),row('审核标准来源','匿名测试99999999999个人培养方案'),row('审核标准','2026 示例本科培养方案')];
const header=row('序号','代码','名称','是否必修','学分','完成学分','成绩','是否通过','在读状态','备注');
const table=[header,group('2+X+Y方案整体修读情况','169','0','否'),group('2修读情况','127','0','否'),group('▼一 通识教育课程（所有子项均应满足要求）','39','0','缺39分 缺7门'),group('▼（一）通识教育核心课程','23','0','缺23分 缺7门'),row('1','DEMO10001','示例在读课','是','3','3','--','否','在读',''),row('2','DEMO10002','示例待修课','是','2','0','--','否','',''),row('3','DEMO10003','示例已通过课','是','1','1','A','是','',''),row('4','DEMO10004','示例未通过课','是','2','0','F','否','',''),row('5','DEMO10005','示例待修选修','否','2','0','--','否','',''),row('6','DEMO10006','示例待核实课','是','2','2','--','否','',''),group('▼2 示例选修模块（任选其一）','6','2','缺4分 缺1门'),row('1','DEMO10002','示例待修课','否','2','0','--','否','','')];
const ctx=vm.createContext({});for(const f of ['calendar-data.js','schedule-core.js','program-core.js','gpa-core.js'])vm.runInContext(fs.readFileSync('assets/'+f,'utf8'),ctx);
const P=ctx.FudanProgram,r=P.parseProgram([meta,table]),p=r.program;
assert.equal(p.meta.total,169);assert.equal(p.meta.completed,0);assert.equal(p.meta.healthHours,8);assert.equal(p.meta.cohort,'2026');assert.equal(p.meta.major,'示例专业');assert.equal(p.courses.length,6);assert.equal(p.groups.length,5);assert.equal(p.groups[2].missingCredits,39);assert.equal(p.groups[2].missingCourses,7);assert.equal(p.groups[2].rule,'all');assert.equal(p.groups[4].rule,'any');assert.equal(p.groups[3].parent,p.groups[2].name);assert.equal(p.groups[3].courseCount,6);assert.equal(p.courses[0].status,'reading');assert.equal(p.courses[1].required,true);assert.equal(p.courses[1].groups.length,2);assert.equal(p.courses[2].status,'passed');assert.equal(p.courses[3].status,'failed');assert.equal(p.courses[4].status,'optional');assert.equal(p.courses[5].status,'unknown');assert(!JSON.stringify(p).includes('99999999999'));assert(!JSON.stringify(p).includes('匿名测试'));
const sm=P.summary(p);assert.equal(sm.readingCredits,3);assert.equal(sm.requiredCredits,2);assert.equal(sm.failedRequired,1);assert.equal(sm.passed,1);assert.equal(sm.unknown,1);
// Element-UI split header with trailing gutter th and sort arrows, plus rowSpan + official recommended term & prereq + non-table metaText
const gutterHeader=row('序号','代码⇅','名称','是否必修','学分▲▼','完成学分','成绩','是否通过','在读状态','建议修读学期','先修课程','');
const rowSpanBody=[
 [cell('模块A（任选2个模块）',4),cell('4'),cell('0'),cell(''),cell('缺4分'),cell(''),cell(''),cell(''),cell('')],
 [cell('1',1,2),cell('MATH10001'),cell('高等数学A(上)'),cell('是'),cell('5'),cell('0'),cell('--'),cell('否'),cell(''),cell('第一学年秋季'),cell('')],
 [cell('MATH10002'),cell('高等数学A(下)'),cell('是'),cell('5'),cell('0'),cell('--'),cell('否'),cell(''),cell('第一学年春季'),cell('高等数学A(上)')]
];
const metaText='学号：88888888888\n姓名：测试同学\n年级：2025\n专业方向：数学类\n2+X+Y应修/已修学分：150/42.5\n2+X+Y是否通过：未通过\n本科生心理健康实践学时：6\n审核标准：2025 数学本科培养方案';
const split=P.parseProgram([[gutterHeader],rowSpanBody],metaText);
assert.equal(split.stats.splitBodyUsed,true);assert.equal(split.stats.mergedRowCount,2);assert.equal(split.program.courses.length,2);
assert.equal(split.program.meta.cohort,'2025');assert.equal(split.program.meta.total,150);assert.equal(split.program.meta.completed,42.5);
assert.equal(split.program.courses[1].code,'MATH10002');assert.equal(split.program.courses[1].recommended,'第一学年春季');assert.equal(split.program.courses[1].prereq,'高等数学A(上)');
assert.equal(split.program.groups[0].rule,'choose');assert(!JSON.stringify(split.program).includes('88888888888'));assert(!JSON.stringify(split.program).includes('测试同学'));
const officialAdv=P.adviceDetail(split.program.courses[1],split.program,'2026-12-26');
assert.equal(officialAdv.source,'official');assert(officialAdv.text.includes('第一学年春季'));assert(officialAdv.text.includes('高等数学A(上)'));
const heurAdv=P.adviceDetail({...p.courses[1],name:'普通物理B'},p,'2026-12-26');
assert.equal(heurAdv.source,'heuristic');assert(heurAdv.text.includes('2027 春季'));
// Backward compatibility with v0.5.0 program JSON (without prereq/parent/rule/courseCount)
const legacyV050={version:2,active:'t1',terms:[{id:'t1',name:'2026-2027 学年 第一学期',courses:[]}],target:3.9,remaining:0,program:{meta:{cohort:'2026',major:'旧版专业',total:160,completed:20,audit:'未通过',healthHours:4},groups:[{name:'模块1',credits:20,completed:10,status:'缺10分',missingCredits:10,missingCourses:null,level:1,root:false}],courses:[{code:'OLD1001',name:'旧版课程',required:true,credits:2,completed:0,grade:'--',status:'required',groups:['模块1'],recommended:'',note:''}],importedAt:'2026-12-26T00:00:00.000Z',partial:false}};
const migratedLegacy=ctx.FudanGpa.migrate(legacyV050);assert.equal(migratedLegacy.program.courses[0].prereq,'');assert.equal(migratedLegacy.program.groups[0].rule,'');
const base=ctx.FudanGpa.newState();base.program=p;assert.equal(ctx.FudanGpa.migrate(base).program.courses.length,6);assert.equal(ctx.FudanGpa.migrate(base).terms.length,1);
const captureCtx=vm.createContext({location:{hostname:'fdjwgl.fudan.edu.cn',protocol:'https:',pathname:'/student/for-std/program-completion-preview/new-info/12345',hash:''},document:{body:{innerText:''},querySelectorAll:q=>q==='table'?[meta,table].map(rows=>({rows:rows.map(r=>({cells:r.map(c=>({innerText:c.text,textContent:c.text,colSpan:c.colSpan,rowSpan:c.rowSpan||1}))}))})):q.includes('aria-expanded')?[{closest:()=>true}]:[]}});
for(const f of ['program-core.js','calendar-data.js','schedule-core.js','gpa-core.js'])vm.runInContext(fs.readFileSync('assets/'+f,'utf8'),captureCtx);
const cap=vm.runInContext(fs.readFileSync('assets/capture.js','utf8'),captureCtx);assert.equal(cap.kind,'program');assert.equal(cap.program.courses.length,6);assert.equal(cap.courses.length,0);assert.equal(cap.program.partial,true);assert.equal(cap.diagnostics.collapsedCount,1);assert.equal(cap.diagnostics.candidateCourseRows,7);assert.equal(cap.diagnostics.candidateGroupRows,5);assert.equal(cap.diagnostics.path,'/student/for-std/program-completion-preview/new-info/:id');assert(!JSON.stringify(cap).includes('99999999999'));
let json=JSON.stringify(base),route='',alerts=[];const app=vm.createContext({AndroidLocal:{readState:()=>json,saveState:x=>json=x},document:{addEventListener(){}},alert:x=>alerts.push(x),confirm:()=>true,navigate:x=>route=x});
vm.runInContext('window=globalThis',app);for(const f of ['calendar-data.js','schedule-core.js','program-core.js','gpa-core.js','android-adapter.js'])vm.runInContext(fs.readFileSync('assets/'+f,'utf8'),app);
(async()=>{await app.mobileImport(JSON.stringify(cap));const state=JSON.parse(json);assert.equal(state.program.courses.length,6);assert.equal(state.terms.length,1);assert.equal(route,'career');console.log('PASS: program merged-cell/rowSpan groups, Element-UI gutter split header, non-table meta, official vs heuristic advice, legacy v0.5.0 migration, anonymized diagnostics and independent import');})().catch(e=>{console.error(e);process.exitCode=1});
