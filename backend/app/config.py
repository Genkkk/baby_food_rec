from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = (
        "postgresql+psycopg://babyfood:babyfood@localhost:5432/babyfood"
    )
    app_name: str = "Baby Food Rec"


settings = Settings()
