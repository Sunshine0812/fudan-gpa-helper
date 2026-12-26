(() => {
 const path=location.pathname+' '+location.hash;
 if(location.hostname!=='fdjwgl.fudan.edu.cn'||location.protocol!=='https:'||!/(?:^|[#/])student(?:\/|$)/.test(path))return {kind:'none',courses:[],schedule:[],exams:[],warnings:['请打开复旦教务系统学生端页面。']};
 const tables=Array.from(document.querySelectorAll('table')).map(table=>Array.from(table.rows).map(row=>Array.from(row.cells).map(cell=>({text:cell.innerText||cell.textContent||'',rawText:cell.textContent||'',rowSpan:cell.rowSpan||1,colSpan:cell.colSpan||1}))));
 const roleTables=Array.from(document.querySelectorAll('[role=table],[role=grid]')).filter(t=>t.tagName!=='TABLE').map(table=>Array.from(table.querySelectorAll('[role=row]')).map(row=>Array.from(row.querySelectorAll('[role=columnheader],[role=rowheader],[role=cell],[role=gridcell]')).map(cell=>({text:cell.innerText||cell.textContent||'',rawText:cell.textContent||'',rowSpan:Number(cell.getAttribute('aria-rowspan'))||1,colSpan:Number(cell.getAttribute('aria-colspan'))||1}))));
 tables.push(...roleTables);
 if(/\/program-completion-preview(?:\/|$)/i.test(path)){
  const r=globalThis.FudanProgram.parseProgram(tables,String(document.body?.innerText||'')),program=r.program;
  const collapsedNodes=Array.from(document.querySelectorAll('[aria-expanded=false],.el-table__expand-icon:not(.el-table__expand-icon--expanded)')).filter(n=>n.closest?.('table,[role=table],[role=grid],.el-table'));
  const collapsedCount=collapsedNodes.length;
  if(program)program.partial=program.partial||collapsedCount>0;
  const warnings=[...r.warnings];
  if(collapsedCount>0)warnings.push('检测到 '+collapsedCount+' 处可能折叠的课程组，建议全部展开后重新读取。');
  warnings.push('仅导入当前网页已展开且可见的课程明细；建议展开所有模块后再读取。');
  const st=r.stats||{};
  return {kind:'program',program,courses:[],schedule:[],exams:[],warnings,diagnostics:{path:location.pathname.replace(/\/\d+(?=\/|$)/g,'/:id'),tableCount:tables.length,roleTableCount:roleTables.length,tableWidths:tables.map(t=>t[0]?.length||0).slice(0,15),rows:tables.map(t=>t.length).slice(0,15),headerFound:r.headerFound,matchedColumns:st.matchedColumns||null,mergedRowCount:st.mergedRowCount||0,candidateCourseRows:st.candidateCourseRows||0,candidateGroupRows:st.candidateGroupRows||0,splitBodyUsed:!!st.splitBodyUsed,programCourseCount:program?.courses.length||0,programGroupCount:program?.groups.length||0,emptyLeafGroups:st.emptyLeafGroups||0,collapsedCount,officialCreditsDetected:program?.meta.total!=null,partial:!!program?.partial}};
 }
 const grids=tables.map(rows=>rows.map(row=>row.map(c=>c.text)));
 const timetable=/course-table|timetable|课表/i.test(path);
 const courseResult=globalThis.FudanParser.parseTables(grids),gradeResult=globalThis.FudanGradeParser.parseGrades(grids);
 const examPage=/\/exam-arrange(?:\/|$)/i.test(path); const exams=examPage?globalThis.FudanExamParser.parseDetailPage(grids,document.body?.innerText||""):globalThis.FudanExamParser.parseExams(grids);if(examPage&&!exams.exams.length){const fallback=globalThis.FudanExamParser.parseExams(grids);exams.exams=fallback.exams;exams.warnings=fallback.warnings;}
 let sch=timetable||courseResult.courses.length?globalThis.FudanScheduleParser.parseSchedule(tables,courseResult.courses):{entries:[],warnings:[]};
 if((timetable||courseResult.courses.length)&&!sch.entries.length){try{const cards=globalThis.FudanGeometry.parseGeometry(document,courseResult.courses);if(cards.length)sch={entries:cards,warnings:['桌面表格未识别，已改用可见课表卡片位置解析，请核对节次和总数量。']};}catch{}}
 const gradePage=/\/grade\/sheet(?:\/|$)/i.test(path);
 const kind=examPage?"exams":gradePage&&gradeResult.courses.length?'grades':timetable||courseResult.courses.length||sch.entries.length?'courses':gradeResult.courses.length?'grades':'exams';
 const selected=Array.from(document.querySelectorAll('select')).map(e=>e.selectedOptions?.[0]?.textContent||'').map(t=>globalThis.FudanCalendar?.find(t)).filter(Boolean);
 const bodyText=(timetable||examPage)?String(document.body?.innerText||''):'';
 // Fudan's custom dropdowns are not necessarily native SELECTs.
 const termLabels=[...new Set(Array.from(bodyText.matchAll(/20\d{2}\s*[-—–－/]\s*20\d{2}\s*学年\s*(?:第\s*)?[12一二]\s*学期/g),m=>globalThis.FudanGpa.canonicalTerm(m[0])))];
 const term=selected.length===1?selected[0].name:termLabels.length===1?termLabels[0]:'';
 const dateLabel=bodyText.match(/学期起始日期\s*[:：]?\s*(20\d{2})[-/.年](\d{1,2})[-/.月](\d{1,2})/);
 const termStart=dateLabel?[dateLabel[1],dateLabel[2].padStart(2,'0'),dateLabel[3].padStart(2,'0')].join('-'):'';
 const allWeeks=/全部周次/.test(bodyText);
 if(timetable&&!allWeeks)sch.warnings.push('未确认当前是“全部周次”，建议在课表左上角选择“全部周次”后重新读取整个学期，避免遗漏。');
 const result=kind==='courses'?courseResult:kind==='grades'?gradeResult:{courses:[],warnings:[]};
 const diagnostics={path:location.pathname.replace(/\/\d+(?=\/|$)/g,"/:id"),examDetailPage:examPage,tableCount:tables.length,roleTableCount:roleTables.length,rows:tables.map(t=>t.length).slice(0,15),courseCount:result.courses.length,scheduleCount:sch.entries.length,examCount:exams.exams.length,geometry:globalThis.FudanGeometry.lastDiagnostic||null,allWeeksLabel:allWeeks,termStartDetected:!!termStart,termDetected:!!term,tableWidths:tables.map(t=>t[0]?.length||0).slice(0,15)};
 if(!result.courses.length&&!sch.entries.length&&!exams.exams.length)result.warnings.push('未识别任何条目。请尝试桌面模式或打开课表下方明细，再读取。');
 return {...result,kind,schedule:sch.entries,exams:exams.exams,term,termStart,warnings:[...result.warnings,...sch.warnings,...exams.warnings],diagnostics,tableCount:tables.length};
})();
