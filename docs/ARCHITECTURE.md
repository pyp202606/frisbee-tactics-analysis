# 架构说明 · Architecture

## 整体结构

```
frisbee-tactics-analysis/
├── index.html            # 前端（GitHub Pages 静态站点）
├── README.md
├── docs/ARCHITECTURE.md  # 本文档
└── server/               # 后端骨架（Node.js + Express）
    ├── package.json
    ├── src/
    │   ├── index.js         # Express 入口、CORS、路由挂载
    │   ├── db.js            # JSON 文件持久层（可替换为数据库）
    │   ├── models.js        # 队伍 / 比赛 / 球员统计模型
    │   ├── stats.js         # 成功率、球员累计、突出队员排名
    │   ├── queue.js         # 异步任务队列骨架
    │   ├── routes/
    │   │   ├── teams.js      # GET /api/teams, GET /api/teams/:id
    │   │   └── matches.js   # POST /api/matches, GET /api/matches/:id, POST /api/matches/:id/events, POST /api/matches/:id/report
    │   └── analyzer/
    │       ├── index.js      # 分析流水线编排
    │       ├── engine.js     # 事件驱动统计引擎（成功率 / 球员 / 战术）
    │       └── extract.js    # 视频源解析 / 抽帧（占位）
    └── data/db.json         # 运行时生成，已 gitignore
```

## 数据流 Flow

1. 用户在前端粘贴视频链接 + 双方队名 → `POST /api/matches`。
2. 后端按队名**查找或自动创建**队伍记录；不存在即建库，已存在则后续报告并入该队。
3. 比赛记录状态为 `pending`，进入异步分析队列。
4. 分析流水线（`server/src/analyzer/`）逐阶段处理：解析视频 → 抽帧 → 球员识别 → 飞盘追踪 → 战术推断 → 产出事件流。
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

## 待接入的能力

事件引擎已可计算统计；剩下的是**让 CV 模块产出事件流**：

- **视频抽帧**：`analyzer/extract.js`，接 ffmpeg 或视频解码。
- **球员识别**：检测双方人员、号码/身份，分配到 A/B 队。
- **飞盘追踪**：追踪飞盘位置，判定传盘、接盘、掉落与回合，输出 `pass / catch / drop / assist` 事件。
- **战术推断**：按跑位聚类匹配阵型与战术代号，写入事件的 `tactic` 字段。
- **存储替换**：`db.js` 目前写 JSON 文件；接入正式数据库时保持其接口不变即可。

事件格式示例见 `server/examples/sample-events.json`。

## 本地运行

```bash
cd server
npm install
npm start          # http://localhost:3000
```

前端默认请求同源 `/api`；后端部署到独立域名时，在前端设置：

```js
window.__API_BASE__ = 'https://你的后端地址';
```

## 部署提示

- 前端：GitHub Pages（仓库根目录 `index.html`）。
- 后端：可部署到 Render / Railway / Fly / 云主机；需允许前端域名的 CORS（`cors` 中间件已开启）。
- 自动视频分析依赖算力与模型，建议异步任务 + 队列，不要在页面请求里同步跑 CV。
