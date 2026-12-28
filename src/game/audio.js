// 程序化环境音：海浪、蝉鸣、海鸥与脚步，全部由 WebAudio 实时合成，不加载任何音频文件。

export function createAudio() {
  let ctx = null;
  let master = null;
  let oceanGain = null;
  let cicadaGain = null;
  let noiseBuf = null;
  let enabled = true;
  let started = false;
  let nextGull = 5;
  let gullSeed = 1;

  const rnd = () => {
    gullSeed = (gullSeed * 1664525 + 1013904223) >>> 0;
    return gullSeed / 4294967296;
  };

  function makeNoise(c, seconds = 2.2) {
    const len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function start() {
    if (started) {
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = enabled ? 0.62 : 0;
      master.connect(ctx.destination);
      noiseBuf = makeNoise(ctx, 2.4);

      // ---- 海浪：低通噪声 + 缓慢起伏 ----
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 520;
      lp.Q.value = 0.35;
      oceanGain = ctx.createGain();
      oceanGain.gain.value = 0.11;
      src.connect(lp).connect(oceanGain).connect(master);
      const swell = ctx.createOscillator();
      swell.frequency.value = 0.11;
      const swellAmt = ctx.createGain();
      swellAmt.gain.value = 0.045;
      swell.connect(swellAmt).connect(oceanGain.gain);
      swell.start();
      src.start();

      const hiss = ctx.createBufferSource();
      hiss.buffer = noiseBuf;
      hiss.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1500;
      bp.Q.value = 0.6;
      const hissGain = ctx.createGain();
      hissGain.gain.value = 0.018;
      hiss.connect(bp).connect(hissGain).connect(master);
      hiss.start();

      // ---- 蝉时雨：高频带通噪声 + 幅度调制 ----
      const cic = ctx.createBufferSource();
      cic.buffer = noiseBuf;
      cic.loop = true;
      const cbp = ctx.createBiquadFilter();
      cbp.type = 'bandpass';
      cbp.frequency.value = 5200;
      cbp.Q.value = 7.5;
      const cbp2 = ctx.createBiquadFilter();
      cbp2.type = 'bandpass';
      cbp2.frequency.value = 6800;
      cbp2.Q.value = 9;
      cicadaGain = ctx.createGain();
      cicadaGain.gain.value = 0.0;
      const trem = ctx.createOscillator();
      trem.type = 'sine';
      trem.frequency.value = 42;
      const tremAmt = ctx.createGain();
      tremAmt.gain.value = 0.5;
      const tremBase = ctx.createGain();
      tremBase.gain.value = 0.5;
      trem.connect(tremAmt);
      tremAmt.connect(tremBase.gain);
      cic.connect(cbp).connect(tremBase).connect(cicadaGain).connect(master);
      // 第二层略低的蝉声叠在同一个包络上
      const cic2 = ctx.createBufferSource();
      cic2.buffer = noiseBuf;
      cic2.loop = true;
      const c2bp = ctx.createBiquadFilter();
      c2bp.type = 'bandpass';
      c2bp.frequency.value = 4300;
      c2bp.Q.value = 10;
      const c2g = ctx.createGain();
      c2g.gain.value = 0.55;
      cic2.connect(c2bp).connect(c2g).connect(cicadaGain);
      cic2.start();
      cic.start();
      trem.start();

      started = true;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch (err) {
      console.warn('audio init failed', err);
      started = false;
    }
  }

  function setEnabled(v) {
    enabled = !!v;
    if (master && ctx) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(enabled ? 0.62 : 0, ctx.currentTime, 0.08);
    }
    if (enabled) start();
  }

  function toggle() {
    setEnabled(!enabled);
    return enabled;
  }

  function click() {
    if (!started || !enabled) return;
    try {
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(820, t);
      o.frequency.exponentialRampToValueAtTime(620, t + 0.06);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + 0.12);
    } catch {}
  }

  function footstep(surface = 'concrete', sprint = false) {
    if (!started || !enabled || !noiseBuf) return;
    try {
      const t = ctx.currentTime + 0.005;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.playbackRate.value = 0.85 + rnd() * 0.35;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      const freq = surface === 'wood' ? 330 : surface === 'gravel' ? 1050 : surface === 'stone' ? 760 : 620;
      f.frequency.value = freq * (0.9 + rnd() * 0.25);
      f.Q.value = 0.85;
      const g = ctx.createGain();
      const peak = sprint ? 0.13 : 0.085;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.115);
      src.connect(f).connect(g).connect(master);
      src.start(t, rnd() * 1.2, 0.16);
      // 低频落足感
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(surface === 'wood' ? 120 : 95, t);
      o.frequency.exponentialRampToValueAtTime(55, t + 0.08);
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(peak * 0.55, t + 0.012);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      o.connect(og).connect(master);
      o.start(t);
      o.stop(t + 0.12);
    } catch {}
  }

  function jump() {
    if (!started || !enabled) return;
    try {
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 900;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      src.connect(f).connect(g).connect(master);
      src.start(t, rnd(), 0.18);
    } catch {}
  }

  function land() {
    if (!started || !enabled) return;
    try {
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(105, t);
      o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      o.connect(g).connect(master);
      o.start(t);
      o.stop(t + 0.18);
    } catch {}
  }

  function gull() {
    if (!started || !enabled) return;
    try {
      const base = ctx.currentTime + 0.02;
      const notes = 2 + ((rnd() * 2) | 0);
      for (let i = 0; i < notes; i++) {
        const t = base + i * (0.24 + rnd() * 0.05);
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        const f = ctx.createBiquadFilter();
        o.type = 'sawtooth';
        const pitch = 1500 + rnd() * 380;
        o.frequency.setValueAtTime(pitch * 1.25, t);
        o.frequency.exponentialRampToValueAtTime(pitch * 0.72, t + 0.2);
        f.type = 'bandpass';
        f.frequency.value = 1750;
        f.Q.value = 1.6;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.032, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
        o.connect(f).connect(g).connect(master);
        o.start(t);
        o.stop(t + 0.26);
      }
    } catch {}
  }

  // 每帧调用：根据区域调节蝉声与海风，并随机安排海鸥
  function update(dt, info = {}) {
    if (!started || !ctx) return;
    const t = ctx.currentTime;
    const zone = info.zoneEn || '';
    let cicTarget = 0.028;
    if (zone.includes('WAITING') || zone.includes('KOFUNE')) cicTarget = 0.004;
    else if (zone.includes('SHRINE') || zone.includes('SLOPE')) cicTarget = 0.06;
    else if (zone.includes('PORT') || zone.includes('FERRY') || zone.includes('QUAY')) cicTarget = 0.03;
    else if (zone.includes('BREAKWATER')) cicTarget = 0.014;
    if (cicadaGain) cicadaGain.gain.setTargetAtTime(cicTarget, t, 0.6);
    if (oceanGain) {
      const oTarget = zone.includes('SHRINE') || zone.includes('SLOPE') ? 0.075 : 0.12;
      oceanGain.gain.setTargetAtTime(oTarget, t, 0.8);
    }
    if (info.time > nextGull) {
      gull();
      nextGull = info.time + 8 + Math.random() * 13;
    }
  }

  return { start, toggle, setEnabled, get enabled() { return enabled; }, click, footstep, jump, land, update };
}
