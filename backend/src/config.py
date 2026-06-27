import os
import sys
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(dotenv_path=Path(__file__).resolve().parent.parent.parent / ".env")


def get_env(key: str, default: str | None = None, required: bool = True) -> str:
    value = os.getenv(key, default)
    if required and value is None:
        print(f"\n[ERROR] Variable de entorno requerida no encontrada: {key}")
        print(f"        Añade '{key}=tu-valor' a tu archivo .env")
        sys.exit(1)
    return value


ANTHROPIC_API_KEY = get_env("ANTHROPIC_API_KEY")
MODEL = get_env("CLAUDE_MODEL", default="claude-sonnet-4-6", required=False)
MAX_TOKENS = 4096
DATABASE_URL = get_env("DATABASE_URL")

# CORS: en producción se lee de APP_ORIGIN; en desarrollo se acepta también localhost
_app_origin = get_env("APP_ORIGIN", default="", required=False)
ALLOWED_ORIGINS: list[str] = ["http://localhost:5173", "http://localhost:8000"]
if _app_origin:
    ALLOWED_ORIGINS.append(_app_origin)
