# quotes.txt から supabase/migrations/0002_quotes.sql を作る
import pathlib
here = pathlib.Path(__file__).parent
rows = []
for line in (here / "quotes.txt").read_text(encoding="utf-8").splitlines():
    if not line.strip() or line.startswith("#"):
        continue
    kind, body, source = (line.split("|") + [""])[:3]
    esc = lambda s: s.replace("'", "''")
    src = f"'{esc(source)}'" if source else "null"
    rows.append(f"  ('{esc(body)}', {src}, '{kind}')")
sql = "-- 今日の一言の初期データ（scripts/quotes.txt から生成）\ninsert into quotes (body, source, kind) values\n" + ",\n".join(rows) + ";\n"
(here.parent / "supabase/migrations/0002_quotes.sql").write_text(sql, encoding="utf-8")
print(len(rows), "件")
