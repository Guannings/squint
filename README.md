# Squint

![app](https://img.shields.io/badge/app-one%20HTML%20file-blue)
![dependencies](https://img.shields.io/badge/runtime%20deps-0-success)
![network](https://img.shields.io/badge/network%20calls-0-success)
![languages](https://img.shields.io/badge/languages-English%20%2F%20%E4%B8%AD%E6%96%87-blue)
[![tests](https://github.com/Guannings/squint/actions/workflows/test.yml/badge.svg)](https://github.com/Guannings/squint/actions/workflows/test.yml)
![last commit](https://img.shields.io/github/last-commit/Guannings/squint)

> **A display test for your own eyes.** Five small scored games that check
> whether your eyes can actually use what a better display offers — shadow
> detail, wide colour, refresh rate, reaction delay, frame time. One HTML
> file, zero dependencies, nothing loaded from the internet. Put two screens
> side by side and let your eyes, not the spec sheet, pick the winner.

**Play it in the browser: <https://guannings.github.io/squint/>**

![The Colour test: twenty-five yellow discs on a dark field, with the best scores listed in the rail on the left](docs/squint.png)

*One of these discs is a different colour. A screenshot is sRGB, so it
cannot show you which.*

## Why this exists

This project started with the display blind test in
[this video by 壹加壹 (1+1)](https://youtu.be/7wxW3ETn_L4): run the same
perceptual games on two screens and see which one your eyes actually prefer.
The program shown there is no longer available, so Squint is an independent
rebuild with its own design, wording, levels and test content.

A spec sheet tells you what a panel can emit; it doesn't tell you what *you*
can see on it, in your room, at your seating distance. Squint turns that
question into five scored games.

## What's in the box

Open the page and pick a test:

| # | Test | What you do | What it probes |
|---|------|-------------|----------------|
| 1 | **Contrast** | Read digits drawn a few code values above black or below white. Ten levels, from 6/255 down to 0.5/255, with smaller digits and more of them as the levels go on (three at the start, six at the end). Three look-only screens: a white patch covering 5–100% of the field, halo patterns and, on an HDR screen, a patch that asks for 2–16× normal white. | Shadow and highlight detail, backlight blooming, HDR peak brightness |
| 2 | **Colour** | Find the one disc whose colour sits just outside sRGB. The grid grows from 3×3 to 8×8; three tries per level. | Wide-colour (Display P3) coverage |
| 3 | **Motion** | Read scrolling text. An optional second lane redraws on every 2nd or 4th frame, so half and quarter refresh rate sit next to the real thing. The lanes are labelled; the blind test takes the labels away, picks the held-back lane by chance and asks which lane is smoother, sixteen times. | Refresh rate, motion clarity |
| 4 | **Reflex** | Five start lights come on; react when they go out. | Reaction time, including the screen's own delay |
| 5 | **Flash** | A word shows for 1–20 frames. Pick it out of six lookalikes, one at a time or as a streak run at a fixed exposure. | Frame time |

## What the scores are

The rail keeps a score for each game: a best for four of them, and for
Motion the result of the last blind test. A score is kept together with the
conditions it was made under, and leaving out what is hard does not raise
it.

| Test | What is kept | By guessing alone |
|------|-----------------------|-------------------|
| **Contrast** | The highest level whose digits you typed: all of them, no others, in any order. Kept separately for Shadows and Highlights; the rail shows the higher of the two. Levels can be skipped, so a best says that level was read, not every level under it. | One try in 120 at levels 1–2 (three digits out of ten), one in 210 to 252 from level 3. |
| **Colour** | The highest level cleared in a game played from level 1 on a screen the browser reports as wide-colour. On any other screen the game still plays, says so under the grid, and keeps nothing. | Level 1 in one game out of 3, level 3 in one out of 85, level 5 in one out of about 5,900. |
| **Motion** | The result of the last blind test: in how many of 16 rounds you named the smoother lane, shown with the two rates and the speed it ran at. The last test, not the best one: a test repeated until it comes out well would say little. | 8 of 16 on average; 12 or more in one test out of 26, 13 or more in one out of 94. |
| **Reflex** | The lowest median of five starts in a row with no jump start between them. A press before the lights go out, or less than 100 ms after, is a jump start. | Pressing early is a jump start, and a jump start starts the five over. |
| **Flash** | The longest run of right answers at one exposure, kept per band of exposure (Easy from 120 ms, Steady from 60 ms, Hard from 30 ms, One blink below that) and per language. The exposure is locked during a run. A question left unanswered is a wrong answer. A word that a late frame kept on screen longer than asked is not counted. | One answer in 6; a run of three in one out of 216. |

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

Before you compare:

- Keep the room light, brightness and seating distance the same, use the
  same browser on both screens, and alternate screens (A, B, A, B) so
  practice does not favour one of them.
- Switch off what changes the picture by itself: automatic brightness,
  automatic colour modes (Night Shift, True Tone, Night light) and browser
  extensions that restyle pages.
- The rail keeps one set of bests per browser, not per screen. With two
  monitors on one computer, write each screen's results down as you go, or
  open the page for one of them in a private window, which starts with no
  bests.
- Look at the readout in the corner first. If it shows a lower refresh rate
  than the panel's, a power-saving mode or the system's display setting is
  holding it down. If it says frames are being dropped, close whatever is
  keeping the machine busy before you trust Motion or Flash.

Test by test:

- **Contrast:** dim the room and leave the screen at your usual brightness.
- **Colour:** on an sRGB screen the odd disc is clipped to exactly the same
  pixel value as the others, so clearing a level there is chance (three
  tries among nine discs on level 1). The page keeps no best there.
- **Motion:** on a 120 Hz screen, "vs half rate" shows what 60 Hz looks like
  on the same panel. The blind test then asks whether you can tell the two
  apart: it gives the count and how often guessing alone does as well. When
  guessing gets there less than one time in 20, you are probably seeing the
  difference. Take it once per setting; the best of several tries is no
  longer what that figure describes.
- **Reflex:** screens differ by a few milliseconds; your own spread is far
  larger, and the line under the lights shows it: the median and the range
  of every start in the session. The record is the best of however many
  sets of five you played, so it comes out lower the longer you play. Only
  trust a gap between two screens that holds over many alternating rounds.
- **Flash:** compare at equal milliseconds, not equal frames. Two frames at
  120 Hz last as long as one frame at 60 Hz. Bests are filed by
  milliseconds for that reason, and by language because the two word lists
  are not equally hard.
- **HDR peak:** step up from Normal white. The last step that still looks
  clearly brighter is roughly the screen's limit; the true figure lies
  between it and the step below. Then grow the patch and watch whether it
  dims. The steps are multiples of each screen's own normal white, not
  nits, and dimming a screen raises its multiple: match the two screens'
  normal white before comparing numbers, or judge the top steps side by
  side. Look at this screen last, or wait about 20 seconds after leaving
  it, because a display can stay in its HDR mode for a while after the
  patch is gone. The screen opens at Normal white every time.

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
- Colour assumes typical colour vision. With a colour-vision deficiency the
  odd disc can be hard or impossible to find in some hues on any screen, so
  a low best there says nothing about the display.
- A page sees the times of the frames the browser gives it, not the panel.
  Flash checks those times and leaves out a word they show stayed up too
  long. What the panel then did with the frame (its response time, its
  backlight) is outside what a page can measure.
- A Reflex time holds the screen's delay and also the mouse's or
  keyboard's and the browser's. Use the same mouse or keyboard on both
  screens to keep that part equal.
- The blind test sets full rate against half or a quarter of it on one
  screen. It says whether you can see that difference on this panel, not
  which of two panels is the better one.
- Scores live in one browser on one machine. Clearing the site's data
  clears them.

## How it works

- **This screen** reads the refresh rate from the animation frames of the
  last second: 1000 over their mean gap, with late frames left out. Some
  browsers round frame times to a whole millisecond; a mean over a second
  absorbs that, a single gap or the median gap does not (a 120 Hz screen
  would read 125).
- **Contrast** paints digits on a canvas at exact 8-bit values; fractional
  steps are dithered between two neighbouring values. Positions come from a
  per-level seed and the current field size, so digits never overlap and
  survive a window resize. Each digit's box is written whole and never read
  back from the field, so a browser that adds noise to what a page reads
  from its canvas cannot put that noise on the screen.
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
  lane's position on every Nth animation frame. In the blind test a coin
  flip per round decides which lane is the held-back one, each lane's text
  starts at a place of its own, and the text is hidden between rounds. The
  result is the exact binomial chance of that many right answers or more
  out of 16.
- **Reflex** times from the animation frame that switches the lights off to
  the input event.
- **Flash** shows the word on one animation frame and hides it N frames
  later, then compares the time between those two frames with N frame
  periods.

## Tests

```bash
node --test
```

Needs Node 22 or later and a Chrome or Chromium on the machine; nothing is
installed. The tests open `index.html` in a headless Chrome and replace the
page's clock, so each one decides when a frame arrives, how late it is and
how the browser rounds its time, and then plays the games through the
page's own buttons and keys. They run on every pull request. Of the HDR
peak screen only the level it opens at is covered: a headless Chrome reports
no HDR screen, so that test tells the page it has one, and nothing checks
what is drawn there.

## Licence

MIT. See [LICENSE](LICENSE).
