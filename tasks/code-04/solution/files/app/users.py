import sqlite3


def find_user(conn: sqlite3.Connection, email: str):
    row = conn.execute(
        "SELECT id, email, name FROM users WHERE lower(email) = lower(?)",
        (email,),
    ).fetchone()
    return None if row is None else {"id": row[0], "email": row[1], "name": row[2]}
