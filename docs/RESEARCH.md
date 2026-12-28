# 研究依据、方法和限制

## 如何看待已有投资方法

以下方法来自公开研究和市场产品。选择方法的依据是能否用本项目的历史输入检验。其他市场的长期表现不能直接移植为本项目的预期收益。

| 方法与来源 | 选择及限制 |
|---|---|
| [MSCI 最小波动指数](https://www.msci.com/indexes/documents/methodology/2_MSCI_Minimum_Volatility_Indexes_Methodology_20250725.pdf)、[iShares 产品资料](https://www.ishares.com/us/literature/product-brief/uswa-ishares-minimum-volatility-etfs-brochure.pdf) | 借鉴权重约束和相关性管理。此处只用两三只 ETF，无行业中性和完整风险模型。 |
| [Ledoit 与 Wolf，2004](https://doi.org/10.1016/S0047-259X(03)00096-4) | 将样本协方差向更平稳的目标收缩。保留普通样本法，以便单独核验预测误差。 |
| [Jagannathan 与 Ma](https://www.nber.org/papers/w8922) | 约束能影响估计误差。这里禁止做空，并给每只基金设置上下限。 |
| [DeMiguel、Garlappi 与 Uppal](https://doi.org/10.1093/rfs/hhm075) | 将简单等权作为预先指定的主对照，所有复杂度都需拿净结果说明价值。 |
| [中国 A 股异象研究](https://www.sciencedirect.com/science/article/pii/S0927538X21001141) | 本地股票存在值得检验的因素，但不能把个股效应直接套在行业 ETF 上。 |
| [AQR 质量研究](https://www.aqr.com/insights/research/working-paper/quality-minus-junk) | 缺少按披露时刻保存的财务数据、历史成分和权重，暂不训练。不能用今天的成分回填历史。 |
| [时间序列动量](https://doi.org/10.1016/j.jfineco.2011.11.003)、[波动管理](https://www.nber.org/papers/w22208) | [P3](../research/PORT3.md) 检验趋势弱时减仓。三组回撤变小，净值同时落后，保留反例。 |
| [交易成本与个人账户](https://faculty.haas.berkeley.edu/odean/Papers%20current%20versions/Individual_Investor_Performance_Final.pdf) | [P2](../research/PORT2.md) 检验降低频率。季度调仓省了佣金，但 B 组仍少赚 687.30 元。 |

## P4 实验怎么做

[预登记](../research/PORT4.md)提交为 `332412b`。同一组内的目标股票占比均为 60%，现金无息。月末往回取 120 个交易日的含息收益，估算资产共同波动。主候选用 Ledoit–Wolf 估计，在允许的范围内枚举权重边界，求最小方差。主对照为等权，另列逆波动、普通协方差、持有和现金，不根据事后排名换主候选。

- 六成是目标。整手、5% 免调仓区、现金和涨跌限制会改变实际仓位。每笔佣金按万五、最低 5 元，单边滑点万一，不利方向取整到 0.001 元。估算退出统一扣费，无真实卖出。
- 波动预测以同一组计划权重，比较完整下一月的含息日收益年化标准差。候选与样本法均采用去均值、分母为样本量的协方差口径。实际账户波动来自扣费后每日持仓净值。波动幅度与涨跌方向分开。
- 以 6 个完整月为连续区块，对主候选减等权的月收益差配对重抽 5,000 次。只作历史诊断，不能抵消重复实验和样本筛选偏差。估算退出费用计入账户期末口径，未计入每个月末的持有收益。
- A、B、D 共享市场区间。C 是较早时段。各自起点重叠，不能把 6,630 个模拟账户当成独立统计样本。

## D 组数据核验

[来源与哈希](../research/p4-sources.json)记录 24 份原始响应。腾讯与新浪 2021-07-07 至 2026-12-25 各 1,328 个交易日开收盘一致。3,984 个基金交易日全部通过。512660 的复权查询返回普通价格序列，分红拆分表无对应事件，未虚构独立复权验证。

- [512800 银行 ETF](https://www.sse.com.cn/disclosure/fund/announcement/c/new/2025-07-07/512800_20250707_PJ9L.pdf)按 1 份拆为 2 份处理。[公告](https://static.cninfo.com.cn/finalpage/2025-07-01/1224043454.PDF)明确登记日为 7 月 4 日，除权日为 2025 年 7 月 7 日，在后者调整持仓。
- [512690 酒 ETF](https://fundf10.eastmoney.com/fhsp_512690.html)在 2021-12-31 除息每份 0.35 元。2021-05-14 缺价在必需的 121 个预热收盘之前，未补值。另一个品种为 [512660 军工 ETF](https://www.sse.com.cn/assortment/fund/list/etfinfo/basic/index.shtml?FUNDID=512660)。
- 原始网站页面会变化。可复算的固定输入保存在 [p4-data.json](../research/p4-data.json)。下载缓存未作为站点资产发布，重新获取的数据须按新版本独立核对。

## 何时才考虑升级

当前结论只支持继续研究风险估算。收益差区间全部含零，B 组仍亏损，D 组成本压力下转亏。未验证的参数不能接入模拟主策略。真实前瞻需要交易日留档齐全、先签发再评分、保留数据断档和失败；禁止将已知历史补记成未来盲测。
