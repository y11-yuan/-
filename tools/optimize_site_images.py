from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image, ImageOps


PROJECT_ROOT = Path(__file__).resolve().parents[1]
IMAGE_ROOT = PROJECT_ROOT / "public" / "projects"
PAGE_FILE = PROJECT_ROOT / "app" / "page.tsx"
STATIC_EXTENSIONS = {".jpg", ".jpeg", ".png"}
ANIMATED_EXTENSIONS = {".gif"}
MAX_STATIC_EDGE = 2560
MAX_ANIMATED_EDGE = 1600


def resized_size(size: tuple[int, int], max_edge: int) -> tuple[int, int]:
    width, height = size
    scale = min(1.0, max_edge / max(width, height))
    return max(1, round(width * scale)), max(1, round(height * scale))


def save_static(source: Path, destination: Path) -> None:
    with Image.open(source) as opened:
        image = ImageOps.exif_transpose(opened)
        target_size = resized_size(image.size, MAX_STATIC_EDGE)
        if image.size != target_size:
            image = image.resize(target_size, Image.Resampling.LANCZOS)
        if image.mode not in {"RGB", "RGBA"}:
            image = image.convert("RGBA" if "transparency" in image.info else "RGB")
        image.save(destination, "WEBP", quality=86, method=6, exact=True)


def save_animation(source: Path, destination: Path) -> None:
    frames: list[Image.Image] = []
    durations: list[int] = []
    with Image.open(source) as animation:
        loop = animation.info.get("loop", 0)
        for index in range(animation.n_frames):
            animation.seek(index)
            frame = animation.convert("RGBA")
            target_size = resized_size(frame.size, MAX_ANIMATED_EDGE)
            if frame.size != target_size:
                frame = frame.resize(target_size, Image.Resampling.LANCZOS)
            frames.append(frame.copy())
            durations.append(animation.info.get("duration", 100))
    frames[0].save(
        destination,
        "WEBP",
        save_all=True,
        append_images=frames[1:],
        duration=durations,
        loop=loop,
        quality=82,
        method=6,
        minimize_size=True,
    )


def main() -> int:
    candidates = [
        path
        for path in IMAGE_ROOT.rglob("*")
        if path.is_file() and path.suffix.lower() in STATIC_EXTENSIONS | ANIMATED_EXTENSIONS
    ]
    if not candidates:
        print("No source images need optimization.")
        return 0

    page_source = PAGE_FILE.read_text(encoding="utf-8")
    replacements: dict[str, str] = {}
    total_before = 0
    total_after = 0

    for index, source in enumerate(candidates, start=1):
        destination = source.with_name(source.name + ".webp")
        total_before += source.stat().st_size
        if source.suffix.lower() in ANIMATED_EXTENSIONS:
            save_animation(source, destination)
        else:
            save_static(source, destination)

        with Image.open(destination) as verified:
            verified.verify()
        total_after += destination.stat().st_size
        replacements[source.name] = destination.name
        source.unlink()
        print(f"[{index}/{len(candidates)}] {source.relative_to(IMAGE_ROOT)}")

    for original, optimized in sorted(replacements.items(), key=lambda pair: len(pair[0]), reverse=True):
        page_source = page_source.replace(original, optimized)
    PAGE_FILE.write_text(page_source, encoding="utf-8", newline="")

    print(f"Optimized {len(candidates)} files: {total_before / 1024**2:.1f} MB -> {total_after / 1024**2:.1f} MB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
