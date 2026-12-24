# 从零启动本地开发环境手册

本文档说明本仓库如何通过根目录单一 **`mise`** 配置管理全部工具链与脚本，并提供一套从 0 启动本地完整开发与验证环境的操作指南。

> [!NOTE]
> 本手册默认以 **Linux** 开发机为前提编写（所有脚本、Docker 挂载与 `/dev/net/tun` 均基于 Linux 环境）。如使用 macOS 或 Windows（WSL2），请自行适配相应环境。

---

## 1. `mise` 在本项目中负责什么

1. **运行时工具链（`[tools]`）**
   - 统一锁定并安装 Go、Node.js 与 pnpm，具体版本以根目录 [`mise.toml`](../mise.toml) 中的 `[tools]` 定义为准。
2. **统一环境变量（`[env]`）**
   - 自动注入 `PROJECT_ROOT`、`BACKEND_DIR`、`FRONTEND_DIR`、`SHELL_DIR`、`DEV_DATA_DIR`（根目录 `dev-data/`，已纳入 `.gitignore`）与 `HS_REPO_URL`。
3. **模块化任务编排（`[tasks.*]`）**
   - 所有 Shell 脚本已拆分为单一职责的功能模块存放于 `shell/{lib,dev,hs,certs}`，统一由 `mise run <任务名>` 编排调用。

### 核心任务一览

| 分组 | 常用任务 | 用途说明 |
| --- | --- | --- |
| **后端开发** | `backend:dev`、`backend:build`、`backend:vet`、`backend:tidy` | 运行、编译、静态检查与整理 Go 后端依赖 |
| **前端开发** | `frontend:install`、`frontend:dev`、`frontend:build`、`frontend:check`、`frontend:lint`、`frontend:lint:fix` | 安装依赖、启动 Vite 热重载、类型检查、Lint 与构建 |
| **全量门禁与构建** | `check`、`build`、`build:docker` | 一键运行前后端全部检查 + Headscale 漂移检测，或构建二进制/生产镜像 |
| **开发栈（正式镜像）** | `dev:up`、`dev:up:host`、`dev:up:fresh` | 拉取并运行正式版 Headscale 镜像（如 `ghcr.io/juanfont/headscale`） |
| **开发栈运维** | `dev:verify`、`dev:logs`、`dev:down`、`dev:down:volumes`、`dev:reset` | 端到端网络隔离/路由断言、查看日志、停止环境或彻底清空 `dev-data/` 与卷 |
| **开发栈子模块** | `dev:check-deps`、`dev:prepare`、`dev:clean-hs-state`、`dev:ensure-hs-image`、`dev:build-panel`、`dev:start`、`dev:bootstrap:{apikey,identities,clients,panel}` | 可独立运行的底层模块脚本，由上层 `dev:up*` 按序组合 |
| **Headscale 上游维护** | `hs:diff`、`hs:vendor-spec`、`hs:check-drift`、`hs:build-image` | 对比上游 API/配置差异、生成降级 OpenAPI 3.0.3 规范、校验基线一致性与构建源码镜像 |
| **TLS 证书工具** | `certs:self-signed`、`certs:private-ca` | 生成自签名证书或私有 CA 签发证书，输出至 `dev-data/cert/` |

---

## 2. 本地开发环境数据目录（`dev-data/`）

所有本地开发产生的运行期数据均集中在项目根目录的 **`dev-data/`** 下：

```text
dev-data/
├── headscale/
│   ├── etc/config.yaml         # 首次由 shell/docker/dev/headscale/config.yaml.tpl 初始化
│   └── lib/                    # Headscale SQLite 数据库、密钥与 extra-records.json
├── panel/                      # Panel SQLite 数据库与 RS256 签名密钥
├── influxdb/                   # InfluxDB 2 时序数据
├── state/                      # bootstrap 生成的 api-key.env 与 preauth.env
└── cert/                       # mise run certs:* 生成的本地开发证书
```

执行 `mise run dev:reset` 即可一键销毁全部容器、Docker 卷与 `dev-data/` 目录。

---

## 3. 从 0 启动本地开发环境操作步骤

