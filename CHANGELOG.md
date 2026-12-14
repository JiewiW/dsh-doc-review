# 更新日志

本项目遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 约定，版本号遵循语义化版本。

## [0.3.10] - 2026-12-15

### 变更

- 全文把旧名 `billion-context` 更新为 `dsh-proactive-compaction`：变更记录、源码注释与测试断言同步，避免继续引用已更名插件。仅文档与注释变更，无功能改动。

## [0.3.9] - 2026-12-13

### 修复

- **兼容 DSH 0.3.0-rc.1 内核**：`CommandDefinitionId` 改从 `@deepseek-ai/dsh-commands`
  主入口导入。0.3.0 移除了 `./brand` 子路径导出，保留原写法会在插件激活阶段抛
  `ERR_PACKAGE_PATH_NOT_EXPORTED`，内核随后整包跳过该插件；主入口在 0.2.2 与
  0.3.0 都导出该类，因此改动本身向后兼容。
- 五个 `@deepseek-ai` 子包对齐到 `0.3.0-rc.1`，`schemastery` 对齐到 `3.20.0`
  （0.3.0 内核自带该版本），peer 范围改为 `>=0.3.0-rc.1 <0.4.0-0`。
- 兼容性回归门禁由 `test/compat-022.test.mjs` 更新为 `test/compat-030.test.mjs`，
  新增"主入口导出 `CommandDefinitionId`"断言，防止回退到 `/brand` 子路径。

## [0.3.8] - 2026-12-12

### 修复

- **deferContext 注入帧对齐 dsh-proactive-compaction `source.form` 规范**：原先两类注入共用
  一个未声明 `form` 的 source，会被压缩引擎按 `protected` 处理并持续充当屏障。
  现按语义拆分：
  - `ACTION_INSTRUCTION_SOURCE`（T07 行动指令，一次性催办）→ `form: "all"`；
  - `RETRY_NOTICE_SOURCE`（重试提示，本次调用的状态快照）→ `form: "latest"`，
    旧调用的重试记录可从 `tool/result` 的 `retries` 字段与归档重建，只保留最新一条。
- `test/tool.test.mjs` 的 R1 重试用例新增两条 `source.form` 断言，零重试用例新增
  行动指令 `form=all` 断言。

## [0.3.7] - 2026-11-27

### 修复

- **兼容 DSH 0.2.2-rc.5 内核**：五个 `@deepseek-ai` 子包依赖（commands / tools /
  api-gateway / jobs / llm）由钉死的 `0.2.0-rc.2` 对齐到 `0.2.2-rc.5`，
  `schemastery` 由 `~3.18.4` 对齐到 `~3.19.0`，peer 范围收窄为
  `>=0.2.2-rc.5 <0.3.0-0`。旧版依赖会被内核版本栅栏判为 incompatible，
  禁用 profile 的 `tools` 与 `typert-gateway` 插件行，使插件 inject 的
  `tools` / `typertGateway` 服务缺失——升级后不再触发该栅栏。
- 新增 `test/compat-022.test.mjs` 作为回归门禁，锁死依赖版本与
  `defineTool` / `validateJsonSchemaValue` / `ToolArgsError` /
  `createUserMessage` / `CommandDefinitionId` 等关键运行时导出。

### 测试

- `node --test test/*.test.mjs`：150/150 通过（含新增兼容门禁 2 例）。
- `test/smoke-apply.mjs`、`test/test-session-salvage.mjs`（8 例）、
  `test/test-chain-resume.mjs`（7 例）全部通过。
- 新建隔离 profile `docrev022-compat`（base + web-app bundle + 本地插件），
  在 0.2.2-rc.5 内核上完成真实加载冒烟，确认插件注册成功且不再出现
  tools / typert-gateway 的 incompatible 禁用行。

### 升级注意

- 已安装的 profile 必须重新执行一次依赖安装（`pnpm install`），把顶层
  hoisted 的 0.2.0-rc.2 子包换成 0.2.2-rc.5，否则内核仍会按旧包禁用服务行。

