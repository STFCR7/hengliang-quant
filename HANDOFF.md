# 衡量 V33 · 跨设备接手

更新于 2026-12-28。先核对 [GitHub main](https://github.com/STFCR7/hengliang-quant/commits/main/)、未合并 PR 和工作区。首读 AGENTS.md、本文件及 [更新记录](CHANGELOG.md) 顶部足够，无需旧对话。发布是否完成看 [Releases](https://github.com/STFCR7/hengliang-quant/releases) 和实际 Sites 版本，不能只看本文件。

## 当前状态

- 主仓库为 STFCR7/hengliang-quant，保持私有。原站为 [A 股练习本](https://market-notes-27zx8.idealstarfish17.chatgpt.site/#portfolio)，原项目编号见 .openai/hosting.json。GitHub 合并与 Sites 部署是不同步骤。两边都保留提交，禁止强制覆盖。
- 仅模拟，每组一万元。没有获得稳定盈利证据，不接入券商，不执行真实交易。所有旧定时任务保持暂停。公开行情的真实收盘留档只由生产环境校验。GitHub 和本地预览不含线上 R2 或浏览器存储。
- V32 独立冻结 [P4](research/PORT4.md)，提交 332412b。V33 用固定六成预算测试收缩最小波动，四组均降低实际年化波动，但验收只有 3/8、2/8、4/8、5/8。D 组为新增行业历史，常规净赚 15.30 元，双倍成本后净亏 98.20 元。不能迁移为实盘或主模拟策略。
- [论文与市场方法](docs/RESEARCH.md)、[开发与发布](docs/DEVELOPMENT.md)、[手机接手](docs/MOBILE.md)、[截至 V31 的历史交接](docs/HISTORY.md)。旧路径和旧版本状态只供考古，以当前仓库和实际服务为准。

## 下一轮从这里开始

1. **先核实真实数据。** 只读核对原站 GET /api/cn、/api/observe、/api/portfolio、/api/intel。记录最后成功的交易日、报价来源、缺口及是否已到期。权限不足需如实标为未核验。本轮仅测试离线与模拟收盘，不声称生产数据已连续更新。
2. **保护已经签发的预测。** B1、B2、I1 首期从 2026-12-25 收盘到 2027-01-04 收盘。只在全部连续记录齐全且通过校验后评分。未到期、发布时点不明、行情冲突或缺失时暂停，不能用事后行情补成盲测。B2 单独观察首期。P1 波动预测需要 20 个实际交易日。若条件不满足，先诊断留档，禁止改旧封条。
3. **优先研究可验证的新输入。** 收集能核实证券、报告期、首次可见时间、修订、现金流和财务指标的官方披露样本，再评估质量因子或事件假设。不得用现有持仓倒推历史财报。先冻结方案，停止在已有样本上按结果挑参数。
4. **节约额度。** 仅加载有关脚本和最新日志。可以让验证过的 WorkBuddy Flash 整理脱敏文字；云端没有本地桥时照常开发。当前版本本机已用它整理文献索引、数据测试草稿、提示和交接模板。核心判断及代码审核由主开发者完成。

## 快速核验

在仓库根目录依次运行以下命令，依赖安装和严格模式见开发手册。

```sh
git status -sb
git log -3 --oneline
node scripts/check-handoff.mjs
python scripts/verify-all.py
```

所有新版本必须在 CHANGELOG.md 留下验证、失败、限制及下一步。若只完成代码、未发布站点，交接中明确列出待部署提交。保留当前私有权限和 BUCKET。