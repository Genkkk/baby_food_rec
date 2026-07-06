# P5a: 前端地基(设计系统 + App 骨架 + Auth + API Client)设计文档

> **状态**:设计已确认,待写实现计划
> **日期**:2026-07-06
> **依赖**:P1-P4b 后端完整(14 个 HTTP 端点,195 测试,`main` 分支)。
> **关系**:P5 拆为 P5a(本文,地基)+ P5b(今日推荐+反馈)+ P5c(档案+按食材)。

---

## 1. 目标与范围

**P5a 目标**:搭好前端地基 —— 设计系统 + Next.js App 骨架 + 手机短信登录 + API client。P5b/P5c 在此之上建页面。

### 1.1 P5a 交付
1. **Next.js 项目**(`frontend/`) + TypeScript + Tailwind + shadcn/ui
2. **设计系统**:暖橙/蜜桃主色 + 柔绿辅助色 + 大圆角 + 宽松间距 + 中文友好字体
3. **登录流程**:手机号 → 短信验证码 → JWT 存 localStorage
4. **Auth Guard**:`(app)` 路由组保护,无 token → 重定向登录
5. **API Client**:typed fetch wrapper + JWT 注入
6. **App 骨架**:根 layout + 登录页 + 受保护 layout(底部导航占位)+ 今日推荐占位页

### 1.2 P5a 不做
- 今日推荐完整页面 → P5b
- 宝宝档案/按食材找 → P5c
- PWA/Service Worker → 以后
- 国际化 → MVP 中文

---

## 2. 关键设计决策

| 决策点 | 结论 | 理由 |
|---|---|---|
| **响应式多端** | 手机 + 桌面 双端一等公民:手机(`<md`)底部导航,桌面(`md+`)顶部导航栏,内容居中 max-width + 卡片页响应式网格 | Web 产品:妈妈手机用,桌面浏览也常见,两端都要好用 |
| **技术栈** | Next.js 15 App Router + TypeScript + Tailwind + shadcn/ui | 现代全栈 React;AI 辅助开发友好 |
| **设计调性** | 温暖/可信赖/简洁(非临床) | 辅食营养指导,不是医疗诊断 |
| **主色** | 暖橙 `#F97316`(warm orange)+ 柔绿 `#22C55E`(healthy green) | 食欲感 + 健康安全信号 |
| **JWT 存储** | localStorage + React Context | MVP 简单;httpOnly cookie 需要 middleware |
| **API 调用** | 直连后端(`NEXT_PUBLIC_API_URL`)+ CORS | MVP 不用 Next.js API 代理 |
| **UI 质量** | 实现阶段用 `frontend-design` 技能 | 用户要求:充分遵循 UI 设计技能 |

---

## 3. 文件结构

```
frontend/
  package.json
  next.config.ts
  tailwind.config.ts
  tsconfig.json
  app/
    layout.tsx              # 根 layout(html/body + 字体 + Providers)
    globals.css             # Tailwind + CSS 变量(设计系统)
    (auth)/
      login/
        page.tsx            # 登录页(手机+短信)
    (app)/
      layout.tsx            # 受保护 layout(Auth Guard + 底部导航)
      page.tsx              # 今日推荐占位(P5b 填充)
  components/
    ui/                     # shadcn/ui 组件(button, card, input, etc.)
  lib/
    api.ts                  # API client(typed fetch + JWT)
    auth.tsx                # AuthProvider + useAuth hook
    types.ts                # TypeScript 类型(API 响应)
```

---

## 4. 设计系统

### 4.1 色彩(CSS 变量 + Tailwind 主题)
```css
:root {
  --primary: #F97316;        /* 暖橙 — 主色(按钮/高亮) */
  --primary-foreground: #FFFFFF;
  --secondary: #22C55E;      /* 柔绿 — 安全/健康标签 */
  --background: #FFFBF5;     /* 暖白底 — 比纯白柔和 */
  --card: #FFFFFF;
  --muted: #F5F0EB;          /* 暖灰 — 次要背景 */
  --text: #1C1917;           /* 深棕黑 — 比纯黑柔和 */
  --border: #E7E0D8;         /* 暖边框 */
  --radius: 1rem;            /* 大圆角 */
}
```

