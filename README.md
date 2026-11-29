# Squint

Five small browser games that check whether your eyes can actually use what a better display offers.

One HTML file, no dependencies, nothing loaded from the internet. Open `index.html` in a browser and play (tested in Chrome). English by default, with a 中文 switch.

## The five tests

| # | Test | What you do | What it probes |
|---|------|-------------|----------------|
| 1 | **Contrast** | Read digits drawn a few code values above black or below white. Ten levels, from 6/255 down to 0.5/255, with more digits each time. Two look-only screens: a white patch covering 5–100% of the field, and halo patterns. | Shadow and highlight detail, backlight blooming |
| 2 | **Colour** | Find the one disc whose colour sits just outside sRGB. The grid grows from 3×3 to 8×8; three tries per level. | Wide-colour (Display P3) coverage |
| 3 | **Motion** | Read scrolling text. An optional second lane redraws on every 2nd or 4th frame, so half and quarter refresh rate sit next to the real thing. | Refresh rate, motion clarity |
| 4 | **Reflex** | Five start lights come on; react when they go out. | Reaction time, including the screen's own delay |
| 5 | **Flash** | A word shows for 1–20 frames. Pick it out of six lookalikes. | Frame time |

## Reading the results

Squint is a comparison tool. A score on one screen means little; the same test on two screens tells you something.

- Keep the room light, brightness and seating distance the same, and alternate screens (A, B, A, B) so practice does not favour one of them.
- **Colour:** on an sRGB screen the odd disc is clipped to exactly the same pixel value as the others, so clearing a level there is luck (three tries out of nine discs on level 1).
- **Motion:** on a 120 Hz screen, "vs half rate" shows what 60 Hz looks like on the same panel.
- **Reflex:** screens differ by a few milliseconds; your own spread is far larger. Only trust a gap that holds over many alternating rounds. Anything under 100 ms counts as a jump start.
- **Flash:** compare at equal milliseconds, not equal frames. Two frames at 120 Hz last as long as one frame at 60 Hz.

## Limits

- SDR only. It cannot show HDR peak brightness.
- The refresh rate and colour gamut in the corner are what the browser reports to the page, which can be less than the panel is capable of.
- Best scores are kept in the browser's local storage and nowhere else.

## How it works

- **Contrast** paints digits on a canvas at exact 8-bit values; fractional steps are dithered between two neighbouring values. Positions come from a per-level seed and the current field size, so digits never overlap and survive a window resize.
- **Colour** pairs an sRGB colour on the gamut edge with a Display P3 colour that clips back to that same sRGB value. Difficulty is the OKLab distance between the two.
- **Motion** moves both lanes at the same speed and updates the second lane's position on every Nth animation frame.
- **Reflex** times from the animation frame that switches the lights off to the input event.

## Credit

The idea comes from the display blind test in [this video by 壹加壹 (1+1)](https://youtu.be/7wxW3ETn_L4). The program shown there is no longer available. Squint is an independent rebuild with its own design, wording, levels and test content.
