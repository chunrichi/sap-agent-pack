# ABAP CLI 实机验证（test profile）

本文记录 v0.6.0 通过宿主的外部 `abap` CLI 在 test 连接上对 ABAP 构建/测试能力所做的实机验证与复用步骤。**技能脚本本身仍保持离线默认**：它们不连接 SAP、不读取凭据；`abap-build --apply` 与 `business-assist --execute` 仍按技能契约为 `WRITE_CAPABILITY_UNAVAILABLE`。实机操作由主 Agent 在用户明确要求后、使用宿主提供的 `abap` CLI 按本文件逐次执行。

## 前置与安全门禁

- 已安装 `abap-cli`（本次 `abap --version` = **2.9.0**）；凭据由 CLI profile 管理，不写入项目或报告。
- 在隔离工作区（本次 `tmp/stage7-live/`，不提交）执行绑定。**2.9.0 没有 `abap profile use` 子命令**（会报参数数错误）；等价做法是把工作区绑定到既有 profile：`abap init --profile test --yes`。命令会写 `.abap.json`，只含 `system/package/transport` 等非敏感配置。
- 开始前核对：`abap init --show-config` 显示 `system: test`；`abap --json whoami` 返回 `profile: "test"`（本次为 `S4H`、client 100、ABAP release 757、用户 `SAP103`）；`abap --json deploy status` 为 `current`（ICF 服务 2.9.0）。
- 仅操作用户授权、本轮专用的 `$TMP` 本地测试对象，不创建传输、不释放/导入传输、不改既有客户对象。写前确认精确对象名与生成的源码；写后必须 `abap pull ... --active` 读回实际激活版本并与本地规范化比较，保留 stdout/stderr JSON 日志。不得读取或记录密码/令牌。
- 如需重新演练，推荐在全新临时工作区绑定 `test`，避免与别的对象冲突；本文件验证的 `$TMP` 测试对象为 `ZMMR_PO_TRACK`（PROG）与 `ZCL_PO_TRACK_CALC`（CLAS）。

## 已实机验证的流程

### 1. 新建报表：create → build → syntax → push → run → readback

1. `abap create PROG ZMMR_PO_TRACK --package '$TMP' --description 'PO tracking demo report (test profile)' --template report --yes` 创建并激活骨架，拉取 `src/zmmr_po_track.prog.abap`。
2. 用 `abap-build` 的 report 模板生成源码（构建计划 `target.package: "$TMP"` 不提供 transport），写入 `src/zmmr_po_track.prog.abap`。
3. `abap check syntax src/zmmr_po_track.prog.abap` → `failure:false`；`abap push src/zmmr_po_track.prog.abap --yes` → `status: activated`（`$TMP` 无需 transport；`written:true, activated:true`）。
4. `abap run-report ZMMR_PO_TRACK --format csv` 成功返回真实清单（`lineCount`、`output/formatted`；本次 4 行 → 更新后 5 行）。**CLI 2.9.0 的 `run-report --param` 只回显、不会覆盖选择值**；如需非默认参数，可在构建计划参数的 `default` 字段生成 `PARAMETERS ... DEFAULT <expr>.`，或由用户预先提供 selection variant。
5. `abap pull ZMMR_PO_TRACK --type PROG --active --overwrite --dir src-active` 读回激活版本；规范化换行后与本地生成源码比较（本次 52 行 → 更新后 55 行，一致）。`abap project gate ZMMR_PO_TRACK --type PROG` 本次结果 `PASS_WITH_GAPS`：content 通过、syntax 通过、unit 为 gap（报表无测试类）、ATC 为 gap（未提供 variant）。

### 2. 更新报表：update-program → diff → push → 运行可观察变更 → readback

- 构建计划的 `target.existingSource` 设为当前激活源码；`update-program` 整文件重建并生成 unified diff/patch，本次更新 diff 为 +3/−3 行、2 hunks，警告 `UPDATE_REBUILDS_SOURCE` + `NO_AUTHORITY_CHECKS`。
- 追加一个 `WRITE` 步骤后推送到 SAP；`abap run-report ZMMR_PO_TRACK --format csv` 的 `lines` 包含新增的“实机更新验证通过（update-program）”（lineCount 4→5）；再次 `pull --active` 与本地一致且含更新标记。仅改 `MESSAGE ... TYPE 'S'` 时源对象会激活，但 SUBMIT list 捕获不到状态消息，不能拿它作为运行变更证据。

