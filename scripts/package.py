"""Build and re-open a portable release using the Python standard library."""
import csv
import io
import json
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "output"
FILES = [
    "README.md", "index.html", ".gitignore", ".gitattributes", "package.json", "pnpm-lock.yaml",
    "pnpm-workspace.yaml", "tsconfig.json", "vite.config.ts",
    "output/KhoTwin.html", "output/THIRD-PARTY-NOTICES.txt",
    "output/pdf/KhoTwin.pdf", "output/slides/KhoTwin-bao-ve.pptx",
    "output/pilot/ket-qua.csv", "output/pilot/bien-ban.json", "output/pilot/mau/doi-soat.csv",
    "output/pilot/chan-doan-kt-10.csv", "output/pilot/lech-chuyen-kt-10.csv",
    *[f"output/pilot/mau/{group}-{i:02}.csv" for group in ("HC","KT") for i in range(1,11)],
]
DIRS = {
    "src": {".ts", ".tsx", ".css"}, "test": {".ts"}, "scripts": {".ts", ".mjs", ".py"},
    "docs": {".md"}, "public": {".csv", ".svg"},
    "dist": {".css", ".js", ".html", ".woff", ".woff2", ".svg", ".txt", ".csv"},
    "output/screenshots": {".png"}, "output/experiments": {".json", ".csv"}
}
def files():
    items = set(FILES)
    for directory, allowed in DIRS.items():
        for file in (ROOT / directory).rglob("*"):
            parts = file.relative_to(ROOT).parts
            if any(name.startswith(".") or name in {"node_modules","__pycache__"} for name in parts):
                continue
            if file.is_file() and file.suffix in allowed:
                items.add(file.relative_to(ROOT).as_posix())
    for name in sorted(items):
        file = ROOT / name
        if file.is_symlink() or file.resolve() != file or not file.is_file():
            raise ValueError(f"Expected an ordinary workspace file: {name}")
        yield name, file

def verify(path, content):
    with ZipFile(path) as z:
        assert z.testzip() is None
        expected = {"KhoTwin/"+name for name in content}
        assert set(z.namelist()) == expected
        for name, file in content.items():
            assert z.read("KhoTwin/"+name) == file.read_bytes(), name
            if file.suffix == ".md":
                for ref in re.findall(r"\]\(([^)]+)\)",file.read_text("utf8")):
                    if "://" in ref or ref.startswith("#"):
                        continue
                    target = (file.parent / ref.split("#")[0]).resolve().relative_to(ROOT).as_posix()
                    assert target in content or any(a.startswith(target+"/") for a in content), (name,target)
        get = lambda name: z.read("KhoTwin/"+name)
        assert get("dist/KhoTwin.html") == get("output/KhoTwin.html")
        assert get("dist/index.html").startswith(b"<!doctype html>") or b"<html" in get("dist/index.html")
        assert get("output/pdf/KhoTwin.pdf").startswith(b"%PDF-")
        with ZipFile(io.BytesIO(get("output/slides/KhoTwin-bao-ve.pptx"))) as slides:
            assert not slides.testzip()
            assert sum(bool(re.fullmatch(r"ppt/slides/slide\d+\.xml",x)) for x in slides.namelist())==11
        for name in ("kiem-chung","giua-ca-kiem-chung"):
            assert json.loads(get("output/experiments/"+name+".json"))["verified"]
        pilot = json.loads(get("output/pilot/bien-ban.json"))
        assert (pilot["origin"],pilot["status"],pilot["valid"],pilot["passed"]) == ("sample","fail",20,6)
        assert all(r["origin"]=="sample" for r in pilot["rows"])
        cases = list(csv.DictReader(io.StringIO(get("output/pilot/chan-doan-kt-10.csv").decode("utf-8-sig"))))
        assert len(cases)==8 and all(int(r['maximum_load'])<60 for r in cases)
        gaps = list(csv.DictReader(io.StringIO(get("output/pilot/lech-chuyen-kt-10.csv").decode("utf-8-sig"))))
        assert len(gaps)==7 and sum(r['log_on_time']!=r['model_9_3_on_time'] for r in gaps)==2
        checks = list(csv.DictReader(io.StringIO(get("output/pilot/ket-qua.csv").decode("utf-8-sig"))))
        assert len(checks)==20 and sum(r["row_status"]=="pass" and r["split"]=="test" for r in checks)==6
        for r in checks:
            events=csv.DictReader(io.StringIO(get("output/pilot/mau/"+r["shift_id"]+".csv").decode("utf-8-sig")))
            demand=[e for e in events if e["event"]=="at"]
            assert (len(demand),sum(int(e["units"]) for e in demand))==(int(r["orders"]),int(r["units"]))
        for name,size in [("thuc-nghiem",900),("do-nhay-san-pham",240),("giua-ca",540),("nhat-ky-goc",15759)]:
            rows = csv.DictReader(io.StringIO(get("output/experiments/"+name+".csv").decode("utf-8-sig")))
            assert sum(1 for _ in rows)==size, name

def main():
    content = dict(files())
    path = OUT / "KhoTwin-project.zip"
    staging = OUT / ".KhoTwin-project.zip.tmp"
    with ZipFile(staging, "w") as z:
        for name, file in content.items():
            entry = ZipInfo("KhoTwin/"+name, (2026,12,19,0,0,0))
            entry.compress_type = ZIP_DEFLATED
            entry.external_attr = 0o100644 << 16
            z.writestr(entry,file.read_bytes())
    verify(staging,content)
    staging.replace(path)
    print(f"{path}: {len(content)} files, {path.stat().st_size:,} bytes. All files match.")
if __name__=="__main__":
    main()
