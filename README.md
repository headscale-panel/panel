# Headscale Panel

<p align="center">
    <a href="README-zh.md">中文</a> |
    <a href="README.md">English</a>
    <br>
    <a href="docs/screenshots.md">Screenshots</a>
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
> This project is in a very early stage of development. You may encounter critical bugs, missing features, or complete unavailability. We are actively working to resolve reported issues and will continue to push forward with fixes and new features. Use on public networks or in production environments is strongly discouraged.

A modern Headscale management panel with a clean, network-operations-focused UI. Supports device management, user management, ACL visualization, route management, DNS management, uptime statistics, and more.

> **Supported Headscale Version**: `0.30.0-beta.1` (`≥ 0.30`). For API baseline and upgrade details, see [`docs/dev-handbook.md`](docs/dev-handbook.md#4-headscale-compatibility--api-baseline).

## ✨ Features

### 🎨 Modern UI
- **Clean dashboard design**: Light theme with a blue accent color palette
- **Responsive layout**: Works on both desktop and mobile
- **Smooth animations**: Polished transitions and micro-interactions
- **Network topology visualization**: Real-time device connection graph and ACL access matrix
- **Real-time updates**: WebSocket-powered live state refresh

### 📊 Monitoring & Statistics
- **Uptime tracking**: Accurate session duration recording backed by InfluxDB
- **Device status monitoring**: Real-time online/offline indicators with historical uptime bars
- **Health overview**: Today, 7-day, 30-day, and all-time online rate statistics

### 🛠️ Device Management
- **Device list**: Browse all registered devices with filtering by user, status, or tag
- **Device actions**: Rename, delete, expire, add/edit tags, and backfill missing IPs
- **Node registration & auth**: Manually register nodes or approve/reject pending auth sessions
- **Pre-auth keys**: Create, view, and expire PreAuthKeys

### 👥 Users & Access Control
- **Network identities**: Create, rename, delete, and reconcile Headscale users
- **Panel accounts**: Standalone panel login accounts with enable/disable support
- **Identity binding**: Bind panel accounts to Headscale network identities (multiple identities supported)
- **Roles & permissions**: RBAC-based role management with fine-grained permission assignment
- **2FA support**: TOTP two-factor authentication

### 🔒 ACL Management
- **Declarative Grants**: Visual editor for Headscale 0.30+ Grants
- **Legacy ACL rules**: Graphical rule editor with drag-and-drop priority ordering
- **Modern policy features**: View and edit `NodeAttrs`, SSH rules/tests, auto-approved routes, and randomized client ports
- **JSON editor**: Direct HuJSON policy editing
- **Resource sync**: Sync defined resources as ACL Hosts entries

### 🛣️ Route Management
- **Route list**: View all subnet routes advertised by devices
- **Enable/Disable**: Toggle individual route activation state

### 🌐 DNS Management
- **Custom records**: Manage Headscale extra-records (A / AAAA records)

### 🔗 Quick Connect
- **Command generation**: Auto-generate connection commands
- **SSH command generation**: Generate Tailscale SSH connection commands
- **One-click copy**: Copy to clipboard instantly
- **PreAuthKey**: Generate pre-authorization keys

### 📦 Resource Center
- **Resource management**: Define internal resources by IP + port (ACL host aliases)
- **Resource sync**: Automatically sync resources as ACL Hosts entries
- **Access control**: Role-based resource access control

### ⚙️ System Settings & Operations
- **Setup wizard**: Guided initial configuration with preflight and connectivity checks
- **Connection config**: Manage Headscale HTTP API address, API key, and TLS mode
- **Config management**: Validate, detect drift, and deploy Headscale config files
- **Lifecycle control**: Optional Docker-managed Headscale start/stop/restart (`HS_LIFECYCLE_ENABLED`)
- **Data sync**: Manually sync data from Headscale

### 🆔 OIDC Provider
- **Built-in OIDC**: Full OpenID Connect implementation — use this panel as Headscale's authentication provider
- **External OIDC login**: Log in to the panel via an external OIDC provider
- **OAuth2 clients**: Manage third-party application access with key rotation support
- **Unified authentication**: One account for all services

---

## 🚀 Quick Start

### Using Docker (Recommended)

The steps below are for deploying a production instance. For local development, see the [Development](#development) section below.

**Pull the image:**

```bash
docker pull ghcr.io/headscale-panel/panel:latest
```

**Using Docker Compose (Recommended):**

Save the following as `docker-compose.yml`, adjust configuration items according to your actual needs, then prepare the Headscale config file (see below).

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

**Start the services:**

```bash
# Create the directory structure
mkdir -p headscale/config headscale/data panel/data

# Write the Headscale config to ./headscale/config/config.yaml (see below)

# Start
docker compose up -d

# Generate a Headscale API key (run after first startup)
docker exec headscale-server headscale api keys create
```

On first access (`http://localhost:8090/panel` or your reverse-proxy address), the setup wizard will open. In the **Connection** step, fill in:

- **API address**: `http://headscale-server:8080` (panel and Headscale share the same Docker network — use the service name and the HTTP port)
- **API Key**: the key generated by the command above
- **Allow plain HTTP**: check this when Headscale's HTTP listener has no TLS

> For production behind a reverse proxy (e.g. Nginx), set `SYSTEM_BASE_URL` to your external HTTPS URL (such as `https://vpn.example.com/panel`) and replace `ports` with `expose: ['8080']`.

### TLS Mode Selection (Setup/Settings)

The panel talks to Headscale over its **HTTP API** only (gRPC was removed in 0.30). Three connection modes:

1. **Plain HTTP**
  - Use when Headscale's HTTP listener has no TLS, which is the normal case on a private network.
  - Setup: `Allow plain HTTP = ON`.

2. **HTTPS + Skip certificate verification**
  - Use for self-signed server certificates.
  - Setup: `Allow plain HTTP = OFF`, `Skip TLS Certificate Verification = ON`.

3. **HTTPS + Custom CA certificate (recommended for private PKI)**
  - Use when the certificate is signed by your private CA.
  - Setup: `Allow plain HTTP = OFF`, `Skip TLS Certificate Verification = OFF`, then paste CA PEM into `Custom CA Certificate (PEM)`.
  - For public CAs (e.g. ZeroSSL), keep `Custom CA Certificate (PEM)` empty to use system trust roots.

The panel connects to Headscale over HTTP. Below is the recommended minimal Headscale config (`./headscale/config/config.yaml`):

> **Security recommendation**: keep Headscale's HTTP listener on an internal network, or terminate TLS in front of it. Exposing a plain-HTTP management API to the internet sends the API key in clear text.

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

Corresponding recommended minimal `./headscale/config/derp-custom.yaml`:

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

> For additional configuration options, see: https://headscale.net/stable/ref/configuration/

### Environment Variables

Only settings that decide how the process is deployed live here. Anything an
operator can change from the UI is stored in the database instead.

| Variable                       | Description                                                                                             | Default                 |
| ------------------------------ | ------------------------------------------------------------------------------------------------------- | ----------------------- |
| `SYSTEM_PORT`                  | Panel listen port                                                                                       | `:8080`                 |
| `SYSTEM_BASE_URL`              | External panel URL (derives the IdP issuer, cookies and CORS)                                           | `http://localhost:8080` |
| `SYSTEM_DEBUG`                 | Serve frontend from disk and enable debug routes                                                        | `false`                 |
| `SYSTEM_SETUP_BOOTSTRAP_TOKEN` | Setup wizard bootstrap token (≥32 chars; disabled if empty)                                             | —                       |
| `JWT_SECRET`                   | **Required.** Encrypts stored credentials (the Headscale API key). ≥32 chars, must not be a placeholder | —                       |
| `JWT_EXPIRE`                   | Access token lifetime in hours                                                                          | `24`                    |
| `JWT_KEY_DIR`                  | Where the RSA token-signing key is stored                                                               | `data/keys`             |
| `DATA_DIR`                     | Parent directory for the database, keys and Headscale files                                             | `data`                  |
| `DB_PATH`                      | SQLite database file                                                                                    | `data/data.db`          |
| `HEADSCALE_ETC_DIR`            | Panel-side mount for Headscale's `/etc/headscale`                                                       | `data/headscale/etc`    |
| `HEADSCALE_LIB_DIR`            | Panel-side mount for Headscale's `/var/lib/headscale`                                                   | `data/headscale/lib`    |
| `FRONTEND_DIR`                 | Compiled frontend assets, relative to the binary                                                        | `frontend`              |
| `INFLUXDB_URL`                 | InfluxDB address (metrics disabled if empty)                                                            | —                       |
| `INFLUXDB_TOKEN`               | InfluxDB authentication token                                                                           | —                       |
| `INFLUXDB_ORG`                 | InfluxDB organization                                                                                   | `headscale-panel`       |
| `INFLUXDB_BUCKET`              | InfluxDB bucket                                                                                         | `metrics`               |
| `HS_LIFECYCLE_ENABLED`         | Allow the panel to start/stop/restart the Headscale container                                           | `false`                 |
| `HS_LIFECYCLE_MODE`            | Container runtime; only `docker` is supported                                                           | `docker`                |
| `HS_CONTAINER_NAME`            | Headscale container name; required when lifecycle is enabled                                            | —                       |

`JWT_SECRET` is no longer auto-generated. It encrypts the stored Headscale API
key, so a per-session random value would make every credential unreadable after a
restart. A missing or too-short value stops the process with an explicit error.

Access tokens are signed with an RSA key in `JWT_KEY_DIR`, not with
`JWT_SECRET`. Back up `data/keys/` together with `data/data.db`; restoring one
without the other leaves sessions invalid and stored credentials undecryptable.


---

## 🏗️ Architecture

```mermaid
flowchart TB
    A["Browser / Client"] <-->|HTTPS| B["Reverse Proxy (Nginx)"]

    B --> C["Panel :8080  UI + API"]
    B --> D["Headscale HTTP :8080"]
    B --> E["Tailscale clients"]

    C -->|"HTTP API + config files"| D
    E --> D
```

- **Headscale Panel** (this project): management UI and REST API. It reaches
  Headscale over its HTTP API and edits Headscale's config file; it never touches
  Headscale's database.
- **Headscale**: the VPN control plane. Tailscale clients connect to it directly,
  not through the panel.

`pkg/hsapi` is the panel's only path to Headscale.


---

## 🌐 Reverse Proxy Configuration

It is recommended to mount the panel under a `/panel/` path and share the same domain as Headscale. Below is an Nginx example (`SYSTEM_BASE_URL=https://vpn.example.com/panel`):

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

> When using the built-in OIDC provider, also ensure that `/.well-known/openid-configuration` and `/api/v1/oidc/` paths route to the panel (add corresponding `location` blocks with the same `proxy_pass` address).

---

## 🔧 Development

For local development setup, architecture details, and Headscale compatibility/upgrade workflows, see [`docs/dev-handbook.md`](docs/dev-handbook.md).

---

## 📄 License

GNU AGPLv3
