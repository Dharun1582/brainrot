import os
from pathlib import Path
from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parent.parent

def load_env():
    env = os.getenv("APP_ENV", "development")
    load_dotenv(PROJECT_ROOT / f".env.{env}")
