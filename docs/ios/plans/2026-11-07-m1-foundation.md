# M1 地基（后端去 Web 化 + iOS 脚手架 + 短信登录跑通）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Web 前端下线归档、后端敏感行为 dev/prod 开关化，新建 SwiftUI iOS 工程，模拟器里完成手机号+验证码登录拿到 JWT 并持久化（重启免登录）。

**Architecture:** 仓库变为 `backend/ + ios/ + archive/`。iOS 为单 App target + Features 文件夹（MV + @Observable，Swift 6 严格并发，零第三方依赖），APIClient 手写对接现有 FastAPI；JWT 存 Keychain。后端只在扩展点上动手（settings 开关、sms/send 响应、compose/CORS 清理）。

**Tech Stack:** FastAPI/pydantic-settings（现有）· Xcode 27.2 / Swift 6.4 语言模式 / 最低 iOS 26 · XcodeGen · Swift Testing · pytest · MobileBuildMCP + ios-simulator

**设计文档:** `docs/ios/2026-11-07-ios-app-design.md`（决策、IA、§5 内购、§7 合规）

## Global Constraints

- Xcode 27.2 工具链；`SWIFT_VERSION: 6.0`（Swift 6 语言模式 + 严格并发）；最低部署目标 **iOS 26.0**
- iOS **零第三方依赖**（URLSession/Security/StoreKit/SwiftUI 全一方）
- iOS 用户可见文案一律**中文**；代码标识符英文；后端沿用现有约定（pyproject 依赖、pytest、`conda activate py311`）
- 后端登录 API 形状（计划内所有 DTO 必须逐字对齐）：
  - `POST /auth/sms/send` body `{"phone": "..."}` → `{"sent": true, "code": "123456"}`（code 仅 mock 模式返回）
  - `POST /auth/sms/login` body `{"phone": "...", "code": "..."}` → `{"token": "...", "user": {"id": 1, "phone": "...", "nickname": null}}`（401 `{"detail": "Invalid code"}`）
  - `POST /auth/refresh`（Bearer）→ `{"token": "..."}`；`GET /health` → `{"status": "ok"}`
- 验证码：6 位数字、5 分钟有效；`sms_rate_max_per_window=1`/60s（IP 限流，超限 429）
- 每个 task 头部标注**必读 skills**，执行 agent 动手前先加载
- iOS 构建命令统一走 MobileBuildMCP（`mobilebuildmcp-cli` skill 指导）；模拟器交互走 `ios-simulator` skill
- Commit 归属行：`Co-Authored-By: Claude Code <noreply@anthropic.com>`

---

### Task 1: 后端 — Web 前端下线归档

**必读 skills:** 无特殊（仓库内 git 操作）

**Files:**
- Rename: `frontend/` → `archive/frontend/`（`git mv`）
- Modify: `docker-compose.yml`（删 `web` 服务）
- Modify: `backend/app/config.py:22-23`（cors_origins 默认值与注释）
- Modify: `CLAUDE.md`（仓库结构、命令、架构段落去 Web 化）

**Interfaces:**
- Produces: 仓库布局 `backend/ + ios/ + archive/frontend/`；`docker compose up` 只有 `db`+`backend`

- [ ] **Step 1: 归档前端并删 compose web 服务**

```bash
git mv frontend archive/frontend
```

`docker-compose.yml` 删除整个 `web:` 块（37-47 行）及 `backend` 的 `depends_on` 不变；文件末尾 `volumes:` 保留。

- [ ] **Step 2: CORS 默认收敛**

`backend/app/config.py` 中：

```python
    # CORS: Web 前端已归档（archive/frontend）。原生 App 无 CORS 概念；
    # 默认禁用（空列表）。仅当临时起本地调试页时通过 CORS_ORIGINS 打开。
    cors_origins: str = ""
```

（`main.py` 的 CORSMiddleware 保持不动——空列表即不生效，改动面最小。）

- [ ] **Step 3: CLAUDE.md 去 Web 化**

更新：What this is（monorepo 描述去掉 web，改为 backend + ios + archive）、Commands（删 Frontend 段、Full stack via Docker 改为 db+backend）、Architecture 删 Frontend structure 段并注明 iOS 客户端见 `docs/ios/`。

- [ ] **Step 4: 验证后端无回归**

```bash
cd backend && conda activate py311 && pytest -q
docker compose config -q
```
Expected: pytest 全绿（297+）；compose 配置合法且不含 web。

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "chore: archive web frontend, drop compose web service (iOS-first)

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 2: 后端 — 环境开关集中化 + 启动安全守卫 + 环境切换手册

**必读 skills:** superpowers:test-driven-development

**Files:**
- Modify: `backend/app/config.py`（新增 `app_env` / `sms_provider`）
- Create: `backend/app/runtime_safety.py`
- Modify: `backend/app/main.py`（import 时调用守卫）
- Modify: `backend/app/routers/auth.py`（`get_verification_service` 按开关返回；`send_code` 仅 mock 返回 code）
- Create: `docs/ops/environment-switching.md`
- Test: `backend/tests/test_runtime_safety.py`、`backend/tests/auth/`（追加）

**Interfaces:**
- Produces: `settings.app_env: str`（`dev`|`prod`）、`settings.sms_provider: str`（`mock`|`aliyun`）；`validate_runtime_safety() -> None`（违规 raise RuntimeError）；`/auth/sms/send` 响应在非 mock 模式**不含** `code` 字段

