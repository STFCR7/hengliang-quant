# 衡量 · 个人 A 股量化资产研究系统 — 接手指南（V31）
更新：2026-12-27（北京时间）。优先读本文件和 PROGRESS.md 末节即可继续，**不要加载整段旧对话**。




## V31 · 纯股票 ETF 趋势减仓（2026-12-27）
原站 V29 6fc2de7，V30 0f784ad 先独立冻结 research/PORT3.md。V31 的 /#portfolio 首屏增加 P3。旧 P1/P2 去黄金只将执行权重清零，原风控计算仍见黄金。P3 在构造信号、复权及公司行动前限定股票 ETF 列。使用旧数据，不能视为真正新盲测。

P3 对照均分股票，60 日历史波动预算 10%，仓位上限 60%。P3 在 120 日含息收益算术均值非正时额外把目标上限降至 20%。每组虚拟 10000 元。常规退出净值已扣佣金、滑点和估算退出成本。A/B 为 2022-01-04 至 2026-12-25，C 是 2015-01-05 至 2021-12-31 较早时期的双宽基，不能把三组看成独立样本。
- A 组 P3 / 仅控波动 10437.48 / 10912.63 元，最大回撤 7.29% / 10.51%，48 个新投入窗口亏损 23 / 15 个。通过 4/8。
- B 组 8657.90 / 9898.80 元，回撤 16.68% / 23.05%，新投亏损 27 / 22 个。通过 2/8。总成本高 130.80 元，远小于 1240.90 元净值差。事后复盘差额最大月 2024 年 9 月，平均仓位 17.39% / 51.48%，当月盈亏 441.20 / 1300.80 元。不能依据一个事后选择的月份调参。
- C 组 12530.60 / 13040.40 元，回撤 12.69% / 16.73%，73 个新投窗口亏损 23 / 22 个。通过 4/8。三组月均收益差的分块区间均跨零。不存在充分证据升级，不调整原策略或账户。
- 运行 python scripts/p3.py、python scripts/check-p3.py 和 V29 旧清单，合计 23 项通过。research/p3-log.json 保存新投账户，client/p3-study.js、client/p3-months.js 提供各情景和历史月份。复核 4300 个模拟账户、1128575 条日余额、18701 条订单记录，34 个未来变动点以及禁用列替换。V31 测试未访问实盘、未写入 R2，未复验线上实时行情或恢复自动化。下一轮优先核验前瞻双源记录、缺口及真实到期样本。不要基于同一批结果反复试阈值。用户希望 WorkBuddy 尽量分担，已完成 4 次脱敏派单，模型为 DeepSeek V4.1 Flash，按授权继续。

## V29 · P2 季度调仓与新资金检验（2026-12-27）

V28 840b855 先锁定 research/PORT2.md。V29 从原 P1 每月检查改为首次建仓后只在每个自然季度首月检查调仓。信号与其他规则不变，进入研究页 /#portfolio，未写实盘或前瞻账户。使用旧历史，2022-01-04 至 2026-12-25。下列金额均在佣金和滑点之外扣除估算退出成本，区别于原市值口径。现金不计息，未计税、盘口、真实成交或停牌影响。

- A 组 P2 / P1 / 月度等权退出后 12267.70 / 12217.75 / 12609.83 元。季度比月度节约 129.60 元成本，但回撤从 11.36% 加深至 13.23%。P2 通过 5/8 项。
- B 组依次为 10671.90 / 11359.20 / 10786.10 元。季度比月度节约 93.80 元成本，但净值少 687.30 元。各标的累计净盈亏差（季度减月度）依次为上证50 +360、创业板 -549.50、证券 -161.90、黄金 -335.90 元。季度策略黄金贡献 1177.60 元，三只股票 ETF 合计亏损 505.70 元。单独去黄金重算剩 9712.40 元，叠加延迟和双倍成本剩 9330.10 元。P2 仅 2/8 项。
- 从 2022-01 至 2025-12，每月新投一万元持有 12 完整自然月。P2 和 P1 亏损数相同，A 为 6/48、B 为 20/48。P2 对等权分别只胜 14、20 个窗口。B 组 P2 在去黄金时亏 25 次。重叠样本及同期两组不能作为独立证据。P2 不升级，禁止挑选历史最优组。下轮优先验证原 CN1/D1 真实连续收盘完整性，推进独立积累。若再建模，先登记不含黄金的股票 ETF 组合相对等风险简单基准的增量、成本和回撤条件。勿在相同历史继续扫参数。
- 复现按旧清单加 python scripts/p2.py 和 python scripts/check-p2.py，均离线，保留所有旧产物。生成 research/p2-log.json、client/p2-study.js、client/p2-attrib.js。scripts/portfolio.py 增加可选的拆并向下取整，原默认不变。独立十进制现金流核对 2940 个账户、769740 条日账、16988 条订单记录（含未成交）；20 个未来扰动点各测两种执行时点；旧 P1 精确复核。21 项脚本和构建验证通过。模拟验收与真实盈利是不同问题，保持自动任务暂停。

