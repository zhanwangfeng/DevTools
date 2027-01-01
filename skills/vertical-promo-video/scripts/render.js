#!/usr/bin/env node
/* Deterministic frame-by-frame renderer for ?promo=1 vertical videos. */
const { spawn } = require('child_process');
const { once } = require('events');
const fs = require('fs');
const path = require('path');

function loadPlaywright() {
  for (const id of ['playwright', '/Users/wangfengzhan/node_modules/playwright']) {
    try { return require(id); } catch (e) {}
  }
  throw new Error('playwright not found; install with npm i -D playwright');
}
const { chromium } = loadPlaywright();

const args = process.argv.slice(2);
const has = name => args.includes(name);
const val = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const HERE = path.resolve(val('--dir', process.cwd()));
const tl = JSON.parse(fs.readFileSync(path.join(HERE, 'timeline.js'), 'utf8')
  .replace(/^\s*window\.PROMO_TIMELINE\s*=\s*/, '').replace(/;\s*$/, ''));
const slug = val('--slug', 'intro');
const URL = val('--url', `http://127.0.0.1:18765/index.html?promo=1`);
const crf = val('--crf', '17');
const preview = has('--preview');
const times = args.filter(a => /^\d+(\.\d+)?$/.test(a)).map(Number);

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: tl.width, height: tl.height }, deviceScaleFactor: 1 });
  await page.route('**/*', route => {
    const u = route.request().url();
    if (/hm\.baidu\.com|googlesyndication|google-analytics|doubleclick/.test(u)) return route.abort();
    return route.continue();
  });
  page.on('pageerror', err => console.error('PAGE ERROR:', err.message));
  await page.goto(URL, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.__promoSeek === 'function');

  if (preview) {
    const dir = path.join(HERE, 'preview');
    fs.mkdirSync(dir, { recursive: true });
    const list = times.length ? times : tl.scenes.map(s => s.start + (s.end - s.start) * 0.5);
    for (const t of list) {
      await page.evaluate(ms => window.__promoSeek(ms), t);
      const out = path.join(dir, `t_${String(t).replace('.', '_')}.png`);
      await page.screenshot({ path: out, type: 'png' });
      console.log('saved', out);
    }
    await browser.close();
    return;
  }

  const fps = tl.fps, totalFrames = Math.ceil(tl.duration * fps);
  const rawOut = path.join(HERE, `${slug}_vertical_raw.mp4`);
  const finalOut = path.join(HERE, `${slug}_vertical.mp4`);
  const ff = spawn('ffmpeg', [
    '-y', '-v', 'warning',
    '-f', 'image2pipe', '-vcodec', 'png', '-framerate', String(fps), '-i', '-',
    '-i', path.join(HERE, 'audio', 'voiceover.wav'),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', crf, '-pix_fmt', 'yuv420p',
    '-profile:v', 'high', '-level', '4.2', '-r', String(fps),
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
    '-shortest', '-movflags', '+faststart', rawOut
  ], { stdio: ['pipe', 'inherit', 'inherit'] });

  const t0 = Date.now();
  for (let i = 0; i < totalFrames; i++) {
    await page.evaluate(ms => window.__promoSeek(ms), i / fps);
    const buf = await page.screenshot({ type: 'png' });
    if (!ff.stdin.write(buf)) await once(ff.stdin, 'drain');
    if (i % 150 === 0) console.log(`frame ${i}/${totalFrames} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  }
  ff.stdin.end();
  await once(ff, 'close');
  await browser.close();
  console.log(`Rendered in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

  if (has('--no-normalize')) {
    fs.renameSync(rawOut, finalOut);
  } else {
    await new Promise((resolve, reject) => {
      const norm = spawn('ffmpeg', [
        '-y', '-v', 'error', '-i', rawOut,
        '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11',
        '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
        '-movflags', '+faststart', finalOut
      ], { stdio: 'inherit' });
      norm.on('close', code => code === 0 ? resolve() : reject(new Error('loudnorm failed')));
    });
    fs.unlinkSync(rawOut);
  }
  console.log('DONE', finalOut);
})();