- [ ] **Step 1: 写失败测试**

`backend/tests/test_runtime_safety.py`：

```python
"""dev/prod 敏感开关的安全守卫测试。"""
import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.runtime_safety import validate_runtime_safety


def test_dev_with_mock_sms_is_allowed(monkeypatch):
    monkeypatch.setattr(settings, "app_env", "dev")
    monkeypatch.setattr(settings, "sms_provider", "mock")
    validate_runtime_safety()  # 不抛即通过


def test_prod_with_mock_sms_refuses_to_boot(monkeypatch):
    monkeypatch.setattr(settings, "app_env", "prod")
    monkeypatch.setattr(settings, "sms_provider", "mock")
    with pytest.raises(RuntimeError, match="sms_provider=mock"):
        validate_runtime_safety()


def test_prod_with_real_sms_is_allowed(monkeypatch):
    monkeypatch.setattr(settings, "app_env", "prod")
    monkeypatch.setattr(settings, "sms_provider", "aliyun")
    validate_runtime_safety()


def test_send_code_hides_code_when_not_mock(monkeypatch, client: TestClient):
    monkeypatch.setattr(settings, "app_env", "dev")
    monkeypatch.setattr(settings, "sms_provider", "aliyun")
    # aliyun 实现未落地: 注入一个假服务只测响应形状
    from app.sms import MockVerificationService
    monkeypatch.setattr(
        "app.routers.auth.get_verification_service", lambda: MockVerificationService()
    )
    resp = client.post("/auth/sms/send", json={"phone": "13800000000"})
    assert resp.status_code == 200
    assert resp.json() == {"sent": True}  # 无 code 字段
```

（`client` fixture 若 `tests/auth/` 已有则复用；没有就在本文件用 `TestClient(app)` 自建 fixture。）

- [ ] **Step 2: 跑测试确认失败**

```bash
cd backend && conda activate py311 && pytest tests/test_runtime_safety.py -q
```
Expected: FAIL（`app.runtime_safety` 不存在 / code 字段仍泄露）

- [ ] **Step 3: 实现**

`backend/app/config.py` Settings 追加（放在 `payment_provider` 旁）：

```python
    # 运行环境: "dev"(本地/内测) | "prod"(生产)。敏感开关的安全守卫依据。
    app_env: str = "dev"
    # 短信通道: "mock"(开发,验证码明文返回) | "aliyun"(生产,待接入)。
    sms_provider: str = "mock"
```

`backend/app/runtime_safety.py`：

```python
"""启动期安全守卫: 敏感的开发态配置绝不能进生产。fail-fast,启动即拒绝。"""
from app.config import settings


def validate_runtime_safety() -> None:
    if settings.app_env == "prod" and settings.sms_provider == "mock":
        raise RuntimeError(
            "prod 环境禁止 sms_provider=mock(验证码会在响应中明文泄露)。"
            "设置 SMS_PROVIDER=aliyun 或 APP_ENV=dev。"
        )
```

`backend/app/main.py` 在 `app = FastAPI(...)` 之后加：

```python
from app.runtime_safety import validate_runtime_safety

validate_runtime_safety()
```

`backend/app/routers/auth.py`：

```python
def get_verification_service() -> VerificationService:
    if settings.sms_provider == "mock":
        return _mock_verification
    raise NotImplementedError("aliyun SMS 未接入(见 docs/ops/environment-switching.md)")
```

`send_code` 返回值改为：

```python
    code = verification.send(req.phone)
    # mock 模式把验证码回传(本地调试);真实通道绝不能泄露 → runtime_safety 守卫
    payload: dict = {"sent": True}
    if settings.sms_provider == "mock":
        payload["code"] = code
    return payload
```

- [ ] **Step 4: 跑测试确认通过 + 全量回归**

```bash
pytest tests/test_runtime_safety.py -q && pytest -q
```
Expected: 新测试 PASS；全量绿（若既有测试依赖 send 返回 code——dev 默认 mock 不受影响）。

- [ ] **Step 5: 写《环境切换手册》`docs/ops/environment-switching.md`**

内容必须覆盖（表格 + 危险项清单）：`APP_ENV`、`SMS_PROVIDER`（mock=验证码明文返回，**prod 强制拒绝启动**）、`PAYMENT_PROVIDER`（mock/未来 wechat/alipay/iap）、`LLM_API_KEY/LLM_BASE_URL/LLM_MODEL`（缺失→推荐端点降级）、`DATABASE_URL`、`JWT_SECRET`（prod 必改，写校验建议）、`TZ/APP_TIMEZONE`（0 点重置语义，改了会漂移）；每项：位置（backend/.env 或部署环境变量）、取值、dev 默认、prod 要求。附"新增敏感开关的规则：一律进 Settings + 守卫 + 本手册三处"。

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat(backend): env switches (app_env/sms_provider) + boot safety guard + ops handbook

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 3: iOS — XcodeGen 工程脚手架 + 三 tab 骨架 + 构建通过

**必读 skills:** mobilebuildmcp-cli（构建/模拟器）、apple-skills:ios（工程组织基线）

