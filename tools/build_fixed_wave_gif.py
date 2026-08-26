from collections import deque
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter


SOURCE = Path(r"C:\Users\10333\Documents\ChatGPT\个人网站搭建\assets\images\pixel-character-connected.png")
OUTPUT = Path(r"C:\Users\10333\Documents\ChatGPT\个人网站搭建\assets\images\pixel-character-wave-stable.gif")

# The hand, wrist, and complete exposed forearm are kept as one connected layer.
# The narrow pivot sits at the sleeve opening, so no wrist seam can appear.
HAND_POLYGON = [
    (145, 70),
    (350, 70),
    (350, 285),
    (320, 360),
    (305, 455),
    (278, 520),
    (252, 540),
    (225, 530),
    (188, 500),
    (160, 420),
    (145, 250),
]
SLEEVE_PIVOT_Y = 522
# Horizontal shear keeps the sleeve connection fixed and increases the motion
# gradually toward the fingertips, producing a continuous wave without seams.
SHEARS = (-0.040, -0.020, 0.0, 0.020, 0.040, 0.020, 0.0, -0.020)
CANVAS_SIZE = (360, 640)


def to_gif_frame(frame, master_palette):
    paletted = frame.convert("RGB").quantize(
        palette=master_palette,
        dither=Image.Dither.NONE,
    )
    transparent = frame.getchannel("A").point(lambda value: 255 if value < 128 else 0)
    paletted.paste(255, mask=transparent)
    palette = paletted.getpalette()
    palette[255 * 3 : 255 * 3 + 3] = [0, 0, 0]
    paletted.putpalette(palette)
    paletted.info["transparency"] = 255
    paletted.info["disposal"] = 2
    return paletted


def arm_is_connected_to_body(frame):
    alpha = frame.getchannel("A")
    width, height = frame.size
    start = None
    for y in range(45, 150):
        for x in range(45, 135):
            if alpha.getpixel((x, y)) >= 128:
                start = (x, y)
                break
        if start:
            break
    if start is None:
        return False

    queue = deque([start])
    seen = {start}
    while queue:
        x, y = queue.popleft()
        if 130 <= x <= 245 and 170 <= y <= 360:
            return True
        for nx, ny in (
            (x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1),
            (x - 1, y - 1), (x + 1, y - 1), (x - 1, y + 1), (x + 1, y + 1),
        ):
            point = (nx, ny)
            if 0 <= nx < width and 0 <= ny < height and point not in seen:
                if alpha.getpixel(point) >= 128:
                    seen.add(point)
                    queue.append(point)
    return False


def main():
    source = Image.open(SOURCE).convert("RGBA")
    region_mask = Image.new("L", source.size, 0)
    ImageDraw.Draw(region_mask).polygon(HAND_POLYGON, fill=255)

    # Select the skin-colored connected arm, then grow the selection just enough
    # to include its dark pixel outline. This deliberately excludes the lavender
    # sleeve and torso that caused the transparent slit in the previous version.
    skin_mask = Image.new("L", source.size, 0)
    skin_mask.putdata([
        255 if a >= 128 and r >= 105 and r - g >= 18 and g - b >= 10 else 0
        for r, g, b, a in source.getdata()
    ])
    skin_mask = skin_mask.filter(ImageFilter.MaxFilter(13))
    hand_mask = ImageChops.multiply(region_mask, skin_mask)
    hand_mask = ImageChops.multiply(hand_mask, source.getchannel("A"))

    hand = Image.new("RGBA", source.size, (0, 0, 0, 0))
    hand.paste(source, (0, 0), hand_mask)

    body = source.copy()
    body_alpha = body.getchannel("A")
    body_alpha = ImageChops.subtract(body_alpha, hand_mask)
    body.putalpha(body_alpha)

    palette_source = source.resize(CANVAS_SIZE, Image.Resampling.NEAREST)
    master_palette = palette_source.convert("RGB").quantize(
        colors=255,
        method=Image.Quantize.MEDIANCUT,
        dither=Image.Dither.NONE,
    )

    rgba_frames = []
    for shear in SHEARS:
        moving_hand = hand.transform(
            source.size,
            Image.Transform.AFFINE,
            (1, shear, -shear * SLEEVE_PIVOT_Y, 0, 1, 0),
            resample=Image.Resampling.NEAREST,
            fillcolor=(0, 0, 0, 0),
        )
        frame = body.copy()
        frame.alpha_composite(moving_hand)
        frame = frame.resize(CANVAS_SIZE, Image.Resampling.NEAREST)
        rgba_frames.append(frame)

    if not all(arm_is_connected_to_body(frame) for frame in rgba_frames):
        raise RuntimeError("Arm/body connectivity check failed")

    frames = [to_gif_frame(frame, master_palette) for frame in rgba_frames]

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    frames[0].save(
        OUTPUT,
        save_all=True,
        append_images=frames[1:],
        duration=125,
        loop=0,
        transparency=255,
        disposal=2,
        optimize=False,
    )
    print(f"output={OUTPUT}")
    print(f"frames={len(frames)} size={CANVAS_SIZE} duration=125ms")
    print("connectivity=verified_all_frames")


if __name__ == "__main__":
    main()
