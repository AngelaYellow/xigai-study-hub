# 习概 2023 版 · 期末满分知识库与跨端刷题系统 (`xigai-study-hub`)

严格以 **《习近平新时代中国特色社会主义思想概论（2023 年版）》** 为唯一权威准绳构建的期末客观题（单选 + 多选 + 判断）冲刺学习工程：

- **单一数据源（`content/`）**：全书 575 道蕴瑜原题已按 2023 教材完成全面勘误清洗（修复小数点截断、错别字、水印、跨章及官方错答），并建立三层理解式知识架构（脉络导图 + 目录定性金句 → 节/目精讲卡与原话挖空 → 挂载单选/多选 + 2023 精编判断题）。
- **自动双版本 Markdown 导出（`exports/`）**：运行 `scripts/export_markdown.py` 一键输出有答案三层精讲版与无答案刷题卷。
- **PC + 手机实时云端同步系统（`server/` + `web/`）**：FastAPI + SQLite 轻量后端（支持本地局域网手机扫码直连，也支持直接部署到阿里云服务器），自动记录每次刷题、连对 2 次消错、薄弱点雷达与全真模拟考战绩。

## 本地一键启动（电脑 + 同 Wi-Fi 手机均可访问）

```powershell
# 1. 构建前端静态资源（修改前端后运行一次）
cd web
npm run build

# 2. 启动单进程全栈服务（同时提供 API + 前端页面）
cd ..\server
python -m uvicorn main:app --host 0.0.0.0 --port 8000
```

- **电脑浏览器打开**：`http://127.0.0.1:8000`
- **手机浏览器打开（同 Wi-Fi）**：`http://<你的电脑局域网IP>:8000`

## 部署到阿里云服务器（简明步骤）

1. 将本仓库推送至 GitHub，在阿里云服务器 `git clone`。
2. `cd web && npm install && npm run build`
3. `cd ../server && pip install -r requirements.txt && uvicorn main:app --host 0.0.0.0 --port 8000`（配合 Nginx 反代与 HTTPS，即可在全国 4G/5G 下免代理秒开、PC/手机毫秒级实时同步）。
