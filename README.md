# [Try the Signal Mono playground ↗](https://signal-mono-nine.vercel.app/#playground)

[![Signal Mono renders the same signed digits as orange and blue bars, a cyan line, and a filled sparkline.](docs/signal-mono.png)](https://signal-mono-nine.vercel.app/)

<p align="center">
  <a href="https://signal-mono-nine.vercel.app/SignalMonoCharts.ttf"><strong>Get the font</strong></a> &nbsp; · &nbsp;
  <a href="#try-it">Try it</a> &nbsp; · &nbsp;
  <a href="#one-string-three-charts">HTML example</a> &nbsp; · &nbsp;
  <a href="#ghostty">Ghostty</a> &nbsp; · &nbsp;
  <a href="#build-from-source">Build from source</a>
</p>

**Signal Mono** turns signed digits into tiny charts that sit on a line of text. Select a sparkline, copy it into a text editor, and you get the original numbers.

The font generator is written with [Blood](https://blood-lang.org/). The font handles bars, lines, and filled sparklines with OpenType features alone. The interactive examples use JavaScript for input, syntax colors, and layouts such as trace waterfalls and CPU flame graphs. All examples use local sample data.

## Try it

Open the [playground](https://signal-mono-nine.vercel.app/#playground) and select **Line**. Enter `-6 -3 0 5 9 x 4 -2`. The line crosses zero and stops at the gap. Select **Copy HTML** to use the result on your site.

**What do I need?** The browser demo needs no installation or account. It loads Ghostty WebAssembly only when you select **Ghostty**. Try `line -6 -3 0 5 9 x 4 -2` there. The terminal runs demo commands in the browser.

For your own HTML, put the [font file](SignalMonoCharts.ttf) beside the page. Signed bars, lines, and sparklines need only that file and an app with OpenType support. For the other charts, **Copy HTML** gives you the special characters that the font needs.

To try the examples offline, clone the repository and open the preview.

```sh
git clone https://github.com/cyriltovena/signal-mono.git
cd signal-mono
open preview.html
```

On macOS, `open` starts the browser. On other systems, open [preview.html](preview.html) directly. Select **Latency trend** and change a positive value to a negative one. Watch the line cross zero and the sparkline below it update.

![Eight charts from the browser demo, including signed dots, a heat strip, a histogram, a gauge, a state timeline, and candlesticks.](docs/charts.png)

## One string, three charts

Save this HTML beside `SignalMonoCharts.ttf`, or open the [complete example](example.html). The same text produces all three charts. Only the font feature changes.

```html
<style>
  @font-face {
    font-family: Signal;
    src: url("./SignalMonoCharts.ttf") format("truetype");
  }
  .chart { font: 35px/1.4 Signal; white-space: nowrap; letter-spacing: 0; }
  .line  { font-feature-settings: "ss01"; }
  .spark { font-feature-settings: "ss02"; }
</style>

<div class="chart">13258620-3-7-5-13641-20</div>
<div class="chart line">13258620-3-7-5-13641-20</div>
<div class="chart spark">13258620-3-7-5-13641-20</div>
```

Each digit is one sample from **−9 to 9**. A sign belongs to the digit that follows it. For example, `3-20x5` means **3, −2, 0, missing, 5**. The `x` breaks the line. The final sample stays level for one cell.

Apply the font only to the chart. Keep units, labels, and ordinary numbers in your text font. To add the Grafana mark beside a label, use `<span class="chart">&#xE114;</span>`.

## Ghostty

On macOS, install Ghostty, Node.js, and the Xcode Command Line Tools. Run the launcher from the repository root.

```sh
./ghostty.zsh
```

It registers the font for this login session and opens a separate window. Your Ghostty preferences stay unchanged. Use `./ghostty.zsh 14` for a smaller font.

In **1 Charts**, enter one command per line. The terminal takes up to 18 space-separated samples. Use `x` for missing data.

| Try this | What to look for |
| --- | --- |
| `bars -8 -4 0 2 5 9 6 1 -3` | Negative bars extend below zero. |
| `line 3 5 +9 0 -4 -7 x 2` | The latency line and filled sparkline share a gap. |
| `dots -4 0 3 6 -1` | Each point shows one measurement. |
| `heat 0 2 4 6 8 9` | Higher error counts produce brighter cells. |
| `hist 0 2 4 7 9 8 3 1` | Each digit gives the count in one bucket. |
| `gauge 73` | The fill covers 73% of the track, rounded to the nearest eighth of a cell. |
| `state U U D F x U` | Up, up, degraded, down, unknown, up. |
| `candles 1403 3514 4625 7845` | Each group gives open, high, low, and close on a scale from 0 to 8. |

Type `logo` to see all six product marks. Enter a view number to switch views. Use `reset` in Charts or Profiles to restore the example. Type `q` to quit.

### Follow a call through the CPU profile

Open **5 Profiles** or launch it directly with `./ghostty.zsh profiles`.

![Inverted CPU flame graph. The query branch accounts for 50 of 100 samples. Its scan branch reaches copy through chunks and inflate.](docs/flame-graph.png)

Start at `main` and follow `handle` into `query`. Type `zoom query` to expand that branch. Of its 50 samples, 32 pass through `scan` and 18 through `sort`. Type `up` to return to the caller, `flip` to put the root at the bottom, or `reset` to restore the full graph.

**Total** counts samples in a function and its child calls. **Self** counts only samples in the function itself. The table ranks functions by self samples. In the browser, select any frame to zoom and use the call path to go back.

### Explore the other views

- **2 Logs** — Paste `WARN status=429 duration=310ms trace_id=4bf92f3577b34da6a3ce929d0e0e4736` to highlight the fields.
- **3 Queries** — Try `PromQL sum(rate(requests_total[5m]))`, `LogQL {service="checkout"} |= "timeout"`, or `TraceQL { duration > 250ms }`. The demo colors common tokens. It does not validate or run queries.
- **4 Traces** — Follow a 480 ms checkout request. The horizontal position gives each span’s start time. Its width gives the duration.
- **6 Alerts** — Compare `FIRING`, `PENDING`, and `RESOLVED` beside their recent samples.

## How the font works

[Blood](https://blood-lang.org) writes the TrueType tables directly. [The generator](main.blood) builds the outlines and color layers. [The line code](charts.blood) defines a segment for every pair of signed levels. That gives **19 × 19 = 361** possible joins per style.

In a browser, OpenType combines each sign with its digit, then selects the segment that reaches the next sample. In Ghostty, [the encoder](signal.js) selects one character per cell so the terminal cursor stays aligned. The [terminal demo](session.js) uses colored text backgrounds for flame graph labels and the font for the bars below them.

<details>
<summary><strong>Character map and renderer notes</strong></summary>

Ghostty uses precomposed characters for one sample per cell. The normal
terminal font handles ordinary letters and digits. Renderers without color
font support can omit the area fill or the baseline.

| Code points | Meaning |
| --- | --- |
| U+E100–E112 | Signed bars. Add the signed value to U+E109. |
| U+E113 | Gap |
| U+E114–E119 | Grafana, Loki, Tempo, Mimir, Alloy, Pyroscope |
| U+100000–100168 | Line. Offset = 19 × (start + 9) + end + 9. |
| U+100169–1002D1 | Filled sparkline with the same offset |
| U+E500–E512 | Signed dots |
| U+E513–E51C | Heat levels |
| U+E51D–E526 | Histogram heights |
| U+E527–E52F | Gauge fill in eighths of a cell |
| U+E530–E53B | State, span and stack frame blocks |
| U+100300–100638 | Valid candles in low, high, open, close enumeration order |

The original line and sparkline range U+E200–E4D1 and candle range
U+E53C–E874 remain aliases. Ghostty 1.4 applies icon alignment rules to
some of these characters. Use the table above to preserve chart alignment.
The signed charts share a zero line. Sparkline fills extend to the bottom
of the chart, including negative values. A gap interrupts the chart.

</details>

## Build from source

The generator uses the Blood standard library. The project was tested with Blood 0.0.20, Node.js 23, and Ghostty 1.4 on Apple Silicon.

```sh
blood check
blood test
blood run
node --test signal.test.js
```

`blood run` writes `SignalMonoCharts.ttf`. Open the demo again after a rebuild so the browser loads the new font.

<details>
<summary><strong>Verify the binary and the terminal layout</strong></summary>

```sh
blood lint
blood build
./signal_mono
uv run --with fonttools --with uharfbuzz python verify.py
./ghostty.zsh --test
```

Python is optional. It checks the emitted font independently, including
signed pairs, gap boundaries, palette indices, glyph bounds and candle ranges.

On macOS, the last command runs CoreText pixel checks and opens three
temporary Ghostty windows at 14, 19 and 23 points. It checks font selection
and reads the cursor position after each chart. The pixel checks use
CoreText directly and do not capture the Ghostty window.

</details>

### Run the playground locally

Use the compiled font from the repository. Build the static site and serve it on the loopback address.

```sh
npm ci
npm test
npm run build
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [the local playground](http://127.0.0.1:8000/#playground).

## License and credits

The original Signal Mono code and font use the [Apache License 2.0](LICENSE).
The site includes [third-party license notices](https://signal-mono-nine.vercel.app/licenses.txt) for Ghostty, ghostty-web, IBM Plex Mono, and Manrope.

The single-color icons are simplified outlines of Grafana Labs marks.
The Grafana, Loki, Tempo, Mimir and Pyroscope sources come from the
grafana/grafana checkout at c2bd641868c, under public/img and
public/app/plugins/datasource. The [Alloy mark](https://a-us.storyblok.com/f/1022730/b9325022c9/oss-alloy-logo.svg)
comes from the [Alloy product page](https://grafana.com/oss/alloy-opentelemetry-collector/).
These marks belong to Grafana Labs.
