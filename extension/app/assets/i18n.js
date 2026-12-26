(function(root){
'use strict';
const LANGS=['zh-CN','zh-TW','en'];
const THEMES=['light','dark','auto'];

const dictEn={
 '.app-title':'Fudan GPA Helper',
 '.term-selector>span':'Term',
 '.bottom-nav button[data-nav="home"] span:last-child':'Home',
 '.bottom-nav button[data-nav="grades"] span:last-child':'Grades',
 '.bottom-nav button[data-nav="schedule"] span:last-child':'Calendar',
 '.bottom-nav button[data-nav="agenda"] span:last-child':'Agenda',
 '.bottom-nav button[data-nav="career"] span:last-child':'Career',
 '.bottom-nav button[data-nav="profile"] span:last-child':'Me',
 '#page-home .import-button':'Import Portal',
 '#page-home .hero-top span:first-child':'Projected Cumulative GPA',
 '#page-home .hero-top .hero-small':'Scale 4.00',
 '#page-home .hero-grid>div:first-child small':'Term GPA',
 '#page-home .hero-grid>div:last-child small':'Actual Cumulative GPA',
 '#page-home .home-metrics .mini-card:first-child small':'Counted Credits',
 '#page-home .mini-action small':'Target Plan',
 '#page-home .mini-action span':'Targets & Scenarios →',
 '#page-home .home-trend h2':'Term Trends',
 '#openToday':'All Agenda →',
 '#openTrend':'All Trends →',
 '#page-grades .welcome-row h1':'Grades',
 '#page-grades .welcome-row .muted':'Actual & Projected Grades',
 '#page-grades .welcome-row button':'Import Grades',
 '#page-grades .panel-head h2':'Current Term Courses',
 '#allA':'All A',
 '#allAM':'All A−',
 '#empty':'No courses yet. Import from portal or add manually.',
 '#editor summary':'Add / Edit Course & Grade',
 '#add':'Add Course',
 '#cancel':'Cancel',
 '#page-schedule button[data-calendar-view="week"]':'Week',
 '#page-schedule button[data-calendar-view="month"]':'Month',
 '#todayWeek':'Today',
 '#page-agenda .welcome-row h1':'Daily Agenda',
 '#page-agenda .calendar-import button[data-portal]':'Timetable',
 '#page-agenda .calendar-import button[data-exam-portal]':'Exams',
 '#syncHomeworkAgenda':'Homework',
 '#todayDay':'Today',
 '#page-agenda button[data-calendar-filter="all"]':'All',
 '#page-agenda button[data-calendar-filter="course"]':'Classes',
 '#page-agenda button[data-calendar-filter="assessment"]':'Exams & Due',
 '#anchorDetails summary':'Semester Week Settings',
 '#saveAnchor':'Save Calendar',
 '#showAllExams':'Show All',
 '#scAdd':'Add Event',
 '#scCancel':'Cancel',
 '#clearSchedule':'Clear Term Timetable',
 '#page-career .welcome-row h1':'Academic Career',
 '#importProgram':'Import Plan',
 '.career-tabs button[data-nav="career"]':'Degree Audit',
 '.career-tabs button[data-nav="plan"]':'GPA Planner',
 '#careerEmpty h2':'Import Your Degree Audit',
 '#importProgramEmpty':'Open Portal to Import',
 '#page-career .career-hero-top span:first-child':'Official Audit · Earned Credits',
 '#page-career .career-metrics button[data-career-filter="passed"] small':'Passed',
 '#page-career .career-metrics button[data-career-filter="passed"] span':'courses',
 '#page-career .career-metrics button[data-career-filter="reading"] small':'In Progress',
 '#page-career .career-metrics button[data-career-filter="required"] small':'Req. Pending',
 '#page-career .career-all-groups summary':'View All Audit Groups',
 '#careerCourseSection h2':'Course List',
 '#page-career .career-filters button[data-career-filter="required"]':'Req. Pending',
 '#page-career .career-filters button[data-career-filter="reading"]':'In Progress',
 '#page-career .career-filters button[data-career-filter="passed"]':'Passed',
 '#page-career .career-filters button[data-career-filter="optional"]':'Electives',
 '#page-career .career-filters button[data-career-filter="unknown"]':'Verify',
 '#page-career .career-filters button[data-career-filter="all"]':'All',
 '#careerMore':'Show More',
 '#page-career .career-note h2':'Notes',
 '#usePending':'Use Pending Credits',
 '#careerPanelPlan .target-result small':'Required Avg GPA for Future Credits',
 '#trendFull h2':'All Term Trends',
 '#trendFull .hint':'Includes projections',
 '#page-profile .welcome-row h1':'Settings',
 '#page-profile .welcome-row .muted':'Terms, Appearance & Local Data',
 '#appearanceCard h2':'Appearance & Language',
 '#appearanceCard .pref-label':'Theme Style',
 'button[data-theme-opt="light"]':'Day',
 'button[data-theme-opt="dark"]':'Night',
 'button[data-theme-opt="auto"]':'Auto by Time',
 '#newTerm':'New Term',
 '#renameTerm':'Rename Current Term',
 '#deleteTerm':'Delete Current Term',
 '#remEnabled+span':'Enable Class & Exam Reminders',
 '#remCourse+span':'Class Reminders',
 '#remExam+span':'Exam / Deadline Reminders',
 '#remPermission':'Grant Notification Permission',
 '#remExact':'Allow Exact Alarms',
 '#remTest':'Send Test Notification',
 '#elearningCard h2':'eLearning Homework Sync',
 '#elSave':'Save & Sync',
 '#elAuto+span':'Auto Background Sync & New Homework Alerts',
 '#elOpenSettings':'Open eLearning Settings',
 '#elSyncNow':'Sync Homework Now',
 '#elClear':'Clear Token',
 '#export':'Export JSON Backup',
 '#import':'Restore JSON Backup',
 '#page-profile button[data-portal]':'Open Official Portal',
 '#formatLocal':'Factory Reset',
 '#page-profile .config-card summary':'Rules, Privacy Policy & Developer',
 '#closeEvent':'Close',
 '#eventDialog h2':'Event Details',
 '.splash-skip':'Tap anywhere to enter'
};

// Exact text translations for headings/labels that don't have unique IDs
const exactTextEn={
 '今日日程':'Today\'s Agenda',
 '学期管理':'Term Management',
 '上课与考试提醒':'Class & Exam Reminders',
 '提前提醒时间':'Lead Time',
 '后台同步频率':'Sync Interval',
 '本地数据':'Local Data',
 '审核模块':'Audit Modules',
 '点击模块展开课程 · 教务原始缺口':'Tap module to expand · Official gaps',
 '目标 GPA 反推':'Target GPA Calculator',
 'P/NP 决策模拟':'P/NP Simulator',
 '当前学期':'Current Term',
 '绩点敏感度':'GPA Sensitivity',
 '成绩情景模拟':'Grade Scenarios',
 '累计 GPA':'Cumulative GPA',
 '考试与提交截止清单':'Exams & Deadlines List',
 '全部考核记录':'All Assessments',
 '手动新增课表事件':'Add Timetable Event',
 '课表数据管理':'Timetable Data',
 '隐私与数据安全声明':'Privacy & Data Security Statement',
 '1 分钟':'1 min','5 分钟':'5 min','10 分钟':'10 min','15 分钟':'15 min','20 分钟':'20 min','30 分钟':'30 min','1 小时':'1 hour','2 小时':'2 hours',
 '每 2 小时':'Every 2h','每 4 小时':'Every 4h','每 6 小时':'Every 6h','仅打开应用时':'On App Open Only'
};

const s2tMap={'复':'復','绩':'績','点':'點','览':'覽','学':'學','业':'業','总':'總','导':'導','计':'計','划':'劃','预':'預','满':'滿','标':'標','决':'決','趋':'趨','势':'勢','实':'實','际':'際','测':'測','课':'課','历':'曆','周':'週','节':'節','试':'試','备':'備','设':'設','语':'語','风':'風','随':'隨','时':'時','间':'間','换':'換','昼':'晝','简':'簡','体':'體','开':'開','启':'啟','关':'關','闭':'閉','权':'權','准':'準','闹':'鬧','钟':'鐘','后':'後','频':'頻','许':'許','证':'證','隐':'隱','条':'條','发':'發','规':'規','则':'則','养':'養','审':'審','进':'進','读':'讀','过':'過','选':'選','门':'門','单':'單','码':'碼','轻':'輕','触':'觸','仅':'僅','机':'機','储':'儲','档':'檔','数':'數','据':'據','删':'刪','当':'當','录':'錄','编':'編','辑':'輯','签':'簽','网':'網','络':'絡','访':'訪','问':'問','务':'務','统':'統','记':'記','载':'載','级':'級','两':'兩','范':'範','围':'圍','拟':'擬','块':'塊','项':'項','错':'錯','误':'誤','无':'無','显':'顯','说':'說','补':'補','确':'確','认':'認','跳':'跳','转':'轉','声':'聲','与':'與','户':'戶','帐':'帳','号':'號','密':'密','绝':'絕','写':'寫','彻':'徹','底':'底','免':'免','责':'責','个':'個','参':'參','毕':'畢','应':'應','为':'為','对':'對','将':'將','从':'從','来':'來','处':'處','里':'裡','这':'這','还':'還','经':'經','历':'曆','历':'曆'};
const toTW=s=>String(s||'').replace(/./g,ch=>s2tMap[ch]||ch);

const subtitles={
 'zh-CN':{home:'学业总览',grades:'成绩管理',schedule:'学业课历',agenda:'我的日程',career:'学业生涯',plan:'绩点规划',profile:'本地设置'},
 'zh-TW':{home:'學業總覽',grades:'成績管理',schedule:'學業課曆',agenda:'我的日程',career:'學業生涯',plan:'績點規劃',profile:'本地設定'},
 'en':{home:'Overview',grades:'Grades',schedule:'Calendar',agenda:'Agenda',career:'Career',plan:'GPA Planner',profile:'Settings'}
};

const originals=new WeakMap();
const textNodeOriginals=new WeakMap();
function normalizeLang(l){return LANGS.includes(l)?l:'zh-CN';}
function normalizeTheme(t){return THEMES.includes(t)?t:'light';}
function resolveTheme(mode,date=new Date()){
 const m=normalizeTheme(mode);
 if(m==='light'||m==='dark')return m;
 const h=date.getHours();
 return (h>=6&&h<19)?'light':'dark';
}
function subtitleFor(page,lang){
 const l=normalizeLang(lang);
 return (subtitles[l]&&subtitles[l][page])||subtitles['zh-CN'][page]||'';
}
function applyDom(lang){
 if(typeof document==='undefined')return;
 const l=normalizeLang(lang);
 document.documentElement.lang=l;
 // 1. Selector-targeted static elements (strictly leaf elements with no child tags)
 for(const [sel,enText] of Object.entries(dictEn)){
  document.querySelectorAll(sel).forEach(node=>{
   if(node.children&&node.children.length)return;
   if(!originals.has(node))originals.set(node,node.textContent);
   const base=originals.get(node);
   node.textContent=l==='en'?enText:l==='zh-TW'?toTW(base):base;
  });
 }
 // 2. Exact-match headings, summaries, labels, options, and zh-TW conversion for static UI text
 document.querySelectorAll('h1,h2,h3,summary,option,.section-heading .hint,.panel-head span,.reminder-lead>span,.privacy-terms p').forEach(node=>{
  if(node.children&&node.children.length){
   // For elements like <h2>今日日程 <span id="todayCount"></span></h2>, translate direct text nodes only!
   for(const child of node.childNodes){
    if(child.nodeType!==3)continue;
    if(!textNodeOriginals.has(child))textNodeOriginals.set(child,child.nodeValue);
    const base=textNodeOriginals.get(child),trimmed=base.trim();
    if(!trimmed)continue;
    if(l==='en'&&exactTextEn[trimmed])child.nodeValue=base.replace(trimmed,exactTextEn[trimmed]);
    else if(l==='zh-TW')child.nodeValue=toTW(base);
    else child.nodeValue=base;
   }
   return;
  }
  if(!originals.has(node))originals.set(node,node.textContent);
  const base=originals.get(node),trimmed=base.trim();
  if(l==='en'&&exactTextEn[trimmed])node.textContent=exactTextEn[trimmed];
  else if(l==='zh-TW')node.textContent=toTW(base);
  else if(l==='zh-CN')node.textContent=base;
 });
 const placeholders={
  '#careerSearch':{en:'Search course, code or module','zh-CN':'搜索课程、课程代码或模块'},
  '#elToken':{en:'Paste eLearning access token (stored locally)','zh-CN':'粘贴 eLearning 访问许可证（仅保存在本机）'}
 };
 for(const [sel,map] of Object.entries(placeholders)){
  const node=document.querySelector(sel);if(!node)continue;
  node.placeholder=l==='en'?map.en:l==='zh-TW'?toTW(map['zh-CN']):map['zh-CN'];
 }
}
root.FudanI18n={LANGS,THEMES,normalizeLang,normalizeTheme,resolveTheme,subtitleFor,toTW,applyDom};
if(typeof module!=='undefined'&&module.exports)module.exports=root.FudanI18n;
})(globalThis);
