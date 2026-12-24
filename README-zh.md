# Headscale Panel

<p align="center">
    <a href="README-zh.md">中文</a> |
    <a href="README.md">English</a>
    <br>
    <a href="docs/screenshots-zh.md">界面演示</a>
</p>

<p align="center">
    <a href="LICENSE">
        <img src="https://img.shields.io/badge/License-AGPL%20v3-blue.svg">
    </a>
    <a href="https://go.dev">
        <img src="https://img.shields.io/github/go-mod/go-version/headscale-panel/panel?filename=backend%2Fgo.mod&color=blue" alt="Go Version">
    </a>
    <a href="https://react.dev">
        <img src="https://img.shields.io/github/package-json/dependency-version/headscale-panel/panel/react?filename=frontend%2Fpackage.json&color=blue" alt="React Version">
    </a>
</p>

> [!WARNING]
> 本项目目前处于非常初期的开发阶段，可能存在严重错误、功能缺失或完全不可用等问题。我们会积极跟进并解决已上报的 issue，并持续推进功能开发与 Bug 修复。非常不推荐用于公网及生产环境。

一个现代化的 Headscale 管理面板，提供简洁、面向网络运维的用户界面，支持设备管理、用户管理、ACL 可视化、路由管理、DNS 管理、在线时长统计等功能。

