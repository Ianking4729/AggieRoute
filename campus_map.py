"""Render a schematic of a selected demo walk using local campus data."""

from PIL import Image, ImageDraw, ImageFont

from planner import BUILDINGS


ROADS = (
    ((0, 77), (141, 86), (271, 89), (440, 78)),
    ((0, 150), (147, 147), (278, 160), (440, 149)),
    ((0, 213), (146, 216), (285, 221), (440, 222)),
    ((75, 0), (90, 105), (91, 149), (85, 260)),
    ((146, 0), (147, 118), (156, 186), (153, 260)),
    ((374, 0), (365, 113), (356, 227), (351, 260)),
    ((218, 0), (212, 92), (217, 155), (218, 260)),
    ((286, 0), (277, 89), (270, 118), (285, 221), (284, 260)),
)
BUILDING_SHAPES = (
    (17, 16, 61, 37), (18, 51, 63, 69), (102, 15, 131, 35), (103, 47, 130, 68),
    (167, 14, 197, 41), (232, 12, 264, 38), (236, 51, 273, 68), (302, 15, 347, 36),
    (302, 49, 348, 70), (391, 17, 423, 40), (390, 54, 426, 69), (393, 97, 419, 121),
    (17, 101, 60, 125), (108, 107, 129, 132), (172, 110, 196, 134),
    (231, 108, 254, 132), (264, 97, 293, 118), (300, 105, 322, 125),
    (306, 138, 336, 156), (329, 107, 354, 137), (390, 129, 427, 142),
    (22, 173, 62, 197), (103, 176, 133, 199), (171, 171, 193, 203),
    (225, 175, 252, 194), (268, 179, 300, 204), (309, 179, 341, 208),
    (389, 171, 427, 192), (106, 232, 137, 252), (170, 230, 201, 249),
    (236, 231, 266, 251), (301, 236, 333, 252),
)
GREEN_SPACES = ((154, 42, 202, 75), (230, 78, 271, 96), (156, 163, 200, 207),
                (383, 195, 434, 215), (231, 197, 273, 211), (298, 231, 344, 258))


def walk_map(plan, building):
    factor = 2
    image = Image.new("RGB", (440 * factor, 260 * factor), "#edf0ec")
    draw = ImageDraw.Draw(image)

    def scaled(coords):
        return tuple(int(value * factor) for value in coords)

    for bounds in GREEN_SPACES:
        draw.rounded_rectangle(scaled(bounds), radius=10, fill="#dce9dc")
    for bounds in BUILDING_SHAPES:
        draw.rounded_rectangle(scaled(bounds), radius=4, fill="#d5dfd8", outline="#c9d4cd")
    for road in ROADS:
        points = [scaled(point) for point in road]
        draw.line(points, fill="#dce3dc", width=22, joint="curve")
        draw.line(points, fill="#fafbf7", width=16, joint="curve")

    font = ImageFont.load_default(size=18)
    draw.text(scaled((15, 69)), "CAMPUS DRIVE", font=font, fill="#566e62")
    draw.text(scaled((14, 201)), "E MARKET ST", font=font, fill="#566e62")
    destination = BUILDINGS[building]
    bend = (destination[0], plan.lot.path[-1][1])
    path = [plan.lot.point, *plan.lot.path, bend, destination]
    points = [scaled(point) for point in path]
    draw.line(points, fill="#fff9e2", width=15, joint="curve")
    draw.line(points, fill="#976811", width=6, joint="curve")
    mark_font = ImageFont.load_default(size=26)
    for point, label, fill, text in (
        (plan.lot.point, "P", "#152744", "#ffffff"),
        (destination, "C", "#f5c64c", "#152744"),
    ):
        x, y = scaled(point)
        draw.ellipse((x - 24, y - 24, x + 24, y + 24), fill=fill, outline="white", width=4)
        draw.text((x, y), label, font=mark_font, fill=text, anchor="mm")
    return image