## [0.3.6] - 2026-11-16

### 修复

- **archive=false 不再写盘**：v0.3.5 的 trace 接线（TRC-R13）在 `reviewPrompt`
  包装层无条件调用 `recordInvocation`，而 `invocation.jsonl` 落在归档目录
  `<workspaceRoot>/.doc-review/<chainId>/` 下——`archive=false` 调用因此把归档
  目录凭空造出来，破坏「不归档就不落盘」的契约（SVC-9 回归）。现按 `archive`
  开关门控该写入；`archive=false` 时的分母仍由会话侧 `trace/invocation` 事件承担。

## [0.3.5] - 2026-11-15

- 引入 DSH trace 契约底座（`trace/*` 事件、invocation 侧车、收敛/裁决侧车）。

## [0.3.4] - 2026-11-05

### 修复

针对「审查子会话格式化输出反复被判失效」事故（三份取证输出均为完整合法的
围栏 JSON，却连续 3 次被拒收）实施四项修复：

- **字段契约统一**：`lib/schema.js` 新增 `REPORT_FIELDS` / `ISSUE_FIELD_HINTS`，
  `BASE_OUTPUT_INSTRUCTION` 改为由 `ISSUE_FIELDS` 生成字段清单（顶层 5 字段 /
  issues 每条 7 字段：id、dimension、severity、location、claim、evidence、
  suggestion），顶层 `required` 也改为引用常量。旧指令写作 `title`/`description`
  等 6 字段，与 T02a Schema（`additionalProperties:false`）必然冲突——每条 issue
  缺 id/dimension/claim、多 title/description，实测单份报告 20~41 条违规，模型
  无论如何重试都不可能通过。
- **失败原因回传**：新增 `inspectFreeformReport`，返回完整违规明细与
  `hasCompleteJsonObject`；`judgeFreeformOutcome` 用真实违规填充
  `failure.violations` 与 `priorPayload`，`buildAttemptPrompt` 把前 5 条违规
  （附总数与「同类错误须修正全部 issues」）写进重试 prompt，`describeRetryRecord`
  同步让主 Agent 看到具体字段错误，不再只写「输出无法解析为合规 JSON」。
- **截断误判修复**：旧判据 `trimmed.includes('"summary"') && !trimmed.endsWith("}")`
  对任何「前言 + ```json 围栏」输出恒为真（结尾是 ``` 而非 }），把完整报告误标
  `max-tokens` 并发出「压缩 issues 数量」这种无关指令。现仅当 `extractJsonObject`
  切不出完整闭合对象且残留报告骨架时才判截断。
- **重试路径修正**：`stopReason="invalid"` 归入「只修格式」类，不再触发重灌目标
  文档全文；`RETRY_INSTRUCTION_INVALID` 与 `CORRECTION_TASK_HEADER` 明确要求按
  字段清单逐字修正、禁止自造或删减字段名。

### 测试

- 新增 `test/reviewer-contract.test.mjs`（6 用例）：字段清单与 Schema 同源、
  7 字段围栏报告可回收、6 字段旧格式诊断出真实违规且不判截断、重试提示含真实
  违规且不含压缩指令、真截断仍判 max-tokens、location 违规仍回退重灌。
- 全量 `node --test` 与 `test-session-salvage.mjs` / `test-chain-resume.mjs` 通过。
- 顺带修复 `test-session-salvage.mjs` 的并发偶发失败：mock 结论事件仅比
  `promptedAt` 晚 1ms，而 `launchReviewSession` 在 create/rename 之后才取时间戳，
  并发调度下事件被判为「审查开始前」→ salvage 误判 timeout；改为固定 5s 余量。

### 兼容性

- `parseFreeformReport` 返回值形态不变（通过→`{report,payloadText}`，失败→`null`）；
  报告 Schema、工具输出 Schema、重试上限与降级语义均不变。

## [0.3.3] - 2026-10-25

### 修复

针对 2026-10-25 长 CoT 误判事故（会话 session-68727f69：审查员 605s 产出结论，插件 300.2s 分片点判 timeout 并 kill monitor，结论已产出却被丢弃；主会话未记住审查 session id，回查找不到最终靠用户手工粘贴 JSON）实施六项修复：

