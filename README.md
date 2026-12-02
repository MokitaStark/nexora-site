# Nexora 官方网站（`nexora.usereeve.si`）

Nexora 跨平台原生网络代理、智能分流与抓包调试桌面端官方网站（纯静态双语多页架构，支持英文根路径 `/` 与简体中文 `/zh/` 预编译，可直接托管至 Cloudflare Pages 或 GitHub Pages）。

## 目录结构

- `templates/`：单源 HTML 模板（`index.html`、`protocols.html`、`docs.html`、`download.html`）
- `scripts/build-i18n.mjs`：双语静态站点编译器，生成英文根路径 HTML、`/zh/` 中文 HTML、`sitemap.xml` 与 `robots.txt`，并自动校验英文页零中文残留及全站禁用长破折号
- `i18n-data.js`：中英双语全站字典
- `styles.css` & `app.js`：精密工程极简设计系统、亮暗主题切换、交互式 Nexora 桌面工作台与实时规则模拟器
- `_worker.js` & `_headers` & `CNAME`：Cloudflare Pages Edge Worker、缓存策略与子域名配置

## 本地编译与预览

```bash
# 编译生成中英双语静态页、sitemap.xml 与 robots.txt
node scripts/build-i18n.mjs

# 启动本地静态服务预览
python3 -m http.server 8766
```

访问 `http://127.0.0.1:8766/`（英文）或 `http://127.0.0.1:8766/zh/`（简体中文）即可预览。
