from pathlib import Path
import os

from PIL import Image


ROOT = Path(__file__).resolve().parents[1] / "public" / "projects"
STATIC_MAX_EDGE = 1600
ANIMATED_MAX_EDGE = 960
ANIMATED_FRAME_STEP = 3


def fit(size: tuple[int, int], max_edge: int) -> tuple[int, int]:
    width, height = size
    scale = min(1.0, max_edge / max(width, height))
    return max(1, round(width * scale)), max(1, round(height * scale))


def recompress_static(path: Path) -> None:
    temporary = path.with_suffix(path.suffix + ".tmp")
    with Image.open(path) as opened:
        image = opened.convert("RGBA" if opened.mode == "RGBA" else "RGB")
        target = fit(image.size, STATIC_MAX_EDGE)
        if target != image.size:
            image = image.resize(target, Image.Resampling.LANCZOS)
        image.save(temporary, "WEBP", quality=74, method=6, exact=True)
    os.replace(temporary, path)


def recompress_animation(path: Path) -> None:
    temporary = path.with_suffix(path.suffix + ".tmp")
    frames: list[Image.Image] = []
    durations: list[int] = []
    with Image.open(path) as animation:
        loop = animation.info.get("loop", 0)
        for index in range(0, animation.n_frames, ANIMATED_FRAME_STEP):
            animation.seek(index)
            frame = animation.convert("RGBA")
            target = fit(frame.size, ANIMATED_MAX_EDGE)
            if target != frame.size:
                frame = frame.resize(target, Image.Resampling.LANCZOS)
            frames.append(frame.copy())
            duration = 0
            for offset in range(ANIMATED_FRAME_STEP):
                frame_index = index + offset
                if frame_index >= animation.n_frames:
                    break
                animation.seek(frame_index)
                duration += animation.info.get("duration", 100)
            durations.append(duration)
    frames[0].save(
        temporary,
        "WEBP",
        save_all=True,
        append_images=frames[1:],
        duration=durations,
        loop=loop,
        quality=68,
        method=6,
        minimize_size=True,
    )
    os.replace(temporary, path)


def main() -> None:
    paths = sorted(path for path in ROOT.rglob("*.webp") if path.name.lower().endswith((".jpg.webp", ".jpeg.webp", ".png.webp", ".gif.webp")))
    before = sum(path.stat().st_size for path in paths)
    for index, path in enumerate(paths, 1):
        if path.name.lower().endswith(".gif.webp"):
            print(f"[{index}/{len(paths)}] preserved animation {path.relative_to(ROOT)}")
            continue
        else:
            recompress_static(path)
        print(f"[{index}/{len(paths)}] {path.relative_to(ROOT)}")
    after = sum(path.stat().st_size for path in paths)
    print(f"Recompressed {len(paths)} files: {before / 1024**2:.1f} MB -> {after / 1024**2:.1f} MB")


if __name__ == "__main__":
    main()