### 4.2 字体
- 中文:Noto Sans SC / PingFang SC(系统回退)
- 英文/数字:Inter
- 加载:`next/font`(Google Fonts 或本地)

### 4.3 组件(shadcn/ui 定制)
- Button:圆角 `rounded-full` 或 `rounded-xl`;主色实心 + 次要描边
- Card:圆角 `rounded-2xl` + 柔和阴影
- Input:大圆角 + 暖色 focus ring
- 导航(响应式,详见 §4.4):手机底部导航 + 桌面顶部导航栏

### 4.4 响应式与多端适配(桌面 + 手机双端一等公民)

> 用户明确(2026-07-07):这是 Web 产品,电脑和手机都要好用。取代早期"手机优先、桌面可用即可"的取向。

**断点:** Tailwind 默认 `md`(768px)为手机/桌面分界。

**导航:**
- 手机(`<md`):底部导航,固定底部,3 tab(今日推荐 / 宝宝档案 / 按食材),图标 + 文字,大触控区(≥44px)。
- 桌面(`md+`):顶部 header(logo + 横向导航链接),内容区居中。

**内容宽度:**
- 桌面内容居中 `max-width` 容器:表单/详情类 `max-w-3xl`,列表/卡片类 `max-w-5xl`(避免宽屏拉满难读)。
- 手机:全宽单列。

**卡片 / 网格(适用 P5b 今日推荐等):**
- 手机:纵向单列堆叠。
- 桌面:响应式网格(如今日推荐 早/午/晚/加餐 → 桌面 2×2 或 4 列)。

**交互细节:**
- 桌面增加 hover 态、`cursor-pointer`;手机触控区 ≥44px。
- 登录页:手机 + 桌面都居中(桌面 `max-w-sm` 卡片不拉满)。

---

## 5. 登录流程

```
登录页 (/login):
  ① 输入手机号(11 位中国手机号格式)
  ② 点"获取验证码" → POST /auth/sms/send {phone} → 显示倒计时 60s
  ③ 输入 6 位验证码
  ④ 点"登录" → POST /auth/sms/login {phone, code}
    成功 → JWT 存 localStorage → 跳转 / (今日推荐)
    失败 → 提示"验证码错误"
```

**AuthProvider (React Context):**
```tsx
const AuthContext = createContext<{user, token, login, logout}>(...)
// login(token, user) → localStorage.setItem + setState
// logout() → localStorage.removeItem + setState + router.push('/login')
// 初始化:从 localStorage 读 token → 验证未过期 → setState
```

**Auth Guard ((app)/layout.tsx):**
```tsx
export default function AppLayout({children}) {
  const {token} = useAuth()
  if (!token) redirect('/login')
  return <>{children}<BottomNav/></>
}
```

---

## 6. API Client

```typescript
// lib/api.ts
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

export async function apiFetch<T>(path: string, opts?: RequestInit): Promise<T> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null
  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...opts?.headers,
    },
  })
  if (!res.ok) throw new ApiError(res.status, await res.text())
  return res.json()
}

// 用法
export const api = {
  sendCode: (phone: string) => apiFetch('/auth/sms/send', {method:'POST', body: JSON.stringify({phone})}),
  login: (phone: string, code: string) => apiFetch<{token:string, user:{id:number,phone:string}}>('/auth/sms/login', {method:'POST', body: JSON.stringify({phone, code})}),
  getBaby: () => apiFetch('/api/baby'),
  // ...其他端点
}
```

---

## 7. 测试

- **E2E (Playwright):** 登录流程(send code → login → 跳转 / → 看到"今日推荐"占位)。需要后端跑着(MockVerificationService)。
- **组件测试:** AuthProvider(login/logout state);API client(mock fetch)。
- **MVP 最小:** P5a 只测登录 E2E + auth state;页面内容测试留给 P5b/P5c。

---

## 8. P5a 完成标准

- `frontend/` Next.js 项目可跑(`npm run dev`)
- 登录流程端到端:输入手机号 → 收到验证码(mock) → 登录 → 跳转今日推荐占位
- 无 token 访问 `/` → 重定向 `/login`
- 设计系统应用到所有组件(暖橙主色 + 大圆角 + 中文字体)
- `npm run build` 成功
- 走 SDD(opus + frontend-design 技能)
