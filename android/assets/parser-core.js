(function(root){
'use strict';
const compact = s => String(s??'').replace(/\s+/g,'').replace(/[：:]/g,'');
const tidy = s => String(s??'').replace(/\s+/g,' ').trim();
function columns(row){
 const h=row.map(compact);
 const exact=(...names)=>h.findIndex(s=>names.includes(s));
 const by=(f)=>h.findIndex(f);
 return {
  code:exact('课程序号','课程编号','课程代码','课程号','课程编码'),
  name:exact('课程名称','课程名'),c:exact('学分','课程学分'),teacher:exact('教师','任课教师','授课教师'),
  grade:by(s=>s.includes('成绩')&&(s.includes('记录方式')||s.includes('记载方式')||s.includes('记分方式')||s.includes('记分制'))),
  plus:by(s=>s.includes('A+')&&(s.includes('是否')||s.includes('含')||s.includes('允许'))),
  pn:by(s=>/P[/／]NP|PNP/i.test(s)&&/允许|是否|可/.test(s)),
  status:exact('选课状态','课程状态')
 };
}
function isHeader(h){return h.name>=0&&h.c>=0&&h.grade>=0;}
function flag(s){const t=compact(s);if(['是','允许','有','可','支持'].includes(t))return true;if(['否','不允许','无','不可','不支持'].includes(t))return false;return null;}
function parseTables(grids){
 const candidates=[];
 const headers=[];
 for(let ti=0;ti<grids.length;ti++){
  const grid=grids[ti];for(let ri=0;ri<grid.length;ri++){
   const h=columns(grid[ri]);if(isHeader(h))headers.push({ti,ri,h,width:grid[ri].length});
  }
 }
 if(!headers.length)return {courses:[],warnings:['未识别完整课表表头。请切换到包含“课程名称、学分、成绩记录方式、A+、P/NP”的下方列表。']};
 for(const head of headers){
  const {h,width}=head;const courseMap=new Map(),warnings=[];
  const parseRows=(rows)=>{
   for(const row of rows){
    if(row.length!==width)continue;
    if(isHeader(columns(row)))continue;
    const name=tidy(row[h.name]),code=h.code<0?'':tidy(row[h.code]);
    if(!name)continue;
    if(h.status>=0&&tidy(row[h.status])&&!/^(已选|选中|已选课|已确认)$/.test(compact(row[h.status])))continue;
    const creditText=compact(row[h.c]);
    const c=/^\d+(\.\d+)?$/.test(creditText)?Number(creditText):NaN;
    if(!creditText||!Number.isFinite(c)||c<0||c>30){warnings.push('无法读取学分：'+name);continue;}
    const type=compact(row[h.grade]);
    const binary=/两级|二级|通过[/／]不通过|^P[/／]NP$/i.test(type);
    if(!binary&&!/等级|绩点/.test(type)){warnings.push('未知成绩记载方式：'+name+'（'+type+'）');continue;}
    const plus=flag(row[h.plus]),pn=flag(row[h.pn]);
    if(plus===null||pn===null){warnings.push('A+ 或 P/NP 资格不明确，按未核实暂不开放未知选项：'+name);}
    const id=code||name;
    const course={id,code,name,c,teacher:h.teacher>=0?tidy(row[h.teacher]):'',binary,plus:!binary&&plus===true,pn:!binary&&pn===true,methodKnown:binary||plus!==null&&pn!==null};
    if(courseMap.has(id)){
      const prev=courseMap.get(id);
      if(JSON.stringify(prev)!==JSON.stringify(course))warnings.push('重复课程属性不一致：'+name);
      continue;
    }
    courseMap.set(id,course);
   }
  };
  parseRows(grids[head.ti].slice(head.ri+1));
  // Some UI libraries render separate header and body tables. Only try a
  // matching-width body if the primary table has no recognized data rows.
  if(!courseMap.size){
   grids.forEach((grid,ti)=>{if(ti!==head.ti&&!grid.some(r=>isHeader(columns(r)))&&grid.some(r=>r.length===width))parseRows(grid);});
  }
  candidates.push({courses:[...courseMap.values()],warnings:[...new Set(warnings)]});
 }
 candidates.sort((a,b)=>b.courses.length-a.courses.length);
 const best=candidates[0]||{courses:[],warnings:[]};
 if(!best.courses.length&&!best.warnings.length)best.warnings.push('找到表头，但未发现可导入的课程行。请等待课表加载完成。');
 return best;
}
root.FudanParser={parseTables};
if(typeof module!=='undefined'&&module.exports)module.exports=root.FudanParser;
})(globalThis);
