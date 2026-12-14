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
├── render.yaml           # Render 蓝图部署配置（Docker 后端）
├── server/
│   ├── Dockerfile        # 后端镜像：Node 22 + Python OpenCV + ffmpeg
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

## 部署后端 Deploy Backend

前端 Pages 是纯静态站点，自动分析必须把 `server/` 部署到能运行 Node + Python(OpenCV) + ffmpeg 的主机。

**方式一：Render（推荐，免费套餐）**

仓库根目录已提供 `render.yaml`：在 Render 中新建 **Blueprint / Web Service**，连接本仓库，识别到 `render.yaml` 后以 `server/Dockerfile` 构建（镜像内已装好 Python OpenCV、NumPy、ffmpeg）。部署完成后得到形如 `https://<service>.onrender.com` 的后端地址。

**方式二：任意 Docker 主机**

```bash
cd server
docker build -t frisbee-api .
docker run -p 3000:3000 -e CORS_ORIGIN='https://pyp202606.github.io' frisbee-api
```

**环境变量**

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `PORT` | `3000` | 监听端口 |
| `HOST` | `0.0.0.0` | 监听地址 |
| `CORS_ORIGIN` | `*` | 允许的前端来源，逗号分隔；上线建议填 Pages 域名 |
| `DATA_DIR` | `server/data` | JSON 数据库与上传视频目录 |
| `PYTHON_BIN` | `python3` | Python 解释器路径 |
| `DETECTOR_PATH` | `server/cv/detect.py` | CV 检测器脚本路径 |

**把前端接到后端**：后端上线后，在 `index.html` 顶部把 `window.__API_BASE__` 设为后端地址（或在浏览器控制台先验证），例如：

```js
window.__API_BASE__ = 'https://<service>.onrender.com';
```

> 注意：免费/临时主机的文件系统是临时存储，重启或重新部署后 `db.json` 与上传视频会清空；长期使用需接外部数据库（PostgreSQL 等）并把视频存对象存储。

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
