# 飞盘战术分析 · Frisbee Tactics Analyzer

一个多队伍的极限飞盘（Ultimate Frisbee）战术与比赛数据分析平台。
粘贴比赛视频链接与双方队名后，分析结果自动归入两队数据库；点进队伍即可查看战绩、传盘成功率、突出队员与常用战术。Revolver 为内置演示队伍，Machine 为示例占位队伍。

## 功能 Features

- **队伍数据库 Team Database**：列出所有队伍，卡片显示场次、传盘成功率、战术手册数量。
- **提交比赛视频 Match Submission**：填写双方队名，可粘贴链接或直接上传视频文件；队伍不存在自动建库，已存在则并入其档案。后端 CV 原型抽帧检测球员与飞盘，推断传盘 / 失误后回写统计。
- **队伍档案 Team Profile**：自动统计场次 / 胜平负、整体传盘成功率、战术使用频次、突出队员排名（接盘 / 助攻 / 失误 / 个人传盘成功率）。
- **动态战术板 Animated Playbook**：每套战术四阶段动画（站位 → 跑位 → 传盘 → 接盘），附分步讲解与要点；Revolver 内置 23 套来自公开录像的战术与录像跳转链接。
- **添加队伍 Add Team**：可新建队伍，逐步积累它自己的比赛数据。

## 目录结构 Structure

```
├── index.html            # 前端静态站点（GitHub Pages）
├── server/
│   ├── src/              # Node + Express API、数据库、事件引擎
│   └── cv/               # Python OpenCV 视频分析原型
└── docs/ARCHITECTURE.md  # 架构说明、数据模型、改进方向
```

## 本地运行 Run Locally

**前端**：直接用浏览器打开 `index.html`（无后端时数据保存在浏览器 localStorage）。

**后端**：

```bash
cd server
npm install
pip3 install -r cv/requirements.txt
npm start          # http://localhost:3000
```

前端默认请求同源 `/api`；后端部署到独立域名时，在前端设置 `window.__API_BASE__`（见 `docs/ARCHITECTURE.md`）。

## GitHub 仓库与在线地址

- 仓库 Repository：https://github.com/pyp202606/frisbee-tactics-analysis
- 在线站点 GitHub Pages：https://pyp202606.github.io/frisbee-tactics-analysis/
- 分支：`main`，Pages 源为 `main` 分支根目录 `/`。

后续更新推送：

```bash
cd frisbee-tactics-analysis
git add .
git commit -m "更新站点"
git push origin main
```

## 当前状态与限制 Notes

- **CV 原型已跑通**：`server/cv/detect.py` 用 OpenCV 抽帧、背景差分追踪球员、HSV 识别飞盘、持盘者切换推断传盘 / 失误，事件交 `engine.js` 算成功率、球员累计与突出队员。合成视频测试见 `cv/make_sample.py`。
- **原型局限**：球员只有追踪编号、不识别姓名号码；分队按画面半区；遮挡和相似配色会误检；比分与战术识别暂未实现。精度提升需替换为训练好的检测模型。
- 纯静态前端无法解析视频；自动统计必须依赖后端流水线。YouTube 链接受平台限制暂不自动下载，请上传视频文件。
- 内置战术板为教学示意动画，跑位路线依据阵型与战术代号重建。
- 清空浏览器站点数据后，localStorage 中的本地草稿会被移除；正式数据以后端数据库为准。