- **F1 sessionId 全路径回传**：`runReviewerSession` 所有产出过 session 的信封（report/freeform/timeout/aborted/start-error）一律带 `sessionId` + `promptedAt`；service 所有信封 kind 透传；tool 所有降级分支与 report 信封透传；`renderToolResult` 渲染「审查 session：…（标题 doc-review-xxxxxxxx；超时未收敛时带同一 chain_id 重调将自动续取该 session 结论）」行，主会话可直接凭 id/标题定位审查会话。
- **F2 分片续等替代单次 300s 上限**：`jobs.wait` 改为 `min(WAIT_CHUNK_MS=30s, remaining)` 循环续等；分片到点只判 session 存活度，不提前 kill（旧实现 300s 即 kill+timeout，605s 结论被丢）。
- **F3 存活度判据改为 session summary**：新增 `checkReviewSessionLiveness`——`summary.running===true` 恒活；非 true 时 `now-updatedAt ≤ SESSION_STALL_MS=90s` 判活（刚结束/即将开始等 monitor 追上）；字段缺失或 list 失败保守判活。弃用「事件时间新近度」（取证：37 次 heartbeat 全部发生在会话完成之后，该判据会误杀正在长 CoT 的会话）。
- **F4 默认超时 600s → 900s**：`DEFAULT_TIMEOUT_MS` 上调；工具参数新增 `timeout_ms`（integer，60_000..1_800_000，execute 内校验边界并透传），保留人工上调空间。
- **F5 链级 session 续取**：新增链账本 `chain-session.json`（`{sessionId, round, promptedAt, targetHash, delivered, updatedAt}`）；续取条件 = 记录存在 **且 delivered!==true 且 round 匹配 且 targetHash===hashReviewText(送审文本)**（三闸防串结论）；续取时不新开 session、不重发 prompt，`startedAt` 取账本记录值；`delivered` = 结论已交付调用方（report/freeform 为 true；timeout/aborted/start-error 为 false 允许续取）；账本 session 不存在时回退新开。
- **F6 标题带链**：审查 session 标题改 `doc-review-<chainId 后 8 位>`，会话列表可检索。
- 附带修复：`launchReviewSession` 的 `selectModel` 请求此前丢弃 `reasoningEffort`（本次补透传）；`index.js` apply 内 service 改惰性构造 + facade（gateway/jobs 未就绪时 warn 不抛 TypeError）；`service.js` workspaceRoot 前置计算改走 `params.parentAgent`（修 TDZ）。

### 测试

- 新增共享 harness `test/gateway-harness.mjs`（gateway/jobs 全 mock，attempt 按 job 序号脚本化，wait/read/get/kill 同步/异步契约与真源一致）。
- 新增 `test/test-chain-resume.mjs`（7 用例）：R-1 事故流（timeout 未交付→同参重调续取收结论）、R-2 已交付不续取、R-3 轮次/文档变化不续取、R-4 账本 session 不存在回退新开、F6 标题带链、F4 timeout_ms 边界、T-R1 工具级续取 + F1 渲染。
- `test/test-session-salvage.mjs` 扩到 A–H 八用例：mock 支持 wait 序列与 list summary；新增 G（分片到点 session 活跃→续等收到结论，编码 605s 事故）与 H（活跃但预算耗尽→kill+timeout）。
- service/tool 测试自 subagents stub 迁移至 gateway/jobs harness（旧 mock 撞 `deps.gateway 为必注入服务` 全部失败）；全量 `node --test` **160 通过 0 失败**（迁移前基线 115/141）。

## [0.3.2] - 2026-10-25

### 修复