> **当前支持的 Headscale 版本**：`0.30.0-beta.1`（`≥ 0.30`）。详细适配进度与 API 基线见 [`docs/dev-handbook-zh.md`](docs/dev-handbook-zh.md#4-headscale-适配进度与-api-基线)。

## ✨ 核心功能

### 🎨 现代化 UI
- **简洁控制台风格设计**：浅色主题，蓝色主色调，科技感十足
- **响应式布局**：支持桌面端和移动端
- **流畅动画**：平滑过渡和微交互效果
- **网络拓扑可视化**：实时展示设备连接关系及 ACL 访问矩阵
- **实时推送**：WebSocket 驱动的状态实时更新

### 📊 监控统计
- **在线时长统计**：基于 InfluxDB 的精确时长记录
- **设备状态监控**：实时显示设备在线/离线状态及历史状态条
- **在线率概览**：支持今日、近 7 天、近 30 天与历史在线率统计

### 🛠️ 设备管理
- **设备列表**：查看所有已注册设备，支持按用户、状态、标签筛选搜索
- **设备操作**：重命名、删除、过期、添加/修改标签、补全缺失 IP
- **节点注册与认证**：手动注册新节点，或审批/拒绝待认证会话
- **预授权密钥**：创建、查看、过期 PreAuthKey

### 👥 用户与权限管理
- **网络身份（Headscale 用户）**：创建、重命名、删除及对账 Headscale 网络用户
- **面板账户**：独立的面板登录账户管理，支持启用/禁用
- **网络身份绑定**：将面板账户与 Headscale 网络身份绑定，支持多身份
- **角色与权限**：基于 RBAC 的角色管理与细粒度权限分配
- **2FA 支持**：TOTP 两步验证

### 🔒 ACL 管理
- **声明式 Grants**：支持 Headscale 0.30+ Grants 策略可视化编辑
- **旧版 ACL 规则**：图形化规则编辑器，支持拖拽调整优先级顺序
- **新版策略能力**：查看与编辑 `NodeAttrs`、SSH 规则/测试、自动批准路由、随机客户端端口等
- **JSON 编辑器**：直接编辑 HuJSON 策略内容
- **资源同步**：一键将已定义资源同步为 ACL Hosts 条目

### 🛣️ 路由管理
- **路由列表**：查看所有设备发布的子网路由
- **启用/禁用**：逐条控制路由的激活状态

### 🌐 DNS 管理
- **自定义记录**：管理 Headscale extra-records（A / AAAA 记录）

### 🔗 快速连接
- **命令生成**：自动生成连接命令
- **SSH 命令生成**：生成 tailscale SSH 连接命令
- **一键复制**：快速复制到剪贴板
- **PreAuthKey**：生成预授权密钥

### 📦 资源中心
- **资源管理**：以 IP + 端口形式定义内部资源（ACL 主机别名）
- **资源同步**：将资源自动同步为 ACL Hosts 条目
- **权限控制**：基于角色的资源访问控制

### ⚙️ 系统设置与运维
- **初始化向导**：引导式首次配置，内置预检与连通性测试
- **连接配置**：管理 Headscale HTTP API 地址、API Key 与 TLS 模式
- **配置托管**：Headscale 配置文件校验、漂移检测与下发部署
- **生命周期控制**：可选通过 Docker 启停/重启 Headscale 容器（`HS_LIFECYCLE_ENABLED`）
- **数据同步**：从 Headscale 手动同步数据

### 🆔 OIDC Provider
- **内置 OIDC**：完整实现 OpenID Connect 服务，可作为 Headscale 的认证提供者
- **外部 OIDC 登录**：支持通过外部 OIDC 提供者登录面板
- **OAuth2 客户端**：管理第三方应用接入，支持密钥轮换
- **统一认证**：一套账号管理所有服务

---

## 🚀 快速开始

### 使用 Docker（推荐）

以下方式适用于镜像/部署场景；如果是本地开发，请参考下方[本地开发](#本地开发)章节。

**拉取镜像：**

```bash
docker pull ghcr.io/headscale-panel/panel:latest
```

**使用 Docker Compose（推荐）：**

将以下内容保存为 `docker-compose.yml`，按实际需求修改配置项，然后准备 Headscale 配置文件（见下方）。

```yaml
networks:
  private:
    driver: bridge
    ipam:
      config:
        - subnet: 172.20.200.0/24

services:
  headscale-server:
    image: ghcr.io/juanfont/headscale:0.30.0-beta.1
    container_name: headscale-server
    hostname: headscale-server
    volumes:
      - ./headscale/config:/etc/headscale
      - ./headscale/data:/var/lib/headscale
    environment:
      TZ: Asia/Shanghai
    expose:
      - '8080'
    command: serve
    healthcheck:
      test: ["CMD", "headscale", "debug", "health"]
      interval: 5s
      timeout: 3s
      retries: 5
    networks:
      - private
    restart: unless-stopped
    tty: true

  headscale-panel:
    image: ghcr.io/headscale-panel/panel:latest
    container_name: headscale-panel
    hostname: headscale-panel
    volumes:
      - ./headscale/config:/app/headscale/etc
      - ./headscale/data:/app/headscale/lib
      - ./panel/data:/app/data
    environment:
      SYSTEM_BASE_URL: http://localhost:8090/panel
      JWT_SECRET: replace-this-with-at-least-32-chars-random-secret
      JWT_EXPIRE: 24
      HEADSCALE_ETC_DIR: /app/headscale/etc
      HEADSCALE_LIB_DIR: /app/headscale/lib
    ports:
      - '8090:8080'
    networks:
      - private
    depends_on:
      headscale-server:
        condition: service_healthy
    restart: unless-stopped
    tty: true
```

**启动服务：**

```bash
# 创建目录结构
mkdir -p headscale/config headscale/data panel/data

# 将下方 Headscale 配置写入 ./headscale/config/config.yaml

# 启动
docker compose up -d

# 生成 Headscale API Key（首次启动后执行）
docker exec headscale-server headscale api keys create
```

首次访问面板（`http://localhost:8090/panel` 或反向代理地址），进入初始化向导，在「连接配置」步骤填写：

- **API 地址**：`http://headscale-server:8080`（面板与 Headscale 位于同一 Docker 网络，直接使用服务名与 HTTP 端口）
- **API Key**：填入上方命令生成的 Key
- **允许明文 HTTP**：Headscale 的 HTTP 监听未启用 TLS 时勾选

> 若在生产环境通过反向代理（如 Nginx）暴露服务，请将 `SYSTEM_BASE_URL` 改为外部 HTTPS 地址（如 `https://vpn.example.com/panel`），并将 `ports` 改回 `expose: ['8080']`。

### TLS 模式选择（初始化向导/设置页）

面板只使用 Headscale 的 **HTTP API**（0.30 起 gRPC 已移除），支持三种连接方式：

1. **明文 HTTP**
  - 适用于 Headscale 的 HTTP 端口未启用 TLS（内网典型场景）。
  - 配置：`允许明文 HTTP = 开启`。

2. **HTTPS + 跳过证书验证**
  - 适用于 Headscale 使用自签名证书。
  - 配置：`允许明文 HTTP = 关闭`，`跳过 TLS 证书验证 = 开启`。

3. **HTTPS + 自定义 CA 证书（推荐用于私有 PKI）**
  - 适用于证书由私有 CA 签发。
  - 配置：`允许明文 HTTP = 关闭`，`跳过 TLS 证书验证 = 关闭`，并在 `自定义 CA 证书（PEM）` 中粘贴 CA 的 PEM 内容。
  - 如果使用公网 CA（如 ZeroSSL），`自定义 CA 证书（PEM）` 保持为空即可（使用系统根证书）。

面板通过 HTTP API 连接 Headscale，需提前准备好 Headscale 配置文件。以下为推荐最小配置（`./headscale/config/config.yaml`）：

> **安全建议**：把 Headscale 的 HTTP 监听限制在内网，或在其前面终止 TLS。直接从公网暴露明文 HTTP 管理接口会让 API Key 以明文传输。

```yaml
server_url: https://vpn.example.com
listen_addr: 0.0.0.0:8080
metrics_listen_addr: 0.0.0.0:9090
noise:
    private_key_path: /var/lib/headscale/noise_private.key
prefixes:
    v4: 100.100.0.0/16
    v6: fd7a:115c:a1e0::/48
    allocation: sequential
derp:
    server:
        enabled: false
    paths:
        - /etc/headscale/derp-custom.yaml
database:
    type: sqlite
    sqlite:
        path: /var/lib/headscale/db.sqlite
        write_ahead_log: true
dns:
    base_domain: example.net
    magic_dns: true
    nameservers:
        global:
            - 1.1.1.1
            - 1.0.0.1
policy:
    mode: database
```

对应的推荐最小 `./headscale/config/derp-custom.yaml`

```yaml
regions:
  900:
    regionid: 900
    regioncode: custom
    regionname: My Region
    nodes:
      - name: 900a
        regionid: 900
        hostname: myderp.example.com
        stunport: 0
        stunonly: false
        derpport: 0
```

> 更多配置项请参考：https://headscale.net/stable/ref/configuration/

### 环境变量

只有决定进程如何部署的配置放在环境变量里；能在地面页修改的一律存入数据库。

| 变量名                         | 说明                                                                     | 默认值                  |
| ------------------------------ | ------------------------------------------------------------------------ | ----------------------- |
| `SYSTEM_PORT`                  | 面板监听端口                                                             | `:8080`                 |
| `SYSTEM_BASE_URL`              | 面板外部访问地址（IdP issuer、cookie、CORS 均依赖）                      | `http://localhost:8080` |
| `SYSTEM_DEBUG`                 | 从磁盘直出前端并开启调试路由                                             | `false`                 |
| `SYSTEM_SETUP_BOOTSTRAP_TOKEN` | 初始化引导令牌（≥32 字符，留空则不启用）                                 | —                       |
| `JWT_SECRET`                   | **必填。** 用于加密存储的凭据（Headscale API Key）。≥32 字符，禁用占位值 | —                       |
| `JWT_EXPIRE`                   | 访问令牌有效期（小时）                                                   | `24`                    |
| `JWT_KEY_DIR`                  | RSA 令牌签名密钥存放目录                                                 | `data/keys`             |
| `DATA_DIR`                     | 数据库、密钥与 Headscale 文件的父目录                                    | `data`                  |
| `DB_PATH`                      | SQLite 数据库文件                                                        | `data/data.db`          |
| `HEADSCALE_ETC_DIR`            | 面板侧挂载的 Headscale `/etc/headscale`                                  | `data/headscale/etc`    |
| `HEADSCALE_LIB_DIR`            | 面板侧挂载的 Headscale `/var/lib/headscale`                              | `data/headscale/lib`    |
| `FRONTEND_DIR`                 | 编译后的前端资源目录（相对可执行文件）                                   | `frontend`              |
| `INFLUXDB_URL`                 | InfluxDB 地址（留空则禁用指标统计）                                      | —                       |
| `INFLUXDB_TOKEN`               | InfluxDB 认证 Token                                                      | —                       |
| `INFLUXDB_ORG`                 | InfluxDB 组织名                                                          | `headscale-panel`       |
| `INFLUXDB_BUCKET`              | InfluxDB Bucket 名                                                       | `metrics`               |
| `HS_LIFECYCLE_ENABLED`         | 允许面板启停 Headscale 容器                                              | `false`                 |
| `HS_LIFECYCLE_MODE`            | 启停方式（仅支持 `docker`）                                              | `docker`                |
| `HS_CONTAINER_NAME`            | 被控制的 Headscale 容器名（启用 lifecycle 时必填）                       | —                       |

`JWT_SECRET` 不再自动生成。它用于加密存储的 Headscale API Key，若每个进程随机生成，重启后所有凭据将永久无法解密。缺失或过短会直接启动失败并报错。

访问令牌的签名使用 `JWT_KEY_DIR` 下的 RSA 密钥，不再使用 `JWT_SECRET`。备份时请把 `data/keys/` 与 `data/data.db` 一起备份；只恢复其中一个会导致会话失效且已存凭据无法解密。

## 🏗️ 架构说明

```mermaid
flowchart TB
    A["浏览器/客户端"] <-->|HTTPS| B["反向代理 (Nginx)"]

    B --> C["Panel :8080 UI+API"]
    B --> D["Headscale HTTP :8080"]
    B --> E["Tailscale 客户端"]

    C -->|"HTTP API + 配置文件"| D
    E --> D
```

- **Headscale Panel**（本项目）：管理面板，提供 Web UI 和 REST API。通过 Headscale 的 HTTP API 通信并编辑其配置文件，**不读写 Headscale 的数据库**。
- **Headscale**：VPN 控制平面，Tailscale 客户端直接连接此服务（不经过面板）。

`pkg/hsapi` 是面板访问 Headscale 的唯一出口。

---

## 🌐 反向代理配置

推荐将面板挂载在 `/panel/` 路径下，与 Headscale 共用同一域名。以下为 Nginx 示例（`SYSTEM_BASE_URL=https://vpn.example.com/panel`）：

```nginx
server {
    listen 443 ssl http2;
    server_name vpn.example.com;

    ssl_certificate     /etc/ssl/certs/vpn.example.com/fullchain.pem;
    ssl_certificate_key /etc/ssl/private/vpn.example.com/privkey.pem;

    location ^~ /panel/ {
        proxy_pass http://headscale-panel:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }

    location ^~ / {
        proxy_pass http://headscale-server:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

> 使用面板内置 OIDC 时，还需确保 `/.well-known/openid-configuration` 和 `/api/v1/oidc/` 路径能到达面板（即额外添加对应 `location` 块，`proxy_pass` 同面板地址）。

---

## 🔧 开发指南

本地开发环境搭建、架构说明及 Headscale 适配/升级流程，请参阅 [`docs/dev-handbook-zh.md`](docs/dev-handbook-zh.md)。

---

## 📄 License

GNU AGPLv3
