# iOS App 设计文档 — 辅食推荐原生客户端 v1.0

- 日期：2026-11-07
- 状态：待用户审阅
- 背景：将现有 Web 应用（FastAPI + Next.js）转化为可正式上架**中国区 App Store** 的原生 iOS App
- 调研依据：4 份并行调研简报（iOS 生态基线 / StoreKit 2 内购 / 中国区上架合规；架构部分由主会话结合本地 apple-skills 补齐），关键来源见文末

---

## 0. 决策记录（均已与用户确认）

| # | 决策 | 结论 |
|---|------|------|
| D1 | 上线目标 | 中国区 App Store 正式上架；TestFlight 为中间里程碑 |
| D2 | 技术路线 | **原生 SwiftUI**（对比过 RN/Expo、WebView 包装后排除） |
| D3 | 登录 | 手机号 + 短信验证码（不接第三方登录，故无 Sign in with Apple 义务） |
| D4 | v1.0 范围 | 以 Web 4-tab 为起点，**每页 UX 原生重构 + 做减法**，先上线验证需求 |
| D5 | Web 去留 | **Web 前端整体 archive**（`frontend/` → `archive/frontend/`）；后端专为 Web 适配的代码移除/改造 |
| D6 | 后端部署 | Agent 规划 + 写 runbook；购买服务器/域名/提交备案由用户执行 |
| D7 | 会员商品 | **Apple 自动续期订阅**（月卡 ¥18 / 年卡 ¥128，同一订阅组）——语义从"买断 30/365 天"变为订阅制 |
| D8 | 支付 | Apple IAP（StoreKit 2）+ 服务端验证；**微信/支付宝在 iOS 数字会员场景被 3.1.1 禁止，不适用** |

技术基线（调研结论）：**Xcode 27.2 / Swift 6.4 / 最低部署目标 iOS 26**（iOS 26+27 覆盖约 71% 且递增；目标人群换机较快）/ **Swift 6 严格并发默认开启**（Approachable Concurrency）。

---

## 1. 产品定位与 v1.0 范围

**定位**：给 6–24 月龄宝宝父母的每日辅食决策工具——"今天喂什么"一屏解决；AI 推荐为核，安全规则为底（蜂蜜/盐糖/呛噎/过敏原红线由代码强制，永不由 LLM 决定）。

### 1.1 信息架构：3 tab

```
┌─ Tab 1 今日 ──────────────┐  ┌─ Tab 2 发现 ────────┐  ┌─ Tab 3 我的 ─────────┐
│ 今日方案卡（早/中/晚/加餐）│  │ 按家里现有食材查菜谱  │  │ 宝宝档案（生日/月龄、 │
│ · 月龄自适应文案            │  │ · 免费预览结果       │  │   过敏原、忌口偏好）  │
│ · 每道菜"换一换"           │  │ · 生成完整方案=VIP   │  │ 会员状态/购买         │
│ · 重新生成今日              │  │ · 食谱卡→详情        │  │ 设置（账号删除*、隐私 │
│ · 额度指示（x/3 或 x/50）  │  │                     │  │   政策、退出登录）    │
│ · 食谱卡→详情页            │  │                     │  │ 联系反馈（轻量）      │
└──────────────────────────┘  └─────────────────────┘  └──────────────────────┘
```

- **食谱详情页**：食材+用量、做法步骤、过敏原/忌口标记、适龄说明、安全提示（红线类）
- **首启流程**：欢迎页（1 屏价值主张）→ 短信登录 → 建档（生日 + 过敏原快选，最多 2 步）→ 今日方案
- 会员购买页由场景触发（额度用尽 / 按食材查生成 / 我的-会员入口），不占 tab

### 1.2 做减法（v1.0 砍掉，后续版本再加）

- ❌ 推送提醒、桌面 Widget
- ❌ 用量明细/积分账单页（额度数字内嵌界面）
- ❌ 反馈中心（→ 设置里一个轻入口）
- ❌ Web 端运营性元素（公告横幅等）

### 1.3 核心闭环（v1.0 必须完整）

登录 → 建档 → 今日方案（换一换 / 重新生成）→ 按食材查（VIP 漏斗）→ 会员内购。**账号删除功能（Apple 5.1.1(v) 强制）进设置页。**

---

## 2. 用户故事（v1.0）

