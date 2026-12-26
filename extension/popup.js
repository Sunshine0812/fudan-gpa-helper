'use strict';
const $ = id => document.getElementById(id);
const statusEl = $('status');
function setStatus(msg, cls = '') {
  statusEl.textContent = msg;
  statusEl.className = 'pop-status' + (cls ? ' ' + cls : '');
}

async function inspectTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url || '';
  if (url.startsWith('https://fdjwgl.fudan.edu.cn/')) {
    setStatus('已就绪：复旦教务系统（可采集课表 / 成绩 / 考试 / 培养方案）', 'ok');
    $('captureUpload').disabled = false;
  } else if (url.startsWith('https://elearning.fudan.edu.cn/')) {
    setStatus('已就绪：复旦 eLearning（可一键采集全部作业截止时间）', 'ok');
    $('captureUpload').disabled = false;
  } else {
    setStatus('当前非复旦教务/eLearning 页面，请先点击下方快捷入口打开。');
    $('captureUpload').disabled = true;
  }
}

$('openApp').onclick = async () => {
  await chrome.runtime.sendMessage({ type: 'OPEN_APP' });
  window.close();
};

$('captureUpload').onclick = async () => {
  $('captureUpload').disabled = true;
  setStatus('正在本地解析并上传到网页版…');
  const res = await chrome.runtime.sendMessage({ type: 'CAPTURE_AND_UPLOAD' });
  if (res?.ok) {
    setStatus('上传成功：' + res.summary, 'ok');
    setTimeout(() => window.close(), 700);
  } else {
    setStatus(res?.error || '采集失败', 'err');
    $('captureUpload').disabled = false;
  }
};

document.querySelectorAll('[data-jump]').forEach(btn => {
  btn.onclick = async () => {
    await chrome.runtime.sendMessage({ type: 'JUMP_PORTAL', target: btn.dataset.jump });
    window.close();
  };
});

chrome.storage.local.get(['customAppUrl']).then(({ customAppUrl }) => {
  if (customAppUrl) $('customUrl').value = customAppUrl;
});
$('saveUrl').onclick = async () => {
  const v = $('customUrl').value.trim();
  if (v && !/^https?:\/\//i.test(v)) {
    setStatus('网址需以 http:// 或 https:// 开头', 'err');
    return;
  }
  await chrome.storage.local.set({ customAppUrl: v });
  setStatus(v ? '已保存自定义网页版地址' : '已恢复使用内置网页版', 'ok');
};

inspectTab();
