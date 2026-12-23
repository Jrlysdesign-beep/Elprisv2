#!/usr/bin/env python3
"""Offline check of the actual new API SQL, preserving old alarm semantics."""
import pathlib,re,sqlite3
root=pathlib.Path(__file__).resolve().parents[1]
worker=(root/"src/worker.js").read_text()
db=sqlite3.connect(":memory:")
db.executescript((root/"schema.sql").read_text())
db.execute("INSERT INTO subscriptions VALUES ('s','https://example.test','{}','hash',0)")
db.execute("INSERT INTO alarms(id,subscription_id,area,threshold,notice_hours) VALUES ('old','s','DK2',0.5,2)")
for f in sorted((root/"migrations").glob("*.sql")): db.executescript(f.read_text())
assert db.execute("SELECT mode,supplier,quiet_start,quiet_end FROM alarms WHERE id='old'").fetchone()==("spot",None,None,None)
insert=re.search(r'INSERT INTO alarms\(id,subscription_id,area,threshold,notice_hours,mode,supplier,quiet_start,quiet_end\) SELECT [^"]+',worker).group()
update=re.search(r"UPDATE alarms SET supplier=\? WHERE subscription_id=\? AND mode='total' AND supplier<>\?",worker).group()
for i in range(9): assert db.execute(insert,(str(i),"s","DK2",1,2,"total","andel","22:00","07:00","s")).rowcount==1
assert db.execute(insert,("overflow","s","DK2",1,2,"total","andel",None,None,"s")).rowcount==0
assert db.execute(update,("elforbundet","s","elforbundet")).rowcount==9
assert db.execute("SELECT supplier FROM alarms WHERE id='old'").fetchone()==(None,)
assert db.execute("PRAGMA integrity_check").fetchone()==("ok",)
print("PASS: schema migration preserves legacy spot alerts; supplier update and per-device cap verified")
