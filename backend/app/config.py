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

    # 每日免费 LLM 调用次数(3 个推荐端点共享;本地 0 点按 DB CURRENT_DATE 重置)
    daily_free_calls: int = 3

    @property
    def cors_origin_list(self) -> list[str]:
        """Parsed CORS origins (comma-separated env value → list)."""
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