### Epic A：登录与建档
- **A1** 作为新用户，我输入手机号收到验证码、登录成功，以便使用服务（验收：发送限频（沿用后端现有 IP 限流）；验证码有时效；错误码有明确文案）。
- **A2** 作为已登录用户，我重启 App 免登录直达今日页（JWT 存 Keychain；过期/401 引导重登）。
- **A3** 作为新用户，我填写宝宝生日和过敏原完成建档，App 自动算月龄（验收：月龄决定推荐分龄；过敏原同时按食材名和过敏原组过滤）。
- **A4** 作为父母，我修改宝宝档案（生日/过敏原/忌口）后今日方案自动失效重生成（对齐后端已有缓存失效逻辑）。

### Epic B：今日方案
- **B1** 作为父母，我打开今日 tab 即看到今天各餐次的推荐方案（有缓存时秒开；无缓存显示骨架屏）。
- **B2** 作为父母，我对某道菜点"换一换"得到替换（验收：换一换消耗 1 次当日额度，与后端 4 个推荐端点计数口径一致；换出的菜同样过红线校验）。
- **B3** 作为父母，我点"重新生成"得到全新今日方案（消耗 1 次额度；确认弹层提示）。
- **B4** 作为父母，我看到今日剩余额度（x/3 免费或 x/50 VIP），用尽时有明确升级引导（402 处理）。
- **B5** 作为父母，我点开食谱卡看到做法、用量、过敏原与适龄信息。
- **B6** 作为父母，宝宝月龄超出 6–24 月范围时，我看到友好解释而非报错（后端已有短路逻辑，不耗额度）。

### Epic C：发现（按食材查）
- **C1** 作为父母，我勾选家里现有的食材，免费预览能做什么菜（验收：预览不耗额度、不需 VIP）。
- **C2** 作为免费用户，我生成完整按食材方案时被引导升级 VIP（403 处理，预览免费、生成 VIP——对齐后端）。
- **C3** 作为 VIP 用户，我生成按食材方案消耗当日额度。

### Epic D：会员与内购
- **D1** 作为用户，我在会员页看到当前档位、权益对比、到期时间与恢复购买入口。
- **D2** 作为免费用户，我购买月卡/年卡（自动续期订阅）后**立即**获得 VIP 权益（验收：后端验证成功返回后才 finish()；刷新后额度上限变化）。
- **D3** 作为换机/重装用户，我通过"恢复购买"找回订阅（currentEntitlements 逐条上报后端）。
- **D4** 作为订阅用户，我退款/订阅到期后权益即时降级（Server Notifications 驱动，最迟对账周期内校正）。
- **D5** 作为用户，我在系统设置管理续订（App 内提供管理订阅入口跳转）。

### Epic E：设置与合规
- **E1** 作为用户，我能在 App 内删除自己的账号（5.1.1(v) 强制；后端删除用户数据）。
- **E2** 作为用户，我能从 App 内查看隐私政策（含第三方 AI 披露：宝宝数据经 DeepSeek 处理，须明确同意）。
- **E3** 作为用户，我能退出登录/切换账号。

---

## 3. 客户端技术架构

| 维度 | 决策 | 要点 |
|------|------|------|
| 架构 | **MV + @Observable** | View → `@MainActor` ViewModel（@Observable 类）→ APIClient；原生 NavigationStack，不引路由库 |
| 并发 | Swift 6 严格并发 | 默认 MainActor 隔离；网络请求 `@concurrent`/非隔离；跨 actor 传模型显式标注 Sendable |
| 网络 | URLSession + async/await + Codable | 手写 APIClient：ApiError 对齐后端语义（401 重登 / 402 额度用尽 / 403 VIP 门禁）；JWT 存 **Keychain**（自写轻量封装） |
| 依赖 | **v1.0 零第三方依赖** | StoreKit/SwiftUI/Foundation 全一方；隐私清单零负担 |
| UI 基调 | Liquid Glass 时代规范 | 标准控件自动获得新外观；`.glassEffect` 等做点缀（min iOS 26 无需 gating）；SF Symbols、触感反馈、matchedGeometry 转场、骨架屏 |
| 环境配置 | dev/prod base URL | xcconfig 或 Info.plist build setting 切换，debug 连本地后端 |

**实现期技能把关**（每 task 由执行 agent 按需加载）：`ios-hig-design`、`apple-ui-designer`（UX/HIG 合规）、`swiftui-pro`（代码质量）、`liquid-glass-design`（新 UI 语言）、`ios-simulator`（模拟器验证/截图）+ MobileBuildMCP（构建/测试）。

## 4. 目录结构与工程

