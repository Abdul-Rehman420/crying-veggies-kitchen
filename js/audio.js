/* Crying Veggies Kitchen — PHASE 5 audio. All sound SYNTHESIZED with
   WebAudio, no recorded clips/files (labelled honestly). Per-ingredient
   voice profiles (pitch/formants/grit/breath/vibrato/sob rate), varied
   event-synced categories, single voice channel (no overlap pileup),
   music ducking, kitchen ambience, and persisted Master/Music/SFX/
   Voices volume buses. Mouth reads the same envelope as the sound.
   One voice channel: screams interrupt sobs, sobs/whimpers only start when
   the channel is free, so voices never overlap. The mouth animation reads
   mouthLevel(), which evaluates the SAME envelope the active voice sound
   was scheduled with — mouth moves only while a voice is actually sounding.
   Potato = deeper cartoon voice (base ~330 Hz), layered formants +
   breath noise + vibrato/pitch envelopes + waveshaping, through a
   compressor/limiter; music ducks under the voice. 100% SYNTHESIZED —
   no recorded actor (Phase 2: categorized, event-synced voice/SFX —
   nervous whimper, varied sobs, short scream, long scream, trembling
   wobble, pickup, slice, separation pop + queued reaction sob, bowl
   drop, boiling complaints; scream intensity follows cut progress).
   Future ingredient voice
   personalities (carrot high-pitched, onion exaggerated sobbing, ...) are
   data in INGREDIENT_VOICES; only potato plays in Phase 1. */
