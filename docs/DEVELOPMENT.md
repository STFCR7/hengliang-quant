# 开发、复核与发布

## 1　安全接手

[GitHub 主线](https://github.com/STFCR7/hengliang-quant)保存源码、公开行情快照、研究结果与交接。[私有 Sites](https://market-notes-27zx8.idealstarfish17.chatgpt.site/)是运行环境。站点 Worker 的 BUCKET 绑定保存真实前瞻记录，浏览器另存部分模拟数据。仓库和源码包不含这些运行时记录，切换设备也不会自动迁移浏览器笔记。

先看未提交工作、未合并 PR、当前交接和最新版本说明。已有工作区先保护本地改动。全新环境可执行以下命令，按需替换分支名。

```sh
git clone https://github.com/STFCR7/hengliang-quant.git
cd hengliang-quant
git status -sb
git log -3 --oneline
git switch -c research/next-study
```

## 2　复算 V33

轻量预览需要 Node.js 24。没有第三方 npm 运行依赖。

```sh
npm test
npm run dev
```

服务只监听本机。浏览器访问 http://127.0.0.1:5173/#portfolio 。没有生产 BUCKET 的本地预览只用于静态研究和界面核对，不能用它评判线上留档状态。Ctrl+C 停止预览。

使用 Python 3.13，在 Windows PowerShell 执行以下命令。无需激活环境或改执行策略。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe scripts/verify-all.py
```

macOS 和 Linux 可执行以下命令。

```sh
python3.13 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python scripts/verify-all.py
```

- `npm run build` 生成 Worker 与原托管配置，并验证 ESM 入口。
- `npm test` 构建后运行 UI、服务、模拟账务、留档及防篡改检查。
- `python scripts/verify-all.py` 包含前述 Node 检查和九项 Python 独立复核。安装依赖后全程使用固定输入及内存模拟，工作流无需账户令牌或生产数据。
- `python scripts/verify-all.py --exact` 额外逐个重跑 B2、P2、P3、P4，核对冻结快照。V33 使用 Python 3.13.7、Node 24.15.0 及 requirements.txt。受 BLAS 或版本影响的末位差异需要定位。不能为测试通过覆盖原记录。
- P4 从 `research/p4-data.json` 读取新行业历史。仅需核实原始响应时，在仓库外解压项目持有者的资料包，运行 `python scripts/p4-data.py 路径/p4-raw`。重新抓取响应可能改变，不能替换旧证据。正常测试无需原始网页。
- 不要重跑只允许首次执行的种子写入程序（例如 scripts/intel-seed.cjs）。检查结果变化时先看 git diff。

## 3　每轮更新

1. 用 Issue 或分支说明提出一个目标，记录不应改变的行为。先登记研究协议，再运行实验。新模型与旧账号隔离。
2. 更新实现、测试、结果。更新 CHANGELOG.md 顶部和 HANDOFF.md，研究另写 PROGRESS.md，影响用户的结论同步 README。说明模板见 [PR 模板](../.github/pull_request_template.md)。
3. 运行测试与 `git diff --check`。审查 git status 和暂存内容，按文件挑选。禁传真实交易信息、访问凭据、运行日志和完整个人会话。
4. 推送工作分支并开 PR，检查自动测试和交接检查。合并到 main 后复核远端提交。GitHub Actions 只读，若因权限、配额或依赖下载失败而跳过，须记录原因，不能据此声称云端测试通过。
5. 发布时在 GitHub 新建版本标签和 Release，使用本轮 CHANGELOG 内容，补上测试链接、完整 SHA、站点部署状态和后续任务。已发布标签不移动。主线还有未发布变更时以提交号为准。

## 4　同步原私有站点

仅在拥有原 Sites 授权的环境操作。GitHub Actions 不持有 Sites 密钥，也不会更改部署。若环境只支持 GitHub，在 PR 记录待发布提交号，保留原部署。

1. 通过 Sites 查询 `.openai/hosting.json` 所指项目。核实当前版本、原网址、仅 owner 可访问、外部访客为零、BUCKET、自动化暂停。使用 Sites 技能与官方源工具打开该私有仓库，凭据只通过隐藏标准输入传递。
2. 在干净的 Sites 副本增加 GitHub 只读拉取来源，确认远端实际 URL 指向 STFCR7/hengliang-quant。不要用仓库内容替换整个目录。

```sh
git remote -v
git remote add github https://github.com/STFCR7/hengliang-quant.git
git fetch github main
git log --oneline --left-right HEAD...github/main
git merge --ff-only github/main
```

已有 github 远端则跳过添加。若发生分叉，停止发布，先在工作分支保留双方提交、复核并合并，禁止覆盖任何一端。若平台将托管导出为单独提交，另核实文件树差异。

3. 在同一提交运行测试和构建。按 Sites 工作流打包，将已验证归档与源码提交一起私有发布。核对成功状态、URL、站点版本、权限、GitHub main SHA 和账本读取。发布不等同于新行情录入。
4. 若需要回退，优先恢复上一已验证站点版本，在主线用 `git revert` 创建反向提交并走测试。回退代码不回滚 R2。遇到封条、缺日、除权或来源冲突，先暂停结算并导出记录，只在副本调查。不要重造历史预测。

## 5　手机接手的边界

云端 GitHub 权限和 Sites 发布权限分别核实。移动端可从仓库读取说明、提出任务和检查变更；能否直接修改取决于所选环境的写入授权。[手机说明](MOBILE.md)
