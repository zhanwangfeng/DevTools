/* Pokémon Digital Rip, synthesized sound effects (Web Audio API).
   No audio files: the foil tear, whoosh, flip ticks, and hit chime are all
   generated in the browser, so nothing is hotlinked or licensed. */
const SFX = (() => {
  let ctx = null, master = null;
  let muted = localStorage.getItem("pdr_muted") === "1";
  let noise = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      // Gentle limiter on the master bus: overlapping bells used to sum past full scale and clip.
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
      master.connect(comp); comp.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function noiseBuffer() {
    if (noise) return noise;
    const len = Math.floor(ctx.sampleRate * 1.5);
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return noise;
  }

  function noiseSrc() {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuffer();
    s.loop = true;
    return s;
  }

  // The foil rip: bright band-passed noise, swept up, with a jagged random
  // amplitude curve on top, that raggedness is the crinkle you hear.
  function tear() {
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime, dur = 0.6;
    const src = noiseSrc();
    const hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 900;
    const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(1400, t0);
    bp.frequency.exponentialRampToValueAtTime(3600, t0 + dur);
    const g = c.createGain();
    // ragged crinkle envelope
    const steps = 26, curve = new Float32Array(steps);
    for (let i = 0; i < steps; i++) {
      const env = Math.pow(1 - i / steps, 1.4);        // overall decay
      curve[i] = env * (0.35 + Math.random() * 0.65);  // random crackle
    }
    curve[0] = 0.9;
    g.gain.setValueCurveAtTime(curve, t0, dur);
    src.connect(hp); hp.connect(bp); bp.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.02);
    src.onended = () => { try { src.disconnect(); g.disconnect(); } catch (e) {} };
  }

  // Soft air as the cards slide up out of the pack.
  function whoosh() {
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime, dur = 0.5;
    const src = noiseSrc();
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 0.7;
    lp.frequency.setValueAtTime(300, t0);
    lp.frequency.exponentialRampToValueAtTime(1700, t0 + dur * 0.5);
    lp.frequency.exponentialRampToValueAtTime(400, t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.22, t0 + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(lp); lp.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.02);
    src.onended = () => { try { src.disconnect(); g.disconnect(); } catch (e) {} };
  }

  // A short tick per card flip; pitch rises through the cascade for tension.
  function flip(i, n) {
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime;
    const src = noiseSrc();
    const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 6;
    bp.frequency.value = 1600 + (n ? (i / n) : 0) * 2600;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.14, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07);
    src.connect(bp); bp.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + 0.09);
    src.onended = () => { try { src.disconnect(); g.disconnect(); } catch (e) {} };
  }

  function bell(freq, t0, dur, gain) {
    const partials = [1, 2, 3, 4.2];
    partials.forEach((p, idx) => {
      const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = freq * p;
      const g = ctx.createGain();
      const amp = gain / (idx + 1);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(amp, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.02);
      o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (e) {} };
    });
  }

  // A soft silver ding for a plain Rare / Rare Holo, pleasant but clearly
  // a notch below the gold hit chime.
  function shine() {
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime;
    bell(1174.66, t0, 0.55, 0.20);        // D6
    bell(1567.98, t0 + 0.05, 0.45, 0.10); // G6 sparkle
  }

  // The reward: a rising bell arpeggio; a real hit gets a bigger, brighter one.
  // One big reward chime at a time: a second finale/god inside the window is dropped, so a card flip, the
  // hit cinematic, a celebration banner and the box summary can't pile four arpeggios on top of each other.
  let lastBig = -10;
  function bigGate(c, win) { if (c.currentTime - lastBig < (win || 1.2)) return false; lastBig = c.currentTime; return true; }
  function finale(big) {
    const c = ensure(); if (!c) return;
    if (!bigGate(c)) return;
    const t0 = c.currentTime;
    const notes = big ? [659.25, 987.77, 1318.5, 1975.5] : [587.33, 880];
    const dur = big ? 1.4 : 0.8, gain = big ? 0.5 : 0.32;
    notes.forEach((f, i) => bell(f, t0 + i * 0.085, dur, gain));
    if (big) bell(2637, t0 + 0.34, 1.1, 0.16);   // extra shimmer on top
  }

  // God Pack fanfare: a bright ascending run with a shimmering top.
  function god() {
    const c = ensure(); if (!c) return;
    lastBig = c.currentTime;            // the fanfare owns the next moment; a finale right after it is dropped
    const t0 = c.currentTime;
    const run = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093];  // C-major climb
    run.forEach((f, i) => bell(f, t0 + i * 0.08, 0.9, 0.34));
    bell(2637, t0 + 0.62, 1.6, 0.2);      // sparkle
    bell(3136, t0 + 0.72, 1.4, 0.14);
  }

  // Punchy impact for a chase pull: a sub thump + a bright transient crack.
  function impact() {
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime;
    const o = c.createOscillator(); o.type = "sine";
    o.frequency.setValueAtTime(160, t0); o.frequency.exponentialRampToValueAtTime(44, t0 + 0.3);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.6, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.36);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + 0.38);
    o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (e) {} };
    const src = noiseSrc();
    const hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 2400;
    const ng = c.createGain();
    ng.gain.setValueAtTime(0.0001, t0); ng.gain.exponentialRampToValueAtTime(0.3, t0 + 0.005); ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
    src.connect(hp); hp.connect(ng); ng.connect(master); src.start(t0); src.stop(t0 + 0.17);
    src.onended = () => { try { src.disconnect(); ng.disconnect(); } catch (e) {} };
  }

  // A rising tension tone that builds anticipation before the tear.
  function riser(dur) {
    const c = ensure(); if (!c) return;
    dur = dur || 0.8; const t0 = c.currentTime;
    const o = c.createOscillator(); o.type = "sawtooth";
    o.frequency.setValueAtTime(110, t0); o.frequency.exponentialRampToValueAtTime(760, t0 + dur);
    const lp = c.createBiquadFilter(); lp.type = "lowpass";
    lp.frequency.setValueAtTime(360, t0); lp.frequency.exponentialRampToValueAtTime(2800, t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.11, t0 + dur * 0.75); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.06);
    o.connect(lp); lp.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.1);
    o.onended = () => { try { o.disconnect(); lp.disconnect(); g.disconnect(); } catch (e) {} };
  }

  // ---- grading slab reveal: the case snapping shut, the label printing, and the verdict ----
  function tone(freq, t0, dur, vol, type) {
    const c = ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
    o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (e) {} };
  }
  function slabClick() {   // a short, bright plastic snap with a little low body
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime, src = noiseSrc(), bp = c.createBiquadFilter(), g = c.createGain();
    bp.type = "bandpass"; bp.frequency.value = 2600; bp.Q.value = 1.4;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.5, t0 + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07);
    src.connect(bp); bp.connect(g); g.connect(master); src.start(t0); src.stop(t0 + 0.1);
    src.onended = () => { try { src.disconnect(); bp.disconnect(); g.disconnect(); } catch (e) {} };
    tone(180, t0, 0.09, 0.18, "triangle");
  }
  function labelPrint() {   // a quick run of printer ticks
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime;
    for (let i = 0; i < 7; i++) tone(1900 + (i % 2) * 300, t0 + i * 0.045, 0.025, 0.05, "square");
  }
  function verdict(kind) {   // "hit" chime, "near" soft note, "miss" low thud
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime;
    if (kind === "hit") { tone(880, t0, 0.35, 0.16); tone(1320, t0 + 0.09, 0.45, 0.14); tone(1760, t0 + 0.18, 0.55, 0.08); }
    else if (kind === "near") { tone(660, t0, 0.4, 0.13); tone(830, t0 + 0.1, 0.35, 0.08); }
    else { tone(110, t0, 0.35, 0.3, "triangle"); tone(82, t0 + 0.05, 0.4, 0.2); }
  }

  function peelTick() {   // one little crackle of film lifting off plastic
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime, src = noiseSrc(), hp = c.createBiquadFilter(), g = c.createGain();
    hp.type = "highpass"; hp.frequency.value = 3200 + Math.random() * 2500;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.12 + Math.random() * 0.1, t0 + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.035);
    src.connect(hp); hp.connect(g); g.connect(master); src.start(t0, Math.random()); src.stop(t0 + 0.05);
    src.onended = () => { try { src.disconnect(); hp.disconnect(); g.disconnect(); } catch (e) {} };
  }
  function peelOff() {   // the last of the film comes away: a soft crinkly swish
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime, src = noiseSrc(), bp = c.createBiquadFilter(), g = c.createGain();
    bp.type = "bandpass"; bp.Q.value = 0.9; bp.frequency.setValueAtTime(1800, t0); bp.frequency.exponentialRampToValueAtTime(5200, t0 + 0.28);
    g.gain.setValueAtTime(0.0001, t0);
    for (let i = 0; i < 9; i++) g.gain.linearRampToValueAtTime((0.08 + Math.random() * 0.16) * (1 - i / 10), t0 + 0.015 + i * 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.34);
    src.connect(bp); bp.connect(g); g.connect(master); src.start(t0); src.stop(t0 + 0.4);
    src.onended = () => { try { src.disconnect(); bp.disconnect(); g.disconnect(); } catch (e) {} };
  }

  // ---- the binder grade reveal (Oct 31 2026): a stamp that lands, film that crackles, a tone that rises as you peel ----
  // The stamp: a short air whoosh, then contact (sub thump + wooden body + rubber smack + a tiny room echo).
  // A 10 adds a bright bell shimmer, a 9 to 9.5 a soft glassy pair; lower grades are just the warm thump.
  function stampDown(tier) {
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime, big = tier === "gem" || tier === "great";
    noiseHit(t0, 0.06, "lowpass", 2400, 700, 0.07, 0.7);                       // the air just before it lands
    const o = c.createOscillator(), g = c.createGain(); o.type = "sine";
    o.frequency.setValueAtTime(big ? 130 : 110, t0 + 0.02); o.frequency.exponentialRampToValueAtTime(38, t0 + 0.42);
    g.gain.setValueAtTime(0.0001, t0 + 0.02); g.gain.exponentialRampToValueAtTime(big ? 0.75 : 0.5, t0 + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.46);
    o.connect(g); g.connect(master); o.start(t0 + 0.02); o.stop(t0 + 0.5);
    o.onended = () => { try { o.disconnect(); g.disconnect(); } catch (e) {} };
    const b = c.createOscillator(), bg = c.createGain(); b.type = "triangle";      // wooden body
    b.frequency.setValueAtTime(240, t0 + 0.02); b.frequency.exponentialRampToValueAtTime(120, t0 + 0.14);
    bg.gain.setValueAtTime(0.0001, t0 + 0.02); bg.gain.exponentialRampToValueAtTime(0.28, t0 + 0.026); bg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
    b.connect(bg); bg.connect(master); b.start(t0 + 0.02); b.stop(t0 + 0.2);
    b.onended = () => { try { b.disconnect(); bg.disconnect(); } catch (e) {} };
    noiseHit(t0 + 0.02, 0.05, "bandpass", 1900, 900, 0.32, 1.1);                 // rubber smack
    noiseHit(t0 + 0.02, 0.12, "lowpass", 900, 200, 0.22, 0.7);
    noiseHit(t0 + 0.09, 0.09, "lowpass", 700, 200, 0.06, 0.7);                   // a little room echo
    if (tier === "gem") { lastBig = c.currentTime; [1568, 2093, 2637, 3136].forEach((f, i) => bell(f, t0 + 0.14 + i * 0.07, 1.4, 0.16 - i * 0.025)); }
    else if (tier === "great") { bell(1318.5, t0 + 0.14, 1.1, 0.12); bell(1760, t0 + 0.24, 1.1, 0.08); }
  }
  // film crackle while peeling: two layers, a touch brighter the further it comes off
  function peelCrackle(p) {
    const c = ensure(); if (!c) return;
    const t0 = c.currentTime, k = Math.max(0, Math.min(1, p || 0));
    noiseHit(t0, 0.03 + Math.random() * 0.02, "highpass", 2800 + k * 1800 + Math.random() * 1500, 6000, 0.1 + Math.random() * 0.08, 0.7);
    if (Math.random() < 0.5) noiseHit(t0 + 0.01, 0.04, "bandpass", 900 + Math.random() * 500, 600, 0.05, 1.5);   // the sticky lift
  }
  // a soft tone that rises with the peel (set(p) as the film comes off, stop() when you let go)
  function peelRise() {
    const c = ensure(); if (!c) return null;
    const t0 = c.currentTime, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = "sine"; o2.type = "triangle"; lp.type = "lowpass"; lp.frequency.value = 1400;
    o.frequency.setValueAtTime(220, t0); o2.frequency.setValueAtTime(330, t0);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.035, t0 + 0.12);
    o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(master); o.start(t0); o2.start(t0);
    let done = false;
    return {
      set(p) { if (done) return; const k = Math.max(0, Math.min(1, p)), now = c.currentTime;
        o.frequency.setTargetAtTime(220 * Math.pow(2, k * 1.6), now, 0.05); o2.frequency.setTargetAtTime(330 * Math.pow(2, k * 1.6), now, 0.05);
        g.gain.setTargetAtTime(0.03 + k * 0.05, now, 0.06); },
      stop() { if (done) return; done = true; const now = c.currentTime;
        g.gain.setTargetAtTime(0.0001, now, 0.05); o.stop(now + 0.3); o2.stop(now + 0.3);
        o.onended = () => { try { o.disconnect(); o2.disconnect(); lp.disconnect(); g.disconnect(); } catch (e) {} }; },
    };
  }

  // Trophy Room effects (room-fx.js)
  function noiseHit(t0, dur, type, f0, f1, vol, q) {
    const c = ctx, src = noiseSrc(), f = c.createBiquadFilter(); f.type = type; f.Q.value = q || 0.8;
    f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + Math.min(0.03, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master); src.start(t0); src.stop(t0 + dur + 0.02);
    src.onended = () => { try { src.disconnect(); f.disconnect(); g.disconnect(); } catch (e) {} };
  }
  function vaultDoor() {   // the wheel's clunks, then a long low swing
    const c = ensure(); if (!c) return; const t0 = c.currentTime;
    [0, 0.18, 0.36].forEach((d, i) => { tone(90 - i * 8, t0 + d, 0.12, 0.18, "square"); noiseHit(t0 + d, 0.08, "lowpass", 900, 300, 0.12); });
    noiseHit(t0 + 0.62, 1.1, "lowpass", 260, 90, 0.16, 0.6);
  }
  function shutter() {     // a camera: two quick clicks
    const c = ensure(); if (!c) return; const t0 = c.currentTime;
    noiseHit(t0, 0.035, "highpass", 3000, 5000, 0.12); noiseHit(t0 + 0.07, 0.03, "highpass", 2500, 4200, 0.09);
  }
  function drawer(open) {  // wood sliding on wood, then a soft knock at the end
    const c = ensure(); if (!c) return; const t0 = c.currentTime;
    noiseHit(t0, 0.32, "bandpass", open ? 420 : 600, open ? 700 : 380, 0.16, 1.2);
    tone(open ? 140 : 120, t0 + 0.3, 0.08, 0.12, "triangle");
  }

  function setMuted(m) {
    muted = m;
    localStorage.setItem("pdr_muted", m ? "1" : "0");
    if (master) master.gain.value = m ? 0 : 0.9;
  }

  return {
    tear, whoosh, flip, shine, finale, god, impact, riser, slabClick, labelPrint, verdict, peelTick, peelOff, stampDown, peelCrackle, peelRise,
    vaultDoor, shutter, drawer,
    recentBig(sec) { return !!ctx && ctx.currentTime - lastBig < (sec || 2.5); },
    toggleMute() { setMuted(!muted); return muted; },
    isMuted() { return muted; },
  };
})();