## V27 · B2 五日方向检验（2026-12-27）

原库 V25 23a2cbc 恢复。先将 research/B2.md 独立保存为 V26 b50e5f3，再训练。沿用 2013-01-04 以来的存档序列（以 cn.json 起止日为准），2016 年起对两只 ETF 各检验 532 期。B2 逻辑回归共享参数、加入相对强弱、向各自历史比例收缩。两只各通过 2/5 项。沪深 300、上证 50 ETF 的 Brier 误差分别为 0.25043、0.25026，旧 B1 为 0.25142、0.25250。两者都未胜过 0.25000，两者相对历史比例的改善区间均包含零，分段表现不稳。方向命中率 52.26%、51.32%，各仅比本品种历史比例多猜对 1 期。已知历史不能当新盲测。未测试 B2 交易收益，未通过，不调仓，不继续用相同样本搜索参数。

2026-12-27 22:14:08 北京时间冻结首期，标签训练至 12-14，输入截至 12-25。至 2027-01-04 收盘的下跌概率依次 45.3009%、47.2431%，只读原 CN1 已封存的 B1 首次到期结果，在 /api/cn 响应附加 b2 字段，未写入旧封条。页面 /#blind 可切换基金并导出。当前真实到期 0 期，只有在连续收盘记录齐全时才可评分。须在每个交易日收盘 15:10 后至次日开盘前留档，定时任务维持暂停。若数据缺失或冲突，停止评分，不能事后补盲测。

复现使用 Python 3.13、numpy 2.4.1、sklearn 1.8.0、单线程，python scripts/b2.py 核对冻结产物，python scripts/check-b2.py 独立核对标签、基准、重复日期、11 组截断/未来扰动/禁用近端标签。scripts/cn-service.mjs 增测时间边界、篡改与到期。19 项脚本通过。Windows 上 P1 历史权重与旧平台相差约 1e-17，仅对归档浮点权重给 1e-14 绝对容差，新增同平台未来扰动前后计划完全相等检查，订单和账务保持精确核对。77,248 条日账、1,064 笔订单、9,696 项目标通过。Git Bash 在此机不可用，按 build.sh 复制两个文件到新建 dist，validate-artifact 通过。本地浏览器核对两只基金和首期展开。发布前直连原站 API 返回 403，不能据此判断上游行情是否正常。下一阶段先验证线上留档和来源覆盖。

关键文件为 research/B2.md、research/b2-fit.json、research/b2-log.json、scripts/b2.py、scripts/check-b2.py、worker/b2.js、client/b2-study.js、client/b2-view.js。冻结文件禁止覆盖，跨平台复算若有漂移须先定位原因。Windows 运行前设置 PYTHONUTF8=1、OPENBLAS_NUM_THREADS=1；构建先 node scripts/embed.cjs，再把 worker/index.js 和 .openai/hosting.json 分别复制到 dist/server/index.js 和 dist/.openai/hosting.json，运行 node scripts/validate-artifact.mjs。发布版本和权限以 Sites 当前查询为准。
用户本轮要求杂活交给 WorkBuddy，已用 DeepSeek V4.1 Flash 整理脱敏模拟用例。下轮按授权与 workbuddy-flash 技能执行。禁止发送私有代码、交易数据或密钥。

