# 量化研究 · 阶段 01

2026 年 12 月 27 日，北京时间。已保存研究原型，尚未部署。只用一万元虚拟资金，禁止接入实盘、支付或委托交易。用户希望先验证成熟方案，再迭代中文手机工具。

## 从这里恢复

私有项目 A股练习本，项目编号 appgprj_6b2febf65ef88191be445917cbe8e5d7。在项目最新 Git 版本中先查看 PROGRESS.md，然后执行 `node check.cjs`，无需安装依赖。dist/data.js 存月度数据，dist/engine.js 存理论回测、整手试算及账户雏形，tests.js 是基础测试。dist/index.html 是早期界面草稿，缺 app.js，不能直接上线。恢复时读取最新项目源码，勿另建站或覆盖新修改。

## 初步结果及限制

2020 年 1 月至 2026 年 11 月共 83 个月，2020 年用于预热。从 2021 年 1 月开始按季调仓，使用跳过最近一月的前六个月。每笔按单边万五、最低 5 元估算，按调仓前目标差额估费，再从净资产扣费，现金零息，期末未清仓。以下为可买零碎份额的月度理论试算，最大回撤按月末测算。未核完分红、价格口径、滑点、可成交性与幸存偏差，不能作为实盘预期。

| 规则 | 累计收益 | 最大回撤 | 费用（元） | 2024年1月重新起算的累计收益 |
|---|---:|---:|---:|---:|
| 三规则融合 | 34.11% | -13.78% | 600 | 29.46% |
| 沪深300 | -8.04% | -35.55% | 5 | 30.35% |
| 五类等权 | 32.37% | -11.54% | 600 | 33.12% |
| 波动率倒数 | 43.23% | -7.38% | 600 | 36.28% |
| 趋势轮动 | 28.72% | -25.13% | 335 | 19.67% |
| 红利低波 | 66.21% | -11.43% | 5 | 34.41% |

融合为等权、低波加权、正动量前二各三分之一。费用翻倍时融合累计收益降至 26.70%。起点变化会改变相对表现，不能凭排名选模型。测试已覆盖权重边界、截断数据前后结果一致、整手预算、零涨幅与基准复利。初次测试把五笔最低费用误写为三笔，修正测试预期后通过。整手试算与月度回测尚未接通，国债样本价每份 134.652 元，一手超过模拟本金。

## 后续工作

1. 交叉核对基金月收益、复权与分红，对照基金公司、交易所和独立数据源。2026 年 12 月未结束，禁止用作完整月份。月表和异日价格快照不可混用。
2. 用独立程序复核费用、完整交易日、下一可成交时点、整手、现金和分红。加入滚动验证及费用压力、资产剔除、参数敏感性。不得把已浏览的回溯区间称作真正盲测。
3. 完成手机界面、模拟账户、基准对照、备份和复盘。先冻结规则，再积累未来数据。每阶段保存测试和局限。仅在验证完成后私有部署。

## 核验入口

- [沪深300 510350](https://www.lixinger.com/equity/fund/detail/sh/510350/510350/monthly-change)
- [中证500 510500](https://www.lixinger.com/equity/fund/detail/sh/510500/510500/monthly-change)
- [红利低波 515300](https://www.lixinger.com/equity/fund/detail/sh/515300/515300/monthly-change)
- [黄金 159934](https://www.lixinger.com/equity/fund/detail/sz/159934/159934/monthly-change)
- [十年国债 511260](https://www.lixinger.com/equity/fund/detail/sh/511260/511260/monthly-change)
- [上交所交易规则问答](https://www.sse.com.cn/assortment/fund/etf/question/)
- [等权对照研究](https://doi.org/10.1093/acprof:oso/9780199744282.003.0034)、[趋势研究](https://www.aqr.com/Insights/Research/Journal-Article/Time-Series-Momentum)、[中国市场因子](https://www.nber.org/papers/w24458)、[回测过拟合](https://papers.ssrn.com/sol3/papers.cfm?abstract_id=2326253)
- [Qlib](https://github.com/microsoft/qlib)、[RQAlpha](https://github.com/ricequant/rqalpha)、[AKShare](https://github.com/akfamily/akshare)、[TradingAgents-CN](https://github.com/hsliuping/TradingAgents-CN)。目前仅调研，未集成。
