(function(root){
'use strict';
const compact=s=>String(s??'').replace(/\s+/g,'').replace(/[：:]/g,'');
const tidy=s=>String(s??'').replace(/\s+/g,' ').trim();
function gradeCols(row){
 const h=row.map(compact),exact=(...names)=>h.findIndex(s=>names.includes(s));
 return {code:exact('课程代码','课程编号','课程序号','课程号','课程编码'),name:exact('课程名称','课程名'),c:exact('学分','课程学分'),g:exact('成绩','成绩等级','等级成绩','课程成绩','总评成绩','最终成绩'),p:exact('绩点','课程绩点','单科绩点'),term:exact('学期','修读学期','开课学期','学年学期','成绩学期')};
}
const isHeader=h=>h.name>=0&&h.c>=0&&h.g>=0;
function parseGrades(grids){
 const headers=[];grids.forEach((grid,ti)=>grid.forEach((row,ri)=>{const h=gradeCols(row);if(isHeader(h))headers.push({ti,ri,h,width:row.length});}));
 if(!headers.length)return {courses:[],warnings:['未找到含课程名称、学分、成绩的历史成绩表。']};
 const candidates=headers.map(({ti,ri,h,width})=>{
 const out=[],warnings=[],seen=new Set();
 const read=rows=>{for(const row of rows){if(row.length!==width||isHeader(gradeCols(row)))continue;
 const name=tidy(row[h.name]),code=h.code>=0?tidy(row[h.code]):'',credit=compact(row[h.c]),term=h.term>=0?tidy(row[h.term]):'';
 if(!name)continue;
 if(!/^\d+(\.\d+)?$/.test(credit)||Number(credit)>30){warnings.push('学分无效：'+name);continue;}
 let g=FudanGpa.gn(row[h.g]).replace(/^\*/,'');if(g==='通过'||g==='合格')g='P';if(g==='不通过'||g==='不合格')g='NP';
 if(!FudanGpa.bounds(g)&&!FudanGpa.isPN(g)){warnings.push('非等级成绩或未公布，未导入：'+name);continue;}
 // Transfer-marked grades are not ordinary GPA credits. Do not import them silently.
 if(/^\s*[*＊]/.test(row[h.g])){warnings.push('带转入标记，需人工核验：'+name);continue;}
 let point=null;const p=h.p>=0?compact(row[h.p]):'';
 if(!FudanGpa.isPN(g)&&p&&p!=='—'&&p!=='-'){
 if(!/^\d+(\.\d+)?$/.test(p)){warnings.push('绩点格式不明，未导入：'+name);continue;}point=Number(p)*100;}
 let actual;try{actual=FudanGpa.normalizeActual({g,point});}catch{warnings.push('等级与绩点不一致，未导入：'+name);continue;}
 const key=[term,code||name,credit].join('|');if(seen.has(key))continue;seen.add(key);
 out.push({name,code,c:Number(credit),term:FudanGpa.canonicalTerm(term),binary:false,plus:g==='A+',pn:false,methodKnown:false,actual});
 }};
 read(grids[ti].slice(ri+1));if(!out.length)grids.forEach((grid,i)=>{if(i!==ti&&!grid.some(r=>isHeader(gradeCols(r)))&&grid.some(r=>r.length===width))read(grid);});
 return {courses:out,warnings:[...new Set(warnings)]};
 });
 candidates.sort((a,b)=>b.courses.length-a.courses.length);return candidates[0];
}
root.FudanGradeParser={parseGrades};if(typeof module!=='undefined'&&module.exports)module.exports=root.FudanGradeParser;
})(globalThis);