## 1. 恢复项目与限制
- 同一用户 ChatGPT 私有 Sites 项目名「A股练习本」，project_id: appgprj_6b2febf65ef88191be445917cbe8e5d7 。
- 线上：https://market-notes-27zx8.idealstarfish17.chatgpt.site/#intel ，组合检验 /#portfolio ，盲测 /#blind 。必须保持本人可访问、无外部访客，保留原 Site、R2 数据与既有修改。不要另建、删除或公开。
- Git 源码保存在该 Site 的私有源仓库。当前工作区可能清理；原 checkout /workspace/scratch/7c764ebb2341/market-lab-j27/.sites-checkout 。旧路径 /workspace/sites/market-lab-j27 也曾使用。先 get_site 查最新版本及权限，再通过 Sites 的 create_source_repository_write_credential 及 site-workflow.mjs 打开原库（凭据仅通过隐藏 stdin，别写文档或打印）。返回 checkout_path 后检查 git status -sb、git log -1、HANDOFF.md、PROGRESS.md、node check.cjs。若图标或工作区消失，以原私有源仓库为准。
- 用户是零基础、目标改善风险调整后和扣费后长期表现。仍未证实稳定盈利。只用虚拟 10000 RMB；不连接券商、真实账户或下单，不使用真实凭据、不付费。旧工作流全部冻结，自动化已暂停（无新授权不得开启）。不能伪造未来行情或成交。保留失败模型和原始证据。

## 2. 当前可用功能及研究结论
- V1~V10 月度六种理论回放、整数手数、真实未复权日线历史执行估算、组合压力与学习/复盘、D1/L1 前瞻；月度理论不是可成交。五只ETF长历史中黄金、国债有限，小本金买不起国债整手。
- Q2 (research/Q2.md)：8因子、岭回归+随机森林扩展拟合，原组与跨基金组共享宏观时期，2022~2026/12/25，整体未过。不要事后选择森林为主策略。
- CN1 (research/CN1.md)：沪深300/上证50双源价格3395日，波动控制历史略有效但大回撤、亏损窗口多。B1 五日下跌概率不及简单基准，持续盲测。B1 首期截至12/25收盘、2027-01-04收盘结算。T1/T2 下行风险模型失败，保留。
- P1 (research/PORT1.md)：V22 0b076d2 先冻结、V23 1768f19394511648efc383b59a9a8de450ad804e 上线。8ETF两组，趋势、波动协方差、分散、现金结合；2022-01-04~2026-12-25 各1万元融合期末12240.66、11380.60元，回撤-11.36%、-15.80%；验收6/9、8/9，去黄金B亏3.46%，2026两组新投均亏。77,248逐日记录、1064订单等独立复核、20次未来扰动测试通过。首份未来20交易日风险预测A 10.09%、B 13.71%（年化波动，不是收益）。A由D1收盘留档评分，B尚缺独立双源前瞻通道。
- 新 I1：V24 6c9fd6ed54b95192bbf0a59c51402f8f15926e6a 预登记。V25新增 /#intel 与 /api/intel。直接从官方网页/公开数据接口捕获统计局15条首页候选标题、上交所15条候选标题、中国货币网12期LPR；2期统计局工业利润正文、2期LPR官方公告核对，另核实SSE基金代码512490主做市案例（不在账户）。首见时刻、原始响应SHA256、公开日、修订与列表缺口分开。标题不是确认事件。源站不同不等于独立事实。同一宏观报告期不重复计分。
- I1 现只对统计局同年相邻累计月工业利润同比差做预登记微调：14.8 vs 16.0，减速1.2个百分点，下跌概率相对B1固定+5个百分点（具体规则见 INTEL1.md）。首期真实签发北京时间2026-12-27 16:15:03，输入截至12/25、2027-01-04满五日。沪深300 46.1398→51.1398%；上证50 52.7904→57.7904%。未经校准，不是建议，未获任何到期数据、没有拟合信息权重；24个真实非重叠事件才考虑拟合，之后留至少28个新的事件评估。用户需要长期可靠而不是美化回测。不要事后改首份预测或历史日期。
- I1 本轮执行器直接获取3渠道成功。生产 worker 再刷新需实际核验，失败必须留旧快照。开情报页与可见期间每10分钟检查，也可手动更新；关闭页面不运行，不启用旧定时任务。尚未覆盖个股财报、资金流、全部新闻及证券实体匹配。正文仅支持有限标题格式，遇不认识的格式暂停。