- **审查 session 结论抢救（salvage）与链级续取**：修复「审查 session 已产出结论但回传链路异常，主会话误判失败重开审查浪费 token」的竞态。
  - `lib/session-reviewer.js`：wait 300s 超时（未 settle）时不再直接判 timeout，先经 `inspectReviewSession` 读审查 session 既有结论——freeform 非空即复用（合规 JSON 直接返回 `report`，JSON 不合规降级 `freeform` 不重试，运行时零新增 LLM 调用）；确无结论才 kill monitor + timeout。
  - timeout 信封全链路透传 `sessionId`（`lib/session-reviewer.js` 6 处返回点、`lib/service.js` 信封、`lib/tool.js` 降级返回），`next_action` 改为「带同一 `chain_id` 重调时优先续取该 session 结论，确无结论再新开」。
  - `lib/reviewer.js`：补 `validateReport` import（既有缺失，导致自由文本 JSON 兜底解析路径必然抛错）。
- 新增 `test/test-session-salvage.mjs`（A-F 六用例）：覆盖 salvage 命中/未命中、kill 前 salvage、sessionId 全链路透传、正常完成路径不回归、JSON 不合规零重试。

## [0.2.4] - 2026-10-23

### 变更

- **弱模型子会话的 JSON 输出容错（修复「必炸 + 重灌」循环失败）**：生产取证显示，
  7 次 doc-reviewer 子会话中仅 3 次真正调用 `structured_output` 工具，其余 4 次把
  完整合规的 JSON 直接输出在正文里；插件原先只在 `structured !== undefined` 时判
  成功，导致这 4 次一律被判失败并重开子会话，而重开时 `buildAttemptPrompt` 又把
  目标文档全文重新灌一遍——模型注意力被长文档拉回「重新审查」，连续多轮仍产不出
  合规 JSON。0.2.4 起三处改造：
  - **输出指令消歧**：原指令字面写作「只输出一个符合 outputSchema 的 JSON 对象」，
    与内核「必须调用 `structured_output` 工具」的要求相互矛盾，等于主动诱导模型吐
    纯文本。改为明确要求调用工具，声明正文里的 JSON 不会被采纳，并显式列出两条实测
    易错点（`evidence`/`suggestion` 属 `issues` 元素内部字段，不得写到顶层；五个顶层
    字段缺一不可且不得多出）。
  - **正文 JSON 兜底**：新增 `extractJsonObject`（围栏优先 + 括号深度与转义状态机
    切割，超长文本截断到 200000 字符）与 `parseFreeformReport`（JSON.parse 后依次经
    schema 校验与业务规则校验）。结构化结果缺失但正文可解析且校验全通过时，直接采纳
    为报告并打 `source: "freeform-salvage"` 日志，不再重开子会话。真实语料回放
    4 个「白失败」子会话救回 3 个（第四个本身零正文，无内容可救）。
  - **重试不再重灌全文**：`buildAttemptPrompt` 拆为两路。默认走精简路，只发「本次任务：
    只修格式，不重新审查」＋上一版输出＋校验违规原因，不含目标文档；仅当违规涉及
    `location` 引句（必须对照原文修正）或上次非正常结束（`stopReason` 非 completed /
    max-tokens）时，才由 `needsFullInputOnRetry` 回退到重灌全文。

### 测试

- 新增 `test/reviewer.test.mjs`（12 条）：覆盖 `extractJsonObject` 的裸 JSON / 围栏 /
  无 JSON / 括号不闭合四种输入；`parseFreeformReport` 的合规回收、缺顶层字段不回收、
  `location` 未命中不回收、数组与 null 不回收；输出指令含 `structured_output` 与
  「工具调用」字样；`buildAttemptPrompt` 首次含全文、普通违规重试不含全文且含「只修
  格式」与「上一版输出」、`location` 违规与 `stopReason=error` 回退重灌；
  `runReviewerSession` 在正文合规 JSON 时一次成功（`attempts=1`、`retries=0`、
  `start()` 仅调用 1 次）；第二次 prompt 不含输入包标记。
- 全量回归 144/144 pass。

### 兼容性

- 输出协议与报告 schema 不变；兜底只在原先判失败的分支上新增一条成功通路，不影响
  正常调用 `structured_output` 的路径（该路径日志补 `source: "structured_output"`）。