```
ios/
├── project.yml                  # XcodeGen 声明式工程（pbxproj 不进 git）
├── App/                         # 入口 BabyFoodRecApp、RootTabView、全局依赖注入（Environment）
├── Core/
│   ├── Networking/              # APIClient、Endpoint、ApiError、DTO 解码
│   ├── Auth/                    # AuthStore（Keychain JWT、登录态）
│   ├── Models/                  # DTO（Codable，镜像后端 schema）
│   └── DesignSystem/            # 颜色/字体/间距 tokens、通用组件（卡片、额度徽章、骨架屏）
├── Features/
│   ├── Onboarding/  ├── Auth/（短信登录）
│   ├── Today/       ├── Discover/（按食材查）
│   ├── RecipeDetail/ ├── Profile/（宝宝档案）
│   ├── Membership/（会员+StoreKit） └── Settings/（注销、隐私、反馈）
│   # 每个 Feature 内：Views/ + ViewModel + 私有子组件
├── Resources/                   # Assets、权限用途文案、隐私政策本地页
└── Tests/                       # Swift Testing 单测 + 少量 XCUITest（登录→方案→换一换）
```

- **XcodeGen**：`project.yml` 声明 target/依赖/Info.plist 配置，`xcodegen` 生成 .xcodeproj——pbxproj 不进 git，多 agent 协作无冲突
- 命名：代码标识符英文，用户可见文案中文（对齐全仓约定）

## 5. 内购设计（调研 3 落地）

**商品**：自动续期订阅，同一订阅组：`vip.monthly`（¥18/月，标准 CNY 价位）、`vip.yearly`（¥128/年，高档位）。涨价阈值需用户同意；Family Sharing 默认不开（开启后不可关）。

**客户端时序**：
```
登录后端 → GET apple/config（取 product_ids + appAccountToken(UUID)）
购买：Product.products(for:) → purchase(options: .appAccountToken(uuid))
     → VerificationResult 本地验签
     → POST /api/membership/iap/verify（JWS 交易原文）
     → 后端验证+持久化成功（200）→ 才调 Transaction.finish()
恢复：Transaction.currentEntitlements 逐条上报
兜底：Transaction.updates 监听未 finish 交易补报
```

**服务端（FastAPI 新增，全部汇入现有幂等入口 `handle_paid_callback`）**：
1. `GET /api/membership/iap/config` — 下发 product_id 列表 + appAccountToken
2. `POST /api/membership/iap/verify` — Apple 官方库 `app-store-server-library`（pip）`SignedDataVerifier` 验 JWS/x5c 证书链；存疑调 Server API v2 复核；appAccountToken 反查 user_id 杜绝伪造归属
3. `POST /api/membership/iap/webhook` — Notifications V2（SUBSCRIBED/DID_RENEW 开通续期；DID_FAIL_TO_RENEW/EXPIRED/REFUND 降级）
4. 定时对账 — Get All Subscription Statuses 校正；漏通知用 Notification History 拉回

**幂等**：`transactionId` 唯一索引作幂等键；`originalTransactionId` 归组续费链；并发到账 `SELECT FOR UPDATE` + 状态机（会员只允许"延长 expiry、取更晚者"）——落地 CLAUDE.md 记录的 real-provider 幂等 follow-up。

**沙盒**：ASC Sandbox Tester + 真机沙盒账户全流程零成本可测（订阅加速续订）；TestFlight 同走沙盒。中国区 IAP 支持支付宝/微信支付/银联绑定；佣金以 ASC 后台为准（调研口径：中国区 2026-03 起小型开发者约 12–25%）。

## 6. 后端适配清单

| # | 改动 | 说明 |
|---|------|------|
| 1 | Web 下线 | `frontend/` → `archive/frontend/`（git mv）；docker-compose 移除 `web`；清理 CORS 等 Web-only 配置 |
| 2 | 真实短信 | `VerificationService` Protocol 下新增阿里云实现（个人实名可开；签名建议用已备案 App 名）；dev 保留 Mock |
| 3 | IAP 服务端 | 见 §5；`PaymentGateway` Protocol 下与 Mock 并存，`IAP_ENV=mock\|sandbox\|production` 切换 |
| 4 | 环境开关集中化 + 手册 | 《环境切换手册》：`SMS_PROVIDER=mock\|aliyun`、`IAP_ENV`、`LLM_*`、演示万能码等；危险项清单（Mock 验证码明文返回、Mock 网关绝不能进 prod——启动时校验并拒绝） |
| 5 | 账号删除 | `DELETE /api/account`（5.1.1(v)）：删除用户及关联数据 |
| 6 | 审核演示 | 提审模式：短信对审核设备放行万能码（环境开关） |
| 7 | 不动 | DB 结构（users.tier/expires_at 够用）、JWT、推荐引擎、额度逻辑 |