(function () {
  'use strict';
  var INGREDIENT_VOICES = {
    potato:   { base:330, formant:650, formant2:1450, sobRate:1.0, grit:0.5, breath:0.32, vibrato:16, fall:0.66, label:'deep nervous' },
    tomato:   { base:560, formant:950, formant2:2100, sobRate:1.25, grit:0.35, breath:0.45, vibrato:22, fall:0.58, label:'bright dramatic' },
    onion:    { base:620, formant:1000, formant2:2000, sobRate:1.9, grit:0.28, breath:0.55, vibrato:19, fall:0.62, label:'sob-heavy watery' },
    carrot:   { base:880, formant:1400, formant2:2800, sobRate:1.45, grit:0.22, breath:0.5, vibrato:27, fall:0.55, label:'high squeaky darting' },
    pepper:   { base:470, formant:820, formant2:1750, sobRate:0.95, grit:0.62, breath:0.3, vibrato:13, fall:0.7, label:'brave wobbly' },
    eggplant: { base:262, formant:540, formant2:1180, sobRate:0.8, grit:0.45, breath:0.38, vibrato:10, fall:0.74, label:'deep dramatic droopy' },
    cucumber: { base:700, formant:1150, formant2:2300, sobRate:1.15, grit:0.3, breath:0.4, vibrato:18, fall:0.64, label:'future' },
    beetroot: { base:360, formant:700, formant2:1500, sobRate:1.0, grit:0.5, breath:0.35, vibrato:14, fall:0.68, label:'future' },
    strawberry:{ base:960, formant:1500, formant2:3000, sobRate:1.4, grit:0.2, breath:0.5, vibrato:26, fall:0.56, label:'future' },
    watermelon:{ base:430, formant:800, formant2:1700, sobRate:1.05, grit:0.45, breath:0.35, vibrato:15, fall:0.66, label:'future' },
    banana:   { base:520, formant:900, formant2:1900, sobRate:1.1, grit:0.35, breath:0.4, vibrato:17, fall:0.64, label:'future' }
  };
  var VOICE = INGREDIENT_VOICES.potato;

  var ctx = null, master = null, musicGain = null, sfxGain = null, voiceGain = null, shaper = null;
  var duckUntil = 0;
  var enabled = true, musicTimer = null, nextNoteTime = 0, step = 0;
  var volumes = { master: 1, music: 1, sfx: 1, voices: 1 };
  try {
    var savedVol = JSON.parse(localStorage.getItem('cvk-audio-v1') || '{}');
    ['master','music','sfx','voices'].forEach(function (k) {
      if (typeof savedVol[k] === 'number')
        volumes[k] = Math.max(0, Math.min(1, savedVol[k]));
    });
    if (typeof savedVol.enabled === 'boolean') enabled = savedVol.enabled;
  } catch (e) {}
  function saveVolumes() {
    try { localStorage.setItem('cvk-audio-v1', JSON.stringify(
      { master: volumes.master, music: volumes.music, sfx: volumes.sfx,
        voices: volumes.voices, enabled: enabled })); } catch (e) {}
  }
  function musicBase() { return 0.3 * volumes.music; }
  function voiceBase() { return 1.25 * volumes.voices; }
  function applyVolumes() {
    if (!ctx) return;
    if (master) master.gain.setTargetAtTime(enabled ? volumes.master : 0, now(), 0.03);
    if (sfxGain) sfxGain.gain.setTargetAtTime(volumes.sfx, now(), 0.03);
    if (voiceGain) voiceGain.gain.setTargetAtTime(voiceBase(), now(), 0.03);
    if (musicGain && now() >= duckUntil)
      musicGain.gain.setTargetAtTime(musicBase(), now(), 0.03);
  }
  var voice = { type: null, start: -10, dur: 0, nodes: [] };
  var sobVariant = 0, yelpVariant = 0;
  /* Categorized event log (Phase 2): every voice/SFX start is recorded
     with its category so tests can assert event-sync + single channel. */
  var AUDIO_CATEGORIES = ['gasp', 'panicCry', 'longScream', 'shortScream',
    'whimper', 'sob', 'mutter', 'tremble', 'pickupVoice', 'cutting',
    'escape', 'cookingYelp', 'complain', 'pickup', 'knifeWhoosh', 'chop',
    'boardThunk', 'slice', 'separation', 'bowlClink', 'bowlDrop', 'splash',
    'boiling', 'steam', 'fridge', 'fridgeHum', 'roomTone', 'sliding',
    'chime', 'click'];
  var eventDetailArr = [], variantCounters = {};
  var eventLogArr = [];
  function logEvent(cat, variant) {
    eventLogArr.push(cat);
    if (eventLogArr.length > 240) eventLogArr.shift();
    variantCounters[cat] = (variantCounters[cat] || 0) + 1;
    eventDetailArr.push({ cat: cat,
      variant: variant == null ? variantCounters[cat] : variant,
      voice: Object.keys(INGREDIENT_VOICES).filter(function (k) {
        return INGREDIENT_VOICES[k] === VOICE; })[0] || 'potato',
      t: ctx ? +now().toFixed(3) : 0 });
    if (eventDetailArr.length > 240) eventDetailArr.shift();
  }
  var screamLevel = 0, pendingVoice = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    // compressor/limiter so the crying is loud and clear without clipping
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 9;
    comp.attack.value = 0.004; comp.release.value = 0.18;
    master = ctx.createGain(); master.gain.value = enabled ? volumes.master : 0;
    master.connect(comp); comp.connect(ctx.destination);
    sfxGain = ctx.createGain(); sfxGain.gain.value = volumes.sfx; sfxGain.connect(master);
    voiceGain = ctx.createGain(); voiceGain.gain.value = voiceBase(); voiceGain.connect(master);
    musicGain = ctx.createGain(); musicGain.gain.value = musicBase(); musicGain.connect(master);
    // gentle waveshaping adds cartoon throat grit to the voice
    shaper = ctx.createWaveShaper();
    var curve = new Float32Array(256);
    for (var i = 0; i < 256; i++) { var x = i / 128 - 1; curve[i] = Math.tanh(1.7 * x); }
    shaper.curve = curve; shaper.oversample = '2x';
    shaper.connect(voiceGain);
    startRoomTone();
    return true;
  }
  function now() { return ctx ? ctx.currentTime : 0; }

  /* ---- voice envelopes: single source of truth for sound + mouth ---- */
  function envelope(type, t) { // t = 0..1 through the voice sound
    if (t < 0 || t > 1) return 0;
    if (type === 'scream1') { // LONG deep scream w/ gasp breaks (2.6s)
      if (t < 0.36) return Math.min(1, t / 0.03) * (0.82 + 0.18 * Math.sin(t * 90));
      if (t < 0.42) return 0.12; // gasp break
      if (t < 0.74) { var u = (t - 0.42) / 0.32;
        return (0.9 - u * 0.25) * (0.8 + 0.2 * Math.sin(u * Math.PI * 6)); }
      if (t < 0.80) return 0.1;
      var v = (t - 0.80) / 0.20; // sobbing tail
      return 0.6 * Math.pow(Math.abs(Math.sin(v * Math.PI * 2)), 1.4) * (1 - v * 0.5);
    }
    if (type === 'scream2') { // stronger/different: squeak, huge scream, sobs (2.9s)
      if (t < 0.07) return 0.45 * Math.sin(t / 0.07 * Math.PI);
      if (t < 0.44) { var u2 = (t - 0.07) / 0.37;
        return Math.min(1, u2 / 0.04) * (0.84 + 0.16 * Math.sin(u2 * Math.PI * 8)); }
      if (t < 0.50) return 0.1;
      if (t < 0.82) { var u3 = (t - 0.50) / 0.32;
        return (0.95 - u3 * 0.3) * (0.8 + 0.2 * Math.sin(u3 * Math.PI * 7)); }
      var v2 = (t - 0.82) / 0.18;
      return 0.62 * Math.pow(Math.abs(Math.sin(v2 * Math.PI * 2.5)), 1.4) * (1 - v2 * 0.5);
    }
    if (type === 'sob') return Math.pow(Math.sin(t * Math.PI), 1.6) * 0.85;
    if (type === 'whimper') return 0.4 * Math.pow(Math.abs(Math.sin(t * Math.PI * 3)), 2);
    if (type === 'gasp') return Math.sin(t * Math.PI) * 0.7;
    if (type === 'yelp') return Math.pow(Math.sin(t * Math.PI), 1.3);
    if (type === 'catch') return Math.min(1,t/0.05)*(0.85+0.15*Math.sin(t*70))*(1-t*0.35);
    if (type === 'complain') return 0.75 * Math.pow(Math.abs(Math.sin(t * Math.PI * 2)), 1.3);
    if (type === 'panic') return Math.min(1, t / 0.04) * (0.8 + 0.2 * Math.sin(t * 80)) * (1 - t * 0.25);
    if (type === 'mutter') return 0.34 * Math.pow(Math.abs(Math.sin(t * Math.PI * 4)), 2);
    if (type === 'cutting') return Math.min(1, t / 0.03) * (0.72 + 0.28 * Math.sin(t * 95));
    return 0;
  }
  function voiceBusy() {
    return !!ctx && voice.type !== null && now() < voice.start + voice.dur;
  }
  function mouthLevel() {
    if (pendingVoice && ctx && now() >= pendingVoice.at && !voiceBusy()) {
      var fn = pendingVoice.fn; pendingVoice = null; fn();
    }
    if (!ctx || !voice.type) return 0;
    var t = (now() - voice.start) / voice.dur;
    if (t > 1) { voice.type = null; voice.nodes = []; return 0; }
    return envelope(voice.type, t);
  }
  function stopVoice() {
    voice.nodes.forEach(function (n) {
      try { n.stop(now() + 0.03); } catch (e) { /* already stopped */ }
    });
    voice.nodes = []; voice.type = null;
  }
  function beginVoice(type, dur, interrupt) {
    if (!ensure()) return false;
    if (voiceBusy()) {
      if (!interrupt) return false;
      stopVoice();
    }
    voice.type = type; voice.start = now(); voice.dur = dur; voice.nodes = [];
    screamLevel = 0;
    if (voiceGain) voiceGain.gain.setTargetAtTime(voiceBase(), now(), 0.05);
    duckUntil = now() + dur + 0.15; // music ducks under the voice
    if (musicGain) {
      musicGain.gain.cancelScheduledValues(now());
      musicGain.gain.setTargetAtTime(musicBase() * 0.3, now(), 0.05);
      musicGain.gain.setTargetAtTime(musicBase(), duckUntil, 0.25);
    }
    return true;
  }

  function tone(opts) {
    if (!ctx) return null;
    var t0 = now() + (opts.delay || 0);
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, opts.f0), t0);
    if (opts.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.f1), t0 + opts.dur);
    if (opts.vibrato) {
      var lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = opts.vibrato;
      lg.gain.setValueAtTime((opts.vibratoDepth || 30) * 0.3, t0);
      lg.gain.linearRampToValueAtTime(opts.vibratoDepth || 30, t0 + opts.dur * 0.7);
      lfo.connect(lg); lg.connect(osc.frequency); lfo.start(t0); lfo.stop(t0 + opts.dur + 0.05);
      if (opts.voice) voice.nodes.push(lfo);
    }
    var peak = opts.vol || 0.2;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + (opts.attack || 0.015));
    g.gain.setValueAtTime(peak, t0 + Math.max(opts.attack || 0.015, opts.dur * 0.55));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
    var node = osc;
    if (opts.formant) {
      var bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.value = opts.formant; bp.Q.value = 1.05;
      osc.connect(bp); node = bp;
    }
    node.connect(g); g.connect(opts.music ? musicGain : (opts.voice && shaper ? shaper : sfxGain));
    osc.start(t0); osc.stop(t0 + opts.dur + 0.05);
    if (opts.voice) voice.nodes.push(osc);
    return osc;
  }
  function noise(opts) {
    if (!ctx) return;
    var t0 = now() + (opts.delay || 0);
    var len = Math.max(1, (ctx.sampleRate * opts.dur) | 0);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = opts.filter || 'lowpass';
    f.frequency.setValueAtTime(opts.f0 || 1200, t0);
    if (opts.f1) f.frequency.exponentialRampToValueAtTime(Math.max(40, opts.f1), t0 + opts.dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(opts.vol || 0.25, t0 + (opts.attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
    src.connect(f); f.connect(g); g.connect(opts.voice && voiceGain ? voiceGain : sfxGain);
    src.start(t0);
    if (opts.voice) voice.nodes.push(src);
  }
  /* Richer cartoon voice: 3 layered formants (saw + detuned square +
     chest sub) + breath noise, vibrato swell, waveshaped throat grit. */
  function voiceNote(f0, f1, dur, delay, vol) {
    tone({ type: 'sawtooth', f0: f0, f1: f1, dur: dur, delay: delay, vol: vol,
           formant: VOICE.formant, vibrato: VOICE.vibrato || 16, vibratoDepth: f0 * (0.04 + (VOICE.grit || 0.4) * 0.06),
           attack: 0.03, voice: true });
    tone({ type: 'square', f0: f0 * 1.006, f1: f1 * 1.006, dur: dur, delay: delay,
           vol: vol * (0.25 + (VOICE.grit || 0.4) * 0.4), formant: VOICE.formant2, vibrato: VOICE.vibrato || 16,
           vibratoDepth: f0 * 0.06, attack: 0.03, voice: true });
    tone({ type: 'sawtooth', f0: f0 * 2.02, f1: f1 * 2.02, dur: dur, delay: delay,
           vol: vol * 0.2, formant: VOICE.formant2 * 1.7, vibrato: (VOICE.vibrato || 16) * 1.2,
           vibratoDepth: f0 * 0.09, attack: 0.04, voice: true });
    tone({ type: 'sine', f0: f0 * 0.5, f1: f1 * 0.5, dur: dur, delay: delay,
           vol: vol * 0.6, attack: 0.025, voice: true }); // deep chest sub
    noise({ dur: Math.min(dur, 0.9), delay: delay, vol: vol * (VOICE.breath || 0.32),
            filter: 'bandpass', f0: 900, f1: 1700, attack: 0.05, voice: true }); // breath
  }

  /* ---- character voice (single channel, mouth-synced) ---- */
  function gasp(big) { // surprised "hup!" when knife appears / looms
    if (!beginVoice('gasp', big ? 0.34 : 0.26, false)) return;
    logEvent('gasp');
    var b = VOICE.base * (big ? 1.5 : 1.35);
    noise({ dur: 0.15, vol: 0.13, filter: 'bandpass', f0: 800, f1: 1600, voice: true });
    voiceNote(b, b * 1.45, big ? 0.3 : 0.22, 0, 0.12);
  }
  function whimper(pitch) { // nervous trembling "mm-mm-mm", own pitch per piece
    if (!beginVoice('whimper', 0.62, false)) return;
    logEvent('whimper');
    var b = VOICE.base * (pitch || 1) * (1.12 + Math.random() * 0.14);
    for (var i = 0; i < 3; i++)
      voiceNote(b - i * 18, b * 0.86 - i * 18, 0.17, i * 0.2, 0.075);
  }
  function sob(pitch) { // varied crying sobs — never the same twice in a row
    sobVariant = (sobVariant + 1 + ((Math.random() * 2) | 0)) % 4;
    var patterns = [
      { f: 1.28, fall: 0.66, dur: 0.42 },
      { f: 1.45, fall: 0.58, dur: 0.34 },
      { f: 1.15, fall: 0.74, dur: 0.52 },
      { f: 1.36, fall: 0.62, dur: 0.38 }
    ];
    var p = patterns[sobVariant];
    if (!beginVoice('sob', p.dur, false)) return;
    logEvent('sob', sobVariant);
    var b = VOICE.base * (pitch || 1) * p.f * (0.96 + Math.random() * 0.08);
    voiceNote(b, b * p.fall * (VOICE.fall || 0.66) / 0.66, p.dur, 0, 0.13);
    noise({ dur: 0.16, delay: 0.04, vol: 0.035, filter: 'bandpass', f0: 1250, voice: true });
  }
  function scream(variation) { // LONG scream, starts exactly at blade contact
    logEvent('longScream', variation);
    var b = VOICE.base * (variation >= 2 ? 1.07 : 1);
    if (variation === 0) { // 2.6s: WAAAAH — gasp — WAAAH — sobs
      if (!beginVoice('scream1', 2.6, true)) return;
      voiceNote(b * 1.12, b * 0.78, 0.94, 0, 0.3);
      noise({ dur: 0.14, delay: 0.95, vol: 0.16, filter: 'bandpass', f0: 700, f1: 1500, voice: true });
      voiceNote(b * 1.02, b * 0.68, 0.84, 1.1, 0.27);
      voiceNote(b * 0.9, b * 0.64, 0.24, 2.08, 0.13);
      voiceNote(b * 0.84, b * 0.58, 0.26, 2.34, 0.11);
    } else { // 2.9s, different: squeak — bigger scream — gasp — scream — sobs
      if (!beginVoice('scream2', 2.9, true)) return;
      voiceNote(b * 1.75, b * 2.0, 0.2, 0, 0.14);
      voiceNote(b * 1.28, b * 0.74, 1.08, 0.2, 0.33);
      noise({ dur: 0.15, delay: 1.3, vol: 0.17, filter: 'bandpass', f0: 650, f1: 1400, voice: true });
      voiceNote(b * 1.14, b * 0.66, 0.94, 1.46, 0.29);
      voiceNote(b * 0.96, b * 0.66, 0.22, 2.42, 0.13);
      voiceNote(b * 0.88, b * 0.6, 0.24, 2.66, 0.11);
    }
  }
  function panicCry(pitch) { // short frightened panic burst; key event
    // (dropped toward the pot) so it preempts ambient sob/mutter
    if (!beginVoice('panic', 0.72, true)) return;
    logEvent('panicCry');
    var b = VOICE.base * (pitch || 1) * 1.5;
    voiceNote(b, b * 1.18, 0.22, 0, 0.17);
    voiceNote(b * 1.12, b * 0.72, 0.42, 0.24, 0.19);
    noise({ dur: 0.12, vol: 0.07, filter: 'bandpass', f0: 1100, f1: 1900, voice: true });
  }
  function mutter(pitch) { // nervous muttering under the breath
    if (!beginVoice('mutter', 0.9, false)) return;
    logEvent('mutter');
    var b = VOICE.base * (pitch || 1) * 0.92;
    for (var i = 0; i < 4; i++)
      voiceNote(b * (1 - i * 0.04), b * 0.88, 0.16, i * 0.21, 0.055);
  }
  function escapeCry(pitch) { // escaping piece: quick worried cry;
    // sequence-start cry preempts ambient sob so it is always heard
    if (!beginVoice('panic', 0.55, true)) return;
    logEvent('escape');
    var b = VOICE.base * (pitch || 1) * 1.38;
    voiceNote(b, b * 0.8, 0.24, 0, 0.13);
    voiceNote(b * 1.08, b * 0.74, 0.26, 0.27, 0.12);
  }
  function cookingYelp(pitch) { // dropped in: hot yelp, own profile
    if (!beginVoice('yelp', 0.5, true)) return;
    logEvent('cookingYelp');
    var b = VOICE.base * (pitch || 1) * 1.72;
    voiceNote(b, b * 0.58, 0.46, 0, 0.2);
    noise({ dur: 0.16, vol: 0.06, filter: 'bandpass', f0: 1600, f1: 900, voice: true });
  }
  function complain(pitch) { // boiling complaints, two-note grumble-cry
    if (!beginVoice('complain', 0.85, false)) return;
    logEvent('complain');
    var b = VOICE.base * (pitch || 1) * (1.02 + Math.random() * 0.16);
    voiceNote(b, b * 0.8, 0.38, 0, 0.11);
    voiceNote(b * 0.94, b * 0.68, 0.4, 0.42, 0.1);
  }
  function yelp(index) { // SHORT scream: piece reacts, own pitch
    if (!beginVoice('yelp', 0.42, true)) return;
    logEvent('shortScream');
    var mults = [1.55, 1.85, 1.35, 2.05];
    var b = VOICE.base * mults[(index - 1 + 4) % 4];
    voiceNote(b, b * 0.62, 0.4, 0, 0.19);
    noise({ dur: 0.12, vol: 0.05, filter: 'bandpass', f0: 1500, voice: true });
  }

  function trembleVoice(pitch) { // trembling voice wobble, fast vibrato
    if (!beginVoice('whimper', 0.8, false)) return;
    logEvent('tremble');
    var b = VOICE.base * (pitch || 1) * 1.18;
    for (var i = 0; i < 4; i++)
      voiceNote(b - i * 14, b * 0.9 - i * 14, 0.16, i * 0.19, 0.07);
  }
  function shortScream(pitch) {
    if (!beginVoice('yelp', 0.45, true)) return;
    logEvent('shortScream');
    var b = VOICE.base * (pitch || 1) * 1.6;
    voiceNote(b, b * 0.6, 0.42, 0, 0.2);
  }
  /* Scream intensifies with cut progress: game calls this each frame
     during contact with 0..1 progress; voice gain swells accordingly. */
  function screamIntensity(prog) {
    screamLevel = Math.max(0, Math.min(1, prog || 0));
    if (ctx && voiceGain && voiceBusy())
      voiceGain.gain.setTargetAtTime(voiceBase() * (0.92 + screamLevel * 0.45), now(), 0.08);
  }
  /* Separation reaction: a sob queued to start the moment the scream
     channel frees — single voice channel, never an overlap pileup. */
  function separationCry(variation) {
    if (!ctx) return;
    logEvent('separation');
    pendingVoice = { at: now() + 0.25, fn: function () { sob(1 + variation * 0.12); } };
  }
  function pickup() { // knife pickup: wooden tap + grip, then the gasp
    if (!ensure()) return;
    logEvent('pickup');
    tone({ type: 'triangle', f0: 340, f1: 210, dur: 0.12, vol: 0.16 });
    noise({ dur: 0.07, vol: 0.1, f0: 1600, f1: 800 });
    grab();
  }
  function bowlDrop() { // piece dropped into the bowl: thud + clink
    if (!ensure()) return;
    logEvent('bowlDrop');
    tone({ type: 'sine', f0: 190, f1: 85, dur: 0.22, vol: 0.28 });
    bowlClink();
  }

  /* ---- kitchen / cutting / pot sounds ---- */
  function sliceWhoosh() {
    if (!ensure()) return;
    logEvent('knifeWhoosh'); logEvent('slice');
    noise({ dur: 0.22, vol: 0.1, filter: 'bandpass', f0: 2600, f1: 900, attack: 0.05 });
  }
  function sliceScrape() { // slow wet progressive cutting scrape (2.4s)
    if (!ensure()) return;
    logEvent('cutting');
    noise({ dur: 2.4, vol: 0.11, f0: 1100, f1: 380, attack: 0.25 });
    noise({ dur: 2.4, vol: 0.05, filter: 'bandpass', f0: 2400, f1: 900, attack: 0.4 });
    tone({ type: 'sine', f0: 120, f1: 62, dur: 2.3, vol: 0.07 });
  }
  function sliceCut() { // final separation thock on the board
    if (!ensure()) return;
    logEvent('chop'); logEvent('boardThunk');
    noise({ dur: 0.22, vol: 0.24, f0: 1500, f1: 320, attack: 0.015 });
    tone({ type: 'sine', f0: 165, f1: 52, dur: 0.2, vol: 0.45 });
  }
  function separation(variation) { // squelchy pop as pieces come apart
    if (!ensure()) return;
    logEvent('separation');
    var f = variation ? 300 : 380;
    tone({ type: 'sine', f0: f, f1: f * 0.38, dur: 0.24, delay: 0.04, vol: 0.13 });
    noise({ dur: 0.2, delay: 0.04, vol: 0.1, f0: 650, f1: 220 });
    tone({ type: 'sine', f0: 900, f1: 1400, dur: 0.09, delay: 0.16, vol: 0.05 });
  }
  function splash(index) {
    if (!ensure()) return;
    logEvent('splash');
    noise({ dur: 0.4, vol: 0.3, f0: 1900, f1: 500, attack: 0.015 });
    tone({ type: 'sine', f0: 520 + index * 60, f1: 180, dur: 0.3, vol: 0.14 });
    for (var i = 0; i < 4; i++)
      tone({ type: 'sine', f0: 800 + Math.random() * 700, f1: 420, dur: 0.1,
             delay: 0.08 + i * 0.07, vol: 0.05 });
  }
  function bubblePop() {
    if (!ensure() || Math.random() < 0.4) return;
    tone({ type: 'sine', f0: 380 + Math.random() * 420, f1: 900, dur: 0.07, vol: 0.028 });
  }
  function bubbleStart() {
    if (!ensure()) return;
    logEvent('boiling'); logEvent('steam');
    noise({ dur: 0.7, vol: 0.06, f0: 900, f1: 1400, attack: 0.25 });
  }
  function plip() {
    if (!ensure()) return;
    tone({ type: 'sine', f0: 1050 + Math.random() * 450, f1: 480, dur: 0.09, vol: 0.04 });
  }
  function click() { logEvent('click'); if (ensure()) tone({ type: 'triangle', f0: 880, f1: 660, dur: 0.08, vol: 0.12 }); }
  function grab() {
    if (!ensure()) return;
    noise({ dur: 0.08, vol: 0.12, f0: 1800, f1: 900 });
    tone({ type: 'triangle', f0: 500, f1: 760, dur: 0.12, vol: 0.1 });
  }
  function fanfare() {
    if (!ensure()) return;
    var notes = [523, 659, 784, 1047];
    for (var i = 0; i < notes.length; i++)
      tone({ type: 'triangle', f0: notes[i], dur: 0.34, delay: i * 0.13, vol: 0.15 });
    tone({ type: 'triangle', f0: 1319, dur: 0.6, delay: 0.55, vol: 0.13 });
    if (beginVoice('yelp', 0.5, false)) // relieved little "phew" from the pot
      voiceNote(VOICE.base * 1.3, VOICE.base * 0.95, 0.45, 0.55, 0.07);
  }


  /* ---- fridge / bowl / checklist sounds (Sequence A + C) ---- */
  var humNodes=null;
  function fridgeHum(on){
    if(!ctx)return; // never create the context before a user gesture
    if(on&&!humNodes){ logEvent('fridgeHum');
      var o1=ctx.createOscillator(),o2=ctx.createOscillator(),g=ctx.createGain();
      o1.type='sine';o1.frequency.value=58;o2.type='triangle';o2.frequency.value=116;
      g.gain.setValueAtTime(0.0001,now());g.gain.exponentialRampToValueAtTime(0.02,now()+0.4);
      o1.connect(g);o2.connect(g);g.connect(sfxGain);o1.start();o2.start();
      humNodes={o1:o1,o2:o2,g:g};
    }else if(!on&&humNodes){
      try{humNodes.g.gain.setTargetAtTime(0.0001,now(),0.08);
        humNodes.o1.stop(now()+0.35);humNodes.o2.stop(now()+0.35);}catch(e){}
      humNodes=null;
    }
  }
  function fridgeOpen(){
    if(!ensure())return;
    logEvent('fridge');
    noise({dur:0.12,vol:0.2,f0:900,f1:300});              // seal pop
    noise({dur:0.55,delay:0.06,vol:0.09,filter:'bandpass',f0:500,f1:1500,attack:0.12}); // swing+mist
    tone({type:'sine',f0:140,f1:90,dur:0.35,delay:0.05,vol:0.08});
    fridgeHum(true);
  }
  function fridgeClose(){
    if(!ensure())return;
    logEvent('fridge');
    noise({dur:0.18,vol:0.22,f0:700,f1:180});
    tone({type:'sine',f0:110,f1:55,dur:0.28,vol:0.22});
    fridgeHum(false);
  }
  function mistHiss(){ if(ensure())noise({dur:0.7,vol:0.05,filter:'highpass',f0:2400,attack:0.15}); }
  function bowlClink(){
    if(!ensure())return;
    logEvent('bowlClink');
    tone({type:'triangle',f0:1560,f1:1180,dur:0.28,vol:0.14});
    tone({type:'sine',f0:2340,f1:1900,dur:0.2,delay:0.02,vol:0.07});
    noise({dur:0.08,vol:0.05,f0:3200,f1:1800});
  }
  function checklistChime(){
    if(!ensure())return;
    logEvent('chime');
    [880,1175,1568].forEach(function(f,i){tone({type:'triangle',f0:f,dur:0.32,delay:i*0.09,vol:0.14});});
  }
  function catchScream(){ // grabbed! long frightened scream, mouth-synced
    if(!beginVoice('catch',0.95,true))return;
    logEvent('pickupVoice');
    var b=VOICE.base;
    voiceNote(b*1.55,b*0.85,0.55,0,0.26);
    voiceNote(b*1.2,b*0.7,0.36,0.56,0.18);
    noise({dur:0.12,vol:0.08,filter:'bandpass',f0:1100,f1:1800,voice:true});
  }
  function pieceYelp(index){ // escaping piece caught: own pitch, no pileup
    if(voiceBusy())return;
    yelp(index);
  }

  /* Kitchen room tone: very quiet filtered noise loop (ambience bus =
     SFX gain). Started once the context exists (user gesture). */
  var roomToneNodes = null;
  function startRoomTone() {
    if (!ctx || roomToneNodes) return;
    try {
      var len = ctx.sampleRate * 2;
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0), last = 0;
      for (var i = 0; i < len; i++) { // brown-ish, gentle
        var white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        d[i] = last * 3.2;
      }
      var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
      var g = ctx.createGain(); g.gain.value = 0.016;
      src.connect(f); f.connect(g); g.connect(sfxGain); src.start();
      roomToneNodes = { src: src, g: g };
      logEvent('roomTone');
    } catch (e) { /* ambience is optional */ }
  }
  var lastSlidingLog = -9;
  function sliding() { // piece wiggle-slide on the board
    if (!ensure()) return;
    if (now() - lastSlidingLog > 1.2) { lastSlidingLog = now(); logEvent('sliding'); }
    noise({ dur: 0.16, vol: 0.035, filter: 'bandpass',
      f0: 700 + Math.random() * 500, f1: 420, attack: 0.04 });
  }
  function steamHiss() {
    if (!ensure()) return;
    logEvent('steam');
    noise({ dur: 0.55, vol: 0.045, filter: 'highpass', f0: 2600, attack: 0.18 });
  }
  function boilingLoop(on) { // bubbling bed while cooking (SFX bus)
    if (!ctx) return;
    if (on && !boilingLoop.nodes) {
      logEvent('boiling');
      var len = ctx.sampleRate * 2;
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++)
        d[i] = (Math.random() * 2 - 1) * (0.25 + 0.75 *
          Math.abs(Math.sin(i / ctx.sampleRate * 9.3)));
      var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      var f = ctx.createBiquadFilter(); f.type = 'bandpass';
      f.frequency.value = 620; f.Q.value = 0.7;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now());
      g.gain.exponentialRampToValueAtTime(0.035, now() + 0.8);
      src.connect(f); f.connect(g); g.connect(sfxGain); src.start();
      boilingLoop.nodes = { src: src, g: g };
    } else if (!on && boilingLoop.nodes) {
      try { boilingLoop.nodes.g.gain.setTargetAtTime(0.0001, now(), 0.15);
        boilingLoop.nodes.src.stop(now() + 0.6); } catch (e) {}
      boilingLoop.nodes = null;
    }
  }

  /* ---- gentle cheerful kitchen music loop (synthesized) ---- */
  var CHORDS = [
    { bass: 131, arp: [262, 330, 392, 523] },
    { bass: 175, arp: [349, 440, 523, 698] },
    { bass: 196, arp: [392, 494, 587, 784] },
    { bass: 131, arp: [262, 330, 392, 659] }
  ];
  function scheduleMusic() {
    if (!ctx) return;
    var spb = 0.42;
    while (nextNoteTime < now() + 0.35) {
      var bar = (step / 4 | 0) % 4, idx = step % 4;
      var delay = Math.max(0, nextNoteTime - now());
      if (idx === 0) tone({ type: 'sine', f0: CHORDS[bar].bass, dur: 1.5, delay: delay, vol: 0.19, music: true });
      tone({ type: 'triangle', f0: CHORDS[bar].arp[idx], dur: 0.5, delay: delay, vol: 0.1, music: true });
      if (idx === 2) tone({ type: 'triangle', f0: CHORDS[bar].arp[0] * 2, dur: 0.3, delay: delay, vol: 0.04, music: true });
      nextNoteTime += spb; step++;
    }
  }
  function startMusic() {
    if (!ensure() || musicTimer) return;
    nextNoteTime = now() + 0.06; step = 0;
    scheduleMusic();
    musicTimer = setInterval(scheduleMusic, 160);
  }

  window.CVKAudio = {
    ensure: ensure, startMusic: startMusic, mouthLevel: mouthLevel, voiceBusy: voiceBusy,
    gasp: gasp, whimper: whimper, sob: sob, scream: scream, yelp: yelp, complain: complain,
    panicCry: panicCry, mutter: mutter, escapeCry: escapeCry, cookingYelp: cookingYelp,
    sliding: sliding, steamHiss: steamHiss, boilingLoop: boilingLoop,
    roomToneOn: function () { return !!roomToneNodes; },
    boilingOn: function () { return !!boilingLoop.nodes; },
    voiceType: function () { return voiceBusy() ? voice.type : null; },
    setVoice: function (id) { if (INGREDIENT_VOICES[id]) VOICE = INGREDIENT_VOICES[id]; return VOICE.base; },
    currentVoiceBase: function () { return VOICE.base; },
    voices: INGREDIENT_VOICES,
    musicDucked: function () { return !!ctx && now() < duckUntil; },
    sliceWhoosh: sliceWhoosh, sliceScrape: sliceScrape, sliceCut: sliceCut, separation: separation,
    splash: splash, bubblePop: bubblePop, bubbleStart: bubbleStart,
    plip: plip, click: click, grab: grab, fanfare: fanfare,
    fridgeOpen: fridgeOpen, fridgeClose: fridgeClose, fridgeHum: fridgeHum,
    humOn: function(){return !!humNodes;}, mistHiss: mistHiss,
    bowlClink: bowlClink, checklistChime: checklistChime,
    catchScream: catchScream, pieceYelp: pieceYelp,
    trembleVoice: trembleVoice, shortScream: shortScream,
    screamIntensity: screamIntensity, separationCry: separationCry,
    pickup: pickup, bowlDrop: bowlDrop,
    eventLog: function () { return eventLogArr.slice(); },
    eventDetail: function () { return eventDetailArr.slice(); },
    variantCounts: function () { return JSON.parse(JSON.stringify(variantCounters)); },
    volumes: function () { return { master: volumes.master, music: volumes.music,
      sfx: volumes.sfx, voices: volumes.voices, enabled: enabled }; },
    setVolume: function (bus, value) {
      if (!volumes.hasOwnProperty(bus)) return null;
      volumes[bus] = Math.max(0, Math.min(1, +value || 0));
      saveVolumes(); applyVolumes();
      return volumes[bus];
    },
    voiceProfile: function () { return JSON.parse(JSON.stringify(VOICE)); },
    categories: function () { return AUDIO_CATEGORIES.slice(); },
    screamLevel: function () { return screamLevel; },
    ingredientVoices: INGREDIENT_VOICES,
    isStarted: function () { return !!ctx; },
    setEnabled: function (on) {
      enabled = on; saveVolumes(); applyVolumes();
    },
    isEnabled: function () { return enabled; }
  };
})();
