"""Independent checks for the binary emitted by Blood. Run after blood run."""
from pathlib import Path
from itertools import product

from fontTools.pens.pointInsidePen import PointInsidePen
from fontTools.ttLib import TTFont
import uharfbuzz as hb

path = Path(__file__).with_name("SignalMonoCharts.ttf")
tt = TTFont(path, checkChecksums=2)
tt.ensureDecompiled()
font = hb.Font(hb.Face(path.read_bytes()))


def shape(text, style="rlig"):
    buf = hb.Buffer()
    buf.add_str(text)
    buf.guess_segment_properties()
    hb.shape(font, buf, {style: True})
    assert all(p.x_advance == 600 for p in buf.glyph_positions)
    return [g.codepoint for g in buf.glyph_infos]


def verify_orientation():
    # The source marks have ink at these points and none at their reflections
    # across y=300. Bounds and contour counts cannot detect a vertical flip.
    probes = {
        "Grafana": (70, 230), "Loki": (520, 70), "Tempo": (230, 460),
        "Mimir": (510, 220), "Alloy": (270, 470), "Pyroscope": (510, 140),
    }
    glyphs = tt.getGlyphSet()
    for cp, (product, (x, y)) in enumerate(probes.items(), 0xE114):
        glyph = glyphs[tt.getBestCmap()[cp]]
        for height, expected in [(y, True), (600 - y, False)]:
            pen = PointInsidePen(glyphs, (x, height))
            glyph.draw(pen)
            assert pen.getResult() == expected, f"{product} orientation at {(x, height)}"