**Files:**
- Create: `ios/project.yml`
- Create: `ios/App/BabyFoodRecApp.swift`、`ios/App/RootView.swift`、`ios/App/MainTabView.swift`
- Create: `ios/Core/DesignSystem/DesignTokens.swift`
- Create: `ios/Resources/Assets.xcassets`（AppIcon 空集 + AccentColor）
- Create: `ios/Tests/SmokeTests.swift`
- Modify: `.gitignore`（忽略 `*.xcodeproj`、`DerivedData/`）
- Modify: `CLAUDE.md`（加 iOS 命令段）

**Interfaces:**
- Produces: 可构建的 `BabyFoodRec` target（Bundle 显示名「辅食推荐」）+ `BabyFoodRecTests`；`RootView` 根据 `AuthStore.state` 切换登录/主界面（AuthStore 在 Task 5 提供，本 task 先用占位协议编译通过）；`APIClient` 读取 Info.plist `APIBaseURL`（Debug=`http://localhost:8000`，Release=占位 `https://api.example.com`）；DesignTokens 供全局使用

- [ ] **Step 1: project.yml**

```yaml
name: BabyFoodRec
options:
  bundleIdPrefix: com.babyfoodrec        # 占位主体，上架前随开发者账号定稿
  deploymentTarget:
    iOS: "26.0"
  createIntermediateGroups: true
settings:
  base:
    SWIFT_VERSION: "6.0"
    DEVELOPMENT_LANGUAGE: zh-Hans
    MARKETING_VERSION: "1.0.0"
    CURRENT_PROJECT_VERSION: "1"
    ENABLE_USER_SCRIPT_SANDBOXING: "NO"
targets:
  BabyFoodRec:
    type: application
    platform: iOS
    sources:
      - App
      - Core
      - Features
      - Resources
    settings:
      base:
        API_BASE_URL: "http://localhost:8000"
      configs:
        Release:
          API_BASE_URL: "https://api.example.com"   # 部署后替换(设计文档开放项)
    info:
      path: Resources/Info.plist
      properties:
        CFBundleDisplayName: 辅食推荐
        CFBundleShortVersionString: "$(MARKETING_VERSION)"
        UILaunchScreen: {}
        UISupportedInterfaceOrientations: [UIInterfaceOrientationPortrait]
        ITSAppUsesNonExemptEncryption: false
        NSAppTransportSecurity:
          NSAllowsLocalNetworking: true   # Debug 连本机 http 后端
        APIBaseURL: "$(API_BASE_URL)"
  BabyFoodRecTests:
    type: bundle.unit-test
    platform: iOS
    sources: [Tests]
    dependencies:
      - target: BabyFoodRec
schemes:
  BabyFoodRec:
    build:
      targets: { BabyFoodRec: all, BabyFoodRecTests: [test] }
    test:
      targets: [BabyFoodRecTests]
```

- [ ] **Step 2: App 入口与骨架（AuthStore 占位先行编译）**

`ios/App/BabyFoodRecApp.swift`：

```swift
import SwiftUI

@main
struct BabyFoodRecApp: App {
    @State private var authStore = AuthStore.placeholder

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(authStore)
        }
    }
}
```

`ios/App/RootView.swift`：

```swift
import SwiftUI

struct RootView: View {
    @Environment(AuthStore.self) private var auth

    var body: some View {
        switch auth.state {
        case .loggedOut:
            LoginView()
        case .loggedIn:
            MainTabView()
        }
    }
}
```

`ios/App/MainTabView.swift`（M1 占位，M2 填实）：

```swift
import SwiftUI

struct MainTabView: View {
    var body: some View {
        TabView {
            Text("今日").tabItem { Label("今日", systemImage: "sun.max.fill") }
            Text("发现").tabItem { Label("发现", systemImage: "sparkle.magnifyingglass") }
            Text("我的").tabItem { Label("我的", systemImage: "person.fill") }
        }
    }
}
```

`ios/Core/DesignSystem/DesignTokens.swift`：

```swift
import SwiftUI

/// 设计 tokens: 全局唯一颜色/间距/字号来源,组件不得裸写魔法值。
enum DS {
    enum Spacing {
        static let xs: CGFloat = 4
        static let s: CGFloat = 8
        static let m: CGFloat = 16
        static let l: CGFloat = 24
        static let xl: CGFloat = 32
    }
    enum Radius {
        static let card: CGFloat = 16
        static let button: CGFloat = 12
    }
}
```

Task 3 期间在 `ios/Features/Auth/` 放**最小占位** `AuthStore`+`LoginView`（`AuthStore.placeholder`、`state == .loggedOut`、`LoginView` 显示 "登录（搭建中）"），Task 5/7 替换为真实现——保证本 task 独立可构建。

`ios/Tests/SmokeTests.swift`：

```swift
import Testing
@testable import BabyFoodRec

@Test func smoke() {
    #expect(DS.Spacing.m == 16)
}
```

- [ ] **Step 3: .gitignore 追加 + 生成工程 + 构建**

`.gitignore` 追加：

```
# iOS
ios/*.xcodeproj
ios/DerivedData/
**/*.xcuserstate
```

```bash
brew install xcodegen   # 若未装
cd ios && xcodegen generate
```

构建验证（按 mobilebuildmcp-cli skill：先 `session_set_defaults` 设 project/scheme/模拟器，再 `build_sim`；或命令行）：

```bash
xcodebuild -project ios/BabyFoodRec.xcodeproj -scheme BabyFoodRec -destination 'platform=iOS Simulator,name=iPhone 17' build
```
Expected: **BUILD SUCCEEDED**。测试：

