import os
import psycopg2
from pathlib import Path
from dotenv import load_dotenv
from urllib.parse import urlparse, quote_plus, urlunparse

# 1. Load environment
_env = os.getenv("APP_ENV", "development")
load_dotenv(Path(__file__).resolve().parent.parent / f".env.{_env}")
DB_URL = os.getenv("SUPABASE_POSTGRES_POOLER")

def get_safe_url(url_str):
    """Encodes the password part of the URL to handle special characters like @."""
    parsed = urlparse(url_str)
    # The password is in the 'password' attribute of the parsed result
    if parsed.password:
        # Rebuild the network location with an encoded password
        safe_password = quote_plus(parsed.password)
        # Handle the username:password@host:port format
        new_netloc = f"{parsed.username}:{safe_password}@{parsed.hostname}:{parsed.port}"
        # Return the rebuilt URL
        return urlunparse(parsed._replace(netloc=new_netloc))
    return url_str

def apply_schema():
    conn = None
    try:
        if not DB_URL:
            print("❌ Error: SUPABASE_POSTGRES_POOLER not found.")
            return

        # Fix the password encoding issue automatically
        safe_url = get_safe_url(DB_URL)
        
        print("Connecting to Supabase...")
        conn = psycopg2.connect(safe_url)
        conn.autocommit = True 
        cursor = conn.cursor()

        schema_dir = Path(__file__).parent / "schema"
        sql_files = sorted(schema_dir.glob("*.sql"))

        if not sql_files:
            print(f"⚠️  No SQL files found in: {schema_dir.absolute()}")
            return

        for sql_file in sql_files:
            print(f"🚀 Running {sql_file.name}...")
            cursor.execute(sql_file.read_text())
            print(f"   ✅ Success")

        print("\n✨ Migration complete.")

    except psycopg2.Error as e:
        print(f"\n❌ Database error: {e}")
    except Exception as e:
        print(f"\n❌ Script error: {e}")
    finally:
        if conn:
            cursor.close()
            conn.close()
            print("Connection closed.")

if __name__ == "__main__":
    apply_schema()