- 依赖内核注入的 `structured_output` 工具与指令，未修改内核，亦未新增依赖。

## [0.2.3] - 2026-10-16

### 变更

- **带参转发改用显式审阅请求框架（修复 0.2.2 生产实测缺陷）**：2026-10-16
  生产实测发现，`/doc-review <文档路径>` 提交后模型未调用 `doc_review` 工具——
  0.2.2 的带参 followup 仍前置含“不要在没有用户审阅请求的情况下自行发起审查”
  禁令句的工具说明，用户只粘贴纯文件路径时，模型判读为“无明确审阅请求”而
  拒绝发起审查。0.2.3 起：
  - 带参命令的 followup 不再发送含禁令句的 FOLLOWUP_TEXT，改为：工具简述
    （仅首次激活时附带，不含禁令）＋显式请求框架（声明“用户已通过 /doc-review
    命令提交审阅请求，请本轮立即调用 doc_review 工具执行审查；请求原文只有
    文件路径时默认对该文档执行完整审阅；绝对路径先换算为工作区相对路径”）＋
    用户请求原文独立文本块；
  - 裸命令（无参数）行为不变：首次激活仍发送原 FOLLOWUP_TEXT（含禁令，约束
    后续自由对话中的自行审查行为）；重复激活不发 followup。

### 测试

- `test/command.test.mjs` 更新 3 处断言：
  - “首次激活带审阅请求”与“已激活带审阅请求”用例：断言转发文本含
    “立即调用 doc_review”请求框架、不含“不要在没有用户”禁令句；
  - “rawInput 仅空白等同裸命令”用例：断言裸命令激活的 followup 仍保留禁令句。

### 兼容性

- 裸 `/doc-review` 行为与 0.2.2 完全一致；带参命令的注册、幂等、
  WeakSet 会话隔离逻辑不变，仅 followup 内容构造调整。

## [0.2.2] - 2026-10-15

### 变更

- **`/doc-review` 斜杠菜单回车改为填入输入框占位（leadingInput，对齐 `/goal`）**：
  指令定义新增 `input: { hint: "[<文档路径或审阅需求>]" }`。支持 leadingInput 的
  客户端（Web GUI）在斜杠下拉菜单中选中 `/doc-review` 回车时，不再立即把命令
  当已发送消息执行，而是把 `/doc-review ` 占位填入输入框，用户可继续输入文档
  路径与审阅需求，再次回车才整行提交。
- **命令后随附审阅请求时当轮转发**：handler 读取 `invocation.rawInput`（命令名
  之后原文，去首尾空白）。
  - 裸命令（无参数）：行为与 0.2.0/0.2.1 完全一致——仅激活并 followup 工具
    使用说明，返回文本提示用户随后发送审阅请求；
  - 带参命令：激活（或命中已激活幂等）后把用户请求原文经同一条 followup
    用户消息追加转发，模型本轮即可看到 `doc_review` 工具并直接发起审查，无需
    用户再发第二条消息；已激活会话带参不重复注册、不重复发送工具说明。
  - `rawInput` 仅含分隔空白时等同裸命令，不转发空请求。
- 菜单 description 去掉“无参数”措辞，改为说明可在命令后直接附文档路径或需求。

### 测试

- `test/command.test.mjs` 新增/更新 4 处断言：
  - 定义形态断言 `input.hint` 为非空字符串且等于导出常量 `COMMAND_INPUT_HINT`；
  - 新增“首次激活带审阅请求”用例：注册一次、followup 同时含工具说明与用户
    请求原文（请求原文为最后一个文本块）、返回“审阅请求已随命令提交”；
  - 新增“已激活带审阅请求”用例：不重复注册、followup 仅转发请求且不含工具
    说明、返回 success；
  - 新增“rawInput 仅空白等同裸命令”用例；
  - `invocationOf` 支持第二参数 `rawInput`。

### 兼容性

- 裸 `/doc-review` 的 0.2.0/0.2.1 行为（未激活零暴露、agent-scoped 注册、
  WeakSet 幂等、followup 唤醒、成本门与多轮收敛）全部保留。