### 第 1 步：准备宿主机依赖
- **Docker**（20.10+，含 `docker compose` 插件）且具备 `/dev/net/tun`。
- **`mise`**：按官方文档安装并接入 Shell（https://mise.jdx.dev/getting-started.html）。
- **`jq`** 与 **`openssl`**（供 `dev:verify` 与 `certs:*` 使用）。

### 第 2 步：信任配置并安装工具链与依赖
```bash
git clone <repo-url> headscale-panel
cd headscale-panel
mise trust mise.toml
mise install
mise run frontend:install
```

### 第 3 步：运行基础质量检查
```bash
mise run check
```

### 第 4 步：启动本地开发 Tailnet 栈

#### 模式 A：全容器模式
```bash
mise run dev:up
```
该命令会自动完成：检查依赖 → 初始化 `dev-data/` → 拉取 Headscale 正式镜像 → 构建 Panel 镜像 → 启动 Headscale / InfluxDB / `client-a` / `client-b` / `target-a` / `target-b` / Panel → 签发 API Key → 创建 `alice` 与 `bob` → 自动登录两台 Tailscale 客户端 → 自动初始化面板管理员（`admin` / `dev-admin-password-1234`）。

#### 模式 B：宿主机前后端热重载模式（日常改代码推荐）
```bash
# 终端 1：仅启动基础设施与客户端容器
mise run dev:up:host

# 终端 2：启动 Go 后端
mise run backend:dev

# 终端 3：启动 Vite 前端热重载
mise run frontend:dev
```

### 第 5 步：验证网络连通并打开浏览器
```bash
mise run dev:verify
```
6 项断言全部通过后，即可访问：
- **面板界面（容器模式）**：`http://localhost:8090/panel`
- **面板界面（宿主机 Vite 模式）**：`http://localhost:5173/panel`
- **Headscale HTTP API**：`http://localhost:5080`
- **默认管理员账号**：`admin` / `dev-admin-password-1234`（可在 `shell/docker/dev/.env` 中修改）

### 第 6 步：常用运维命令
```bash
mise run dev:logs          # 实时查看容器日志
mise run dev:down          # 停止容器（保留 dev-data/ 与卷）
mise run dev:reset         # 彻底清理容器、卷与 dev-data/
```

---

## 4. Headscale 适配进度与 API 基线

面板通过 Headscale 的 HTTP API 通信，并针对一个特定的上游 commit 适配。升级 Headscale 之前请先核对下表。

| 项           | 值                                                                                                                                                                                  |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 适配基线     | `juanfont/headscale@69349bdcd3f301592a8c364491109876859ac257`                                                                                                                       |
| 基线版本     | `0.30.0-beta.1`                                                                                                                                                                     |
| 版本门禁     | 能力探测——`/api/v1/health` 有响应即视为 ≥ 0.30。`/version` 的版本字符串在开发构建中可能为空或 `dev`，因此不作为门禁依据。                                                           |
| 使用的 API   | `/api/v1/{apikey,auth,health,node,policy,preauthkey,user}`、`/api/headscale/v0/{oauth-clients,nodes,policy,tags}`                                                                   |
| API 演进计划 | 当前处于 `v1+v0-full` 过渡形态；上游 Headscale 已弃用 `/api/v1` 并计划在 `0.33` 中彻底移除。待 `0.33` 全面使用 `v0` 替换时，panel 也将全量切换到 `/api/headscale/v0`。 |
| 未使用       | `/api/v2/oauth`、`/api/v2/keys` 写操作、`PATCH /api/v2/tailnet/-/settings`（上游返回 501）                                                                                          |

升级 Headscale 均通过 `mise` 执行：

```bash
# 1) 查看上游变更
mise run hs:diff -- <旧版本> <新版本>

# 2) 为新 commit 重新生成并入库 OpenAPI 文档
mise run hs:vendor-spec -- <新版本>
# 然后更新 backend/pkg/hsapi/spec/BASELINE 中的基线 commit
```

`mise run hs:check-drift` 会在适配基线与入库的 OpenAPI 文档不一致时让 CI 失败。
