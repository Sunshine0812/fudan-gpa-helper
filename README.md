# 复旦绩点助手 (Fudan GPA Helper) V4.0.0

面向复旦本科生的全离线本地学业工具套件，包含 **Android 原生客户端**、**纯静态网页版（PWA）** 与 **Chrome / Edge 网页伴侣扩展**。

> **隐私与非官方声明**：本项目由 `@Z_Z` 开源维护，**非复旦大学官方产品**。不设开发者服务器，不收集、不统计、不上传任何账号密码、Cookie、成绩、课表、考试、作业或培养方案数据；所有计算与数据持久化均在您的设备本地完成。

---

## 核心功能

- **GPA 精确计算与情景规划**：单科滑块预测、按学分加权累计/学期/已出分 GPA、A+ 与 P/NP 资格校验、目标 GPA 反推、P/NP 决策模拟与敏感度分析。
- **周/月课历与每日日程**：内置复旦 2025–2027 学年官方校历与 14 节课次时刻表；周视图 1–14 节网格 + 线下考核色块、月视图课次热力图、每日安排详情。
- **学业生涯（培养方案审核）**：导入复旦教务「计划完成情况」（桌面版），展示双段学分进度条（已通过 + 正在修读）、模块原位展开抽屉、官方先修课与建议学期。
- **本地课前/考前提醒**：Android 离线闹钟（支持 `1min`–`2h` 8 档可调节提前时间、开机自恢复）与网页版桌面通知。
- **复旦 eLearning 作业同步**：同时识别官方截止时间（`due_at`）与可访问结束时间（`lock_at`）及已提交状态（已交作业自动跳过提醒）。
- **个性化体验**：极简机甲风复旦校徽启动动画、白天 / 黑夜 / 随时间切换主题、简体中文 / 繁體中文 / English 多语言切换、JSON 备份跨端互通、二次确认一键格式化。

---

## 三个版本与安装方式

### 1. Android 客户端（支持 Android 8.0+ 及鸿蒙 4.x）
- 前往本仓库 **Releases** 页面下载 `Fudan-GPA-Helper-Android-v4.0.0.apk` 直接安装。
- 源码位于 [`android/`](android/)，无 Gradle 依赖，使用 JDK 17 + Android SDK 35 通过 `android/build.ps1` 原生构建（详见 [`android/README.md`](android/README.md)）。

### 2. 纯静态网页版（Desktop / Mobile PWA）
- 源码位于 [`web/`](web/)，可直接双击打开 `web/index.html` 离线使用，或通过仓库的 GitHub Pages 在线访问。
- 与 Android 版导出的 `fudan-gpa-backup.json` 100% 互通。

### 3. Edge / Chrome 网页伴侣扩展（Manifest V3）
- 前往 **Releases** 下载并解压 `Fudan-GPA-Helper-Extension-v4.0.0.zip`（或直接使用本仓库 [`extension/`](extension/) 目录）。
- 打开 `edge://extensions/` 或 `chrome://extensions/` → 开启「开发人员模式」→「加载解压缩的扩展」选中该目录。
- 支持一键打开内置网页版、一键跳转复旦 6 个官方入口、一键本地采集并上传教务数据与 eLearning 全部作业。

---

## 自动化回归测试

在 `android/` 目录下运行（需 Node.js）：

```bash
cd android
node test-android.js
node test-geometry.js
node test-calendar.js
node test-program.js
node test-reminder.js
```

---

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。实际学业成绩、考试安排与毕业审核请一律以复旦大学官方教务系统公布为准。