## 7. 合规与发布路径（调研 4 落地）

**关键路径 checklist（合计约 6–10 周，现在启动则 2027 年初宽裕）**：

1. ☐ 定主体：个人（现有路径）或注册公司（商业化更顺，2–4 周）→ **待用户决定**
2. ☐ Apple 开发者账号 $99/年（个人 1–2 天 / 组织 DUNS 1–2 周）→ **待用户执行**
3. ☐ 域名 + 中国云服务器 + **App 备案**（免费，云厂商代办，1–4 周；**备案号 = 提审硬前置**）→ runbook 由 agent 出，用户执行
4. ☐ 备案后：短信服务开通 + 签名/模板/实名报备（约 2–3 周；或用当天可开的"短信认证服务"快速路径）
5. ☐ App 合规改造：隐私政策页（含**第三方 AI 披露 5.1.2(i)** + 单独同意）、注销入口、免责声明（"内容仅供参考，不构成医疗建议"）、隐私营养标签、privacy manifest、演示账号
6. ☐ 会员 IAP 自动续期订阅（§5）
7. ☐ TestFlight 自测 → 提审（首次 1–7 天 + 驳回缓冲）
8. ☐ 上架后 30 天内公安联网备案；2027-04 前用 iOS 27 SDK 重建

**审核要点**：内容定位"育儿/生活工具"非医疗；年龄问卷如实；审核期间后端在线；演示账号 + 万能码。

## 8. 测试策略

- **单测为主**（Swift Testing）：DTO 解码、APIClient（URLProtocol mock，含 401/402/403 分支）、各 ViewModel 状态机
- **UI 测试少量**（XCUITest）：登录 → 建档 → 今日方案 → 换一换 主链路
- **后端**：pytest 照旧；IAP 验证新增单测（JWS 验签、幂等、webhook 状态机）
- **上线前**：模拟器 E2E + 截图审查（MobileBuildMCP / ios-simulator skill）；沙盒全流程购买演练

## 9. 里程碑

| M | 内容 | 出口条件 |
|---|------|----------|
| M1 | 后端 Web 下线 + 环境开关化；iOS 工程 XcodeGen 脚手架 + 短信登录（连本地后端）跑通 | 模拟器可登录拿到 JWT |
| M2 | 建档 + 今日 tab（方案/换一换/重新生成/额度）+ 食谱详情 + 发现 tab | 核心闭环模拟器可用，单测绿 |
| M3 | 会员页 + StoreKit 沙盒购买 + 后端 IAP 验证/webhook | 沙盒全流程购买→VIP 即时生效 |
| M4 | 设置（注销/隐私/AI 同意）+ 丝滑打磨（HIG 审查、动效、骨架屏）+ E2E | TestFlight 构建可分发 |
| M5 | 生产部署 + 备案完成 + 提审材料 → 中国区上架 | App Store 可下载 |

M1–M4 与合规 checklist 1–4（账号/备案/短信，用户执行）并行推进。

## 10. 开放项（需用户输入）

1. **App 名称**（影响备案名称、短信签名、ASO；建议提供 2–3 个候选）
2. **开发者账号主体**：个人 or 注册公司
3. Bundle ID 前缀（如 `com.<名字>.babyfood`；需与账号主体匹配）
4. 云厂商偏好（阿里云/腾讯云——影响备案路径与短信服务选择）

---

## 附：关键来源

- Apple · Adopting Liquid Glass：https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass
- Swift.org · Swift 6.4 / 6.2 Released：https://www.swift.org/blog/swift-6.4-released/
- StatCounter · iOS 版本份额 2026-10：https://gs.statcounter.com/ios-version-market-share
- Apple · App Store Server API：https://developer.apple.com/documentation/appstoreserverapi
- Apple · Server Notifications V2：https://developer.apple.com/documentation/appstoreservernotifications/notificationType
- Apple 官方 Python 验证库：https://github.com/apple/app-store-server-library-python
- Apple · 自动续期订阅：https://developer.apple.com/app-store/subscriptions/
- Apple · 审核指南（中文，2026-06）：https://developer.apple.com/cn/app-store/review/guidelines/
- 阿里云 · ICP/App 备案：https://help.aliyun.com/zh/icp-filing/
- 阿里云 · 短信服务与短信认证选型：https://help.aliyun.com/zh/sms/product-overview/selection-guide-for-short-message-service-and-sms-verification-service