## 3. 源码、数据和运行
- 静态界面 client/index.html、app.js、style.css、各 *-view.js。由 node scripts/embed.cjs 将 client 与 worker 源合并为 worker/index.js（忽略生成物）；bash scripts/build.sh；node scripts/validate-artifact.mjs；生成 Cloudflare Worker ESM dist/server/index.js，.openai/hosting.json 保留 project_id / BUCKET。
- research/*.md 是各次预登记协议；market.json、transfer.json、cn.json、sector.json 是原始价格及公司行动，来源见 PROGRESS.md 与 scripts/history.py/transfer.py/cn-data.py/sector.py（腾讯/新浪/天天基金；历史数据截止 2026-12-25）。留存全部回测产物和失败结果。前复权、历史缺日和512880复权受限，真实盘口、税和成交不可完全还原。各实验研究账与前瞻账号隔离。
- I1 worker/intel-core.js 解析/合并/冻结/评分，worker/intel.js R2 条件写入，client/intel-view.js 中文界面，research/intel-seed.json 原始证据事实与首期预测锁定；client/intel-seed.js 是显示镜像。scripts/intel-seed.cjs 仅用于第一次从真实HTTP缓存写种子，已写后不得再执行覆盖。/tmp/intel-*.html 是临时页面，不保证保留；种子有URL、首见时间和摘要哈希，后续须另存合法可核验来源。scripts/intel-check.mjs 内存合成单测，永不写线上。
- 真实 R2 日志键：research/d1-20261227.json，research/cn1-20261227.json，research/etf-notices-20261227.json，research/intel-I1-20261227.json。旧账户日志不能被重建或覆盖；审计重放与首预报不相等就停止。R2 数据与源版本分离；使用正常页面导出功能备份，不擅自导入假历史。
- 真实前瞻接口 GET /api/observe、/api/cn、/api/portfolio、/api/bulletins、/api/intel 。GET 查询不写入；POST /api/observe X-Research:D1、/api/cn CN1、/api/bulletins B1、/api/intel I1，仅服务器核查行情/来源，不接受用户提交报价。/api/portfolio 只读。/api/market 之前HTTP503（上游501），不隐瞒。

## 4. 回归与发布
在根目录依次运行（Python建模依赖numpy/scikit-learn，历史原始数据已存，无需每次下载）：
- node check.cjs；python3 verify.py；node daily-check.cjs；node forward-check.cjs
- node scripts/check-q2.cjs；python3 scripts/check-long.py；node scripts/check-cn.cjs；OPENBLAS_NUM_THREADS=1 python3 scripts/check-blind.py
- node scripts/check-tail.cjs；OPENBLAS_NUM_THREADS=1 python3 scripts/check-scenario.py；OPENBLAS_NUM_THREADS=1 python3 scripts/check-portfolio.py
- node scripts/embed.cjs；node ui-check.cjs；node service-check.mjs；node scripts/cn-service.mjs；node scripts/news-check.mjs；node scripts/portfolio-forward-check.mjs；node scripts/intel-check.mjs
- bash scripts/build.sh；node scripts/validate-artifact.mjs
V25全套通过，I1测试覆盖来源校验、重复与修订、未来日期、冲突、缺口、先预测后评分、假未来输入、已锁定预测篡改。合成未来只在内存中，线上尚无分数。浏览器预览核对情报与利率切换；未真机及盘中验收。
先登记新策略规则、基准及评价门槛，保存独立版本，再运行。记录代码/日期/数据来源/假设/失败/测试/结论和下一步至 PROGRESS.md，更新本文件。按 Sites 源 helper 打包，保存并私有发布；核对最新版本、owner-only、auto暂停、实际 API 状态。不把回测历史当新盲测。

## 5. 接下来优先级
1. 真正持续的双源行情：生产端访问故障优先诊断。已在执行器成功获取公开数据，不能假设生产端也可访问；如用备用免费公开数据先核对交易日、开收盘、价格精度/复权、分红拆并及原始保存，缺日暂停，不偷偷填历史前瞻。优先完成B组四只ETF的独立记录。
2. 信息源：接入证监会、深交所、巨潮资讯官方披露；建立公告正文、证券代码/行业对应、首次见到/发布时间/生效日期、已知预期、事件归并与修订、信息可信度和反证。对媒体转发或传闻不自动预测，不把权威来源等同收益。扩展到宏观PMI/通胀/货币和行业数据；测试公开数据可实际获取。注意付费、权限及使用条款。
3. 对有真实可用时点的消息构建独立事件研究，与价格/仓位/低频简单基准比较。不要强行凑历史新闻样本；先积累 I1 真实结果再训练。考虑市场预期与实际差、交易成本、小本金整手、行业重叠、数据异常、风险预算和时间隔离。
4. 聚焦真实未来数据，足够长的验证与独立阶段之后才考虑模型升级；不要只堆复杂模型、重复搜索旧数据最优。只要历史标准未过，不升级主账户。
5. 用户额度有限，单轮只做一个重要可验证阶段。每阶段先保存复现状态，再更新交接文件；新窗口一句“读取交接文件，恢复原 Sites 项目后继续开发”即可。

