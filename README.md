# JMX 个人工作台

一个用于管理项目、专项、任务和想法的个人工作台。支持本地 Docker 运行，也支持部署到腾讯云轻量应用服务器，通过 PostgreSQL 保存多设备共享数据。

## 功能

- 项目 → 专项 → 具体事项（三层结构）
- 任务按预计完成时间分为“今天”和“接下来”
- 任务支持每天、每周、每月重复
- 右侧/底部抽屉添加任务，包含项目、专项、日期、重复周期和投入时间
- 项目和专项可以新建、编辑
- 今天页面展示项目投入时间、本月汇总和时间热力图
- 想法库用于先记录想法，后续预留 LLM 细化为任务的入口
- 广州天气来自 Open-Meteo
- 登录后通过 PostgreSQL 在多台设备间同步数据
- 移动端提供底部导航、项目/专项选择器和触控友好的任务卡片
- 提供公网 HTTP API，允许 Agent 通过 API Key 新增任务

## 技术栈

- React 19 + vinext + Vite
- Node.js 22+
- PostgreSQL 16
- Docker Compose
- GitHub Actions 暂未配置，当前采用手动部署

## 本地运行

安装依赖：

```bash
npm install
```

启动开发服务器：

```bash
npm run dev
```

浏览器访问 `http://localhost:3001`。

## Docker 运行

复制环境变量文件：

```bash
cp .env.example .env
```

修改 `.env` 中的数据库密码、登录邮箱和工作台密码，然后启动：

```bash
docker compose up -d --build
```

查看服务状态：

```bash
docker compose ps
```

停止服务：

```bash
docker compose down
```

PostgreSQL 数据保存在 Docker volume `workbench-postgres` 中。不要删除该 volume，否则会删除工作台数据。

## 腾讯云部署

当前生产环境为腾讯云轻量应用服务器 Ubuntu 22.04，应用和 PostgreSQL 运行在同一台服务器上，通过 `3001` 端口访问。

完整步骤见 [TENCENT_DEPLOY.md](./TENCENT_DEPLOY.md)。基本流程是：

```bash
git pull
sudo docker compose up -d --build
```

服务器上的 `.env` 只保存在服务器本地，不提交到 GitHub。

## Agent API

在服务器 `.env` 中配置：

```env
WORKBENCH_API_KEY=一段随机长字符串
```

重启服务后，可以通过公网 API 新增专项和任务。

新增专项：

```bash
curl -X POST http://43.160.217.141:3001/api/specials \
  -H "Authorization: Bearer 你的API密钥" \
  -H "Content-Type: application/json" \
  -d '{"project":"工作 - 易用性","special":"登录体验优化"}'
```

新增任务：

```bash
curl -X POST http://43.160.217.141:3001/api/tasks \
  -H "Authorization: Bearer 你的API密钥" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "整理用户访谈记录",
    "project": "工作 - 易用性",
    "special": "待命名专项",
    "dueDate": "2026-12-21",
    "priority": "中",
    "repeat": "不重复",
    "minutesToday": 0
  }'
```

必填字段是 `title`、`project`、`special` 和 `dueDate`。`priority` 可选 `高`、`中`、`低`；`repeat` 可选 `不重复`、`每天`、`每周`、`每月`。首次调用时，如果工作台还没有初始化，API 会自动创建默认项目和占位专项，不需要先登录网页。

API Key 只保存在服务器 `.env`，不要提交到 GitHub 或放进客户端代码。

## 常用命令

```bash
npm run build       # 构建检查
npm run lint        # ESLint 检查
npm test            # 构建并运行测试
npm run db:generate # 生成 Drizzle 迁移
```

## 数据与安全

- `.env`、数据库密码和工作台密码不得提交到 Git
- PostgreSQL 默认不映射到公网端口
- 当前使用 IP + HTTP 访问，因此 `COOKIE_SECURE=false`
- 配置 HTTPS 和域名后，应将 `COOKIE_SECURE` 改为 `true`
