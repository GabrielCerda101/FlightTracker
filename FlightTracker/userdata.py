import sqlite3
from pathlib import Path
from datetime import datetime
import bcrypt

USERS_DB = Path(__file__).with_name("users.db")

def init_user_db():
    with sqlite3.connect(USERS_DB) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        """)
        conn.commit()

def create_user(username, password):
    hashed = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
    created_at = datetime.utcnow().isoformat()

    with sqlite3.connect(USERS_DB) as conn:
        try:
            cursor = conn.execute(
                "INSERT INTO users (username, password, created_at) VALUES (?, ?, ?)",
                (username, hashed, created_at)
            )
            conn.commit()
            return cursor.lastrowid
        except sqlite3.IntegrityError:
            raise ValueError("Username exists")

def authenticate_user(username, password):
    with sqlite3.connect(USERS_DB) as conn:
        row = conn.execute(
            "SELECT id, username, password FROM users WHERE username = ?",
            (username,)
        ).fetchone()

        if not row:
            return None

        if bcrypt.checkpw(password.encode(), row[2].encode()):
            return {"id": row[0], "username": row[1]}

        return None
