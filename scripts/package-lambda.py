"""Build a deployment archive from an explicit allowlist, excluding local state."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent.parent
output = root / "artifacts" / "blanket-run-lambda.zip"
output.parent.mkdir(exist_ok=True)
files = list(root.glob("*.mjs")) + [root / "package.json"]
for directory in ("public", "node_modules"):
    files.extend(path for path in (root / directory).rglob("*") if path.is_file())
with ZipFile(output, "w", ZIP_DEFLATED, compresslevel=6) as archive:
    for path in sorted(files):
        archive.write(path, path.relative_to(root).as_posix())
print(f"Packaged {len(files)} files; {output.stat().st_size:,} bytes")
