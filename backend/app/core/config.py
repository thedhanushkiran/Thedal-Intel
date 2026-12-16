from pathlib import Path
import secrets

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Thedal Intelligence"
    database_url: str = "sqlite:///./data/thedal.db"
    max_upload_bytes: int = 10 * 1024 * 1024
    session_secret: str = Field(default_factory=lambda: secrets.token_urlsafe(32))
    session_cookie_secure: bool = False
    session_max_age: int = 60 * 60 * 12

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()
Path("data").mkdir(parents=True, exist_ok=True)