```bash
xcodebuild -project ios/BabyFoodRec.xcodeproj -scheme BabyFoodRec -destination 'platform=iOS Simulator,name=iPhone 17' test
```
Expected: smoke 测试 PASS。

- [ ] **Step 4: CLAUDE.md 增加 iOS 段**

Commands 下新增：`cd ios && xcodegen generate`（改 project.yml 后必须重跑）、xcodebuild 构建命令、MobileBuildMCP 默认值说明；Conventions 下新增"iOS 零第三方依赖、文案中文、pbxproj 不进 git"。

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat(ios): XcodeGen scaffold, 3-tab skeleton, design tokens (Swift 6 / iOS 26)

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 4: iOS — Core/Networking（APIClient + ApiError）TDD

**必读 skills:** apple-skills:generators（networking 模式）、superpowers:test-driven-development

**Files:**
- Create: `ios/Core/Networking/ApiError.swift`
- Create: `ios/Core/Networking/APIClient.swift`
- Create: `ios/Core/Networking/URLProtocolStub.swift`
- Test: `ios/Tests/APIClientTests.swift`

**Interfaces:**
- Produces（后续所有 Feature 依赖，签名逐字遵守）:

```swift
enum ApiError: Error, Equodable, Sendable {
    case invalidURL
    case network(String)
    case decoding
    case unauthorized            // 401
    case paymentRequired         // 402(额度用尽,后续推荐用)
    case forbidden               // 403(VIP 门禁)
    case server(status: Int, message: String)  // 其余 4xx/5xx(FastAPI {"detail": "..."})
}

struct APIClient: Sendable {
    init(baseURL: URL,
         session: URLSession = .shared,
         tokenProvider: (@Sendable () -> String?)? = nil)
    func get<Response: Decodable & Sendable>(_ path: String) async throws -> Response
    func post<Body: Encodable & Sendable, Response: Decodable & Sendable>(
        _ path: String, body: Body) async throws -> Response
}
```

- [ ] **Step 1: 写失败测试 `ios/Tests/APIClientTests.swift`**

```swift
import Testing
import Foundation
@testable import BabyFoodRec

@Suite struct APIClientTests {
    @Test func maps401ToUnauthorized() async throws {
        try await assertStatus(401, mapsTo: .unauthorized)
    }
    @Test func maps402ToPaymentRequired() async throws {
        try await assertStatus(402, mapsTo: .paymentRequired)
    }
    @Test func maps403ToForbidden() async throws {
        try await assertStatus(403, mapsTo: .forbidden)
    }
    @Test func maps500DetailToServer() async throws {
        try await assertStatus(500, mapsTo: .server(status: 500, message: "boom"))
    }
    @Test func decodesSuccessBody() async throws {
        let client = Self.client(status: 200, body: #"{"token":"t","user":{"id":1,"phone":"13800000000","nickname":null}}"#)
        let resp: LoginResponse = try await client.post("/auth/sms/login",
            body: LoginRequest(phone: "13800000000", code: "123456"))
        #expect(resp.token == "t" && resp.user.id == 1)
    }
    @Test func attachesBearerToken() async throws {
        let client = Self.client(status: 200, body: #"{"status":"ok"}"#, capture: { req in
            Self.lastAuthHeader = req.value(forHTTPHeaderField: "Authorization")
        })
        let _: HealthResponse = try await client.get("/health")
        #expect(Self.lastAuthHeader == "Bearer abc")
    }

    // MARK: helpers
    private static var lastAuthHeader: String?
    private static func client(
        status: Int, body: String,
        capture: ((URLRequest) -> Void)? = nil
    ) -> APIClient {
        URLProtocolStub.handler = { req in
            capture?(req)
            let resp = HTTPURLResponse(
                url: req.url!, statusCode: status,
                httpVersion: nil, headerFields: ["Content-Type": "application/json"])!
            return (resp, Data(body.utf8))
        }
        let cfg = URLSessionConfiguration.ephemeral
        cfg.protocolClasses = [URLProtocolStub.self]
        return APIClient(baseURL: URL(string: "http://localhost:8000")!,
                         session: URLSession(configuration: cfg),
                         tokenProvider: { "abc" })
    }
    private func assertStatus(_ status: Int, mapsTo expected: ApiError) async throws {
        let detail = expected == .server(status: 500, message: "boom") ? "boom" : "x"
        let client = Self.client(status: status, body: #"{"detail":"\#(detail)"}"#)
        do {
            let _: HealthResponse = try await client.get("/health")
            Issue.record("expected \(expected)")
        } catch let e as ApiError {
            #expect(e == expected)
        }
    }
}
```

（`LoginResponse/LoginRequest/HealthResponse` DTO 在本 task 一并建于 `ios/Core/Models/AuthModels.swift`：

```swift
import Foundation

struct HealthResponse: Decodable, Sendable, Equatable { let status: String }
struct SendCodeResponse: Decodable, Sendable, Equatable { let sent: Bool; let code: String? }
struct LoginRequest: Encodable, Sendable { let phone: String; let code: String }
struct LoginResponse: Decodable, Sendable, Equatable {
    struct UserDTO: Decodable, Sendable, Equatable {
        let id: Int; let phone: String; let nickname: String?
    }
    let token: String; let user: UserDTO
}
```
）