- 不声明 `input.attachments`：`doc_review` 不随命令接收附件。
- `peerDependencies` 维持 `@deepseek-ai/dsh >=0.2.0-rc.1 <0.3.0-0`。
- host 侧改动需重启 DSH 实例后生效。

## [0.2.1] - 2026-10-14

### 新增

- **任务执行 prompt 审查（DR1–DR3，本地版，未公开发布）**：新增闭合枚举值
  `doc_type: "task-prompt"`，经独立子会话对任务卡/派活指令做结构化审查。
  - DR1：`DOC_TYPES` 单一来源迁至 `lib/schema.js` 并新增 `"task-prompt"`；
    `lib/context-builder.js` 的 `SKILL_DIR_BY_DOC_TYPE` 增加
    `"task-prompt" -> "doc-review-task-prompt"` 映射。未知 `doc_type`/`skill`
    值在 service 层结构化报错（`DocReviewArgumentError`，
    `code=DOC_REVIEW_INVALID_ARGUMENT`），不派发任何子会话。
  - DR2：新增 `skills/doc-review-task-prompt/SKILL.md`，含 context-builder
    机械提取的锚点标题「## 领域背景」「## 审查规则」；规则 D1–D11 每条按
    「做法 + 触发条件 + 后果」编写并标注 severity（high/medium/low），
    附与 TB-C5 十一项逐项对照的自查清单（锚点 C5-1～C5-11）。
    dimension 维持四枚举（fact/completeness/necessity/format）不破坏，
    D1–D11 规则编号写入 issue 的 `claim`/`location`。
  - DR3：新增 `lib/service.js`，把「组装输入包 → spawn 审查 → 重试/降级 →
    结构化报告」主干抽为 ctx service：
    `docReview.reviewPrompt({targetContent, skill, docType, dimensions, references,
    prevReport, reviewerModel, toolFilter, signal, parentAgent, workspaceRoot,
    archiveDocumentText, chain, archive, timeoutMs, beforeRun, prepareResult})`，
    保留归档、按父会话 id 的 busy 互斥、stopReason 五态、重试 ≤2、降级标记与
    `dispose()`。插件 apply 时经 `ctx.reflect.provide("docReview", service)`
    暴露给融合插件（分叉版 cordis 无上游 `ctx.service()`）；`/doc-review`
    工具改为调用同一 service 单例，保留成本门、confirm、T08 复算、裁决与
    渲染等工具层行为；`exec.agent` 缺失时返回 `no-agent` 信封，由工具层
    转同会话自审。
  - `reviewerModel` 支持透传 `reasoningEffort`。

### 测试

- 新增 `test/service.test.mjs`（SVC-1～SVC-12b，共 13 个用例）：构造校验、
  参数错误零子会话、DOC_TYPES 冻结枚举与 task-prompt 组装、no-agent/busy/
  short-circuit/prepareResult/archive 开关/dispose、工具与 service 共享
  busy 域、reasoningEffort 透传正/反例。
- `test/smoke-apply.mjs` 增加 service 注册断言（`docReview` 服务恰注册一次，
  含 `reviewPrompt`/`dispose`）。
- 全量 `node --test`：**128 通过 / 0 失败**（基线 115，新增 13）。

### 兼容性

- 0.2.0 的 `/doc-review` 行为全部保留：未激活零暴露、agent-scoped 注册、
  WeakSet 幂等、followup 唤醒、成本门与多轮收敛。
- `peerDependencies` 维持 `@deepseek-ai/dsh >=0.2.0-rc.1 <0.3.0-0`。
- `legal`/`medical` 仍为预留枚举，不随本次开放。

## [0.2.0] - 2026-10-12

- 改造为 `/doc-review` 斜杠指令手动激活：未激活时不注册任何工具（零暴露），
  激活后按 agent 注册 `doc_review` 工具并 followup 唤醒当前会话。
- 多维度（fact/completeness/necessity/format）、多轮（≤3）结构化审查、
  成本预估与确认门、抽样/仅事实模式、链归档与收敛裁决。
