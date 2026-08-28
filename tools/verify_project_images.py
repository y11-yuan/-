from pathlib import Path
import re

from PIL import Image


root = Path(__file__).resolve().parents[1]
source = (root / "app" / "page.tsx").read_text(encoding="utf-8")
project_dirs = [path for path in (root / "public" / "projects").iterdir() if path.is_dir()]
references = re.findall(r"['\"]([^'\"]+\.(?:png|jpe?g|gif)\.webp)['\"]", source, re.IGNORECASE)
missing = [name for name in references if not any((folder / name).exists() for folder in project_dirs)]
animations = list((root / "public" / "projects").rglob("*.gif.webp"))
frame_counts = []
for path in animations:
    with Image.open(path) as image:
        frame_counts.append(image.n_frames)

print(f"references={len(references)} missing={len(missing)}")
print(f"animations={len(animations)} min_frames={min(frame_counts) if frame_counts else 0}")
if missing:
    print("\n".join(missing))
    raise SystemExit(1)
