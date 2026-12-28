# 给下一次开发的说明

本项目是个人量化研究系统。只用虚拟资金。不要加入真实账户凭据、发送交易指令、接入券商或恢复暂停的定时任务。保持 GitHub 与原 Sites 私有，保留现存数据。

1. 先读 HANDOFF.md、CHANGELOG.md 最新条目和 git status。核对 main、待合并分支与工作区，避免覆盖并行工作。旧对话和 docs/HISTORY.md 只在需要时查阅。
2. 研究前用 research/ 独立文档写清可用时间、基准、费用、退出、样本隔离、压力和失败条件。单独提交，记录提交号，再测。不要按已知成绩选主模型。不得覆盖冻结预测、盲测账本、原始历史及失败实验。
3. 尽量让 WorkBuddy 处理独立、可验收的脱敏文字工作。仅在当前环境已获授权且本地桥通过核验时使用。不能发送私有源码、账号、令牌、账本或策略指令。架构、交易逻辑、风险判断与最终验证自行完成。无桥时继续本地可完成的工作。
4. 写到 client/、worker/、scripts/ 的源文件。worker/index.js 与 dist/ 是构建产物。不要手改研究输出。优先使用 npm test 和 python scripts/verify-all.py；影响研究结果时核验独立账务、时间截断和基准，详见 docs/DEVELOPMENT.md。
5. 每次可合并的改动都要更新 CHANGELOG.md 与 HANDOFF.md。研究结果还要更新 PROGRESS.md、研究说明及相关测试。写明尚未完成和失败的内容。提交时不要包含本机环境、密钥、令牌、原始对话、真实资金数据或个人环境目录。
6. GitHub main 为跨设备主线。按分支提交、审阅、合并，不强推。GitHub 不会自动更新原站。发布流程见 docs/DEVELOPMENT.md，保留原 project_id、BUCKET 和账号权限。发布后检查私有状态、版本、源码一致性、测试状态和下一步。若只能完成 GitHub 提交，明确标注 Sites 待发布。
