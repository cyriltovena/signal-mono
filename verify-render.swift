// Test the CoreText alpha mask at 2x scale. The terminal clips to the
// base glyph bounds before it draws the color layers.
import CoreText
import Foundation

for size in [14, 19, 23] {
    let em = 2 * size
    let font = CTFontCreateWithName("SignalMonoCharts-Regular" as CFString, CGFloat(em), nil)
    let menlo = CTFontCreateWithName("Menlo" as CFString, CGFloat(em), nil)
    var letter: UniChar = 65
    var glyph: CGGlyph = 0
    CTFontGetGlyphsForCharacters(menlo, &letter, &glyph, 1)
    let advance = CTFontGetAdvancesForGlyphs(menlo, .horizontal, &glyph, nil, 1)
    let width = Int(advance.rounded())
    let height = em * 2

    func render(_ code: Int) -> [[UInt8]] {
        let chars = Array(String(Unicode.Scalar(code)!).utf16)
        var glyphs = [CGGlyph](repeating: 0, count: chars.count)
        precondition(CTFontGetGlyphsForCharacters(font, chars, &glyphs, chars.count))
        let bounds = CTFontGetBoundingRectsForGlyphs(font, .horizontal, &glyphs, nil, 1)
        let ctx = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8,
                            bytesPerRow: width, space: CGColorSpaceCreateDeviceGray(),
                            bitmapInfo: CGImageAlphaInfo.alphaOnly.rawValue)!
        ctx.setShouldSmoothFonts(false)
        ctx.setAllowsFontSubpixelQuantization(false)
        ctx.setAllowsFontSubpixelPositioning(true)
        var pos = CGPoint(x: (Double(width) - advance) / 2, y: CGFloat(em))
        ctx.clip(to: bounds.offsetBy(dx: pos.x, dy: pos.y).integral)
        CTFontDrawGlyphs(font, &glyphs, &pos, 1, ctx)
        let data = ctx.data!.assumingMemoryBound(to: UInt8.self)
        return (0..<width).map { x in (0..<height).map { y in data[y * width + x] } }
    }

    for base in [0x100000, 0x100169] {
        for pair in 0..<361 {
            let columns = render(base + pair)
            let start = pair / 19, end = pair % 19
            for (x, level) in [(0, start), (width - 1, end)] {
                let y = Double(em) * (1.15 - Double(level) * 0.05)
                let row = Int(y)
                precondition(columns[x][row] > 120, "Missing endpoint at \(size) pt, pair \(pair)")
            }
            if base == 0x100169 && min(start, end) > 2 {
                let bottom = Int(Double(em) * 1.13)
                precondition(columns.allSatisfy { $0[bottom] > 15 }, "Missing sparkline fill")
            }
        }
    }
    for n in 0...8 {
        let columns = render(0xe527 + n)
        let middle = Int(Double(em) * 0.7)
        precondition(columns.allSatisfy { $0[middle] > 20 }, "Gap in gauge track")
        let lit = columns.filter { $0[middle] > 155 }.count
        precondition(abs(Double(lit) - Double(n * width) / 8) < 1.1, "Incorrect gauge width")
    }
    print("\(size) pt CoreText endpoints, fills and gauges passed")
}
