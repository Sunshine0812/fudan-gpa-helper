(async () => {
  'use strict';
  if (location.hostname !== 'elearning.fudan.edu.cn' || location.protocol !== 'https:') {
    return { kind: 'none', courses: [], schedule: [], exams: [], warnings: ['请在复旦 eLearning 页面使用作业采集。'] };
  }
  const pad = n => String(n).padStart(2, '0');
  const fmtDate = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const fmtTime = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
  const canonicalTerm = raw => {
    const m = String(raw || '').match(/(20\d{2})\s*[-—–－/]\s*(20\d{2}).*?(?:第\s*)?([12一二])(?:\s*学期)?/);
    return m ? `${m[1]}-${m[2]} 学年 ${['1', '一'].includes(m[3]) ? '第一' : '第二'}学期` : '';
  };
  const shortName = (name, code) => {
    let s = String(name || '').trim();
    if (code && s.startsWith(code)) s = s.slice(code.length).trim();
    s = s.replace(/^[A-Za-z]{2,8}\d{3,6}(?:\.\d+)?\s*/, '');
    return s || String(name || '课程').trim();
  };
  async function api(path) {
    const r = await fetch(path, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
    if (r.status === 401 || r.status === 403) throw new Error('登录状态已过期，请刷新 eLearning 后重试');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  try {
    const courses = await api('/api/v1/courses?enrollment_state=active&include[]=term&per_page=100');
    const active = (Array.isArray(courses) ? courses : []).filter(c => c && c.id && c.name && !c.access_restricted_by_date).slice(0, 40);
    const results = await Promise.all(active.map(async c => {
      try {
        const list = await api(`/api/v1/courses/${c.id}/assignments?per_page=100&include[]=submission`);
        return { course: c, list: Array.isArray(list) ? list : [] };
      } catch {
        return { course: c, list: [] };
      }
    }));
    const exams = [];
    let detectedTerm = '';
    for (const { course, list } of results) {
      const tName = canonicalTerm(course.term?.name || '');
      if (tName && !detectedTerm) detectedTerm = tName;
      const cn = shortName(course.name, course.course_code || '');
      for (const a of list) {
        if (!a || a.published === false || !a.id || !a.name) continue;
        const rawDue = a.due_at || a.lock_at;
        if (!rawDue) continue;
        const dt = new Date(rawDue);
        if (Number.isNaN(dt.getTime())) continue;
        const fromLock = !a.due_at && !!a.lock_at;
        const sub = a.submission || {};
        const submitted = ['submitted', 'graded', 'pending_review'].includes(sub.workflow_state) || !!sub.submitted_at;
        const type = submitted
          ? (fromLock ? '作业已交(可访问截止)' : '作业已交')
          : (fromLock ? 'eLearning 作业(可访问截止)' : 'eLearning 作业');
        exams.push({
          name: (cn + ' · ' + String(a.name).trim()).slice(0, 120),
          code: String(course.course_code || '').slice(0, 60),
          date: fmtDate(dt),
          start: fmtTime(dt),
          end: '',
          endDate: fmtDate(dt),
          kind: 'deadline',
          type,
          teacher: '',
          campus: '',
          room: submitted ? '已提交' : '未提交',
          raw: '',
          source: 'elearning',
          assignmentId: `${course.id}:${a.id}`,
          submitted
        });
      }
    }
    return {
      kind: 'exams',
      courses: [],
      schedule: [],
      exams,
      term: detectedTerm,
      warnings: exams.length ? [] : ['未发现带截止时间或可访问截止时间的已发布作业。'],
      diagnostics: { path: '/elearning/api/v1', courseCount: active.length, assignmentCount: exams.length }
    };
  } catch (e) {
    return { kind: 'none', courses: [], schedule: [], exams: [], warnings: ['eLearning 作业读取失败：' + e.message] };
  }
})();
