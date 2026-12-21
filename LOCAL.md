# 本机运行

需要已安装 Docker Desktop 或 Docker Engine。

```bash
docker compose up --build -d
```

启动后访问：<http://localhost:3001>

查看日志：

```bash
docker compose logs -f workbench
```

停止服务：

```bash
docker compose down
```

首次使用前复制 `.env.example` 为 `.env`，并填写数据库密码、登录邮箱和工作台密码。应用和 PostgreSQL 会在同一组 Docker Compose 服务中启动，数据库数据保存在 `workbench-postgres` volume 中。
