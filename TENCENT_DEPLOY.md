# 腾讯云轻量应用服务器部署

当前方案使用同一台 Ubuntu 22.04 服务器上的两个 Docker 服务：

- `personal-workbench`：工作台应用，映射到服务器 `3001` 端口
- `personal-workbench-db`：PostgreSQL，只加入 Docker 内网，不映射公网端口

## 1. 本机上传项目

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

## 4. 查看日志

```bash
sudo docker compose logs -f workbench
sudo docker compose logs -f db
```

## 5. 更新版本

本机修改完成后，再次执行上传命令，然后在服务器执行：

```bash
cd /opt/personal-workbench
sudo docker compose up -d --build
```

不要执行 `docker compose down -v`，否则会删除 PostgreSQL 数据卷。

## 6. 手动备份数据库

```bash
sudo mkdir -p /opt/personal-workbench/backups
sudo docker exec personal-workbench-db pg_dump -U workbench workbench | gzip | sudo tee "/opt/personal-workbench/backups/workbench-$(date +%F).sql.gz" >/dev/null
```

数据库端口 `5432` 不需要加入腾讯云防火墙；只开放 `22` 和 `3001` 即可。后续配置域名和 HTTPS 后，再开放 `80`、`443` 并关闭公网 `3001`。
