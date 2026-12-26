'use strict';
const PORTALS = {
  ehall: 'https://ehall.fudan.edu.cn/jxmh/',
  course: 'https://fdjwgl.fudan.edu.cn/student/for-std/course-table',
  examPrefix: 'https://fdjwgl.fudan.edu.cn/student/for-std/exam-arrange/info/',
  programPrefix: 'https://fdjwgl.fudan.edu.cn/student/for-std/program-completion-preview/new-info/',
  gradePrefix: 'https://fdjwgl.fudan.edu.cn/student/for-std/grade/sheet/semester-index/',
  elearning: 'https://elearning.fudan.edu.cn/dash'
};
const ID_RE = /\/student\/for-std\/(?:course-table|exam-arrange|program-completion-preview|grade\/sheet)\/(?:info|new-info|semester-index)\/(\d+)(?:\/|$|\?)/;
let sessionStudentId = null;

async function getAppUrl() {
  const { customAppUrl } = await chrome.storage.local.get(['customAppUrl']);
  const u = String(customAppUrl || '').trim();
  if (/^https?:\/\//i.test(u)) return u;
  return chrome.runtime.getURL('app/index.html');
}

async function openOrFocusApp() {
  const targetUrl = await getAppUrl();
  const base = targetUrl.split('#')[0].split('?')[0];
  const tabs = await chrome.tabs.query({});
  const existing = tabs.find(t => t.url && t.url.split('#')[0].split('?')[0] === base);
  if (existing) {
    await chrome.tabs.update(existing.id, { active: true });
    if (existing.windowId != null) await chrome.windows.update(existing.windowId, { focused: true });
    return existing;
  }
  return chrome.tabs.create({ url: targetUrl });
}

function learnIdFromUrl(url) {
  if (!url) return;
  try {
    const u = new URL(url);
    if (u.hostname !== 'fdjwgl.fudan.edu.cn') return;
    const m = u.pathname.match(ID_RE);
    if (m) sessionStudentId = m[1];
  } catch {}
}

async function jumpPortal(target) {
  const tabs = await chrome.tabs.query({});
  for (const t of tabs) learnIdFromUrl(t.url);
  let url = PORTALS.ehall;
  if (target === 'ehall') url = PORTALS.ehall;
  else if (target === 'course') url = PORTALS.course;
  else if (target === 'elearning') url = PORTALS.elearning;
  else if (target === 'exam') url = sessionStudentId ? PORTALS.examPrefix + sessionStudentId : PORTALS.ehall;
  else if (target === 'program') url = sessionStudentId ? PORTALS.programPrefix + sessionStudentId : PORTALS.ehall;
  else if (target === 'grade') url = sessionStudentId ? PORTALS.gradePrefix + sessionStudentId : PORTALS.ehall;
  return chrome.tabs.create({ url });
}

async function captureActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id || !tab.url) throw new Error('无法读取当前标签页');
  learnIdFromUrl(tab.url);
  const u = new URL(tab.url);
  if (u.protocol !== 'https:') throw new Error('仅支持 HTTPS 复旦官方页面');

  let payload = null;
  if (u.hostname === 'fdjwgl.fudan.edu.cn') {
    const deps = [
      'app/assets/calendar-data.js',
      'app/assets/schedule-core.js',
      'app/assets/gpa-core.js',
      'app/assets/parser-core.js',
      'app/assets/grade-parser.js',
      'app/assets/schedule-parser.js',
      'app/assets/exam-parser.js',
      'app/assets/geometry-parser.js',
      'app/assets/program-core.js'
    ];
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: deps });
    const res = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['parsers/capture.js'] });
    payload = res?.[0]?.result;
  } else if (u.hostname === 'elearning.fudan.edu.cn') {
    const res = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['parsers/elearning-capture.js'] });
    payload = res?.[0]?.result;
  } else {
    throw new Error('请先切到复旦教务（fdjwgl.fudan.edu.cn）或复旦 eLearning（elearning.fudan.edu.cn）页面');
  }

  if (!payload || payload.kind === 'none') {
    const warn = (payload?.warnings || []).join('；') || '未识别到可导入的数据，请确认页面已加载完成。';
    throw new Error(warn);
  }
  const hasData = (payload.courses?.length || 0) + (payload.schedule?.length || 0) + (payload.exams?.length || 0) + (payload.program ? 1 : 0);
  if (!hasData) {
    const warn = (payload.warnings || []).join('；') || '当前页面未检测到课程、成绩、考试、培养方案或作业。';
    throw new Error(warn);
  }

  // Save pending upload to chrome.storage.local (consumed automatically by extension Web App)
  const packet = { id: Date.now(), payload };
  await chrome.storage.local.set({ fudanPendingUpload: packet });
  const appTab = await openOrFocusApp();

  // If user configured an external web URL, also bridge via executeScript postMessage
  if (appTab?.id && appTab.url && /^https?:\/\//i.test(appTab.url)) {
    setTimeout(() => {
      chrome.scripting.executeScript({
        target: { tabId: appTab.id },
        func: data => window.postMessage({ type: 'FUDAN_GPA_EXT_UPLOAD', payload: data }, '*'),
        args: [payload]
      }).catch(() => {});
    }, 600);
  }

  return {
    ok: true,
    summary: payload.program
      ? `培养方案：${payload.program.courses.length} 门课程、${payload.program.groups.length} 个模块`
      : `课程 ${payload.courses?.length || 0} · 课表 ${payload.schedule?.length || 0} · 考试/作业 ${payload.exams?.length || 0}`
  };
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    if (msg?.type === 'OPEN_APP') {
      await openOrFocusApp();
      return { ok: true };
    }
    if (msg?.type === 'JUMP_PORTAL') {
      await jumpPortal(msg.target);
      return { ok: true };
    }
    if (msg?.type === 'CAPTURE_AND_UPLOAD') {
      return await captureActiveTab();
    }
    return { ok: false, error: '未知指令' };
  })().then(sendResponse).catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
  return true;
});