- [ ] **Step 2: 跑测试确认失败**

```bash
xcodebuild -project ios/BabyFoodRec.xcodeproj -scheme BabyFoodRec \
  -destination 'platform=iOS Simulator,name=iPhone 17' test 2>&1 | tail -5
```
Expected: 编译 FAIL（APIClient 等不存在）

- [ ] **Step 3: 实现**

`ios/Core/Networking/ApiError.swift`：接口块中的 enum 原样实现。

`ios/Core/Networking/URLProtocolStub.swift`：

```swift
import Foundation

/// 测试用 URLProtocol: 静态 handler 拦截全部请求。(nonisolated(unsafe) 仅限测试 target)
final class URLProtocolStub: URLProtocol {
    nonisolated(unsafe) static var handler: ((URLRequest) throws -> (HTTPURLResponse, Data))?

    override class func canInit(with request: URLRequest) -> Bool { true }
    override class func canonicalRequest(for request: URLRequest) -> URLRequest { request }
    override func startLoading() {
        guard let handler = Self.handler else { return }
        do {
            let (resp, data) = try handler(request)
            client?.urlProtocol(self, didReceive: resp, cacheStoragePolicy: .notAllowed)
            client?.urlProtocol(self, didLoad: data)
            client?.urlProtocolDidFinishLoading(self)
        } catch {
            client?.urlProtocol(self, didFailWithError: error)
        }
    }
    override func stopLoading() {}
}
```

`ios/Core/Networking/APIClient.swift`：

```swift
import Foundation

struct APIClient: Sendable {
    let baseURL: URL
    private let session: URLSession
    private let tokenProvider: (@Sendable () -> String?)?

    init(baseURL: URL,
         session: URLSession = .shared,
         tokenProvider: (@Sendable () -> String?)? = nil) {
        self.baseURL = baseURL
        self.session = session
        self.tokenProvider = tokenProvider
    }

    func get<Response: Decodable & Sendable>(_ path: String) async throws -> Response {
        try await request(path, method: "GET", body: Data?.none)
    }

    func post<Body: Encodable & Sendable, Response: Decodable & Sendable>(
        _ path: String, body: Body
    ) async throws -> Response {
        try await request(path, method: "POST", body: body)
    }

    private func request<Body: Encodable & Sendable, Response: Decodable & Sendable>(
        _ path: String, method: String, body: Body?
    ) async throws -> Response where Body == Optional<Body.Wrapped> {}   // 见下方简化实现
}
```

> 实现注意（执行 agent 按此落）：为避开 Optional 泛型纠结，`request` 用两个具体重载——`request(_:method:)`（无 body）与 `request(_:method:body:)`（有 body），公共逻辑抽 `execute(urlRequest:) async throws -> Data` 再 decode。错误映射：`URLError → .network(description)`；`DecodingError → .decoding`；`HTTPURLResponse.statusCode` 401/402/403 → 对应 case，其余非 2xx 解析 body `{"detail": String}` → `.server(status:message:)`（detail 解析失败用 HTTPURLResponse.localizedString(forStatusCode:)）。请求头：`Content-Type: application/json`；`tokenProvider() != nil` 时加 `Authorization: Bearer <token>`。

- [ ] **Step 4: 跑测试确认通过**

同 Step 2 命令。Expected: `APIClientTests` 全 PASS。

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat(ios): APIClient with typed error mapping (401/402/403/detail) + URLProtocolStub tests

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 5: iOS — Core/Auth（KeychainStore + AuthStore）TDD

**必读 skills:** apple-skills:generators（auth/keychain）、superpowers:test-driven-development

**Files:**
- Create: `ios/Core/Auth/KeychainStore.swift`
- Create: `ios/Core/Auth/AuthStore.swift`
- Create: `ios/App/AppEnvironment.swift`（组装依赖，替换 BabyFoodRecApp 里的 placeholder）
- Test: `ios/Tests/KeychainStoreTests.swift`、`ios/Tests/AuthStoreTests.swift`

**Interfaces:**
- Consumes: Task 4 的 `APIClient`/DTO
- Produces:

```swift
struct KeychainStore: Sendable {
    init(service: String)
    func save(_ value: String, for key: String) throws   // 覆盖式
    func read(_ key: String) -> String?
    func delete(_ key: String)
}

@MainActor @Observable
final class AuthStore {
    enum State: Equatable { case loggedOut; case loggedIn(user: LoginResponse.UserDTO) }
    struct Dependencies { let api: APIClient; let keychain: KeychainStore }

    private(set) var state: State
    init(dependencies: Dependencies)
    func sendCode(phone: String) async throws -> SendCodeResponse
    func login(phone: String, code: String) async throws  // 成功→state=.loggedIn+token 入 Keychain
    func logout()                                          // state=.loggedOut+删 token
    func isLoggedIn: Bool  // computed
}
enum KeychainKeys { static let token = "auth.token" }   // service 统一 "com.babyfoodrec.ios"
```

- [ ] **Step 1: 写失败测试**

`ios/Tests/KeychainStoreTests.swift`：

```swift
import Testing
@testable import BabyFoodRec

@Suite struct KeychainStoreTests {
    @Test func roundtripSaveReadDelete() throws {
        let store = KeychainStore(service: "test.\(UUID().uuidString)")
        defer { store.delete("k") }
        #expect(store.read("k") == nil)
        try store.save("v1", for: "k")
        #expect(store.read("k") == "v1")
        try store.save("v2", for: "k")          // 覆盖
        #expect(store.read("k") == "v2")
        store.delete("k")
        #expect(store.read("k") == nil)
    }
}
```

