from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Thedal Intelligence"
    database_url: str = "sqlite:///./data/thedal.db"
    max_upload_bytes: int = 10 * 1024 * 1024

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
Path("data").mkdir(parents=True, exist_ok=True)
