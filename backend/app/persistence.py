"""SQLite transactions reserve real upstream attempts before dispatch, never refund."""
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
import time


class LimitExceeded(Exception):
    pass


class Ledger:
    def __init__(self, path: str):
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        self.path = path
        with self.connection() as db:
            db.executescript('''
                PRAGMA journal_mode=WAL;
                CREATE TABLE IF NOT EXISTS calls (id INTEGER PRIMARY KEY, day TEXT NOT NULL, run_id TEXT NOT NULL, created REAL NOT NULL);
                CREATE INDEX IF NOT EXISTS calls_day ON calls(day);
                CREATE INDEX IF NOT EXISTS calls_run ON calls(run_id);
                CREATE TABLE IF NOT EXISTS admissions (id TEXT PRIMARY KEY, ip TEXT NOT NULL, visitor TEXT NOT NULL, created REAL NOT NULL, active INTEGER NOT NULL);
                CREATE INDEX IF NOT EXISTS admissions_created ON admissions(created);
                CREATE TABLE IF NOT EXISTS events (run_id TEXT, sequence INTEGER, body TEXT NOT NULL, PRIMARY KEY(run_id,sequence));
                CREATE TABLE IF NOT EXISTS endpoint_limits (peer TEXT, minute INTEGER, requests INTEGER NOT NULL, PRIMARY KEY(peer,minute));
            ''')

    @contextmanager
    def connection(self):
        db = sqlite3.connect(self.path, timeout=10, isolation_level=None)
        try:
            yield db
        finally:
            db.close()

    def reserve(self, run_id: str, daily: int, per_run: int):
        day = datetime.now(timezone.utc).date().isoformat()
        with self.connection() as db:
            db.execute('BEGIN IMMEDIATE')
            total = db.execute('SELECT COUNT(*) FROM calls WHERE day=?', (day,)).fetchone()[0]
            calls = db.execute('SELECT COUNT(*) FROM calls WHERE run_id=?', (run_id,)).fetchone()[0]
            if total >= daily or calls >= per_run:
                db.rollback()
                raise LimitExceeded('Inference budget exhausted')
            db.execute('INSERT INTO calls(day,run_id,created) VALUES (?,?,?)', (day, run_id, time.time()))
            db.commit()
            return calls + 1

    def admit(self, run_id: str, ip: str, visitor: str, hourly: int, concurrent: int, duration: int):
        stamp = time.time()
        with self.connection() as db:
            db.execute('BEGIN IMMEDIATE')
            db.execute('UPDATE admissions SET active=0 WHERE created<?', (stamp-duration-10,))
            active = db.execute('SELECT COUNT(*) FROM admissions WHERE active=1').fetchone()[0]
            used = db.execute('SELECT COUNT(*) FROM admissions WHERE created>? AND (ip=? OR visitor=?)', (stamp-3600, ip, visitor)).fetchone()[0]
            if active >= concurrent or used >= hourly:
                db.rollback()
                raise LimitExceeded('The laboratory is at capacity. Explore a recorded experiment.')
            db.execute('INSERT INTO admissions VALUES (?,?,?,?,1)', (run_id, ip, visitor, stamp))
            db.commit()

    def release(self, run_id: str):
        with self.connection() as db:
            db.execute('UPDATE admissions SET active=0 WHERE id=?', (run_id,))

    def endpoint(self, peer: str, allowance: int = 120):
        """All execution transport requests, including failed admission attempts."""
        minute = int(time.time() // 60)
        with self.connection() as db:
            db.execute('BEGIN IMMEDIATE')
            db.execute('DELETE FROM endpoint_limits WHERE minute<?', (minute-2,))
            row = db.execute('SELECT requests FROM endpoint_limits WHERE peer=? AND minute=?', (peer, minute)).fetchone()
            if row and row[0] >= allowance:
                db.rollback()
                raise LimitExceeded('Request rate exceeded. Please try again shortly.')
            db.execute('INSERT INTO endpoint_limits VALUES (?,?,1) ON CONFLICT(peer,minute) DO UPDATE SET requests=requests+1', (peer,minute))
            db.commit()

    def record(self, event):
        with self.connection() as db:
            db.execute('INSERT INTO events VALUES (?,?,?)', (event.run_id, event.sequence, event.model_dump_json()))

    def events(self, run_id: str, after: int = 0):
        import json
        with self.connection() as db:
            return [json.loads(row[0]) for row in db.execute('SELECT body FROM events WHERE run_id=? AND sequence>? ORDER BY sequence', (run_id, after))]