`ios/Tests/AuthStoreTests.swift`（APIClient 注入 stub URLSession，走 Task 4 的 URLProtocolStub）：

```swift
import Testing
import Foundation
@testable import BabyFoodRec

@MainActor
@Suite struct AuthStoreTests {
    @Test func loginSuccessPersistsTokenAndState() async throws {
        let store = Self.makeStore(response: #"{"token":"tok","user":{"id":7,"phone":"13800000000","nickname":null}}"#)
        try await store.login(phone: "13800000000", code: "123456")
        #expect(store.state == .loggedIn(user: .init(id: 7, phone: "13800000000", nickname: nil)))
        #expect(store.dependencies.keychain.read(KeychainKeys.token) == "tok")
    }
    @Test func loginInvalidCodeThrowsUnauthorized() async throws {
        let store = Self.makeStore(status: 401, response: #"{"detail":"Invalid code"}"#)
        await #expect(throws: ApiError.unauthorized) {
            try await store.login(phone: "13800000000", code: "000000")
        }
        #expect(store.state == .loggedOut)
    }
    @Test func logoutClearsToken() async throws {
        let store = Self.makeStore(response: #"{"sent":true,"code":"123456"}"#)
        store.dependencies.keychain.save("tok", for: KeychainKeys.token) 巢
        store.forceSetStateForTesting(.loggedIn(user: .init(id: 1, phone: "p", nickname: nil)))
        store.logout()
        #expect(store.state == .loggedOut)
        #expect(store.dependencies.keychain.read(KeychainKeys.token) == nil)
    }
    @Test func initRestoresSessionFromKeychain() async throws {
        // 有 token 时 init 即 .loggedIn(带占位 user,M2 加 /auth/me 或 refresh 校验)
        let store = Self.makeStore(response: #"{"sent":true}"#)
        try store.dependencies.keychain.save("tok", for: KeychainKeys.token)
        let restored = AuthStore(dependencies: store.dependencies)
        #expect(restored.isLoggedIn)
    }

    private static func makeStore(status: Int = 200, response: String) -> AuthStore {
        URLProtocolStub.handler = { _ in
            (HTTPURLResponse(url: URL(string: "http://localhost:8000/auth/sms/login")!,
                             statusCode: status, httpVersion: nil,
                             headerFields: ["Content-Type": "application/json"])!,
             Data(response.utf8))
        }
        let cfg = URLSessionConfiguration.ephemeral
        cfg.protocolClasses = [URLProtocolStub.self]
        let keychain = KeychainStore(service: "test.\(UUID().uuidString)")
        let api = APIClient(baseURL: URL(string: "http://localhost:8000")!,
                            session: URLSession(configuration: cfg))
        return AuthStore(dependencies: .init(api: api, keychain: keychain))
    }
}
```

> 执行 agent 注意：测试里 `dependencies` 与 `forceSetStateForTesting` 若与实现可见性冲突，把 `Dependencies` 设为 `let dependencies`（internal 只读）并保留 `forceSetStateForTesting`（internal，标注 `/// 测试专用`）。上面 `logoutClearsToken` 中孤字"巢"为笔误，忽略。

- [ ] **Step 2: 跑测试确认失败**

```bash
xcodebuild -project ios/BabyFoodRec.xcodeproj -scheme BabyFoodRec \
  -destination 'platform=iOS Simulator,name=iPhone 17' test 2>&1 | tail -5
```
Expected: 编译 FAIL（KeychainStore/AuthStore 不存在）

- [ ] **Step 3: 实现**

`KeychainStore.swift`：Security.framework `SecItemAdd/SecItemCopyMatching/SecItemUpdate/SecItemDelete`，`kSecClassGenericPassword`，`service + account(key)` 双键；read 无项返回 nil（`errSecItemNotFound`）；save 先 read 有则 Update 无则 Add；value 转 UTF8 Data。错误抛 `KeychainError(status:)`（自定义 enum，String 描述含 `SecCopyErrorMessageString`）。

`AuthStore.swift`：

```swift
import Foundation
import Observation

@MainActor
@Observable
final class AuthStore {
    enum State: Equatable {
        case loggedOut
        case loggedIn(user: LoginResponse.UserDTO)
    }
    struct Dependencies { let api: APIClient; let keychain: KeychainStore }

    private(set) var state: State = .loggedOut
    let dependencies: Dependencies

    init(dependencies: Dependencies) {
        self.dependencies = dependencies
        if dependencies.keychain.read(KeychainKeys.token) != nil {
            state = .loggedIn(user: .init(id: -1, phone: "", nickname: nil)) // 占位 user,M2 校验
        }
    }

    var isLoggedIn: Bool { if case .loggedIn = state { true } else { false } }

    func sendCode(phone: String) async throws -> SendCodeResponse {
        try await dependencies.api.post("/auth/sms/send", body: ["phone": phone])
    }

    func login(phone: String, code: String) async throws {
        let resp: LoginResponse = try await dependencies.api.post(
            "/auth/sms/login", body: LoginRequest(phone: phone, code: code))
        try dependencies.keychain.save(resp.token, for: KeychainKeys.token)
        state = .loggedIn(user: resp.user)
    }

    func logout() {
        dependencies.keychain.delete(KeychainKeys.token)
        state = .loggedOut
    }

    func forceSetStateForTesting(_ newState: State) { state = newState }  /// 测试专用
}
```