def verify():
    verify_orientation()
    assert tt["name"].getDebugName(13).startswith("Apache License, Version 2.0")
    assert tt["name"].getDebugName(14) == "https://www.apache.org/licenses/LICENSE-2.0"
    bmp, full = tt["cmap"].tables
    assert (bmp.format, full.format) == (4, 12)
    assert bmp.cmap.items() <= full.cmap.items()
    for name, layers in tt["COLR"].ColorLayers.items():
        base = tt["glyf"][name]
        for layer in layers:
            ink = tt["glyf"][layer.name]
            assert base.xMin <= ink.xMin <= ink.xMax <= base.xMax, name
            assert base.yMin <= ink.yMin <= ink.yMax <= base.yMax, name
            assert layer.colorID < len(tt["CPAL"].palettes[0])
    assert tt["name"].getDebugName(1) == "Signal Mono Charts"
    for value in range(-9, 10):
        gid = 13 + value
        for sample in [str(value), f"{value:+}", str(value).replace("-", "−"),
                       chr(0xE109 + value)]:
            assert shape(sample) == [gid], sample
        name = tt.getGlyphName(gid)
        glyph = tt["glyf"][name]
        bounds = sorted([300, 300 + 50 * value]) if value else [280, 320]
        assert [glyph.coordinates[i][1] for i in [0, 1]] == bounds
        layers = tt["COLR"].ColorLayers[name]
        assert layers[0].colorID == 23
        assert layers[1].colorID == (1 if value < 0 else 0 if value > 0 else 2)
    for a, b in product(range(-9, 10), repeat=2):
        assert shape(f"{a}{b}") == [13 + a, 13 + b]
    assert shape("-0+0") == [13, 13]
    assert shape("x") == shape("\ue113") == [23]
    assert shape("\ue114") == [24]
    assert tt["glyf"][tt.getGlyphName(24)].numberOfContours == 1
    for i in range(5):
        assert shape(chr(0xE115 + i)) == [26 + i]
        mark = tt["glyf"][tt.getGlyphName(26 + i)]
        assert 1 <= mark.numberOfContours <= tt["maxp"].maxContours
        assert 0 <= mark.xMin < mark.xMax <= 600

    for offset, style in [(0, "ss01"), (361, "ss02")]:
        def segment(a, b):
            return 31 + offset + 19 * (a + 9) + (b + 9)

        for a, b in product(range(-9, 10), repeat=2):
            gid = segment(a, b)
            assert shape(f"{a:+}{b:+}", style) == [gid, segment(b, b)]
            assert shape(f"{a}x{b}", style) == [segment(a, a), 23, segment(b, b)]
            assert shape(chr(0xE200 + gid - 31)) == [gid]
            name = tt.getGlyphName(gid)
            assert shape(chr(0x100000 + gid - 31)) == [gid]
            stroke = tt["glyf"][name]
            xy = stroke.coordinates
            assert [i for i, flag in enumerate(stroke.flags) if not flag & 1] == [1, 4, 7, 10]
            y, z = 300 + 50 * a, 300 + 50 * b
            # Same edge width and horizontal tangent at every join.
            assert list(xy[:2]) == [(0, y + 31), (60, y + 31)]
            assert list(xy[4:8]) == [(540, z + 31), (600, z + 31),
                                     (600, z - 31), (540, z - 31)]
            assert list(xy[10:12]) == [(60, y - 31), (0, y - 31)]
            layers = tt["COLR"].ColorLayers[name]
            assert [layer.colorID for layer in layers] == ([6, 23, 0] if offset else [23, 5])
            if offset:
                area = tt["glyf"][layers[0].name].coordinates
                assert list(area) == [(0, y), (60, y), (120, y + int((z-y)/9)),
                                      (480, z - int((z-y)/9)), (540, z), (600, z),
                                      (600, -184), (0, -184)]
        assert shape("-9+90x7-5", style) == [
            segment(-9, 9), segment(9, 0), segment(0, 0),
            23, segment(7, -5), segment(-5, -5),
        ]
    # U+E500 through U+E874 cover every extra tile, including the 825 candles.
    for cp in range(0xe500,0xe875):
        gid = 1114 + cp - 0xe500
        assert shape(chr(cp)) == [gid]
        name = tt.getGlyphName(gid)
        assert tt["COLR"].ColorLayers[name][-1].name == name
        glyph = tt["glyf"][name]
        assert 0 <= glyph.xMin < glyph.xMax <= 600
        assert -220 <= glyph.yMin < glyph.yMax <= 820
    for v in range(19):
        dot = tt["glyf"][tt.getGlyphName(1114 + v)]
        assert dot.coordinates[0][1] == 50 * v - 150
        assert tt["COLR"].ColorLayers[tt.getGlyphName(1114 + v)][0].colorID == 23
    for n in range(9):
        name = tt.getBestCmap()[0xe527 + n]
        layers = tt["COLR"].ColorLayers[name]
        assert [layer.colorID for layer in layers] == ([24] if not n else [5] if n == 8 else [24, 5])
        assert tt["glyf"][layers[0].name].coordinates[2][0] == 600
        assert tt["glyf"][name].coordinates[2][0] == (n or 8) * 75
    cp = 0xe53c
    for lo in range(9):
        for hi in range(lo, 9):
            for a, b in product(range(lo, hi + 1), repeat=2):
                name = tt.getBestCmap()[cp]
                candle = tt["glyf"][name]
                assert tt.getBestCmap()[0x100300 + cp - 0xe53c] == name
                assert (candle.xMin, candle.xMax) == (116, 484)
                assert candle.coordinates[6][0] - candle.coordinates[0][0] == 36
                assert (candle.yMin, candle.yMax) == (lo * 100 - 140, hi * 100 - 60)
                assert candle.coordinates[2][1] == min(a,b) * 100 - 118
                assert candle.coordinates[3][1] == max(a,b) * 100 - 82
                color = tt["COLR"].ColorLayers[name][0].colorID
                assert color == (7 if b > a else 8 if b < a else 2)
                cp += 1
    assert cp == 0xe875
    print("All 361 signed pairs per style, 885 tiles, gaps, cell mappings and six marks passed.")


if __name__ == "__main__":
    verify()
