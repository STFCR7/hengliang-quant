# 衡量 · 个人量化研究系统

[打开私有系统](https://market-notes-27zx8.idealstarfish17.chatgpt.site/#portfolio) · [当前交接](HANDOFF.md) · [手机接手](docs/MOBILE.md) · [更新记录](CHANGELOG.md) · [自动检查](https://github.com/STFCR7/hengliang-quant/actions)

**V33 · 仅模拟。** 系统用公开行情研究 A 股 ETF 的收益、回撤和风险。每个账户独立投入 10,000 元虚拟资金。没有券商接口，没有实盘权限。至今没有一项研究证明可以稳定盈利。

## 现在先看什么

| 入口 | 能回答的问题 |
|---|---|
| [组合检验](https://market-notes-27zx8.idealstarfish17.chatgpt.site/#portfolio) | 调仓频率、趋势判断和风险配置能否改善扣费后的结果 |
| [方向盲测](https://market-notes-27zx8.idealstarfish17.chatgpt.site/#blind) | 已冻结的五日下跌概率在实际到期后表现如何 |
| [情报研究](https://market-notes-27zx8.idealstarfish17.chatgpt.site/#intel) | 信息何时首次出现，有哪些核实证据和反证 |
| [研究说明与论文](docs/RESEARCH.md) | 借鉴了什么，哪些方法失败，哪些数据仍缺失 |
| [开发与发布手册](docs/DEVELOPMENT.md) | 如何复现、测试、记录、同步私有站点和回退 |
| [版本发布](https://github.com/STFCR7/hengliang-quant/releases) | 查找发布说明并下载对应版本源码 |

### 新窗口可以直接复制

> 打开私有仓库 STFCR7/hengliang-quant。先读 AGENTS.md、HANDOFF.md 和 CHANGELOG.md 顶部，核对 main 最新提交和未合并 PR。按交接中的下一项任务继续。仅模拟，不连接券商，不启用定时任务。先冻结实验规则，保留失败证据，完成后更新交接并提交测试结果。若此环境能用 WorkBuddy，可将脱敏文案和测试草稿交给它。

手机上需要使用有该仓库权限的 Codex 环境。网页换窗口不会自动携带本机文件。详见 [首次连接与日常用法](docs/MOBILE.md)。

## 最新结论

在相同六成股票目标下，比较带约束的收缩最小方差、普通样本估计、逆波动、等权、持有与现金。下表为**累计净收益**，已计估算退出成本。不是年化收益。

| 组别 | 区间 | 主候选 | 六成等权 | 最大回撤（候选） | 验收 |
|---|---|---:|---:|---:|---:|
| A 宽基与红利 | 2022-01 至 2026-12-25 | +6.32% | +6.91% | −12.30% | 3/8 |
| B 宽基与证券 | 同上 | −6.36% | −9.12% | −23.74% | 2/8 |
| C 早期宽基 | 2015-01 至 2021-12 | +25.85% | +28.44% | −28.92% | 4/8 |
| D 银行、军工、酒 | 2022-01 至 2026-12-25 | +0.15% | −5.32% | −15.52% | 5/8 |

四组的实际波动都较等权低，月收益差的区间均覆盖零。D 组近五年常规净赚 15.30 元，双倍成本后亏 98.20 元。只保留研究结果，原模拟策略不变。[规则](research/PORT4.md) · [原始核验记录](research/p4-sources.json) · [逐个起点结果](research/p4-log.json)

## 在电脑上运行

需要 Node.js 24。前端和服务使用 Node 内置功能。从仓库根目录执行下面的命令。

```sh
npm test
npm run dev
```

打开 [本地组合页](http://127.0.0.1:5173/#portfolio)。本机可查看回测，线上 R2 留档不会自动下载，相关模块会显示未连接。复现全量研究还需 Python 3.13。

```sh
python -m pip install -r requirements.txt
python scripts/verify-all.py
```

推荐先建虚拟环境。Windows、macOS、Linux 的具体命令和严格复算见[开发手册](docs/DEVELOPMENT.md)。

## 项目结构

| 目录 | 用途 |
|---|---|
| `client/` | 网页、视图、历史研究输出与模拟引擎 |
| `worker/` | 行情校验、模拟账本、概率封存和结算 |
| `research/` | 预登记协议、历史价格、研究账本和冻结参数 |
| `scripts/` | 回测、复核、构建与发布前检查 |
| `.github/` | 任务与 PR 模板、自动检查 |
| `docs/` | 手机接手、开发、数据与研究资料 |

GitHub 私有库保存代码和可复算研究。私有 Sites 单独部署，R2 和浏览器本地数据不会随 Git 同步。未取得行情时应暂停评分。未经核验的新闻标题不参与下单，任何情况下都不执行真实交易。
