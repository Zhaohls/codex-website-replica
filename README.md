# Website Replica

面向 Codex 的通用网站复刻 Skill，用于抓取公开或已授权网站的页面证据、静态资源、本地镜像，并通过截图/网络 QA 辅助还原页面。

它适合本地学习、归档、前端动效研究、视觉还原和实现参考。它不是“绕过权限”的工具，也不应该用于复制受保护内容后冒充原站。

## 能做什么

- 抓取桌面/移动端截图、页面元信息、网络请求、console 日志。
- 生成第一版同源静态资源镜像。
- 本地启动镜像服务，支持常见 MIME、SPA fallback、媒体 Range 请求。
- 为 Nuxt、Next、Vite、Vue、React、WebGL/Three.js、视频背景、动效站点提供复刻流程指导。
- 用 QA 清单检查失败请求、外部请求、破图、console/page errors 和关键交互。

## 安装为 Codex Skill

推荐直接 clone 到 Codex 的 skills 目录：

```bash
mkdir -p ~/.codex/skills
git clone https://github.com/Zhaohls/codex-website-replica.git ~/.codex/skills/website-replica
```

然后重启 Codex，或新开一个 Codex 线程。

使用时可以这样说：

```text
$website-replica 复刻 https://example.com
```

或者：

```text
用 website-replica 抓取并复刻这个网站：https://example.com
```

## 作为普通脚本使用

先 clone 仓库：

```bash
git clone https://github.com/Zhaohls/codex-website-replica.git
cd codex-website-replica
npm install
```

采集页面证据：

```bash
npm run evidence -- https://example.com ./capture-example
```

生成基础静态镜像：

```bash
npm run mirror -- https://example.com ./mirror-example
```

启动本地服务：

```bash
npm run serve -- ./mirror-example 4179
```

打开：

[http://localhost:4179](http://localhost:4179)

也可以直接运行脚本：

```bash
node scripts/collect_site_evidence.mjs https://example.com ./capture-example
node scripts/build_static_mirror.mjs https://example.com ./mirror-example
node scripts/serve_mirror.mjs ./mirror-example 4179
```

## 脚本说明

### `scripts/collect_site_evidence.mjs`

使用 Playwright 打开目标页面，输出：

- 桌面端截图
- 移动端截图
- 网络请求/响应日志
- console 日志
- page error
- 页面标题、图片、视频、脚本、样式表、链接等基础信息

### `scripts/build_static_mirror.mjs`

生成第一版同源静态镜像：

- 下载入口 HTML。
- 下载同源 CSS、JS、图片、字体、媒体等资源。
- 解析并下载 CSS `url(...)` 和 `@import` 依赖。
- 将 HTML/CSS 里的同源资源路径改写为本地路径。

复杂 SPA、WebGL、worker、blob URL、接口数据、图片优化接口等通常还需要 Codex 或人工继续补齐。

### `scripts/serve_mirror.mjs`

启动本地服务：

- 静态文件服务。
- SPA fallback 到 `index.html`。
- 常见前端/媒体/3D 文件 MIME。
- 视频/音频 Range 请求。
- 轻量兼容 `/_vercel/image?url=...` 的已本地化资源路径。

## 推荐工作流

1. 先用 `collect_site_evidence.mjs` 抓证据。
2. 用 `build_static_mirror.mjs` 生成基础镜像。
3. 用 `serve_mirror.mjs` 启动本地服务。
4. 用浏览器或 Playwright 对比源站和本地站：
   - 桌面首屏、中段、底部。
   - 移动首屏、中段、底部。
   - 导航、滚动、hover、点击、视频、3D、切换状态等关键交互。
5. 按 `references/qa-checklist.md` 记录失败请求、外部请求、破图、console/page errors。
6. 对复杂站点手动补齐缺失资源、运行时兼容层和交互逻辑。

## 目录结构

```text
.
├── SKILL.md
├── agents/
│   └── openai.yaml
├── references/
│   └── qa-checklist.md
├── scripts/
│   ├── build_static_mirror.mjs
│   ├── collect_site_evidence.mjs
│   └── serve_mirror.mjs
├── package.json
├── LICENSE
└── README.md
```

## 使用边界

- 只处理公开网页、你拥有的网站，或你已获授权的网站。
- 不绕过登录、付费墙、DRM、反爬保护或访问控制。
- 默认用于本地学习、归档、研究和开发参考。
- 不要将复刻站公开部署为原品牌站点。
- 如果无法取得原始素材，应使用替代素材并明确标注差异。

## 常见问题

### 这是“一键 100% 复刻所有网站”吗？

不是。简单静态站可能一把就能生成大半；复杂的 Nuxt/Next/Vite、WebGL、视频、worker、接口数据、canvas、blob URL 站点通常需要继续定制。

这个仓库的价值是把“证据采集、资源本地化、本地服务、QA 清单”标准化，让 Codex 或开发者不用每次从零开始。

### 离开 Codex 能用吗？

可以。`SKILL.md` 是给 Codex 读的工作流说明；`scripts/*.mjs` 是普通 Node 脚本，可以在终端直接运行。

### 需要哪些环境？

- Node.js 18+
- npm
- Playwright 仅在运行 `collect_site_evidence.mjs` 时需要

安装依赖：

```bash
npm install
```

如 Playwright 浏览器未安装：

```bash
npx playwright install chromium
```

## License

MIT

