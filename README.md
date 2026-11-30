# Squint

![app](https://img.shields.io/badge/app-one%20HTML%20file-blue)
![dependencies](https://img.shields.io/badge/runtime%20deps-0-success)
![network](https://img.shields.io/badge/network%20calls-0-success)
![languages](https://img.shields.io/badge/languages-English%20%2F%20%E4%B8%AD%E6%96%87-blue)
![last commit](https://img.shields.io/github/last-commit/Guannings/squint)

> **Display blind-test toolkit.** Five small browser games that check whether
> your eyes can actually use what a better display offers — shadow detail,
> wide colour, refresh rate, reaction delay, frame time. One HTML file, zero
> dependencies, nothing loaded from the internet. Put two screens side by
> side and let your eyes, not the spec sheet, pick the winner.

## Why this exists

This project started with the display blind test in
[this video by 壹加壹 (1+1)](https://youtu.be/7wxW3ETn_L4): run the same
perceptual games on two screens and see which one your eyes actually prefer.
The program shown there is no longer available, so Squint is an independent
rebuild with its own design, wording, levels and test content.

A spec sheet tells you what a panel can emit; it doesn't tell you what *you*
can see on it, in your room, at your seating distance. Squint turns that
question into five scoreable games.

## What's in the box

Open `index.html` and pick a test:

| # | Test | What you do | What it probes |
|---|------|-------------|----------------|
| 1 | **Contrast** | Read digits drawn a few code values above black or below white. Ten levels, from 6/255 down to 0.5/255, with more digits each time. Three look-only screens: a white patch covering 5–100% of the field, halo patterns and, on an HDR screen, a patch that asks for 2–16× normal white. | Shadow and highlight detail, backlight blooming, HDR peak brightness |
| 2 | **Colour** | Find the one disc whose colour sits just outside sRGB. The grid grows from 3×3 to 8×8; three tries per level. | Wide-colour (Display P3) coverage |
| 3 | **Motion** | Read scrolling text. An optional second lane redraws on every 2nd or 4th frame, so half and quarter refresh rate sit next to the real thing. | Refresh rate, motion clarity |
| 4 | **Reflex** | Five start lights come on; react when they go out. | Reaction time, including the screen's own delay |
| 5 | **Flash** | A word shows for 1–20 frames. Pick it out of six lookalikes. | Frame time |

## Quickstart

```bash
git clone https://github.com/Guannings/squint.git
```

Then open `index.html` in a browser — that's it. No build step, no server,
no network calls (or skip the clone entirely: download `index.html` and
double-click it). Tested in Chrome. English by default, with a 中文 switch.
Best scores are kept in the browser's local storage and nowhere else.

## Reading the results

> [!IMPORTANT]
> Squint is a **comparison tool**. A score on one screen means little; the
> same test on two screens tells you something.

- Keep the room light, brightness and seating distance the same, and
  alternate screens (A, B, A, B) so practice does not favour one of them.
- **Colour:** on an sRGB screen the odd disc is clipped to exactly the same
  pixel value as the others, so clearing a level there is luck (three tries
  out of nine discs on level 1).
- **Motion:** on a 120 Hz screen, "vs half rate" shows what 60 Hz looks like
  on the same panel.
- **Reflex:** screens differ by a few milliseconds; your own spread is far
  larger. Only trust a gap that holds over many alternating rounds. Anything
  under 100 ms counts as a jump start.
- **Flash:** compare at equal milliseconds, not equal frames. Two frames at
  120 Hz last as long as one frame at 60 Hz.
- **HDR peak:** step up from Normal white. The last step that still looks
  clearly brighter is roughly the screen's limit; the true figure lies
  between it and the step below. Then grow the patch and watch whether it
  dims. The steps are multiples of each screen's own normal white, not
  nits, and dimming a screen raises its multiple: match the two screens'
  normal white before comparing numbers, or judge the top steps side by
  side. Look at this screen last, or wait about 20 seconds after leaving
  it, because a display can stay in its HDR mode for a while after the
  patch is gone.

## Limits

- The games are SDR. Only the HDR peak screen goes above normal white, and
  it only appears when the browser reports an HDR screen and can draw to it
  (checked in Chrome and Safari on macOS).
- A page can ask for a multiple of normal white, not for a brightness in
  nits, and it cannot read how much room the screen has left. That is why
  the HDR screen is for looking, not scoring.
- The refresh rate, colour gamut and HDR flag in the corner are what the
  browser reports to the page, which can be less than the panel is capable
  of.

## How it works

- **Contrast** paints digits on a canvas at exact 8-bit values; fractional
  steps are dithered between two neighbouring values. Positions come from a
  per-level seed and the current field size, so digits never overlap and
  survive a window resize.
- **HDR peak** clears a WebGPU canvas (16-bit float, extended tone mapping)
  to a value above 1.0. A step asks for a multiple of normal white in
  linear light, encoded through the sRGB curve; what a screen shows beyond
  its current limit is up to the browser and the system. Where WebGPU
  cannot do that, one embedded full-scale PQ image stands in and the
  browser maps it to the screen's peak.
- **Colour** pairs an sRGB colour on the gamut edge with a Display P3 colour
  that clips back to that same sRGB value. Difficulty is the OKLab distance
  between the two.
- **Motion** moves both lanes at the same speed and updates the second
  lane's position on every Nth animation frame.
- **Reflex** times from the animation frame that switches the lights off to
  the input event.
