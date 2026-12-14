# 飞盘战术分析 · Frisbee Tactics Analyzer

一个多队伍的极限飞盘（Ultimate Frisbee）战术与比赛数据分析网站。
Revolver 只是其中一支内置队伍，Machine 为示例占位队伍；录入比赛后，传盘数据与所用战术会分别写入各队自己的数据库，点进队伍即可查看战绩、传盘成功率与常用战术。

## 功能 Features

- **队伍数据库 Team Database**：首页与「队伍数据库」页列出所有队伍，卡片显示场次、传盘成功率、战术手册数量。
- **比赛录入 Match Entry**：填写两队比分、传盘尝试（Attempts）、接盘成功（Completions），勾选本场使用的战术，可附录像链接；保存后同时写入两队记录。
- **队伍档案 Team Profile**：自动统计
  - 场次 / 胜平负
  - 整体传盘成功率（成功 ÷ 尝试）
  - 战术使用频次排行
  - 历史比赛记录表（可跳转对手队伍）
- **动态战术板 Animated Playbook**：每套战术四阶段动画（站位 → 跑位 → 传盘 → 接盘），附分步讲解与要点；Revolver 内置 23 套来自公开录像的战术，并保留对应录像跳转链接。
- **添加队伍 Add Team**：可新建队伍，逐步积累它自己的比赛数据。

## 技术 Tech

- 纯前端单文件：`index.html`，内联 CSS / 原生 JavaScript，无框架、无构建工具。
- 数据持久化：浏览器 `localStorage`（键 `frisbee_teams_v1`）。
- 路由：页面内 hash 路由（`#/`、`#/teams`、`#/team/<id>`、`#/match/new`、`#/play/<team>/<play>`）。

## 本地运行 Run Locally

直接用浏览器打开 `index.html` 即可，无需服务器或依赖安装。

## 推送到 GitHub Push to GitHub

本机环境未安装 Git，仓库文件已在本目录备好，任选一种方式上传：

**方式一：网页上传（最快）**
1. 在 GitHub 新建仓库（例如 `frisbee-tactics-analysis`），可设为 Public 或 Private。
2. 上传本目录下的 `index.html` 与 `README.md`。
3. 若要开启 GitHub Pages：仓库 **Settings → Pages → Source** 选 `main` 分支、根目录 `/`，保存后得到公开访问地址。

**方式二：命令行（本机装好 Git 后）**

```bash
cd frisbee-tactics-analysis
git init
git add index.html README.md
git commit -m "飞盘战术分析：多队伍战术与传盘数据看板"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

## 说明与限制 Notes

- 站点为纯前端演示：**不能自动解析视频识别传盘**；比赛数据由人工录入，网站据此计算成功率与战术频率。
- 录像文件本身不进入浏览器存储，仅保存链接；内置战术板为教学示意动画，跑位路线依据阵型与战术代号重建。
- 清空浏览器站点数据后，`localStorage` 中的比赛记录会被移除；如需长期存档，可后续导出为 JSON 备份。
