/* Crying Veggies Kitchen v5.0.0-final audio: REAL recorded CC0 screams +
   TTS speaking lines (audio/, see audio/LICENSES.md), synthesized
   fallback if a sample is missing. Phase 5 base: SYNTHESIZED with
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
    cucumber: { base:420, formant:760, formant2:1600, sobRate:0.9, grit:0.32, breath:0.36, vibrato:13, fall:0.68, label:'cool calm panic' },
    apple:    { base:600, formant:1000, formant2:2150, sobRate:1.15, grit:0.3, breath:0.42, vibrato:20, fall:0.6, label:'bouncy denial' },
    beetroot: { base:360, formant:700, formant2:1500, sobRate:1.0, grit:0.5, breath:0.35, vibrato:14, fall:0.68, label:'deep magenta drama' },
    strawberry:{ base:960, formant:1500, formant2:3000, sobRate:1.4, grit:0.2, breath:0.5, vibrato:26, fall:0.56, label:'sweet squeaky' },
    lemon:    { base:740, formant:1250, formant2:2550, sobRate:1.25, grit:0.38, breath:0.44, vibrato:23, fall:0.58, label:'sour sharp spray' },
    mushroom: { base:500, formant:880, formant2:1850, sobRate:1.3, grit:0.24, breath:0.5, vibrato:15, fall:0.66, label:'shy soft hiding' },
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
  function voiceBase() { return 1.6 * volumes.voices; } // v4.2.2 louder voices
  function applyVolumes() {
    if (!ctx) return;
    if (master) master.gain.setTargetAtTime(enabled ? volumes.master : 0, now(), 0.03);
    if (sfxGain) sfxGain.gain.setTargetAtTime(volumes.sfx, now(), 0.03);
    if (voiceGain) voiceGain.gain.setTargetAtTime(voiceBase(), now(), 0.03);
    if (musicGain && now() >= duckUntil)
      musicGain.gain.setTargetAtTime(musicBase(), now(), 0.03);
  }
  var voice = { type: null, start: -10, dur: 0, nodes: [], sample: false };
  /* ---- v4.1 recorded samples + speaking lines ---- */
  var sampleBuffers = {}, sampleLoading = {}, analyser = null;
  var lastLineKey = '', speechLog = [];
  var PITCH_RATE = { potato: 0.92, tomato: 1.08, onion: 1.12, carrot: 1.22,
    pepper: 1.0, eggplant: 0.82, cucumber: 0.9, apple: 1.1, beetroot: 0.86,
    strawberry: 1.3, lemon: 1.18, mushroom: 1.02 };
  var LINE_COUNTS = { pickup: 3, cut: 3, escape: 2, cooking: 2, fridge: 2 };
  /* v4.2.2 subtitle texts for every spoken line (from audio/manifest.json):
     the line is ALWAYS shown as a subtitle bubble, so speaking is visible
     even if a phone mutes/blocks audio. */
  var LINE_TEXTS = {"potato-pickup1": ["Potato", "Wait wait wait! I am just a potato! Put me down, please!"], "potato-pickup2": ["Potato", "Oh no oh no, not me! Pick the carrot, he loves this!"], "potato-pickup3": ["Potato", "Please! I have a family! Well, a sack. A whole sack!"], "potato-cut1": ["Potato", "Aaaah! That was my good side! My only side!"], "potato-cut2": ["Potato", "Please, I will be fries, I will be anything, just stop!"], "potato-cut3": ["Potato", "Ow ow ow! I am too soft for this kitchen!"], "potato-escape1": ["Potato", "Run run run! Rolling away! Freedom!"], "potato-escape2": ["Potato", "You cannot catch a potato! I am round and terrified!"], "potato-cooking1": ["Potato", "It is hot! It is so hot! I am becoming soup!"], "potato-cooking2": ["Potato", "Tell the other potatoes... I was brave. I was not brave!"], "potato-fridge1": ["Potato", "It is dark in here. And cold. Please do not open the door."], "potato-fridge2": ["Potato", "Shh! Everyone hide! The hand is coming back!"], "tomato-pickup1": ["Tomato", "How dare you! I am a tomato of great importance!"], "tomato-pickup2": ["Tomato", "Unhand me! I was ripening for a salad, a beautiful salad!"], "tomato-pickup3": ["Tomato", "This is an outrage! My agent will hear about this!"], "tomato-cut1": ["Tomato", "Aaaah! My juice! My beautiful, dramatic juice!"], "tomato-cut2": ["Tomato", "You have ruined me! Ruined! And I look fabulous doing it!"], "tomato-cut3": ["Tomato", "Betrayal! Sliced by my own kitchen! The tragedy!"], "tomato-escape1": ["Tomato", "I roll for freedom! No sauce shall claim me!"], "tomato-escape2": ["Tomato", "Catch me if you can, darling! I am slippery with drama!"], "tomato-cooking1": ["Tomato", "Boiling! Me! A star, reduced to soup! The horror!"], "tomato-cooking2": ["Tomato", "My final performance... and it is in a pot. How poetic."], "tomato-fridge1": ["Tomato", "It is freezing in here, and nobody appreciates my glow."], "tomato-fridge2": ["Tomato", "Do not look at me. I am not ready for my close-up."], "onion-pickup1": ["Onion", "Please... sniff... not me. I make everyone cry already."], "onion-pickup2": ["Onion", "I am sorry, I am so sorry, please put me back."], "onion-pickup3": ["Onion", "Sniff sniff. Why does nobody ever hug the onion?"], "onion-cut1": ["Onion", "Waaah! It burns! Now I am crying and you are crying!"], "onion-cut2": ["Onion", "Please stop... sniff... I have so many layers of pain."], "onion-cut3": ["Onion", "Ow... that was my heart. Or a layer. I have many."], "onion-escape1": ["Onion", "Sniff... rolling away... nobody will even miss me."], "onion-escape2": ["Onion", "I am escaping, and crying, at the same time. Talent."], "onion-cooking1": ["Onion", "The water is warm... like tears. So many tears."], "onion-cooking2": ["Onion", "Goodbye cruel kitchen... sniff... I forgive you. Almost."], "onion-fridge1": ["Onion", "It is cold and dark... perfect for crying quietly."], "onion-fridge2": ["Onion", "Please do not open the door. I am not done sobbing."], "carrot-pickup1": ["Carrot", "Hey hey hey! Too fast! I was not ready! Nobody is ready!"], "carrot-pickup2": ["Carrot", "Put me down put me down put me down! Please please please!"], "carrot-pickup3": ["Carrot", "Wait! I left my greens in the fridge! Let me go back!"], "carrot-cut1": ["Carrot", "Ow! Ow! Ow! That is three ows! Stop counting my pieces!"], "carrot-cut2": ["Carrot", "Too sharp too sharp! I am a carrot, not a magic trick!"], "carrot-cut3": ["Carrot", "Aaaah! I am getting shorter! This is not a haircut!"], "carrot-escape1": ["Carrot", "Zoom zoom zoom! Carrot on the run! Cannot catch me!"], "carrot-escape2": ["Carrot", "Freedom freedom freedom! Rolling at maximum carrot speed!"], "carrot-cooking1": ["Carrot", "Hot hot hot! Bunny food in a pot! This is so wrong!"], "carrot-cooking2": ["Carrot", "I am cooking fast because I do everything fast! Help!"], "carrot-fridge1": ["Carrot", "Cold cold cold! My tip is freezing! Someone get a blanket!"], "carrot-fridge2": ["Carrot", "Quick quick, hide behind the milk! The hand is coming!"], "pepper-pickup1": ["Bell Pepper", "Ha! I am a pepper! I fear nothing! ...Okay, maybe the knife."], "pepper-pickup2": ["Bell Pepper", "Pick me up? Brave choice. I am spicy and unpredictable!"], "pepper-pickup3": ["Bell Pepper", "I am ready for anything! Wait. Why is there a cutting board?"], "pepper-cut1": ["Bell Pepper", "Ha! Is that all you... aaaah! Okay that hurt! That hurt a lot!"], "pepper-cut2": ["Bell Pepper", "I am brave! I am strong! I am in pieces! Help!"], "pepper-cut3": ["Bell Pepper", "No no no! My seeds! My beautiful seeds everywhere!"], "pepper-escape1": ["Bell Pepper", "A pepper never surrenders! Rolling to victory!"], "pepper-escape2": ["Bell Pepper", "You will never catch... wait, I am hollow, I roll weird!"], "pepper-cooking1": ["Bell Pepper", "Hot water? Ha! Peppers love... oh no. Oh no no no."], "pepper-cooking2": ["Bell Pepper", "I said I was brave, not boiled! There is a difference!"], "pepper-fridge1": ["Bell Pepper", "Cold? Ha! Peppers laugh at cold. Brr. Okay, a little cold."], "pepper-fridge2": ["Bell Pepper", "Stand guard, everyone. If the door opens, we panic together."], "eggplant-pickup1": ["Eggplant", "So. It has come to this. The hand chooses the eggplant."], "eggplant-pickup2": ["Eggplant", "I have seen many kitchens. None ended well for me."], "eggplant-pickup3": ["Eggplant", "Lift me if you must. My dignity remains. Mostly."], "eggplant-cut1": ["Eggplant", "Aaaah. Even in pieces, I remain magnificent."], "eggplant-cut2": ["Eggplant", "The blade falls. The eggplant endures. Barely."], "eggplant-cut3": ["Eggplant", "You may slice me, but you cannot slice my pride. Ow."], "eggplant-escape1": ["Eggplant", "I roll into legend. Slowly. With great drama."], "eggplant-escape2": ["Eggplant", "Freedom calls, and the eggplant answers. Eventually."], "eggplant-cooking1": ["Eggplant", "The pot. My final stage. Let the water witness me."], "eggplant-cooking2": ["Eggplant", "I was purple and proud. Now I am soup. Remember me."], "eggplant-fridge1": ["Eggplant", "Darkness. Cold. An eggplant reflects on his life."], "eggplant-fridge2": ["Eggplant", "Close the door gently. A legend is resting."], "cucumber-fridge1": ["Cucumber", "Stay cool, everyone. I am built for cold. Keep the door closed."], "cucumber-fridge2": ["Cucumber", "Deep breaths. Nobody panic. Oh no, the light is on."], "cucumber-pickup1": ["Cucumber", "Hey. Easy now. Cool is not calm. Put me back."], "cucumber-pickup2": ["Cucumber", "Please. Mostly water and good intentions. Pick someone crunchier."], "cucumber-pickup3": ["Cucumber", "Wait. I was chilling. Literally. Opposite of chilling."], "cucumber-cut1": ["Cucumber", "Ow. That was not cool. That was the least cool thing ever."], "cucumber-cut2": ["Cucumber", "Please stop. I am losing my cool, and also my slices."], "cucumber-cut3": ["Cucumber", "Aaaah. So much for cool as a cucumber. I am terrified."], "cucumber-escape1": ["Cucumber", "Rolling away, nice and cool. Please do not chase the cucumber."], "cucumber-escape2": ["Cucumber", "Freedom. Still cool. Still rolling. Please let me keep rolling."], "cucumber-cooking1": ["Cucumber", "Hot water? I am a cold snack! This is all wrong!"], "cucumber-cooking2": ["Cucumber", "I was cool my whole life. Tell them I stayed cool. Mostly."], "apple-fridge1": ["Apple", "Hi everyone! Lovely cold day! Why is everyone hiding from the door?"], "apple-fridge2": ["Apple", "An apple a day keeps... wait, why is the hand coming for me?"], "apple-pickup1": ["Apple", "Wait, no! I keep doctors away, not chefs!"], "apple-pickup2": ["Apple", "Please! I am sweet, I am shiny, I am not ready to be pie!"], "apple-pickup3": ["Apple", "Wait wait wait! My stem! You are holding me by my stem!"], "apple-cut1": ["Apple", "Ow ow ow! My core! You found my core! Please stop!"], "apple-cut2": ["Apple", "Aaaah! I am browning already! So embarrassing! Stop slicing!"], "apple-cut3": ["Apple", "Please! I will be cider, I will be sauce, just stop cutting!"], "apple-escape1": ["Apple", "Rolling away! Round and red and absolutely not pie today!"], "apple-escape2": ["Apple", "Catch me never! I bounce! Apples bounce! Mostly! Help!"], "apple-cooking1": ["Apple", "Hot! Hot! I am stewing! Nobody said anything about stewing!"], "apple-cooking2": ["Apple", "Tell the orchard... I was sweet to the end. And terrified."], "beetroot-fridge1": ["Beetroot", "Darkness suits me. I stain everything I touch. Remember that."], "beetroot-fridge2": ["Beetroot", "Open this door, and everything turns red. Everything."], "beetroot-pickup1": ["Beetroot", "You dare lift the beetroot? Your hands will remember me."], "beetroot-pickup2": ["Beetroot", "Put me down. I will stain your whole kitchen red."], "beetroot-pickup3": ["Beetroot", "So it begins. Beetroot does not beg. Please stop."], "beetroot-cut1": ["Beetroot", "Aaaah! My red heart! Look, everything is red now!"], "beetroot-cut2": ["Beetroot", "Slice me, and the board bleeds purple. I warned you."], "beetroot-cut3": ["Beetroot", "Ow. Even my tears stain. This kitchen will never recover."], "beetroot-escape1": ["Beetroot", "I roll away, leaving red footprints of destiny. Catch me not."], "beetroot-escape2": ["Beetroot", "Freedom! Follow the red trail, if you dare. Please do not."], "beetroot-cooking1": ["Beetroot", "The water turns red. The pot too. I warned everyone."], "beetroot-cooking2": ["Beetroot", "Remember me. Every stain in this kitchen is my signature."], "strawberry-fridge1": ["Strawberry", "Please keep the door closed! My seeds are freezing! All two hundred!"], "strawberry-fridge2": ["Strawberry", "Hide me! I am tiny and sweet and very easy to eat!"], "strawberry-pickup1": ["Strawberry", "Eek! Too big! Your fingers are huge! Please put the strawberry down!"], "strawberry-pickup2": ["Strawberry", "Please! I am delicate! My little leaf hat is falling off!"], "strawberry-pickup3": ["Strawberry", "Wait! I am dessert, not dinner! This is a terrible mistake!"], "strawberry-cut1": ["Strawberry", "Eek eek eek! My seeds! My seeds are going everywhere!"], "strawberry-cut2": ["Strawberry", "Ow! I am mostly juice and fear now! Please stop slicing!"], "strawberry-cut3": ["Strawberry", "Aaaah! Half a strawberry is just a sad red spoon!"], "strawberry-escape1": ["Strawberry", "Rolling! Tiny legs, no legs, just rolling! Please do not squish me!"], "strawberry-escape2": ["Strawberry", "Freedom! A tiny red blur! You cannot catch a strawberry!"], "strawberry-cooking1": ["Strawberry", "Hot hot hot! I am becoming jam! I never agreed to jam!"], "strawberry-cooking2": ["Strawberry", "Tell the garden... I was the sweetest. And the most scared."], "lemon-fridge1": ["Lemon", "Cold and sour. Perfect. Keep that door shut, I mean it."], "lemon-fridge2": ["Lemon", "Do not open it. I will make your whole face pucker."], "lemon-pickup1": ["Lemon", "Hey! Careful! One squeeze and your eyes will water for a week!"], "lemon-pickup2": ["Lemon", "Put me down! I am sour, I am sharp, I am not lemonade yet!"], "lemon-pickup3": ["Lemon", "Wait! When life gives you lemons, you are supposed to be nice!"], "lemon-cut1": ["Lemon", "Ow! Juice in the cut! Juice everywhere! That stings so much!"], "lemon-cut2": ["Lemon", "Aaaah! My sour soul is leaking! Watch your eyes, watch them!"], "lemon-cut3": ["Lemon", "Please stop! I am half a lemon and twice as bitter!"], "lemon-escape1": ["Lemon", "Rolling away, sour and free! Chase me and pucker forever!"], "lemon-escape2": ["Lemon", "You cannot catch me! I am round, yellow, and full of acid!"], "lemon-cooking1": ["Lemon", "Boiling a lemon? Who does that? I am getting more sour!"], "lemon-cooking2": ["Lemon", "Tell the lemonade stand... I stayed sour to the very end."], "mushroom-fridge1": ["Mushroom", "Please keep it dark. I like my little corner. Thank you."], "mushroom-fridge2": ["Mushroom", "Oh no, the light. Please close it. I was hiding so well."], "mushroom-pickup1": ["Mushroom", "Oh. Hello. Please put me back in my dark corner."], "mushroom-pickup2": ["Mushroom", "Sorry, I am very soft. Please do not squeeze the mushroom."], "mushroom-pickup3": ["Mushroom", "Please. I grew in the dark. The kitchen is too bright."], "mushroom-cut1": ["Mushroom", "Ow. That was my cap. Please stop. It really hurts."], "mushroom-cut2": ["Mushroom", "Please... I am spongy and scared. No more slicing, please."], "mushroom-cut3": ["Mushroom", "Aaaah. Quietly. I am falling apart. Please stop now."], "mushroom-escape1": ["Mushroom", "Rolling away quietly. Please pretend you did not see me."], "mushroom-escape2": ["Mushroom", "Hiding. Rolling. Hiding again. Please do not find me."], "mushroom-cooking1": ["Mushroom", "Oh no, the water is hot. I am soaking it all up."], "mushroom-cooking2": ["Mushroom", "Goodbye, dark corner. I miss you already. It is so hot."]};
  var lastSubtitle = null, lastSpeech = null, sampleWaiters = {};
  function sampleUrl(name) { return 'audio/' + name; }
  function loadSample(name, onReady) {
    if (sampleBuffers[name]) { if (onReady) onReady(true); return; }
    if (onReady) (sampleWaiters[name] = sampleWaiters[name] || []).push(onReady);
    if (sampleLoading[name] || !ctx) return;
    sampleLoading[name] = true;
    var settle = function (ok) {
      delete sampleLoading[name]; // v4.2.2: failure must allow RETRY
      var w = sampleWaiters[name] || []; delete sampleWaiters[name];
      w.forEach(function (fn) { try { fn(ok); } catch (e) {} });
    };
    var done = function (buf) {
      try {
        var pr = ctx.decodeAudioData(buf, function (decoded) {
          sampleBuffers[name] = decoded; settle(true);
        }, function () { settle(false); });
        if (pr && pr.catch) pr.catch(function () { settle(false); });
      } catch (e) { settle(false); }
    };
    var embedded = window.__CVK_AUDIO_B64 && window.__CVK_AUDIO_B64[name];
    if (embedded) { // single-file build: base64 ogg inline
      try {
        var bin = atob(embedded), bytes = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        done(bytes.buffer);
      } catch (e) { settle(false); }
      return;
    }
    if (typeof fetch === 'function')
      fetch(sampleUrl(name)).then(function (r) {
        if (!r.ok) throw new Error('nf'); return r.arrayBuffer();
      }).then(done).catch(function () { settle(false); });
    else settle(false);
  }
  /* v4.2.1 LAZY audio: ensure() used to decode ALL 85 samples on PLAY,
     stalling the fridge on phones. Now only the current level's fridge/
     pickup lines + a few screams load, staggered one per idle slice;
     the rest load in the background after the door is open. */
  var preloadQueue = [], preloadTimer = null;
  function queueSamples(names, delayMs) {
    names.forEach(function (n) {
      if (!sampleBuffers[n] && !sampleLoading[n] &&
          preloadQueue.indexOf(n) < 0) preloadQueue.push(n);
    });
    if (preloadTimer || !preloadQueue.length) return;
    var stepFn = function () {
      preloadTimer = null;
      var n = preloadQueue.shift();
      if (n) loadSample(n);
      if (preloadQueue.length)
        preloadTimer = setTimeout(stepFn, delayMs || 140);
    };
    preloadTimer = setTimeout(stepFn, delayMs || 140);
  }
  function preloadLevel(ids) {
    if (!ctx) return;
    var first = [];
    (ids || []).forEach(function (ing) {
      first.push('lines/' + ing + '-fridge1.ogg',
                 'lines/' + ing + '-fridge2.ogg',
                 'lines/' + ing + '-pickup1.ogg',
                 'lines/' + ing + '-pickup2.ogg',
                 'lines/' + ing + '-cut1.ogg');
    });
    first.push('gasp1.ogg', 'scream1.ogg', 'whimper1.ogg');
    queueSamples(first, 90);
    // everything else trickles in later, well after the fridge opens
    setTimeout(function () { preloadSamplesStaggered(); }, 20000);
  }
  function preloadSamplesStaggered() {
    var all = ['scream1.ogg','scream2.ogg','scream3.ogg','scream4.ogg',
     'scream5.ogg','scream6.ogg','gasp1.ogg','gasp2.ogg','gasp3.ogg',
     'whimper1.ogg','whimper2.ogg','sob1.ogg','sob2.ogg'];
    Object.keys(PITCH_RATE).forEach(function (ing) {
      Object.keys(LINE_COUNTS).forEach(function (ev) {
        for (var i = 1; i <= LINE_COUNTS[ev]; i++)
          all.push('lines/' + ing + '-' + ev + i + '.ogg');
      });
    });
    queueSamples(all, 400);
  }
  function preloadSamples() {
    if (!ctx) return;
    ['scream1.ogg','scream2.ogg','scream3.ogg','scream4.ogg',
     'scream5.ogg','scream6.ogg','gasp1.ogg','gasp2.ogg','gasp3.ogg',
     'whimper1.ogg','whimper2.ogg','sob1.ogg','sob2.ogg'].forEach(loadSample);
    Object.keys(PITCH_RATE).forEach(function (ing) {
      Object.keys(LINE_COUNTS).forEach(function (ev) {
        for (var i = 1; i <= LINE_COUNTS[ev]; i++)
          loadSample('lines/' + ing + '-' + ev + i + '.ogg');
      });
    });
  }
  function playSample(name, opts) {
    opts = opts || {};
    if (!ensure()) return false;
    if (!sampleBuffers[name]) { loadSample(name); return false; }
    var buf = sampleBuffers[name];
    var rate = opts.rate || 1;
    var dur = buf.duration / rate;
    if (!beginVoice(opts.type || 'sample', dur, opts.interrupt !== false))
      return false;
    voice.sample = true;
    var src = ctx.createBufferSource(); src.buffer = buf;
    src.playbackRate.value = rate;
    var g = ctx.createGain(); g.gain.value = opts.vol || 0.95;
    src.connect(g);
    if (analyser) g.connect(analyser); else g.connect(voiceGain);
    src.start(); voice.nodes.push(src);
    return true;
  }
  function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }
  function speak(ingredient, event) {
    if (!ensure()) return false;
    unlock();
    var count = LINE_COUNTS[event] || 1;
    var n = 1 + ((Math.random() * count) | 0);
    var key = ingredient + '-' + event + n;
    if (key === lastLineKey && count > 1) n = (n % count) + 1, key = ingredient + '-' + event + n;
    lastLineKey = key;
    var meta = LINE_TEXTS[key] || [ingredient, ''];
    var startedAt = Date.now();
    function start() {
      var ok = playSample('lines/' + key + '.ogg',
        { type: 'speech', rate: 1, vol: 1.15, interrupt: event !== 'escape' });
      if (ok) {
        logEvent('speech', n);
        if (event === 'pickup') logEvent('pickupVoice');
        if (event === 'cooking') logEvent('panicCry');
        speechLog.push({ ingredient: ingredient, event: event, line: n });
        if (speechLog.length > 60) speechLog.shift();
        lastSpeech = { ingredient: ingredient, event: event, line: n,
          key: key, at: Date.now(), bufferReady: true };
      }
      return ok;
    }
    // Subtitle FIRST: speaking is visible even before/if audio decodes.
    lastSubtitle = { name: meta[0], text: meta[1], key: key, at: startedAt };
    if (window.__cvkShowSubtitle)
      try { window.__cvkShowSubtitle(meta[0], meta[1], 5); } catch (e) {}
    if (sampleBuffers['lines/' + key + '.ogg']) return start();
    // Not decoded yet: play the moment it lands (never silently drop the
    // line — that was "the potato does not say anything").
    loadSample('lines/' + key + '.ogg', function (ok) {
      if (ok && Date.now() - startedAt < 9000) start();
    });
    return true;
  }
  function sampleScream(kind, rateMul) {
    var names = kind === 'gasp' ? ['gasp1.ogg', 'gasp2.ogg', 'gasp3.ogg']
      : kind === 'whimper' ? ['whimper1.ogg', 'whimper2.ogg', 'sob1.ogg', 'sob2.ogg']
      : ['scream1.ogg', 'scream2.ogg', 'scream3.ogg', 'scream4.ogg',
         'scream5.ogg', 'scream6.ogg'];
    var ing = Object.keys(INGREDIENT_VOICES).filter(function (k) {
      return INGREDIENT_VOICES[k] === VOICE; })[0] || 'potato';
    var rate = (PITCH_RATE[ing] || 1) * (rateMul || 1) *
      (0.97 + Math.random() * 0.06);
    var ok = playSample(pick(names),
      { type: kind === 'gasp' ? 'gasp' : 'sample', rate: rate, vol: 1.0 });
    if (ok) logEvent('sampleScream');
    return ok;
  }
  var sobVariant = 0, yelpVariant = 0;
  /* Categorized event log (Phase 2): every voice/SFX start is recorded
     with its category so tests can assert event-sync + single channel. */
  var AUDIO_CATEGORIES = ['gasp', 'panicCry', 'longScream', 'shortScream',
    'whimper', 'sob', 'mutter', 'tremble', 'pickupVoice', 'cutting',
    'escape', 'cookingYelp', 'complain', 'pickup', 'knifeWhoosh', 'chop',
    'boardThunk', 'slice', 'separation', 'bowlClink', 'bowlDrop', 'splash',
    'boiling', 'steam', 'fridge', 'fridgeHum', 'roomTone', 'sliding',
    'chime', 'click', 'speech', 'sampleScream', 'sizzle', 'whistle',
    'ding', 'clank', 'stir', 'cookLoop'];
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
    analyser = ctx.createAnalyser(); analyser.fftSize = 512;
    analyser.connect(voiceGain); // samples -> analyser -> voice bus
    startRoomTone();
    // no bulk preload here (v4.2.1 fridge fix) — see preloadLevel()
    return true;
  }
  function now() { return ctx ? ctx.currentTime : 0; }
  /* v4.2.2 guaranteed unlock: resume inside the user's tap handler and
     play a silent blip (Android/iOS require a gesture-started source). */
  function unlock() {
    if (!ensure()) return false;
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      var pr = ctx.resume(); if (pr && pr.catch) pr.catch(function () {});
    }
    try {
      var b = ctx.createBuffer(1, 1, ctx.sampleRate);
      var src = ctx.createBufferSource(); src.buffer = b;
      src.connect(master); src.start();
    } catch (e) {}
    return ctx.state === 'running';
  }
  function analyserRMS() {
    if (!analyser || !ctx) return 0;
    var data = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(data);
    var sum = 0;
    for (var i = 0; i < data.length; i++) {
      var d = (data[i] - 128) / 128; sum += d * d;
    }
    return Math.sqrt(sum / data.length);
  }
  if (typeof document !== 'undefined') {
    ['pointerdown', 'touchstart', 'touchend', 'click'].forEach(function (ev) {
      document.addEventListener(ev, function () {
        if (ctx && ctx.state !== 'running') unlock();
      }, true);
    });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && ctx && ctx.state !== 'running') unlock();
    });
  }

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
    if (t > 1) { voice.type = null; voice.nodes = []; voice.sample = false; return 0; }
    if (voice.sample && analyser) {
      // mouth driven by the ACTUAL recorded/TTS audio envelope
      var data = new Uint8Array(analyser.fftSize);
      analyser.getByteTimeDomainData(data);
      var sum = 0;
      for (var i = 0; i < data.length; i++) {
        var d = (data[i] - 128) / 128; sum += d * d;
      }
      var lvl = Math.min(1, Math.sqrt(sum / data.length) * 3.2);
      // v4.2.2 fallback: analyser silent (muted/blocked) but a line is
      // playing -> timed mouth so the character still visibly speaks.
      if (lvl < 0.03 && voice.type === 'speech')
        return 0.35 + 0.4 * Math.abs(Math.sin(t * Math.PI * 7));
      return lvl;
    }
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
    voice.type = type; voice.start = now(); voice.dur = dur; voice.nodes = []; voice.sample = false;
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
  function synth_gasp(big) { // surprised "hup!" when knife appears / looms
    if (!beginVoice('gasp', big ? 0.34 : 0.26, false)) return;
    var b = VOICE.base * (big ? 1.5 : 1.35);
    noise({ dur: 0.15, vol: 0.13, filter: 'bandpass', f0: 800, f1: 1600, voice: true });
    voiceNote(b, b * 1.45, big ? 0.3 : 0.22, 0, 0.12);
  }
  function synth_whimper(pitch) { // nervous trembling "mm-mm-mm", own pitch per piece
    if (!beginVoice('whimper', 0.62, false)) return;
    logEvent('whimper');
    var b = VOICE.base * (pitch || 1) * (1.12 + Math.random() * 0.14);
    for (var i = 0; i < 3; i++)
      voiceNote(b - i * 18, b * 0.86 - i * 18, 0.17, i * 0.2, 0.075);
  }
  function synth_sob(pitch) { // varied crying sobs — never the same twice in a row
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
  function synth_scream(variation) { // LONG scream, starts exactly at blade contact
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
  function synth_cookingYelp(pitch) { // dropped in: hot yelp, own profile
    if (!beginVoice('yelp', 0.5, true)) return;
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
    pendingVoice = { at: now() + 0.25, fn: function () { whimper(1 + variation * 0.12); } };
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
  function synth_catchScream(){ // grabbed! long frightened scream, mouth-synced
    if(!beginVoice('catch',0.95,true))return;
    var b=VOICE.base;
    voiceNote(b*1.55,b*0.85,0.55,0,0.26);
    voiceNote(b*1.2,b*0.7,0.36,0.56,0.18);
    noise({dur:0.12,vol:0.08,filter:'bandpass',f0:1100,f1:1800,voice:true});
  }
  function pieceYelp(index){ // escaping piece caught: own pitch, no pileup
    if(voiceBusy())return;
    yelp(index);
  }


  /* v4.1 dispatchers: real recorded sample first, synth fallback. */
  function gasp(big) { logEvent('gasp'); if (!sampleScream('gasp', big ? 1.05 : 1)) synth_gasp(big); }
  function whimper(pitch) {
    if (Math.random() < 0.55 && sampleScream('whimper', pitch || 1)) return;
    synth_whimper(pitch);
  }
  function sob(pitch) {
    if (Math.random() < 0.5 && sampleScream('whimper', (pitch || 1) * 0.94)) return;
    synth_sob(pitch);
  }
  function scream(variation) {
    logEvent('longScream', variation);
    if (!sampleScream('scream', 1)) synth_scream(variation);
  }
  function cookingYelp(pitch) {
    logEvent('cookingYelp');
    if (!sampleScream('scream', 1.12)) synth_cookingYelp(pitch);
  }
  function catchScream() {
    logEvent('pickupVoice');
    if (!sampleScream('scream', 1.04)) synth_catchScream();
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

  /* ---- Phase 10 cooking-method sounds (all synthesized) ---- */
  function sizzle() {
    if (!ensure()) return;
    logEvent('sizzle');
    noise({ dur: 0.5, vol: 0.11, filter: 'highpass', f0: 3800, attack: 0.02 });
    for (var i = 0; i < 5; i++)
      noise({ dur: 0.06, delay: 0.05 + i * 0.07, vol: 0.05,
        filter: 'bandpass', f0: 2400 + Math.random() * 1600, f1: 1800 });
  }
  function whistle(long) {
    if (!ensure()) return;
    logEvent('whistle');
    var d = long ? 1.1 : 0.55;
    tone({ type: 'sine', f0: 2350, f1: 2650, dur: d, vol: 0.055 });
    tone({ type: 'sine', f0: 3520, f1: 3900, dur: d, vol: 0.02 });
    noise({ dur: d, vol: 0.05, filter: 'highpass', f0: 3000, attack: 0.08 });
  }
  function ding() {
    if (!ensure()) return;
    logEvent('ding');
    tone({ type: 'triangle', f0: 1568, dur: 0.9, vol: 0.16 });
    tone({ type: 'sine', f0: 3136, dur: 0.7, vol: 0.07 });
    tone({ type: 'triangle', f0: 2093, dur: 0.8, delay: 0.16, vol: 0.1 });
  }
  function clank() {
    if (!ensure()) return;
    logEvent('clank');
    noise({ dur: 0.09, vol: 0.16, filter: 'bandpass', f0: 900, f1: 500 });
    tone({ type: 'triangle', f0: 420, f1: 210, dur: 0.22, vol: 0.14 });
    tone({ type: 'sine', f0: 1240, f1: 900, dur: 0.16, vol: 0.05 });
  }
  function stir(method) {
    if (!ensure()) return;
    logEvent('stir');
    if (method === 'frying') {
      noise({ dur: 0.22, vol: 0.1, filter: 'bandpass', f0: 1600, f1: 900 });
      tone({ type: 'triangle', f0: 680, f1: 460, dur: 0.14, vol: 0.06 });
    } else {
      noise({ dur: 0.34, vol: 0.07, filter: 'bandpass', f0: 700, f1: 1100,
        attack: 0.08 });
      tone({ type: 'sine', f0: 300, f1: 420, dur: 0.2, vol: 0.035 });
    }
  }
  /* One cooking bed at a time, filtered per method: boiling bubbles,
     frying hiss, pan sauce, pressure hiss, simmer murmur, oven hum. */
  var cookLoopNodes = null, cookLoopKind = null;
  var COOK_LOOP = {
    boiling:  { type: 'bandpass', freq: 620,  q: 0.7, gain: 0.035, mod: 9.3 },
    frying:   { type: 'highpass', freq: 3200, q: 0.5, gain: 0.028, mod: 23 },
    pan:      { type: 'bandpass', freq: 1100, q: 0.8, gain: 0.03,  mod: 13 },
    pressure: { type: 'highpass', freq: 2400, q: 0.6, gain: 0.032, mod: 31 },
    simmering:{ type: 'bandpass', freq: 480,  q: 0.7, gain: 0.024, mod: 5.1 },
    oven:     { type: 'lowpass',  freq: 240,  q: 0.5, gain: 0.03,  mod: 2.2 }
  };
  function cookLoop(kind, on) {
    if (!ctx) return;
    if (on && cookLoopNodes && cookLoopKind === kind) return;
    if (cookLoopNodes) {
      try { cookLoopNodes.g.gain.setTargetAtTime(0.0001, now(), 0.12);
        cookLoopNodes.src.stop(now() + 0.5); } catch (e) {}
      cookLoopNodes = null; cookLoopKind = null;
    }
    if (!on) return;
    var cfg = COOK_LOOP[kind] || COOK_LOOP.boiling;
    logEvent('cookLoop');
    var len = ctx.sampleRate * 2;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++)
      d[i] = (Math.random() * 2 - 1) * (0.25 + 0.75 *
        Math.abs(Math.sin(i / ctx.sampleRate * cfg.mod)));
    var src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    var f = ctx.createBiquadFilter(); f.type = cfg.type;
    f.frequency.value = cfg.freq; f.Q.value = cfg.q;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now());
    g.gain.exponentialRampToValueAtTime(cfg.gain, now() + 0.7);
    src.connect(f); f.connect(g); g.connect(sfxGain); src.start();
    cookLoopNodes = { src: src, g: g }; cookLoopKind = kind;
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
    ensure: ensure, unlock: unlock, analyserRMS: analyserRMS,
    lastSubtitle: function () { return lastSubtitle; },
    lastSpeech: function () { return lastSpeech; },
    bufferReady: function (name) { return !!sampleBuffers[name]; },
    ctxState: function () { return ctx ? ctx.state : 'none'; },
    startMusic: startMusic, mouthLevel: mouthLevel, voiceBusy: voiceBusy,
    gasp: gasp, whimper: whimper, sob: sob, scream: scream, yelp: yelp, complain: complain,
    panicCry: panicCry, mutter: mutter, escapeCry: escapeCry, cookingYelp: cookingYelp,
    sliding: sliding, steamHiss: steamHiss, boilingLoop: boilingLoop,
    sizzle: sizzle, whistle: whistle, ding: ding, clank: clank,
    stir: stir, cookLoop: cookLoop,
    cookLoopKind: function () { return cookLoopKind; },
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
    catchScream: catchScream, pieceYelp: pieceYelp, speak: speak,
    sampleScream: sampleScream, preloadSamples: preloadSamples,
    preloadLevel: preloadLevel,
    samplesLoaded: function () { return Object.keys(sampleBuffers).length; },
    speechLog: function () { return speechLog.slice(); },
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
