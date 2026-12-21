# 腾讯云轻量应用服务器部署

当前方案使用同一台 Ubuntu 22.04 服务器上的两个 Docker 服务：

- `personal-workbench`：工作台应用，映射到服务器 `3001` 端口
- `personal-workbench-db`：PostgreSQL，只加入 Docker 内网，不映射公网端口

## 1. 首次部署：从 GitHub 获取项目

推荐使用 GitHub 作为代码源。以下命令适用于仓库可以被服务器读取的情况：

```bash
ssh ubuntu@43.160.217.141
sudo mkdir -p /opt/personal-workbench
sudo chown -R ubuntu:ubuntu /opt/personal-workbench
cd /opt
git clone https://github.com/algid0509/workbench.git personal-workbench
cd /opt/personal-workbench
```

如果服务器目录已经由 `rsync` 上传过代码，可以在现有目录中绑定 Git 仓库：

```bash
cd /opt/personal-workbench
git init
git remote add origin https://github.com/algid0509/workbench.git
git fetch origin
sudo cp -a /opt/personal-workbench "/opt/personal-workbench-backup-$(date +%F-%H%M%S)"
git checkout -f -B main origin/main
```

`.env` 不会被 Git 跟踪，服务器上的数据库密码和登录密码会保留。
强制切换前先创建备份，是为了保护首次从 `rsync` 目录迁移时的旧文件。

## 备用方式：本机上传项目

在本机项目目录的上一级执行。把 `YOUR_LOCAL_PROJECT` 换成本机项目的绝对路径：

```bash
rsync -av --progress \
  --exclude node_modules \
  --exclude dist \
  --exclude .next \
  --exclude .wrangler \
  YOUR_LOCAL_PROJECT/ \
  ubuntu@43.160.217.141:/opt/personal-workbench/
```

## 2. 配置服务器环境变量

```bash
ssh ubuntu@43.160.217.141
cd /opt/personal-workbench
cp .env.example .env
nano .env
```

至少修改这三项：

```env
POSTGRES_PASSWORD=一个强数据库密码
WORKBENCH_EMAIL=你的登录邮箱
WORKBENCH_PASSWORD=一个强工作台密码
WORKBENCH_API_KEY=一段随机长字符串
```

没有 HTTPS 时先保持：

```env
COOKIE_SECURE=false
```

## 3. 启动

```bash
cd /opt/personal-workbench
sudo docker compose up -d --build
sudo docker compose ps
```

浏览器访问：

```text
http://43.160.217.141:3001
```

第一次登录使用 `.env` 中的 `WORKBENCH_EMAIL` 和 `WORKBENCH_PASSWORD`。

`WORKBENCH_API_KEY` 用于 Agent 调用公网专项和任务 API。API Key 验证通过后，即使还没有网页登录，接口也会自动初始化默认项目和占位专项。修改 `.env` 后需要重新创建应用容器：

```bash
sudo docker compose up -d --force-recreate workbench
```

新增专项接口：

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
  -d '{"title":"整理用户访谈记录","project":"工作 - 易用性","special":"待命名专项","dueDate":"2026-12-21","priority":"中","repeat":"不重复"}'
```

不要把 API Key 写入 GitHub、前端代码或聊天记录中。更换 API Key 后，修改服务器 `.env` 并重新创建应用容器即可。

## 4. 查看日志

```bash
sudo docker compose logs -f workbench
sudo docker compose logs -f db
```

## 5. 更新版本（推荐 Git）

本机修改完成并推送到 GitHub 后，在服务器执行：

```bash
cd /opt/personal-workbench
git pull --ff-only origin main
sudo docker compose up -d --build
sudo docker compose ps
```

如果 GitHub 仓库是私有仓库，需要先为服务器配置 SSH Deploy Key，或使用其他安全的 Git 凭据方式；不要把 Personal Access Token 直接写进仓库地址。

## 6. 更新版本（备用：rsync）

本机修改完成后，再次执行本文件前面的 `rsync` 上传命令，然后在服务器执行：

```bash
cd /opt/personal-workbench
sudo docker compose up -d --build
```

不要执行 `docker compose down -v`，否则会删除 PostgreSQL 数据卷。

## 7. 手动备份数据库

```bash
sudo mkdir -p /opt/personal-workbench/backups
sudo docker exec personal-workbench-db pg_dump -U workbench workbench | gzip | sudo tee "/opt/personal-workbench/backups/workbench-$(date +%F).sql.gz" >/dev/null
```

数据库端口 `5432` 不需要加入腾讯云防火墙；只开放 `22` 和 `3001` 即可。后续配置域名和 HTTPS 后，再开放 `80`、`443` 并关闭公网 `3001`。