> `sendCode` 的 body 字典类型：`["phone": phone]` 是 `[String: String]`，Encodable 合规——可直接用；或定义 `SendCodeRequest: Encodable { let phone: String }`（推荐，与 LoginRequest 对称——执行 agent 二选一后**同步更新本计划测试里的用法**）。

`ios/App/AppEnvironment.swift`：

```swift
import Foundation

/// 全局依赖组装点(唯一的 Keychain/APIClient 实例来源)。
@MainActor
enum AppEnvironment {
    static func makeAuthStore() -> AuthStore {
        let keychain = KeychainStore(service: "com.babyfoodrec.ios")
        let base = Bundle.main.object(forInfoDictionaryKey: "APIBaseURL") as? String
            ?? "http://localhost:8000"
        let api = APIClient(baseURL: URL(string: base)!) {
            keychain.read(KeychainKeys.token)
        }
        return AuthStore(dependencies: .init(api: api, keychain: keychain))
    }
}
```

`BabyFoodRecApp.swift` 替换占位：

```swift
@main
struct BabyFoodRecApp: App {
    @State private var authStore = AppEnvironment.makeAuthStore()

    var body: some Scene {
        WindowGroup { RootView().environment(authStore) }
    }
}
```

删除 Task 3 的占位 AuthStore/LoginView 文件（`LoginView` 本 task 先给极简占位 `struct LoginView: View { var body: some View { Text("登录") } }` 放 `Features/Auth/LoginView.swift`，Task 6 替换）。

- [ ] **Step 4: 跑测试确认通过 + 全量测试**

同 Step 2 命令。Expected: 新增 Suites 全 PASS，既有不回归。

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat(ios): KeychainStore + AuthStore (JWT persistence, session restore) + DI assembly

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 6: iOS — 登录 UI（LoginViewModel + LoginView，HIG 合规）

**必读 skills:** ios-hig-design、apple-ui-designer、liquid-glass-design、swiftui-pro（全部必读——本 task 是丝滑度标杆样板）

**Files:**
- Create: `ios/Features/Auth/LoginViewModel.swift`
- Modify: `ios/Features/Auth/LoginView.swift`（替换极简占位）
- Test: `ios/Tests/LoginViewModelTests.swift`

**Interfaces:**
- Consumes: Task 5 `AuthStore`
- Produces:

```swift
@MainActor @Observable
final class LoginViewModel {
    var phone: String; var code: String
    var phase: Phase            // enum Phase { idle, codeSent, verifying, error(String) ... } 见下
    var countdown: Int          // 0=可重发, >0=秒数
    var canSendCode: Bool       // phone 合法 && countdown==0 && !busy
    var canSubmit: Bool         // phone 合法 && code 6位 && !busy
    func sendCode() async; func submit() async
}
```

- [ ] **Step 1: 写失败测试 `ios/Tests/LoginViewModelTests.swift`**

```swift
import Testing
import Foundation
@testable import BabyFoodRec

@MainActor
@Suite struct LoginViewModelTests {
    @Test func rejectsInvalidPhone() async {
        let vm = Self.vm()
        vm.phone = "12345"
        #expect(!vm.canSendCode)
    }
    @Test func acceptsValidPhone() async {
        let vm = Self.vm()
        vm.phone = "13812345678"
        #expect(vm.canSendCode)
    }
    @Test func submitRequiresSixDigitCode() {
        let vm = Self.vm()
        vm.phone = "13812345678"; vm.code = "123"
        #expect(!vm.canSubmit)
        vm.code = "123456"
        #expect(vm.canSubmit)
    }
    @Test func sendCodeStartsCountdown() async throws {
        let vm = Self.vm()
        vm.phone = "13812345678"
        await vm.sendCode()
        #expect(vm.phase.isCodeSent)
        #expect(vm.countdown == 60)
    }
    @Test func loginFailureShowsFriendlyError() async throws {
        let vm = Self.vm(apiStatus: 401, apiBody: #"{"detail":"Invalid code"}"#)
        vm.phone = "13812345678"; vm.code = "000000"
        await vm.submit()
        #expect(vm.phase.errorText == "验证码不正确，请重试")
    }
    @Test func rateLimitedShowsFriendlyError() async throws {
        let vm = Self.vm(apiStatus: 429, apiBody: #"{"detail":"Too many requests"}"#)
        vm.phone = "13812345678"
        await vm.sendCode()
        #expect(vm.phase.errorText == "发送太频繁，请稍后再试")
    }

    private static func vm(apiStatus: Int = 200, apiBody: String = #"{"sent":true,"code":"123456"}"#) -> LoginViewModel {
        URLProtocolStub.handler = { _ in
            (HTTPURLResponse(url: URL(string: "http://localhost:8000/x")!,
                             statusCode: apiStatus, httpVersion: nil,
                             headerFields: ["Content-Type": "application/json"])!,
             Data(apiBody.utf8))
        }
        let cfg = URLSessionConfiguration.ephemeral
        cfg.protocolClasses = [URLProtocolStub.self]
        let keychain = KeychainStore(service: "test.\(UUID().uuidString)")
        let api = APIClient(baseURL: URL(string: "http://localhost:8000")!,
                            session: URLSession(configuration: cfg))
        return LoginViewModel(auth: AuthStore(dependencies: .init(api: api, keychain: keychain)))
    }
}
```

