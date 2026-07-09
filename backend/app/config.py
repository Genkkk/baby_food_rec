from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = (
        "postgresql+psycopg://babyfood:babyfood@localhost:5432/babyfood"
    )
    app_name: str = "Baby Food Rec"
    llm_base_url: str = "https://api.deepseek.com"
    llm_api_key: str = ""
    llm_model: str = "deepseek-chat"
    jwt_secret: str = "dev-secret-change-in-prod"
    jwt_expiry_days: int = 7
    # Comma-separated allowed frontend origins for CORS (dev: Next.js dev server on :3000)
    cors_origins: str = "http://localhost:3000"

    # Credit metering rates (abstract credits per token). Output weighted higher
    # to mirror real LLM pricing. Tunable for future billing.
    credit_input_weight: int = 1
    credit_output_weight: int = 3

    # 每日免费 LLM 调用次数(3 个推荐端点共享;按 DB CURRENT_DATE 重置,
    # 会话时区由 app_timezone 钉为 Asia/Shanghai → 「0:00 重置」= 中国 0:00,
    # 而非 UTC 0:00 = 北京 08:00)。
    daily_free_calls: int = 3

    # Pin the Postgres SESSION timezone so CURRENT_DATE / date(now()) align with
    # the user-facing「0:00 重置」(China midnight). The connect listener in
    # db/session.py runs `SET TIME ZONE '<app_timezone>'` on each Postgres
    # connection; SQLite (tests) is a no-op (guarded on dialect).
    # Deploy note: the container should ALSO run with TZ=Asia/Shanghai so that
    # Python's date.today() (used by daily_plans) agrees with the DB-pinned date.
    app_timezone: str = "Asia/Shanghai"

    @property
    def cors_origin_list(self) -> list[str]:
        """Parsed CORS origins (comma-separated env value → list)."""
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