### 3. ABAP 类与 ABAP Unit：create CLAS → testclasses → push → test/run → gate

- `abap create CLAS ZCL_PO_TRACK_CALC --package '$TMP' --description 'PO quantity calc ABAP Unit demo' --yes`（描述超过 60 字符会被拒绝）。
- 主类实现 `if_oo_adt_classrun~main` 与 `calc_open_qty`；本地 `src/zcl_po_track_calc.clas.testclasses.abap` 定义 `FOR TESTING RISK LEVEL HARMLESS DURATION SHORT` 的本地测试类（3 个断言方法）。**测试包含文件单独 `abap check syntax` 会因看不到主类而报 unknown method，这是 ADT 上下文限制；push 主类+测试类并激活后再运行 `abap test` / `project gate` 才是有效验证。**
- `abap push src/zcl_po_track_calc.clas.abap src/zcl_po_track_calc.clas.testclasses.abap --yes` → 两个文件均 `activated`。
- `abap test ZCL_PO_TRACK_CALC --all` → `summary: {classes:1, methods:3, passed:3, failed:0, errored:0}`；`abap run ZCL_PO_TRACK_CALC` → 输出 `open_qty(10,4)=6`、`open_qty(6,9)=0`（classrun 路由）。
- `abap project gate ZCL_PO_TRACK_CALC --type CLAS` → `PASS_WITH_GAPS`：content pass、syntax pass、unit pass（3/3）、ATC gap（未提供变体）。

## 实机测试发现并修复的构建缺陷（随 v0.6.0 修复）

1. **SELECT 字段按位置映射错误**：原模板声明 `DATA GT_PO TYPE STANDARD TABLE OF EKPO WITH EMPTY KEY` 后生成 `SELECT EBELN EBELP MATNR ... FROM EKPO INTO TABLE GT_PO`，实机语法检查在首个 SELECT 报数据组件类型不匹配（`EBELP` vs `MATNR`）。已改为 `INTO CORRESPONDING FIELDS OF TABLE`（按字段名匹配），生成测试断言同步。
2. **run-report `--param` 不生效**：CLI 的 `--param` 仅回显（服务端静态 SUBMIT 限制）；为 report 模板的 `parameters[]` 增加可选 `default`（仅 `param`、仅 report）：生成 `PARAMETERS P_EBELN TYPE EBELN DEFAULT '0099100000'.`；`select-option` 与 class 模板方法参数若带 `default` 以 `INVALID_SNAPSHOT` 拒绝，默认值表达式沿用自由表达式注入防护。
3. **演示权限检查的可运行性**：首版实机报表声明 `M_BEST_ORDER` 授权检查后，`abap run-report` 返回 `SAP_ERROR ... 权限检查未通过：M_BEST_ORDER / ACTVT`；这证明授权检查在运行时生效。为验证“生成→推送→运行”链路，实机运行版移除了业务权限检查（构建报告会给出 `NO_AUTHORITY_CHECKS` 警告）；授权检查的生成/语法已由独立步骤覆盖，**并不是在业务程序中绕过权限**。

## 支持边界（abap CLI 2.9.0 实测）

- abap CLI 可创建/推送/检查/运行 ABAP 源对象（PROG/CLAS/INTF/FUGR 等）和 ABAP Unit；`push` 会激活 `$TMP` 对象，`project gate` 在无 ATC variant 时按设计记录 gap（不伪造通过）。
- **不支持** SmartForm/Smart Forms/Adobe 表单/ADS 渲染与部署、业务事务（过账/收货/发货/开票/清账/主数据）接口；这些不能通过本 CLI 做实机写入或运行，相关技能仍为离线布局/映射/规格和只读业务快照预检。未创建/释放任何传输请求，也未执行 ATC（缺变体）。
- 本次验证的完整命令 stdout/stderr 与产物在 `tmp/stage7-live/logs/`、`tmp/stage7-live/sap-artifacts/builds/abap/BLD-LIVE-PO-*`、`tmp/stage7-live/.abap/reports/`、`tmp/stage7-live/src-active/`；摘要见 `tmp/stage7-handoff.md`。