> 注：`sendCodeStartsCountdown` 断言 60 后立即 cancel 计时任务（VM 提供 `stopCountdownForTesting()`，或 countdown 初始值即 60 在 0 秒内断言稳定）。

- [ ] **Step 2: 跑测试确认失败**（同前命令，编译 FAIL：LoginViewModel 不存在）

- [ ] **Step 3: 实现 LoginViewModel**

要点（完整实现由执行 agent 按 skills 落地）：手机号正则 `^1[3-9]\d{9}$`；`Phase`：`idle / codeSent / submitting / failed(String)`，`errorText` 把 `ApiError` 映射为中文文案（401 验证码不正确 / 429 发送太频繁 / `.network` 网络连接失败，请检查网络 / 其他 稍后再试）；`sendCode()` 成功 → `phase=.codeSent`、`countdown=60`、`Task` 循环 `Task.sleep(for: .seconds(1))` 递减（继承 MainActor）；`submit()` 成功由 AuthStore 切 RootView（VM 不持有导航）。

- [ ] **Step 4: 实现 LoginView（丝滑度样板，四技能把关）**

设计要求（执行 agent 按 ios-hig-design/apple-ui-designer 细化并实现）：
- 布局：品牌标题区（App 名 + 一句价值主张「每天 3 餐辅食，帮你安排好」）→ 手机号输入 → 「获取验证码」按钮 → 验证码输入（出现时 `transition` + `withAnimation(.snappy)` 滑入）→「登录」主按钮；全部纵向居中、`DS.Spacing` tokens、键盘 `.keyboardType(.phonePad)`/`.numberPad`、`@FocusState` 自动聚焦下一输入
- 状态反馈：countdown>0 时按钮显示「重发(58s)」并 disabled；submitting 时主按钮 ProgressView + disabled；错误用内联红字（非弹窗），出现/消失带动画；成功无感知切换（RootView 状态驱动）
- 触感：成功 `sensoryFeedback(.success, trigger:)`、错误 `.error`
- Liquid Glass：主按钮 `.buttonStyle(.borderedProminent)`（自动获得新材质），卡片背景 `.background(.regularMaterial, in: RoundedRectangle(...))`，不自绘渐变

- [ ] **Step 5: 模拟器实机自查（强制）**

构建并运行（MobileBuildMCP `build_run_sim`；交互用 ios-simulator skill）：截 3 图——初始态 / 验证码已发送态 / 错误态，检查：输入聚焦动画、键盘类型、按钮禁用态、深色模式各一图。不达标回 Step 4 修。

- [ ] **Step 6: 跑全量测试 + Commit**

```bash
git add -A && git commit -m "feat(ios): SMS login UI with countdown/haptics/Liquid Glass polish + VM tests

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 7: M1 端到端验证（本地后端 + 模拟器全流程）

**必读 skills:** mobilebuildmcp-cli、ios-simulator

**Files:** 无新文件（发现问题则修复并 commit）

- [ ] **Step 1: 起本地后端（mock 短信）**

```bash
docker compose up -d db
cd backend && conda activate py311
alembic upgrade head && python -m app.seed
APP_ENV=dev SMS_PROVIDER=mock uvicorn app.main:app --reload --port 8000
```
验证：`curl -s localhost:8000/health` → `{"status":"ok"}`

- [ ] **Step 2: 模拟器全流程**

1. `build_run_sim` 启动 App
2. ios-simulator 输入手机号 `13800000001` → 点「获取验证码」
3. 取验证码：`curl -s -X POST localhost:8000/auth/sms/send -H 'Content-Type: application/json' -d '{"phone":"13800000001"}'`（返回 code）
4. 输入 code → 登录 → 应进入三 tab 主界面
5. **重启 App**（stop_app_sim → launch_app_sim）→ 应直接进主界面（Keychain 会话恢复）
6. 限流验证：60s 内二次「获取验证码」→ 显示「发送太频繁」

- [ ] **Step 3: 记录证据**

截图（登录页/主界面/重启后主界面）存 `docs/ios/screenshots/m1/`（目录进 git），结果写进 task 汇报。发现任何 bug：修复 → 重跑本 task → commit。

- [ ] **Step 4: 收尾 commit（如有修复）**

```bash
git add -A && git commit -m "fix(ios): M1 E2E fixes

Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

（无修复则跳过；M1 完成后更新 `docs/ios/2026-11-07-ios-app-design.md` §9 勾选 M1。）

---

## Self-Review 记录

- 覆盖检查：设计 §6 后端项 1（Web 下线）/2 部分（开关化+守卫，aliyun 实现按设计属部署阶段）/4（手册）→ Task 1/2；§3 架构基线 → Task 3-6；§2 Epic A（A1/A2）→ Task 4-7；M1 出口条件（模拟器登录拿 JWT）→ Task 7 ✅
- 类型一致性：`LoginResponse.UserDTO` 在 Task 4 定义、Task 5 引用一致；`AuthStore.Dependencies` 命名统一 ✅
- 已知留白（有意）：aliyun SMS 实现、IAP（M3）、/auth/me（M2）——见设计文档里程碑
