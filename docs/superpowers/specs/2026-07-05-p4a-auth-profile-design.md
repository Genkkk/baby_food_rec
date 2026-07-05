# P4a: 鉴权 + 宝宝档案 API 设计文档

> **状态**:设计已确认,待写实现计划
> **日期**:2026-07-05
> **依赖**:P1(模型/DB/FastAPI app + `/health`)、P2-P3(规则/推荐)已合并 `main`。
> **关系**:P4 拆为 P4a(本文,鉴权 + 宝宝档案)+ P4b(反馈 + 推荐端点,后续)。

---

## 1. 目标与范围

**P4a 目标**:让产品"用得起来"的地基 —— 手机号短信验证码登录(mock-first)+ JWT 鉴权 + 宝宝档案 CRUD(月龄/过敏/偏好)。P4b 在此之上接推荐/反馈端点。

### 1.1 P4a 不做(YAGNI / P4b)

- 反馈 API(POST /api/feedback)→ **P4b**(触发已尝试状态机 + 偏好更新)
- 推荐端点(GET/POST /api/recommend/*)→ **P4b**(接 P3 函数)
- 已尝试食材的手动写入(P4a 只提供 GET 读)→ **P4b** 反馈自动写
- 真实云短信适配器(阿里云/腾讯云)→ 部署时注入(P4a 只建 MockVerificationService)
- 多宝宝 → MVP 单宝宝(GET /api/baby 返回用户的第一个宝宝)

---

## 2. 关键设计决策

| 决策点 | 结论 | 理由 |
|---|---|---|
| **SMS 策略** | mock-first:`VerificationService` 接口 + `MockVerificationService`(内存存码,返回码便于 dev/test) | 同 LLM 模式;不需 key 即可开发/测试 |
| **JWT** | PyJWT(HS256);secret 从 config;7 天有效期 | 轻量标准 |
| **Auth 依赖** | FastAPI `Depends(get_current_user_id)` 从 `Authorization: Bearer <token>` 提取 user_id | FastAPI 原生;保护路由注入 |
| **验证码 TTL** | 5 分钟,一次性使用 | 标准安全 |
| **宝宝** | 一个 user 一个宝宝(MVP) | 简化;预留多宝宝 |

---

## 3. 文件结构(新增)

```
backend/app/
  sms.py              # VerificationService Protocol + MockVerificationService
  auth.py             # JWT create/decode + get_current_user_id 依赖
  schemas.py          # Pydantic 请求/响应模型(auth + baby)
  routers/
    __init__.py
    auth.py           # /auth/sms/send, /auth/sms/login, /auth/refresh
    baby.py           # /api/baby CRUD, /api/baby/allergens, /api/baby/preferences
```

`main.py` 注册新路由。`config.py` 加 `jwt_secret`。

---

## 4. 短信验证码(`app/sms.py`)

```python
class VerificationService(Protocol):
    def send(self, phone: str) -> str:
        """生成验证码,'发送'(mock 返回,cloud 发短信),返回码。"""
    def verify(self, phone: str, code: str) -> bool:
        """校验码是否正确且未过期;一次性(验证后删除)。"""

class MockVerificationService:
    """内存存码的 mock,开发/测试用。send() 返回码便于测试读取。"""
    def __init__(self):
        self._codes: dict[str, tuple[str, datetime]] = {}   # phone -> (code, expiry)

    def send(self, phone):
        code = f"{random.randint(0, 999999):06d}"
        self._codes[phone] = (code, datetime.now() + timedelta(minutes=5))
        return code

    def verify(self, phone, code):
        entry = self._codes.get(phone)
        if not entry:
            return False
        stored, expiry = entry
        if datetime.now() > expiry or stored != code:
            return False
        del self._codes[phone]   # one-time
        return True
```

---

## 5. JWT + Auth 依赖(`app/auth.py`)

```python
import jwt  # PyJWT
from app.config import settings

def create_access_token(user_id: int, phone: str) -> str:
    payload = {"user_id": user_id, "phone": phone,
               "exp": datetime.utcnow() + timedelta(days=settings.jwt_expiry_days)}
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")

def decode_token(token: str) -> dict | None:
    try:
        return jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
    except jwt.PyJWTError:
        return None
```

FastAPI 依赖:
```python
from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer

_security = HTTPBearer()

def get_current_user_id(credentials=Depends(_security)) -> int:
    payload = decode_token(credentials.credentials)
    if payload is None:
        raise HTTPException(401, "Invalid or expired token")
    return payload["user_id"]
```

---

## 6. 鉴权端点(`app/routers/auth.py`)

```
POST /auth/sms/send {phone}
  → verification_service.send(phone)
  → response: {sent: true} (prod) / {sent: true, code: "123456"} (dev mock 附加 code)

POST /auth/sms/login {phone, code}
  → verification_service.verify(phone, code)
  → 成功: find-or-create User(phone) → create_access_token(user.id, phone) → {token, user: {id, phone, nickname}}
  → 失败: 401 {detail: "Invalid code"}

POST /auth/refresh (auth: Bearer)
  → decode current token → create_access_token(同 user_id+phone) → {token}
```

`verification_service` 通过 FastAPI 依赖注入(MockVerificationService 单例 in dev;cloud adapter in prod)。

---

## 7. 宝宝档案端点(`app/routers/baby.py`)

全部 `Depends(get_current_user_id)` 保护。

```
POST /api/baby {name, birth_date, gender?}
  → 创建 Baby(user_id) → 201 {id, name, birth_date, age_months, gender}

GET /api/baby
  → 返回当前 user 的(第一个)宝宝 → {id, name, birth_date, age_months, gender}
  → 无宝宝 → 404

PUT /api/baby {name?, birth_date?, gender?}
  → 更新 → {id, name, birth_date, age_months, gender}

GET /api/baby/allergens
  → {confirmed: [...], avoidance: [...]}

PUT /api/baby/allergens {confirmed: [...], avoidance: [...]}
  → 替换 → {confirmed: [...], avoidance: [...]}

GET /api/baby/preferences
  → {liked: [...], disliked: [...]}

PUT /api/baby/preferences {liked: [...], disliked: [...]}
  → 替换 → {liked: [...], disliked: [...]}

GET /api/baby/tried-ingredients
  → [{ingredient_id, first_tried_date, status}, ...]  (只读)
```

`age_months` 由 `app.domain.age.age_months(birth_date, today)` 实时算。

---

## 8. Schemas(`app/schemas.py`)

```python
from pydantic import BaseModel
from datetime import date

# Auth
class SendCodeRequest(BaseModel):
    phone: str

class LoginRequest(BaseModel):
    phone: str
    code: str

class TokenResponse(BaseModel):
    token: str
    user: "UserResponse"

class UserResponse(BaseModel):
    id: int
    phone: str
    nickname: str | None

class RefreshResponse(BaseModel):
    token: str

# Baby
class BabyCreate(BaseModel):
    name: str
    birth_date: date
    gender: str | None = None

class BabyUpdate(BaseModel):
    name: str | None = None
    birth_date: date | None = None
    gender: str | None = None

class BabyResponse(BaseModel):
    id: int
    name: str
    birth_date: date
    age_months: int
    gender: str | None

# Allergen / Preference
class AllergenUpdate(BaseModel):
    confirmed: list[str]
    avoidance: list[str]

class AllergenResponse(BaseModel):
    confirmed: list[str]
    avoidance: list[str]

class PreferenceUpdate(BaseModel):
    liked: list[str]
    disliked: list[str]

class PreferenceResponse(BaseModel):
    liked: list[str]
    disliked: list[str]
```

---

## 9. Config 新增

```python
# app/config.py Settings 加:
jwt_secret: str = "dev-secret-change-in-prod"
jwt_expiry_days: int = 7
```

---

## 10. 新依赖

**PyJWT** (`pip install PyJWT`):
```bash
unset ALL_PROXY all_proxy HTTPS_PROXY HTTP_PROXY
pip install PyJWT
```
加到 `pyproject.toml` dependencies。

---

## 11. 测试策略(全 mock,不需 SMS key)

**`app/sms.py`:** MockVerificationService: send 返回 6 位码;verify 正确→True,错误→False,过期→False,一次性(二次 verify→False)。

**`app/auth.py`:** create_access_token → decode 一致;过期/篡改 → decode None。

**`app/routers/auth.py` (TestClient + MockVerificationService):** send→返回 code;login 正确码→token;login 错误码→401;refresh→新 token。

**`app/routers/baby.py` (TestClient + auth token + db_session):** POST 创建→201;GET 读取;PUT 更新;allergens PUT 替换;preferences PUT 替换;无 token→401。

---

## 12. P4a 完成标准(Definition of Done)

- `VerificationService` + `MockVerificationService` + JWT + auth 依赖 + 3 个 auth 端点 + 7 个 baby 端点 + schemas 实现 + 测试绿。
- 端到端:发码 → 登录 → 拿 token → 创建宝宝 → 更新过敏 → 获取档案,全流程跑通。
- JWT 无效/过期 → 401。
- 全测试套件(P1+P2+P3+P4a)绿。
- 走 SDD,**全程 opus**;合并到 `main`。
