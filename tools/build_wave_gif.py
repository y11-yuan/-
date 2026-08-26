from collections import deque
from pathlib import Path

from PIL import Image


SOURCE = Path(r"C:\Users\10333\.codex\generated_images\01a03cec-c4e6-7513-98f7-47d319a21e1d\exec-5cfcf0d7-401e-45e7-8891-2a5fc5c80b22.png")
OUTPUT_DIR = Path(r"C:\Users\10333\Documents\ChatGPT\个人网站搭建\assets\images")
SHEET_OUTPUT = OUTPUT_DIR / "pixel-character-wave-spritesheet.png"
GIF_OUTPUT = OUTPUT_DIR / "pixel-character-wave.gif"


def is_background(pixel):
    r, g, b = pixel[:3]
    return min(r, g, b) >= 218 and max(r, g, b) - min(r, g, b) <= 22


def remove_connected_checkerboard(image):
    rgb = image.convert("RGB")
    width, height = rgb.size
    pixels = rgb.load()
    seen = bytearray(width * height)
    queue = deque()

    def enqueue(x, y):
        idx = y * width + x
        if not seen[idx] and is_background(pixels[x, y]):
            seen[idx] = 1
            queue.append((x, y))

    for x in range(width):
        enqueue(x, 0)
        enqueue(x, height - 1)
    for y in range(height):
        enqueue(0, y)
        enqueue(width - 1, y)

    while queue:
        x, y = queue.popleft()
        if x:
            enqueue(x - 1, y)
        if x + 1 < width:
            enqueue(x + 1, y)
        if y:
            enqueue(x, y - 1)
        if y + 1 < height:
            enqueue(x, y + 1)

    rgba = rgb.convert("RGBA")
    alpha = Image.new("L", (width, height), 255)
    alpha.putdata([0 if value else 255 for value in seen])
    rgba.putalpha(alpha)
    return rgba


def find_character_ranges(image, expected=8):
    alpha = image.getchannel("A")
    width, height = image.size
    counts = []
    for x in range(width):
        counts.append(sum(1 for y in range(height) if alpha.getpixel((x, y)) > 0))

    occupied = [count > 3 for count in counts]
    ranges = []
    start = None
    gap = 0
    for x, present in enumerate(occupied):
        if present:
            if start is None:
                start = x
            gap = 0
        elif start is not None:
            gap += 1
            if gap > 8:
                ranges.append((start, x - gap))
                start = None
                gap = 0
    if start is not None:
        ranges.append((start, width - 1))

    ranges = sorted(ranges, key=lambda item: item[1] - item[0], reverse=True)[:expected]
    return sorted(ranges)


def rgba_to_gif_frame(frame):
    palette_frame = frame.convert("RGB").quantize(colors=255, method=Image.Quantize.MEDIANCUT)
    alpha = frame.getchannel("A")
    mask = alpha.point(lambda value: 255 if value < 128 else 0)
    palette_frame.paste(255, mask=mask)
    palette = palette_frame.getpalette()
    palette[255 * 3 : 255 * 3 + 3] = [0, 0, 0]
    palette_frame.putpalette(palette)
    palette_frame.info["transparency"] = 255
    palette_frame.info["disposal"] = 2
    return palette_frame


def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    cleaned = remove_connected_checkerboard(Image.open(SOURCE))
    cleaned.save(SHEET_OUTPUT)

    ranges = find_character_ranges(cleaned)
    if len(ranges) != 8:
        width = cleaned.width
        ranges = [(round(i * width / 8), round((i + 1) * width / 8) - 1) for i in range(8)]

    crops = []
    for left, right in ranges:
        region = cleaned.crop((max(0, left - 3), 0, min(cleaned.width, right + 4), cleaned.height))
        bbox = region.getchannel("A").getbbox()
        if bbox:
            crops.append(region.crop(bbox))

    canvas_size = (360, 640)
    frames = []
    for crop in crops:
        scale = min(330 / crop.width, 610 / crop.height)
        size = (max(1, round(crop.width * scale)), max(1, round(crop.height * scale)))
        resized = crop.resize(size, Image.Resampling.NEAREST)
        canvas = Image.new("RGBA", canvas_size, (0, 0, 0, 0))
        x = (canvas_size[0] - size[0]) // 2
        y = canvas_size[1] - size[1] - 12
        canvas.alpha_composite(resized, (x, y))
        frames.append(rgba_to_gif_frame(canvas))

    if len(frames) != 8:
        raise RuntimeError(f"Expected 8 animation frames, found {len(frames)}")

    frames[0].save(
        GIF_OUTPUT,
        save_all=True,
        append_images=frames[1:],
        duration=145,
        loop=0,
        transparency=255,
        disposal=2,
        optimize=False,
    )
    print(f"spritesheet={SHEET_OUTPUT}")
    print(f"gif={GIF_OUTPUT}")
    print(f"frames={len(frames)} size={canvas_size}")


if __name__ == "__main__":
    main()
