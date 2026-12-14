# 架构说明 · Architecture

## 整体结构

```
frisbee-tactics-analysis/
├── index.html            # 前端（GitHub Pages 静态站点）
├── README.md
├── docs/ARCHITECTURE.md  # 本文档
└── server/               # 后端（Node.js + Express + Python CV 原型）
    ├── package.json
    ├── cv/
    │   ├── detect.py        # OpenCV 启发式检测：球员追踪、飞盘识别、传盘推断
    │   ├── make_sample.py    # 合成测试视频生成器
    │   └── requirements.txt # Python 依赖
    ├── src/
    │   ├── index.js         # Express 入口、CORS、路由挂载
    │   ├── db.js            # JSON 文件持久层（可替换为数据库）
    │   ├── models.js        # 队伍 / 比赛 / 球员统计模型
    │   ├── stats.js         # 成功率、球员累计、突出队员排名
    │   ├── queue.js         # 异步任务队列
    │   ├── routes/
    │   │   ├── teams.js      # GET /api/teams, GET /api/teams/:id
    │   │   └── matches.js   # CRUD + 事件回写 + 视频上传 /:id/video
    │   └── analyzer/
    │       ├── index.js      # 流水线编排：事件引擎 / 调用 Python CV
    │       ├── engine.js     # 事件驱动统计引擎（成功率 / 球员 / 战术）
    │       └── extract.js    # 视频源解析（占位）
    └── data/                # db.json 与上传视频，已 gitignore
```

## 数据流 Flow

1. 用户在前端填写双方队名，可粘贴链接或**上传视频文件** → `POST /api/matches`；文件再经 `POST /api/matches/:id/video` 上传。
2. 后端按队名**查找或自动创建**队伍记录；不存在即建库，已存在则后续报告并入该队。
3. 比赛进入异步队列：有视频文件时走 `analyze-video`，调用 `cv/detect.py`；否则走事件流 `analyze-match`。
4. **CV 原型 `cv/detect.py`**：抽帧 → 背景差分提取球员轮廓 → 最近邻追踪编号 → HSV 识别飞盘 → 持盘者切换推断传盘 / 失误，输出事件流。
5. **事件引擎 `engine.js`** 把事件流汇总为报告：双方传盘尝试 / 成功、球员接盘 / 助攻 / 失误 / 个人传盘成功率、战术频次；可经 `POST /api/matches/:id/events` 追加事件并重算。
6. 报告写入比赛记录；队伍档案读取时实时聚合。前端 `GET /api/teams/:id` 拉取战绩、传盘成功率、球员排名与比赛记录。

## 数据模型 Data Model

### Team 队伍
| 字段 | 说明 |
| --- | --- |
| id | 唯一标识（队名 slug） |
| name / nameEn | 中英文名 |
| color | 队伍标识色 |

### Match 比赛
| 字段 | 说明 |
| --- | --- |
| id | 比赛编号 |
| videoUrl | 视频链接 |
| status | `pending` / `analyzing` / `done` / `failed` |
| teamA / teamB | 双方队伍 id |
| scoreA / scoreB | 比分 |
| passesA(B) / completionsA(B) | 传盘尝试 / 成功 |
| playersA / playersB | 双方球员统计数组 |
| tacticsA / tacticsB | 所用战术 |
| engine | `stub`（占位）/ `cv-pipeline` / `manual-import` |

### PlayerStat 球员单场统计
`name, catches 接盘, drops 失误, assists 助攻, throwAttempts 传盘尝试, throwCompletions 传盘成功, usage 参与回合`

## CV 原型现状与改进方向

`cv/detect.py` 已能在上传视频上跑通：球员轮廓追踪、飞盘色块识别、同队持盘切换记为成功传盘、飞盘丢失记为失误。当前为**启发式规则原型**，局限：

- 球员只有追踪编号（P1、P2…），不能识别真实姓名 / 号码；
- 分队按画面左右半区，改进方向为球衣颜色聚类；
- 遮挡、远距离、相似配色会误检；比分与战术识别暂未实现；
- 后续可把检测/追踪替换为训练好的模型（如 YOLO + 多目标追踪），事件格式保持不变即可对接引擎。

其他待接入：战术推断（跑位聚类匹配阵型代号）、正式数据库替换（`db.js` 保持接口不变）。

事件格式示例见 `server/examples/sample-events.json`，合成测试视频由 `cv/make_sample.py` 生成。

## 本地运行

```bash
cd server
npm install
pip3 install -r cv/requirements.txt   # OpenCV / NumPy
npm start                            # http://localhost:3000
```

单独跑检测器：

```bash
python3 cv/detect.py match.mp4 --fps 5 --out events.json
```

前端默认请求同源 `/api`；后端部署到独立域名时，在前端设置：

```js
window.__API_BASE__ = 'https://你的后端地址';
```

## 部署提示

- 前端：GitHub Pages（仓库根目录 `index.html`）。
- 后端：仓库提供 `render.yaml`（Render 蓝图）与 `server/Dockerfile`（Node 22 + 系统 Python OpenCV/NumPy + ffmpeg）；也可在任意 Docker 主机或云主机运行。
- CORS 默认全开；上线建议把 `CORS_ORIGIN` 设为 Pages 域名。
- 可用环境变量：`PORT`、`HOST`、`CORS_ORIGIN`、`DATA_DIR`、`PYTHON_BIN`、`DETECTOR_PATH`。
- 自动视频分析依赖算力与模型，已走异步队列，不在页面请求里同步跑 CV。
- 免费/临时主机文件系统易失，`db.json` 与上传视频重启后清空；长期使用需接外部数据库与对象存储。
