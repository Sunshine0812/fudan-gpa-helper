'use strict';
const G=FudanGpa,$=id=>document.getElementById(id),key='fudanGpaV2',oldKey='fudanGpaV1',fmt=p=>p===null?'—':(p/100).toFixed(3).replace(/0$/,'');
const num=p=>p===null?'—':p.toFixed(3),delta=p=>(p>=0?'+':'')+p.toFixed(3);
let state=G.newState(),editing=null,controls=[];
const term=()=>state.terms.find(t=>t.id===state.active);
const all=()=>state.terms.flatMap(t=>t.courses);
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function save(){chrome.storage.local.set({[key]:state}).then(()=>{$('saveStatus').textContent='Android V4.0.0 · Developer @Z_Z · 已保存本机';}).catch(e=>{$('saveStatus').textContent='本机保存失败：'+e.message;});}
function makeOption(s,value,label){const o=el('option','',label);o.value=value;s.append(o);}
function resetEditor(){editing=null;$('name').value='';$('code').value='';$('credit').value='';['binary','plus','pn'].forEach(k=>{$(k).checked=false;});$('methodKnown').checked=true;$('actualGrade').value='';$('actualPoint').value='';$('add').textContent='添加课程';$('cancel').hidden=true;$('editstatus').textContent='';actualControl();}
function actualControl(){const g=$('actualGrade').value,b=G.bounds(g);$('actualPoint').disabled=!b||b[0]===b[1];if($('actualPoint').disabled)$('actualPoint').value='';}
$('actualGrade').onchange=actualControl;
for(const g of ['A+','A',...G.bands.slice(0,-1).reverse().map(b=>b[0]),'P','NP'])makeOption($('actualGrade'),g,g);
function renderTerms(){const s=$('term');s.replaceChildren();state.terms.forEach(t=>makeOption(s,t.id,t.name));s.value=state.active;$('target').value=state.target.toFixed(2);$('remaining').value=state.remaining;}
function build(){
 renderTerms();$('rows').replaceChildren();controls=[];
 term().courses.forEach(c=>{
 const tr=el('tr'),name=el('td','course',c.name);name.append(el('div','code',(c.code||'手动课程')+' · '+(c.methodKnown?(c.binary?'两级制':c.pn?'可 P/NP':'等级制'):'记分方式未核实')));
 const credit=el('td','credit',c.c),status=el('td','statuscol'),badge=el('span','pill');status.append(badge);
 const slidecell=el('td','slidecell'),line=el('div','sliderline'),slider=el('input','sl'),point=el('span','point');
 slider.type='range';slider.min=0;slider.max=G.valid.length-1;slider.step=1;slider.setAttribute('aria-label',c.name+'预计绩点');line.append(slider,point);slidecell.append(line);
 const gradecell=el('td'),select=el('select','grade');select.setAttribute('aria-label',c.name+'成绩等级');const choices=G.opts(c);if(c.actual&&!choices.includes(c.actual.g))choices.unshift(c.actual.g);choices.forEach(g=>makeOption(select,g,g));gradecell.append(select);
 const weight=el('td','weight'),action=el('td','actioncell'),edit=el('button','edit-btn',c.actual?'修改成绩':'录入/编辑'),del=el('button','delete','删除');action.append(edit,del);
 tr.append(name,credit,status,slidecell,gradecell,weight,action);$('rows').append(tr);controls.push({tr,slider,point,select,weight,badge});
 slider.oninput=()=>{if(c.actual)return;const p=G.valid[Number(slider.value)];c.point=p;c.g=c.g==='A+'&&p===400?'A+':G.gradeOf(p);refresh();save();};
 select.onchange=()=>{if(c.actual)return;const g=select.value;if(G.isPN(g)){if(!c.binary&&term().courses.some(other=>other!==c&&(!other.methodKnown||!other.binary)&&G.isPN(G.effective(other).g))){refresh();return;}c.g=g;}else{c.g=g;c.point=G.mid(g);}refresh();save();};
 edit.onclick=()=>{editing=c.id;$('editor').open=true;$('name').value=c.name;$('code').value=c.code;$('credit').value=c.c;['binary','plus','pn'].forEach(k=>{$(k).checked=c[k];});$('methodKnown').checked=c.methodKnown;$('actualGrade').value=c.actual?.g||'';actualControl();$('actualPoint').value=c.actual?.point===null||c.actual?.point===undefined||$('actualPoint').disabled?'':c.actual.point/100;$('add').textContent='保存编辑';$('cancel').hidden=false;$('editstatus').textContent='正在编辑 '+c.name;$('name').focus();};
 del.onclick=()=>{if(!confirm('删除 '+c.name+'？'))return;term().courses=term().courses.filter(x=>x.id!==c.id);resetEditor();build();save();};
 });
 $('empty').hidden=term().courses.length>0;refresh();
}
function rangeText(r){if(r.gpa===null)return '暂无计绩点课程';return r.estimated?'估算范围 '+num(r.lowGpa)+'–'+num(r.highGpa):'计绩点 '+r.credits+' 学分';}
function dataRow(container,name,sub,value,colour=''){const row=el('div','analysis-row'),left=el('div');left.append(el('div','',name),el('div','subline',sub));row.append(left,el('strong',colour,value));container.append(row);}
function analysis(current,actual,cum){
 const req=G.required(actual,state.target,state.remaining);
 $('required').textContent=req?num(Math.max(0,req.value)):'—';$('requiredHint').textContent=!req?'输入预计剩余学分后计算':(req.high>4?'至少部分情形不可达':req.high<=0?'目标已可满足':'理论可达')+(actual.estimated?' · 需求范围 '+num(Math.max(0,req.low))+'–'+num(Math.max(0,req.high)):'');
 $('required').style.color=req&&req.high>4?'var(--bad)':'var(--accent)';
 const pn=$('pnOptions');pn.replaceChildren();const pnResults=G.pnOptions(term().courses);
 if(!pnResults.length)pn.append(el('p','sub',current.converted?'本学期已使用一个转换名额。':current.unknownPN?'有来源不明的实际 P/NP，需核实是否占用名额。':'没有可比较的待出分 P/NP 课程。'));
 pnResults.forEach(r=>dataRow(pn,r.name,r.c+' 学分 · 当前 '+fmt(r.point),num(r.gpa)+' ('+delta(r.delta)+')',r.delta>0?'green':r.delta<0?'red':''));
 const sens=$('sensitivity');sens.replaceChildren();const sensitivity=G.sensitivities(term().courses);if(!sensitivity.length)sens.append(el('p','sub','没有可提高至 A 的预测课程。'));
 sensitivity.slice(0,10).forEach(r=>dataRow(sens,r.name,r.c+' 学分 · 提高至 A',delta(r.delta),'green'));
 const scene=$('scenarios');scene.replaceChildren();const sc=G.scenarios(all());
 dataRow(scene,'保守','未出分等级降低一档',num(sc.conservative.gpa),'red');
 dataRow(scene,'当前预测','保持现有滑块',num(sc.baseline.gpa));
 dataRow(scene,'乐观','未出分等级提高一档',num(sc.optimistic.gpa),'green');
 scene.append(el('p','sub','已出分课程不变；各档使用等级区间中值，不是概率预测。'));
 const trend=$('trend'),full=$('trendAll');trend.replaceChildren();full.replaceChildren();
 function trendRow(t,compact){const r=G.calculate(t.courses),a=G.calculate(t.courses,true),row=el('div','analysis-row'),left=el('div');left.append(el('div','',t.name));if(!compact)left.append(el('div','subline','已出分 '+num(a.gpa)+' · '+r.credits+' 学分'));const track=el('div','trend-track'),fill=el('div','trend-fill');fill.style.width=(r.gpa??0)/4*100+'%';track.append(fill);row.append(left,track,el('strong','',num(r.gpa)));return row;}
 state.terms.forEach(t=>full.append(trendRow(t,false)));state.terms.slice(-2).forEach(t=>trend.append(trendRow(t,true)));
}
function refresh(){
 const current=G.calculate(term().courses),actual=G.calculate(all(),true),cum=G.calculate(all());
 term().courses.forEach((c,i)=>{const d=controls[i],e=G.effective(c),excluded=G.isPN(e.g);d.tr.classList.toggle('excluded',excluded);
 d.slider.value=G.valid.indexOf(c.point);d.slider.disabled=excluded||!!c.actual;d.slider.hidden=!!c.actual;d.slider.setAttribute('aria-valuetext',excluded?'不计绩点':fmt(e.point));d.point.textContent=excluded?'—':fmt(e.point)+(e.estimated?' ≈':'');d.select.value=e.g;d.select.disabled=!!c.actual;
 d.weight.textContent=excluded?'—':(e.point*c.c/100).toFixed(2)+(e.estimated?' ≈':'');d.badge.textContent=c.actual?(e.estimated?'等级已出 / 估算':'实际成绩'):'预测成绩';d.badge.className='pill '+(c.actual?e.estimated?'amber':'green':'gray');
 for(const op of d.select.options)op.disabled=G.isPN(op.value)&&!c.binary&&term().courses.some(other=>other!==c&&(!other.methodKnown||!other.binary)&&G.isPN(G.effective(other).g));
 });
 $('gpa').textContent=num(current.gpa);$('termrange').textContent=rangeText(current);$('actualgpa').textContent=num(actual.gpa);$('actualrange').textContent=rangeText(actual);$('cumgpa').textContent=num(cum.gpa);$('cumrange').textContent=rangeText(cum);$('counted').textContent=current.credits;$('coursecount').textContent='总学分 '+current.total+' · '+current.pending+' 门未出分';$('source').textContent='当前 '+term().courses.length+' 门 · P/NP 转换 '+current.converted+'/1';
 analysis(current,actual,cum);if(window.renderSchedule)window.renderSchedule();if(window.renderCareer)window.renderCareer();
}
function setAll(g){term().courses.forEach(c=>{if(!c.actual&&!c.binary&&!G.isPN(c.g)){c.g=g;c.point=G.mid(g);}});refresh();save();}
$('allA').onclick=()=>setAll('A');$('allAM').onclick=()=>setAll('A−');
$('term').onchange=()=>{state.active=$('term').value;resetEditor();build();save();};
$('newTerm').onclick=()=>{const raw=prompt('新学期名称，例如 2026-2027 学年 第二学期');if(!raw?.trim())return;const name=G.canonicalTerm(raw);if(state.terms.some(t=>t.name===name)){alert('该学期已存在');return;}const t={id:G.makeId(),name,courses:[]};state.terms.push(t);state.active=t.id;resetEditor();build();save();};
$('renameTerm').onclick=()=>{const raw=prompt('修改学期名称',term().name);if(!raw?.trim())return;const name=G.canonicalTerm(raw);if(state.terms.some(t=>t.id!==state.active&&t.name===name)){alert('该学期已存在');return;}term().name=name;build();save();};
$('deleteTerm').onclick=()=>{if(state.terms.length===1){alert('至少保留一个学期');return;}if(!confirm('删除该学期及所有课程？'))return;state.terms=state.terms.filter(t=>t.id!==state.active);state.active=state.terms[0].id;resetEditor();build();save();};
$('target').oninput=()=>{const t=$('target').valueAsNumber;if(Number.isFinite(t)&&t>=0&&t<=4){state.target=t;refresh();save();}};
$('remaining').oninput=()=>{const v=$('remaining').valueAsNumber;if(Number.isFinite(v)&&v>=0){state.remaining=v;refresh();save();}};
$('usePending').onclick=()=>{state.remaining=all().filter(c=>!c.actual&&!G.isPN(c.g)).reduce((s,c)=>s+c.c,0);$('remaining').value=state.remaining;refresh();save();};
$('binary').onchange=()=>{if($('binary').checked){$('plus').checked=false;$('pn').checked=false;}};
$('cancel').onclick=resetEditor;
$('add').onclick=()=>{
 const name=$('name').value.trim(),code=$('code').value.trim(),c=$('credit').valueAsNumber;
 if(!name||!Number.isFinite(c)||c<0||c>30){$('editstatus').textContent='请输入有效课程名称和 0–30 学分。';return;}
 const old=term().courses.find(x=>x.id===editing),g=$('actualGrade').value,raw=$('actualPoint').value;
 try{const actual=g?G.normalizeActual({g,point:raw===''?null:Number(raw)*100}):null;
 const row={id:old?.id||G.makeId(),name,code,c,binary:$('binary').checked,plus:$('plus').checked,pn:$('pn').checked,methodKnown:$('methodKnown').checked,g:old?.g||'A−',point:old?.point??375,actual};
 if(old&&old.actual&&!actual&&!confirm('解除实际成绩锁定，恢复预测？'))return;
 if(term().courses.some(x=>x.id!==row.id&&code&&x.code===code)){throw Error('该课程代码已存在');}
 term().courses=G.normalize(old?term().courses.map(x=>x.id===editing?row:x):[...term().courses,row]);resetEditor();build();save();
 }catch(e){$('editstatus').textContent=e.message;}
};
$('export').onclick=()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='fudan-gpa-backup-v2.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
$('import').onclick=()=>$('importFile').click();
$('importFile').onchange=async()=>{const f=$('importFile').files[0];if(!f)return;try{const raw=JSON.parse(await f.text());if(!Array.isArray(raw.courses)&&!Array.isArray(raw.terms))throw Error('不是有效 GPA 备份');const s=G.migrate(raw);if(!confirm('恢复 '+s.terms.length+' 个学期，并替换当前本机数据？'))return;state=s;resetEditor();build();save();}catch(e){alert('导入失败：'+e.message);}finally{$('importFile').value='';}};
$('scale').append(...G.bands.slice().reverse().map(([g,l,h])=>el('span','',g+' · '+(l/100).toFixed(2)+(l!==h?'–'+(h/100).toFixed(2):''))));
(async()=>{try{const o=await chrome.storage.local.get([key,oldKey]);state=G.migrate(o[key]||o[oldKey]);resetEditor();build();save();}catch(e){$('saveStatus').textContent='加载失败：'+e.message;build();}})();
chrome.storage.onChanged.addListener((changes,area)=>{if(area!=='local'||!changes[key]?.newValue)return;const incoming=changes[key].newValue;if(JSON.stringify(incoming)===JSON.stringify(state))return;try{state=G.migrate(incoming);resetEditor();build();}catch{}});
