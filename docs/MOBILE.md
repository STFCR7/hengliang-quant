# 手机或新电脑接手

## 首次连接

1. 使用 **STFCR7** 登录 GitHub，确认能打开[私有仓库](https://github.com/STFCR7/hengliang-quant)。仓库的 README、Issues 和 Releases 可直接在手机浏览。
2. 在支持该功能的 ChatGPT 或 Codex 账号中连接 GitHub，按提示把访问范围限定到此仓库。电脑上的 GitHub CLI 授权独立于云端连接。若仓库未出现在列表，核对账号、已授权仓库和工作区权限。
3. 在手机打开 Codex，若有云端环境，选择能访问该仓库的环境和 `main`。网页端可以从 [Codex](https://chatgpt.com/codex) 进入。若只有普通聊天的代码阅读权限，先在 GitHub 里建一条 [Issue](https://github.com/STFCR7/hengliang-quant/issues/new/choose) 保存目标，待具有写权限的 Codex 环境接手。
4. 首次只读检查可以说「读取 README 和 HANDOFF，告诉我最新版本、最新提交短码和下一步，暂不改文件」。结果应与 GitHub 的 [main 提交记录](https://github.com/STFCR7/hengliang-quant/commits/main/) 一致。只读成功仍需在提交时确认写入权限。

功能可用性取决于账号、客户端和工作区。[OpenAI 云端说明](https://learn.chatgpt.com/docs/cloud) · [GitHub 连接说明](https://help.openai.com/en/articles/11145903-connecting-github-to-chatgpt)

## 每次换窗口

复制这段即可，再补一句本轮需求。

> 从 STFCR7/hengliang-quant 的 main 接手。先核对最近提交、开放的 PR、AGENTS.md 和 HANDOFF.md，只读最新一段更新记录。只使用虚拟资金，保留历史预测。如果上次有未合并分支，先核对它。按开发手册完成修改、测试、风险说明和交接，给我 PR 或提交链接和实际发布状态。

## 更新后检查三处

- [Pull requests](https://github.com/STFCR7/hengliang-quant/pulls) 看本轮改了什么，分支合并后才进入主线。
- [Actions](https://github.com/STFCR7/hengliang-quant/actions) 看测试是否通过。若因额度或权限未运行，查看本轮本地复核记录。
- [Releases](https://github.com/STFCR7/hengliang-quant/releases) 看哪个版本已发布。GitHub 提交不自动部署到 [Sites](https://market-notes-27zx8.idealstarfish17.chatgpt.site/#portfolio)。

不要发送密码、设备授权码、密钥、券商信息或个人账单。手机无法访问某个工具时，也可以先提交代码和交接，把未发布状态写清楚。
