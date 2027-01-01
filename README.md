# Code Heart Bloom

A beating 3D heart covered in flowers, built from its own source code. A 27-second vertical video for Instagram.

The heart is made of 159,000 letters taken from the real code of this project. At the end, tiny digits form a portrait.

**Live:** [khumoyun-ben.github.io/code-heart-bloom](https://khumoyun-ben.github.io/code-heart-bloom/) (drawn live in your browser, press ▶)

**Video:** [output/code-heart-bloom.mp4](output/code-heart-bloom.mp4)

## Getting started

Node.js 22.12 or newer is required. Check yours with `node -v`.

```bash
npm install
npm run dev
```

The browser opens. Press ▶ to play.

## Files

| File | What it does |
|---|---|
| `src/timeline.js` | Timing, name, quote and camera. **Start here to change things.** |
| `src/letters.glsl.js` | Movement, colour and light of every letter (shader) |
| `src/scene.js` | Prepares the letters and draws one frame |
| `src/terminal.js` | The panel at the bottom: types the real code letter by letter |
| `src/post.js` | Glow, background, colour, film grain |
| `scripts/build-heart.js` | Builds the heart and the flowers from formulas |
| `public/portrait.jpg` | The photo used for the portrait |
| `scripts/make-audio.js` | Makes the sound with maths |
| `.github/workflows/pages.yml` | Publishes the website after every push to `main` |
| `scripts/render.js` | Saves the MP4 video (needs Google Chrome and ffmpeg) |

## Commands

```bash
npm run heart    # build the heart again
npm run audio    # make the sound again
npm run render   # save the video again
npm run build    # build the website into dist/
```

Delete the `output/frames` folder before a new render, otherwise the old frames are used.

## Built with

JavaScript, Three.js, WebGL (GLSL), Vite. Fonts: JetBrains Mono, Inter and Playfair Display (SIL Open Font License).

## Photo credit

`public/portrait.jpg`: [Emma Watson at the Cannes Film Festival 2013](https://commons.wikimedia.org/wiki/File:Emma_Watson_2,_2013.jpg) by Georges Biard, licensed under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0). Changes: converted to black and white, enlarged, background removed. The edited photo and the portrait in the video are shared under the same licence.

This is a fan work. Emma Watson is not connected with this video and has not endorsed it. The quote is not hers.
