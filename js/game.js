/* Crying Veggies Kitchen — PHASE 2 cutting-animation upgrade, v1.5.0-phase2:
   named per-piece emotional states (calm/nervous/scared/crying/screaming/
   trembling/escaping/grabbed/beingCut/separated/sad — NO happy state),
   close-up cutting camera, tear lifecycle, juice-puddle accumulation,
   independent piece personalities, categorized event-synced audio.
   HARD RULE (user, applies to ALL current + future ingredients): NO SMILES
   EVER. Mouths may only be neutral flat, worried wobble, frown, frightened
   open, scream oval, or sad/tired droop. Mouth curvature is clamped <= 0
   inside applyMouthHalf itself, so no state/transition can smile.
   Sequences A+C (fridge + escaping pieces) preserved. ONE potato.
   Overhead cutting board scene + SEPARATE top-down cooking scene. The whole potato, its two halves and its four
   quarters are all built from the SAME parametric irregular-ellipsoid
   surface, clipped by the vertical (x=0) and horizontal (y=cutY) planes,
   with pale flesh caps on the cut planes. Facial features are fragments
   of the original face: left eye/brow/mouth-half stay on the left pieces,
   right eye/brow/mouth-half on the right; top quarters carry eyes/brows/
   nose, bottom quarters carry cheeks/mouth halves. No face is ever
   duplicated: visible eyes == 2 and mouth halves == 2 at every stage.
   Cut 1 = vertical swipe, cut 2 = horizontal swipe, then drag the four
   pieces into the boiling pot. Phase 2 (other ingredients/levels) is
   intentionally NOT built; juice colours + voice personalities for future
   ingredients exist as data only. */
(function () {
  'use strict';
  var VERSION = '4.4.0-phase10-levels-methods';
  var POTATO_SCALE = 0.78; // Phase 1.2: 22% smaller, whole character+face

  /* Ingredient data (only potato is playable in Phase 1). Juice colour is
     what emerges along the cut line; voice = cartoon voice personality. */
  /* Ingredient definitions drive EVERYTHING: parametric model shape,
     skin/flesh texture, face layout, juice/trail colours, voice,
     personality (dodge/escape/tear/reaction timing). NO SMILES for any
     of them (mouth clamp in applyMouthHalf). */
  function ingDef(o){ o.restY = 0.14 + o.shape.B*o.scale*0.92; return o; }
  var INGREDIENTS = {
    potato: ingDef({ id:'potato', name:'Potato', icon:'', juice:0xf2c94c, trail:0xf7d774,
      juiceName:'pale golden-yellow', scale:0.78, shape:{A:0.84,B:0.62,C:0.58,cutY:-0.02},
      skin:'#a9763f', flesh:'#ecd9a8', lid:0xb57a3e, nose:0xa96f34, rough:0.82,
      face:{eyeX:0.32,eyeY:0.20,mouthY:-0.27,cheekX:0.49,cheekY:-0.17,eyeScale:1.0},
      dodge:1.0, escape:1.0, tearMul:1.0, preCry:0, dart:0.4, trembleMul:1.0, bob:1.0,
      voice:{base:330,formant:650,formant2:1450,sobRate:1.0} }),
    tomato: ingDef({ id:'tomato', name:'Tomato', icon:'', juice:0xe83a1e, trail:0xff6a3d,
      juiceName:'rich red-orange', scale:0.74, shape:{A:0.74,B:0.66,C:0.64,cutY:-0.02},
      skin:'#c22412', flesh:'#e86a4a', lid:0xc22418, nose:0xb81f14, rough:0.28,
      face:{eyeX:0.31,eyeY:0.19,mouthY:-0.29,cheekX:0.47,cheekY:-0.15,eyeScale:1.16},
      dodge:1.25, escape:1.2, tearMul:1.05, preCry:0, dart:1.6, trembleMul:1.15, bob:1.25,
      voice:{base:560,formant:950,formant2:2100,sobRate:1.1} }),
    onion: ingDef({ id:'onion', name:'Onion', icon:'', juice:0xf7f3e8, trail:0xfffaf0,
      juiceName:'translucent white', scale:0.74, shape:{A:0.70,B:0.68,C:0.62,cutY:-0.02},
      skin:'#cdb4d9', flesh:'#f3e9f5', lid:0xc9a8d8, nose:0xb58cc4, rough:0.42,
      face:{eyeX:0.28,eyeY:0.15,mouthY:-0.30,cheekX:0.43,cheekY:-0.19,eyeScale:1.08},
      dodge:0.9, escape:0.92, tearMul:1.9, preCry:1, dart:0.7, trembleMul:0.9, bob:0.95,
      voice:{base:620,formant:1000,formant2:2000,sobRate:1.8} }),
    carrot: ingDef({ id:'carrot', name:'Carrot', icon:'', juice:0xf07d18, trail:0xffa53c,
      juiceName:'orange', scale:0.66, shape:{A:1.18,B:0.44,C:0.42,cutY:-0.01}, taper:0.58,
      skin:'#d96a12', flesh:'#f2a54e', lid:0xc65a0e, nose:0xb54f08, rough:0.55,
      face:{eyeX:0.34,eyeY:0.12,mouthY:-0.19,cheekX:0.52,cheekY:-0.10,eyeScale:0.9},
      dodge:1.35, escape:1.3, tearMul:0.95, preCry:0, dart:1.3, trembleMul:1.3, bob:1.35,
      voice:{base:880,formant:1400,formant2:2800,sobRate:1.35} }),
    pepper: ingDef({ id:'pepper', name:'Bell Pepper', icon:'', juice:0xf08a7a, trail:0xffa08e,
      juiceName:'pale red', scale:0.76, shape:{A:0.72,B:0.68,C:0.62,cutY:-0.02}, lobes:0.095,
      skin:'#b81a10', flesh:'#e88a68', lid:0xb81c1c, nose:0xa01616, rough:0.32,
      face:{eyeX:0.29,eyeY:0.18,mouthY:-0.28,cheekX:0.46,cheekY:-0.16,eyeScale:1.0},
      dodge:0.75, escape:0.85, tearMul:0.9, preCry:0, dart:0.5, trembleMul:0.65, bob:0.85, brave:1,
      voice:{base:470,formant:820,formant2:1750,sobRate:1.0} }),
    eggplant: ingDef({ id:'eggplant', name:'Eggplant', icon:'', juice:0x7b3fa0, trail:0x9a63c4,
      juiceName:'purple', scale:0.68, shape:{A:1.06,B:0.52,C:0.50,cutY:-0.02}, taper:0.30,
      skin:'#4a2472', flesh:'#e2d3ae', lid:0x452066, nose:0x3d1a5c, rough:0.24,
      face:{eyeX:0.31,eyeY:0.14,mouthY:-0.25,cheekX:0.48,cheekY:-0.13,eyeScale:0.96},
      dodge:0.62, escape:0.7, tearMul:1.1, preCry:0, dart:0.25, trembleMul:0.6, bob:0.7,
      voice:{base:262,formant:540,formant2:1180,sobRate:0.85} }),
    /* ===== PHASE 9: six truly new ingredients (12 total) ===== */
    cucumber: ingDef({ id:'cucumber', name:'Cucumber', icon:'', juice:0x9fd66a, trail:0xc4ec9a,
      juiceName:'light green', scale:0.60, shape:{A:1.28,B:0.40,C:0.38,cutY:-0.01}, taper:0.16,
      skin:'#1e5c2e', flesh:'#d8ecc0', lid:0x2c6b34, nose:0x2c6b34, rough:0.38,
      face:{eyeX:0.30,eyeY:0.10,mouthY:-0.17,cheekX:0.48,cheekY:-0.08,eyeScale:0.98},
      dodge:0.85, escape:0.95, tearMul:0.8, preCry:0, dart:0.35, trembleMul:0.55, bob:0.8,
      voice:{base:420,formant:760,formant2:1600,sobRate:0.9} }),
    apple: ingDef({ id:'apple', name:'Apple', icon:'', juice:0xf2d492, trail:0xf7e3ae,
      juiceName:'pale cream-golden', scale:0.72, shape:{A:0.72,B:0.66,C:0.64,cutY:-0.02},
      skin:'#b81a24', flesh:'#f7ecd2', lid:0x8f1420, nose:0x9c1620, rough:0.22,
      face:{eyeX:0.30,eyeY:0.16,mouthY:-0.28,cheekX:0.46,cheekY:-0.14,eyeScale:1.05},
      dodge:1.1, escape:1.15, tearMul:1.0, preCry:0, dart:0.9, trembleMul:1.05, bob:1.15,
      voice:{base:600,formant:1000,formant2:2150,sobRate:1.15} }),
    beetroot: ingDef({ id:'beetroot', name:'Beetroot', icon:'', juice:0xa8123e, trail:0xc2184e,
      juiceName:'deep magenta-red', scale:0.72, shape:{A:0.70,B:0.70,C:0.62,cutY:-0.02},
      skin:'#7d1840', flesh:'#b81a4e', lid:0x5c0e2a, nose:0x5c0e2a, rough:0.5,
      face:{eyeX:0.29,eyeY:0.14,mouthY:-0.29,cheekX:0.45,cheekY:-0.15,eyeScale:1.0},
      dodge:0.8, escape:0.82, tearMul:1.15, preCry:0, dart:0.4, trembleMul:0.8, bob:0.85,
      voice:{base:360,formant:700,formant2:1500,sobRate:1.0} }),
    strawberry: ingDef({ id:'strawberry', name:'Strawberry', icon:'', juice:0xe81e3c, trail:0xff4a5e,
      juiceName:'bright red', scale:0.70, shape:{A:0.66,B:0.72,C:0.58,cutY:0.02},
      skin:'#c21830', flesh:'#f2808e', lid:0xa8162c, nose:0xa8162c, rough:0.3,
      face:{eyeX:0.27,eyeY:0.22,mouthY:-0.24,cheekX:0.42,cheekY:-0.08,eyeScale:1.0},
      dodge:1.3, escape:1.25, tearMul:1.2, preCry:0, dart:1.2, trembleMul:1.35, bob:1.3,
      voice:{base:960,formant:1500,formant2:3000,sobRate:1.4} }),
    lemon: ingDef({ id:'lemon', name:'Lemon', icon:'', juice:0xf7e26a, trail:0xfbe98e,
      juiceName:'pale yellow', scale:0.66, shape:{A:1.02,B:0.54,C:0.50,cutY:-0.01},
      skin:'#e8c81a', flesh:'#fbe98e', lid:0xc9a814, nose:0xc9a814, rough:0.45,
      face:{eyeX:0.30,eyeY:0.13,mouthY:-0.21,cheekX:0.47,cheekY:-0.10,eyeScale:1.04},
      dodge:1.15, escape:1.1, tearMul:1.05, preCry:0, dart:1.0, trembleMul:1.2, bob:1.1,
      voice:{base:740,formant:1250,formant2:2550,sobRate:1.25} }),
    mushroom: ingDef({ id:'mushroom', name:'Mushroom', icon:'', juice:0xe2d4b8, trail:0xefe4cc,
      juiceName:'pale beige', scale:0.74, shape:{A:0.78,B:0.70,C:0.62,cutY:0.10},
      skin:'#9a7a5c', flesh:'#efe4cc', lid:0x8a6a4e, nose:0xd8c8a8, rough:0.62,
      face:{eyeX:0.27,eyeY:0.30,mouthY:0.02,cheekX:0.42,cheekY:0.14,eyeScale:0.98},
      dodge:0.55, escape:0.6, tearMul:1.25, preCry:1, dart:0.2, trembleMul:1.1, bob:0.65,
      voice:{base:500,formant:880,formant2:1850,sobRate:1.3} })
  };

  /* ===== PHASE 5: SEPARATE RIG PROFILES + BEHAVIOUR CLIPS =====
     One reusable controller (applyEye/Brow/Mouth + updateEmotion +
     sequence updaters) driven by a SEPARATE profile per ingredient:
     facial proportions, blink/tear style+rate, tremble, fear curve,
     dodge/escape/pickup/cutting/post-cut/cooking behaviour and voice
     character all differ. Pieces inherit the profile with independent
     seeded phase, so fragments never move in sync. NO SMILES: the
     mouth clamp in applyMouthHalf is unchanged and absolute. */
  var RIG_PROFILES = {
    potato: { label:'nervous slow tremble', eyeW:0.92, eyeH:1.14, pupil:1.0,
      browThick:0.027, browArch:0.62, browTilt:1.0, browMove:0.06, browFreq:13,
      mouthW:0.92, mouthH:1.38, mouthDroop:0.13, mouthWobble:0.05, mouthFreq:15,
      cheek:1.0, blinkSlow:3.8, blinkFast:1.35, blinkDur:0.24, blinkStyle:'single',
      tearRate:1.0, tearSize:1.0, tearBead:1.0, trembleAmp:1.0, trembleFreq:42,
      fearGain:1.0, fearCurve:1.0, fearFloor:0.05, fearRise:2.2, fearFall:1.0,
      eyeOpenMul:1.0, dartAmp:0.45, dartFreq:7.5, blend:1.0, mouthAmp:1.0, mouthLag:20,
      dodgeAmp:1.0, dodgeSpeed:1.0, dodgeHeight:0.3, tireAfter:3,
      escapeSpeed:1.0, escapeTurn:0.55, escapeWiggle:0.055, hopDist:0.58, hopDur:0.46, hopHeight:0.27,
      pickupSquash:3.0, pickupWiggle:24, pickupTears:6, cutSquash:1.0, sepDelay:0.9, sepBounce:1.0,
      cookBobFreq:2.9, cookBobAmp:0.02, cookSway:0.07, juiceDrip:0.85, voicePitch:1.0 },
    tomato: { label:'energetic rapid dramatic bouncy', eyeW:1.02, eyeH:1.22, pupil:0.88,
      browThick:0.023, browArch:0.85, browTilt:1.25, browMove:0.09, browFreq:21,
      mouthW:1.12, mouthH:1.55, mouthDroop:0.1, mouthWobble:0.09, mouthFreq:23,
      cheek:1.2, blinkSlow:2.4, blinkFast:0.75, blinkDur:0.15, blinkStyle:'double',
      tearRate:1.25, tearSize:0.9, tearBead:0.85, trembleAmp:1.25, trembleFreq:58,
      fearGain:1.18, fearCurve:0.72, fearFloor:0.12, fearRise:3.4, fearFall:1.7,
      eyeOpenMul:1.12, dartAmp:1.35, dartFreq:13, blend:1.55, mouthAmp:1.15, mouthLag:30,
      dodgeAmp:1.3, dodgeSpeed:1.45, dodgeHeight:0.42, tireAfter:4,
      escapeSpeed:1.28, escapeTurn:1.15, escapeWiggle:0.11, hopDist:0.72, hopDur:0.34, hopHeight:0.4,
      pickupSquash:3.8, pickupWiggle:38, pickupTears:8, cutSquash:1.35, sepDelay:0.45, sepBounce:1.45,
      cookBobFreq:4.6, cookBobAmp:0.038, cookSway:0.13, juiceDrip:0.5, voicePitch:1.08 },
    onion: { label:'continuous tears, frequent blink, pre-cry', eyeW:0.98, eyeH:1.05, pupil:1.08,
      browThick:0.021, browArch:0.95, browTilt:1.35, browMove:0.075, browFreq:17,
      mouthW:0.85, mouthH:1.2, mouthDroop:0.2, mouthWobble:0.11, mouthFreq:19,
      cheek:0.8, blinkSlow:1.7, blinkFast:0.55, blinkDur:0.19, blinkStyle:'flutter',
      tearRate:2.3, tearSize:1.18, tearBead:1.35, trembleAmp:0.85, trembleFreq:36,
      fearGain:1.05, fearCurve:0.85, fearFloor:0.3, fearRise:2.6, fearFall:0.55,
      eyeOpenMul:0.94, dartAmp:0.6, dartFreq:9, blend:1.15, mouthAmp:0.9, mouthLag:17,
      dodgeAmp:0.92, dodgeSpeed:0.95, dodgeHeight:0.26, tireAfter:3,
      escapeSpeed:0.92, escapeTurn:0.7, escapeWiggle:0.075, hopDist:0.52, hopDur:0.5, hopHeight:0.22,
      pickupSquash:2.7, pickupWiggle:29, pickupTears:12, cutSquash:0.9, sepDelay:1.15, sepBounce:0.8,
      cookBobFreq:3.4, cookBobAmp:0.026, cookSway:0.09, juiceDrip:0.65, voicePitch:1.04 },
    carrot: { label:'quick nervous darting', eyeW:0.84, eyeH:1.28, pupil:0.82,
      browThick:0.019, browArch:0.5, browTilt:1.45, browMove:0.1, browFreq:27,
      mouthW:0.72, mouthH:1.62, mouthDroop:0.09, mouthWobble:0.13, mouthFreq:31,
      cheek:0.65, blinkSlow:2.0, blinkFast:0.65, blinkDur:0.12, blinkStyle:'double',
      tearRate:1.1, tearSize:0.82, tearBead:0.75, trembleAmp:1.45, trembleFreq:72,
      fearGain:1.22, fearCurve:0.65, fearFloor:0.16, fearRise:3.8, fearFall:2.0,
      eyeOpenMul:1.08, dartAmp:1.6, dartFreq:17, blend:1.8, mouthAmp:1.05, mouthLag:34,
      dodgeAmp:1.42, dodgeSpeed:1.65, dodgeHeight:0.34, tireAfter:4,
      escapeSpeed:1.42, escapeTurn:1.5, escapeWiggle:0.14, hopDist:0.68, hopDur:0.3, hopHeight:0.3,
      pickupSquash:3.4, pickupWiggle:46, pickupTears:7, cutSquash:1.2, sepDelay:0.35, sepBounce:1.6,
      cookBobFreq:5.4, cookBobAmp:0.03, cookSway:0.16, juiceDrip:0.55, voicePitch:1.12 },
    pepper: { label:'brave, then late panic', eyeW:1.06, eyeH:1.0, pupil:1.02,
      browThick:0.034, browArch:0.42, browTilt:0.7, browMove:0.045, browFreq:10,
      mouthW:1.05, mouthH:1.15, mouthDroop:0.08, mouthWobble:0.035, mouthFreq:11,
      cheek:0.9, blinkSlow:4.6, blinkFast:1.1, blinkDur:0.27, blinkStyle:'slow',
      tearRate:0.85, tearSize:1.05, tearBead:0.8, trembleAmp:0.6, trembleFreq:30,
      fearGain:1.3, fearCurve:2.1, fearFloor:0.02, fearRise:4.2, fearFall:0.8,
      eyeOpenMul:0.96, dartAmp:0.35, dartFreq:6, blend:0.85, mouthAmp:1.1, mouthLag:22,
      dodgeAmp:0.78, dodgeSpeed:0.8, dodgeHeight:0.24, tireAfter:2, braveUntil:0.85,
      escapeSpeed:0.86, escapeTurn:0.45, escapeWiggle:0.04, hopDist:0.5, hopDur:0.52, hopHeight:0.2,
      pickupSquash:2.4, pickupWiggle:18, pickupTears:5, cutSquash:0.8, sepDelay:0.7, sepBounce:0.85,
      cookBobFreq:2.4, cookBobAmp:0.018, cookSway:0.055, juiceDrip:0.95, voicePitch:0.96 },
    eggplant: { label:'dramatic droopy slow', eyeW:1.1, eyeH:0.88, pupil:1.14,
      browThick:0.03, browArch:1.05, browTilt:1.15, browMove:0.05, browFreq:8,
      mouthW:0.98, mouthH:1.05, mouthDroop:0.26, mouthWobble:0.06, mouthFreq:9,
      cheek:1.1, blinkSlow:5.2, blinkFast:1.8, blinkDur:0.42, blinkStyle:'droopy',
      tearRate:1.35, tearSize:1.28, tearBead:1.2, trembleAmp:0.55, trembleFreq:22,
      fearGain:0.92, fearCurve:1.35, fearFloor:0.18, fearRise:1.4, fearFall:0.45,
      eyeOpenMul:0.86, dartAmp:0.22, dartFreq:4.5, blend:0.6, mouthAmp:0.85, mouthLag:12,
      dodgeAmp:0.64, dodgeSpeed:0.62, dodgeHeight:0.18, tireAfter:2,
      escapeSpeed:0.68, escapeTurn:0.32, escapeWiggle:0.035, hopDist:0.42, hopDur:0.66, hopHeight:0.14,
      pickupSquash:2.1, pickupWiggle:13, pickupTears:9, cutSquash:0.7, sepDelay:1.45, sepBounce:0.6,
      cookBobFreq:1.8, cookBobAmp:0.034, cookSway:0.11, juiceDrip:0.75, voicePitch:0.92 },
    cucumber: { label:'cool calm, then quietly panics', eyeW:0.9, eyeH:1.02, pupil:0.95,
      browThick:0.022, browArch:0.55, browTilt:0.85, browMove:0.05, browFreq:9,
      mouthW:0.8, mouthH:1.1, mouthDroop:0.14, mouthWobble:0.04, mouthFreq:10,
      cheek:0.7, blinkSlow:4.2, blinkFast:1.2, blinkDur:0.26, blinkStyle:'slow',
      tearRate:0.8, tearSize:0.9, tearBead:0.85, trembleAmp:0.5, trembleFreq:26,
      fearGain:1.15, fearCurve:1.7, fearFloor:0.04, fearRise:2.6, fearFall:1.1,
      eyeOpenMul:0.94, dartAmp:0.3, dartFreq:5.5, blend:0.8, mouthAmp:0.9, mouthLag:18,
      dodgeAmp:0.85, dodgeSpeed:0.9, dodgeHeight:0.2, tireAfter:3,
      escapeSpeed:0.95, escapeTurn:0.5, escapeWiggle:0.05, hopDist:0.55, hopDur:0.44, hopHeight:0.2,
      pickupSquash:2.5, pickupWiggle:16, pickupTears:5, cutSquash:0.85, sepDelay:0.8, sepBounce:0.9,
      cookBobFreq:2.6, cookBobAmp:0.02, cookSway:0.06, juiceDrip:0.9, voicePitch:0.98 },
    apple: { label:'cheerful denial, bouncy panic', eyeW:1.0, eyeH:1.18, pupil:0.9,
      browThick:0.024, browArch:0.8, browTilt:1.1, browMove:0.08, browFreq:18,
      mouthW:1.0, mouthH:1.4, mouthDroop:0.1, mouthWobble:0.08, mouthFreq:20,
      cheek:1.25, blinkSlow:2.8, blinkFast:0.85, blinkDur:0.16, blinkStyle:'double',
      tearRate:1.05, tearSize:0.95, tearBead:0.9, trembleAmp:1.1, trembleFreq:52,
      fearGain:1.1, fearCurve:0.9, fearFloor:0.08, fearRise:3.0, fearFall:1.4,
      eyeOpenMul:1.08, dartAmp:0.95, dartFreq:11, blend:1.4, mouthAmp:1.1, mouthLag:27,
      dodgeAmp:1.2, dodgeSpeed:1.3, dodgeHeight:0.4, tireAfter:4,
      escapeSpeed:1.2, escapeTurn:1.0, escapeWiggle:0.1, hopDist:0.7, hopDur:0.36, hopHeight:0.38,
      pickupSquash:3.5, pickupWiggle:34, pickupTears:7, cutSquash:1.25, sepDelay:0.5, sepBounce:1.35,
      cookBobFreq:4.2, cookBobAmp:0.034, cookSway:0.12, juiceDrip:0.6, voicePitch:1.06 },
    beetroot: { label:'deep dramatic, stains everything', eyeW:0.96, eyeH:1.0, pupil:1.05,
      browThick:0.03, browArch:0.9, browTilt:1.2, browMove:0.055, browFreq:11,
      mouthW:0.92, mouthH:1.18, mouthDroop:0.2, mouthWobble:0.055, mouthFreq:12,
      cheek:0.95, blinkSlow:3.6, blinkFast:1.1, blinkDur:0.3, blinkStyle:'single',
      tearRate:1.2, tearSize:1.1, tearBead:1.1, trembleAmp:0.75, trembleFreq:32,
      fearGain:1.0, fearCurve:1.15, fearFloor:0.12, fearRise:2.0, fearFall:0.7,
      eyeOpenMul:0.92, dartAmp:0.4, dartFreq:6.5, blend:0.9, mouthAmp:0.95, mouthLag:16,
      dodgeAmp:0.8, dodgeSpeed:0.82, dodgeHeight:0.22, tireAfter:3,
      escapeSpeed:0.85, escapeTurn:0.42, escapeWiggle:0.045, hopDist:0.5, hopDur:0.5, hopHeight:0.2,
      pickupSquash:2.6, pickupWiggle:20, pickupTears:8, cutSquash:0.95, sepDelay:1.0, sepBounce:0.85,
      cookBobFreq:2.8, cookBobAmp:0.028, cookSway:0.09, juiceDrip:1.5, voicePitch:0.94 },
    strawberry: { label:'sweet squeaky, seeds everywhere', eyeW:1.04, eyeH:1.26, pupil:0.85,
      browThick:0.02, browArch:0.88, browTilt:1.3, browMove:0.09, browFreq:24,
      mouthW:0.85, mouthH:1.5, mouthDroop:0.1, mouthWobble:0.11, mouthFreq:27,
      cheek:1.3, blinkSlow:2.2, blinkFast:0.7, blinkDur:0.13, blinkStyle:'double',
      tearRate:1.3, tearSize:0.88, tearBead:0.8, trembleAmp:1.35, trembleFreq:66,
      fearGain:1.2, fearCurve:0.7, fearFloor:0.14, fearRise:3.6, fearFall:1.8,
      eyeOpenMul:1.14, dartAmp:1.25, dartFreq:15, blend:1.65, mouthAmp:1.12, mouthLag:32,
      dodgeAmp:1.35, dodgeSpeed:1.5, dodgeHeight:0.38, tireAfter:4,
      escapeSpeed:1.3, escapeTurn:1.3, escapeWiggle:0.13, hopDist:0.66, hopDur:0.32, hopHeight:0.34,
      pickupSquash:3.7, pickupWiggle:42, pickupTears:9, cutSquash:1.3, sepDelay:0.4, sepBounce:1.5,
      cookBobFreq:5.0, cookBobAmp:0.032, cookSway:0.14, juiceDrip:1.1, voicePitch:1.18 },
    lemon: { label:'sour sharp, sprays when cut', eyeW:0.94, eyeH:1.12, pupil:0.92,
      browThick:0.023, browArch:0.66, browTilt:1.35, browMove:0.085, browFreq:20,
      mouthW:0.82, mouthH:1.3, mouthDroop:0.12, mouthWobble:0.1, mouthFreq:24,
      cheek:0.85, blinkSlow:2.6, blinkFast:0.8, blinkDur:0.15, blinkStyle:'flutter',
      tearRate:1.15, tearSize:0.92, tearBead:0.88, trembleAmp:1.2, trembleFreq:60,
      fearGain:1.14, fearCurve:0.8, fearFloor:0.1, fearRise:3.2, fearFall:1.6,
      eyeOpenMul:1.04, dartAmp:1.1, dartFreq:13.5, blend:1.5, mouthAmp:1.08, mouthLag:29,
      dodgeAmp:1.25, dodgeSpeed:1.35, dodgeHeight:0.34, tireAfter:4,
      escapeSpeed:1.18, escapeTurn:1.1, escapeWiggle:0.11, hopDist:0.64, hopDur:0.35, hopHeight:0.32,
      pickupSquash:3.3, pickupWiggle:38, pickupTears:8, cutSquash:1.15, sepDelay:0.45, sepBounce:1.4,
      cookBobFreq:4.6, cookBobAmp:0.03, cookSway:0.13, juiceDrip:1.6, voicePitch:1.1 },
    mushroom: { label:'shy soft, hides in dark corner', eyeW:1.02, eyeH:0.96, pupil:1.1,
      browThick:0.026, browArch:1.0, browTilt:1.25, browMove:0.04, browFreq:8,
      mouthW:0.78, mouthH:1.0, mouthDroop:0.24, mouthWobble:0.07, mouthFreq:9,
      cheek:0.9, blinkSlow:4.8, blinkFast:1.6, blinkDur:0.38, blinkStyle:'droopy',
      tearRate:1.4, tearSize:1.15, tearBead:1.25, trembleAmp:1.05, trembleFreq:38,
      fearGain:1.05, fearCurve:1.0, fearFloor:0.34, fearRise:2.4, fearFall:0.5,
      eyeOpenMul:0.88, dartAmp:0.25, dartFreq:4.8, blend:0.7, mouthAmp:0.82, mouthLag:13,
      dodgeAmp:0.6, dodgeSpeed:0.65, dodgeHeight:0.16, tireAfter:2,
      escapeSpeed:0.62, escapeTurn:0.35, escapeWiggle:0.04, hopDist:0.44, hopDur:0.6, hopHeight:0.15,
      pickupSquash:2.2, pickupWiggle:15, pickupTears:10, cutSquash:0.75, sepDelay:1.3, sepBounce:0.65,
      cookBobFreq:2.1, cookBobAmp:0.024, cookSway:0.07, juiceDrip:0.5, voicePitch:1.0 }
  };
  Object.keys(INGREDIENTS).forEach(function (id) {
    INGREDIENTS[id].rig = RIG_PROFILES[id];
  });
  /* ===== PHASE 10: 11 main levels + 6 cooking methods =====
     methods[] = Sequence D stages (L8 fries, then simmers). Eggplant +
     cucumber stay as always-unlocked bonus cards so no character is
     lost. All 12 ingredients appear across the 11 dishes + bonus. */
  var METHODS = {
    boiling:  { label:'Boiling',        verb:'STIR',      vessel:'pot',
      addText:'Tap the glowing piece into the pot!',
      cookText:'Boiling! Tap STIR!',
      doneText:'Boiled together, sad and tired. No smiles. Not one.' },
    frying:   { label:'Frying',         verb:'TOSS',      vessel:'wok',
      addText:'Tap the glowing piece into the hot wok!',
      cookText:'Sizzling! Tap TOSS!',
      doneText:'Fried and browned, sad and tired. No smiles. Not one.' },
    pan:      { label:'Pan Cooking',    verb:'STIR',      vessel:'skillet',
      addText:'Tap the glowing piece into the skillet!',
      cookText:'Pan cooking! Tap STIR!',
      doneText:'Pan-cooked in sauce, sad and tired. No smiles. Not one.' },
    pressure: { label:'Pressure Cooking', verb:'CLOSE LID', vessel:'pressure cooker',
      addText:'Tap the glowing piece into the pressure cooker!',
      cookText:'Pressure building… whistle!',
      doneText:'Pressure-cooked, steamed and tired. No smiles. Not one.' },
    simmering:{ label:'Simmering',      verb:'STIR',      vessel:'saucepan',
      addText:'Tap the glowing piece into the saucepan!',
      cookText:'Simmering… tap STIR!',
      doneText:'Simmered soft, sad and tired. No smiles. Not one.' },
    oven:     { label:'Oven Baking',    verb:'CLOSE DOOR', vessel:'oven tray',
      addText:'Tap the glowing piece onto the oven tray!',
      cookText:'Baking… wait for the ding!',
      doneText:'Baked golden, sad and tired. No smiles. Not one.' }
  };
  var LEVELS = [
    { name:'Potato Soup', methods:['boiling'], items:['potato'] },
    { name:'Tomato Soup', methods:['boiling'], items:['tomato','onion'] },
    { name:'Vegetable Stir-Fry', methods:['frying'], items:['carrot','pepper','mushroom'] },
    { name:'Potato Curry', methods:['pan'], items:['potato','tomato','onion'] },
    { name:'Carrot Soup', methods:['boiling'], items:['carrot','onion'] },
    { name:'Apple Dessert', methods:['pan'], items:['apple','lemon'] },
    { name:'Beetroot Stew', methods:['pressure'], items:['beetroot','potato'] },
    { name:'Mushroom Curry', methods:['frying','simmering'], items:['mushroom','onion','tomato'] },
    { name:'Stuffed Bell Pepper', methods:['oven'], items:['pepper','tomato','onion'] },
    { name:'Strawberry Dessert', methods:['simmering'], items:['strawberry','apple'] },
    { name:'Mixed Vegetable Pressure Curry', methods:['pressure'],
      items:['carrot','potato','beetroot','pepper'] },
    /* Bonus cards: always unlocked, no character lost. */
    { name:'Eggplant Curry', methods:['pan'], bonus:true, items:['eggplant'] },
    { name:'Cucumber Salad', methods:['boiling'], bonus:true, items:['cucumber'] }
  ];
  var MAIN_LEVEL_COUNT = 11;
  function methodLabel(lv) {
    return lv.methods.map(function (m) { return METHODS[m].label; }).join(' \u2192 ');
  }
  /* Progress + migration: v4.3 saved cvk-unlocked (index, 5 mains) and
     cvk-stars-v1 (array by old index). v4.4 saves cvk-progress-v44.
     Migration keeps at least the same number of main levels unlocked
     and carries stars across by matching dish name. Old keys are left
     untouched so a rollback still sees its own progress. */
  var levelIndex = 0, unlockedLevel = 0, bestStars = [];
  var progressMigrated = false;
  (function loadProgress() {
    try {
      var raw = localStorage.getItem('cvk-progress-v44');
      if (raw) {
        var d = JSON.parse(raw) || {};
        unlockedLevel = Math.min(MAIN_LEVEL_COUNT - 1,
          Math.max(0, parseInt(d.unlocked, 10) || 0));
        bestStars = Array.isArray(d.stars) ? d.stars.slice(0, LEVELS.length) : [];
        return;
      }
      var oldUnlocked = Math.max(0,
        parseInt(localStorage.getItem('cvk-unlocked') || '0', 10) || 0);
      var oldStars = [];
      try { oldStars = JSON.parse(localStorage.getItem('cvk-stars-v1') || '[]') || []; }
      catch (e2) { oldStars = []; }
      var OLD_NAMES = ['Potato Soup','Tomato Soup','Vegetable Soup','Carrot Stew',
        'Mixed Vegetable Curry','Cucumber Salad','Apple Dessert','Beetroot Stew',
        'Strawberry Dessert','Lemon Soup','Mushroom Curry'];
      unlockedLevel = Math.min(MAIN_LEVEL_COUNT - 1, oldUnlocked);
      bestStars = LEVELS.map(function (lv) {
        var oi = OLD_NAMES.indexOf(lv.name);
        return oi >= 0 ? Math.min(3, Math.max(0, oldStars[oi] || 0)) : 0;
      });
      progressMigrated = oldUnlocked > 0 || oldStars.some(function (v) { return v > 0; });
    } catch (e) { unlockedLevel = 0; bestStars = []; }
  })();
  function saveProgress() {
    try { localStorage.setItem('cvk-progress-v44', JSON.stringify(
      { unlocked: unlockedLevel, stars: bestStars })); } catch (e) {}
  }
  if (progressMigrated) saveProgress();
  function saveUnlocks(){ saveProgress(); }
  var CUR = INGREDIENTS.potato; // ingredient whose shape is being built/cut
  var ING = CUR;
  function levelDef(){ return LEVELS[levelIndex]; }
  function totalPieces(){ return levelDef().items.length * 4; }

  /* ================= renderer / scene / camera ================= */
  var canvas = document.getElementById('game-canvas');
  // Renderer is created by js/boot.js: classic WebGL2 only (v4.2.0,
  // user request — WebGPU froze/janked on their phone). No 1MB limit:
  // 2026-12-29): zip delivery, quality first, mobile perf via quality tiers.
  var renderer = window.CVK_RENDERER;
  if (!renderer) throw new Error('Open index.html (boot.js creates the renderer first)');

  function col(c) { return new THREE.Color(c); } // r152+ ColorManagement converts sRGB hex
  var scene = new THREE.Scene();
  scene.background = col(0x0a0e13);
  var camera = new THREE.PerspectiveCamera(52, 1, 0.1, 60);
  // Overhead cutting camera (board fills frame) + top-down cooking camera
  var CAM_CUT = new THREE.Vector3(0, 5.55, 2.0), CAM_CUT_LOOK = new THREE.Vector3(0, 0, 0.02);
  var CAM_COOK = new THREE.Vector3(0, 6.95, 1.95), CAM_COOK_LOOK = new THREE.Vector3(0, 0, 0.42);
  var CAM_FRIDGE = new THREE.Vector3(0, 2.02, 7.4), CAM_FRIDGE_LOOK = new THREE.Vector3(0.08, 1.36, 0);
  var camFridge = 1;      // 1 = fridge scene camera, 0 = board camera
  var camCollect = 0;     // Sequence C pull-back so bowl hand + chaos fit
  var CAM_BASE = CAM_CUT.clone(), CAM_LOOK = CAM_CUT_LOOK.clone();
  var camBlend = 0; // 0 cutting scene -> 1 cooking scene
  camera.position.copy(CAM_BASE);
  var camZoom = 0;        // cinematic close-up amount 0..1 (cutting)
  var camPanX = 0;        // transfer framing pan toward the pot
  /* ===== PHASE 6: PER-SEQUENCE CAMERA RIGS + TRAUMA SHAKE =====
     One rig per sequence (position/look/FOV offset/near/far), blended
     with eased weights (camFridge/camCollect/camBlend/camZoom/camPush)
     so transitions never snap. Idle breathing + tiny pointer parallax
     (disabled while aiming). Shake is trauma-based, amplitude-capped,
     user-adjustable (Off/Low/Normal, persisted) and applied ONLY to
     the rendered camera: input mapping (raycast/plane/toScreen) always
     uses the unshaken base camera, so aim/taps are never offset. */
  var CAM_RIGS = {
    A: { pos: CAM_FRIDGE, look: CAM_FRIDGE_LOOK, fovDelta: -2, near: 0.1, far: 60 },
    B: { pos: CAM_CUT, look: CAM_CUT_LOOK, fovDelta: 0, near: 0.1, far: 60 },
    C: { pos: new THREE.Vector3(0, 6.1, 2.85),
         look: new THREE.Vector3(0, -0.06, 0.54), fovDelta: 2, near: 0.1, far: 60 },
    D: { pos: CAM_COOK, look: CAM_COOK_LOOK, fovDelta: -1, near: 0.1, far: 60 }
  };
  var camPush = 0;        // fridge-open push-in amount 0..1
  var camParX = 0, camParY = 0; // damped pointer parallax
  var SHAKE_MAX = 0.11;   // world-unit amplitude cap at trauma 1
  var shakeSetting = 'normal';
  try { var _ss = localStorage.getItem('cvk-shake-v1');
    if (_ss === 'off' || _ss === 'low' || _ss === 'normal') shakeSetting = _ss;
  } catch (e) {}
  var shakeTrauma = 0, shakeAmpNow = 0, shakeMaxObserved = 0;
  var shakeEvents = {}, lastShakeEvent = null;
  function shakeMul() {
    return shakeSetting === 'off' ? 0 : shakeSetting === 'low' ? 0.45 : 1;
  }
  function addShake(amount, event) {
    shakeTrauma = Math.min(1, shakeTrauma + amount); // hard cap
    if (event) { shakeEvents[event] = (shakeEvents[event] || 0) + 1;
      lastShakeEvent = event; }
  }
  function setShakeSetting(s) {
    if (s !== 'off' && s !== 'low' && s !== 'normal') return shakeSetting;
    shakeSetting = s;
    try { localStorage.setItem('cvk-shake-v1', s); } catch (e) {}
    var el = document.getElementById('menu-shake');
    if (el) el.textContent = 'Camera Shake: ' +
      (s === 'normal' ? 'Normal' : s === 'low' ? 'Low' : 'Off');
    return shakeSetting;
  }
  var _camPos = new THREE.Vector3(), _camLook = new THREE.Vector3();
  var _camDir = new THREE.Vector3(), _prevCamPos = null, _prevCamDir = null;
  var _baseCamPos = CAM_FRIDGE.clone(), _baseCamQuat = new THREE.Quaternion();
  var camTrack = { maxStep: 0, maxSpeed: 0, maxAngDeg: 0, maxAngSpeed: 0,
    samples: 0 };
  function currentCamRig() {
    if (camFridge > 0.5) return 'A';
    if (camBlend > 0.5) return 'D';
    if (camCollect > 0.5) return 'C';
    return 'B';
  }
  /* Run fn with the UNSHAKEN base camera (input mapping only). */
  function withBaseCamera(fn) {
    var px = camera.position.x, py = camera.position.y, pz = camera.position.z;
    var q = camera.quaternion.clone();
    camera.position.copy(_baseCamPos);
    camera.quaternion.copy(_baseCamQuat);
    camera.updateMatrixWorld(true);
    var r = fn();
    camera.position.set(px, py, pz);
    camera.quaternion.copy(q);
    camera.updateMatrixWorld(true);
    return r;
  }

  /* v4.0 realistic-dark lighting: dim blue/brown ambient, warm pendant
     key spot, cool teal fill, blue gas-flame light in Sequence D.
     Per-sequence intensities are blended in updateLighting(). */
  var hemi = new THREE.HemisphereLight(0x33455e, 0x2a1a10, 0.34);
  scene.add(hemi);
  var sun = new THREE.DirectionalLight(0xffd9a8, 1.15);
  sun.position.set(-2.6, 6.5, 2.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.normalBias = 0.09; sun.shadow.bias = -0.0002;
  sun.shadow.camera.left = -4; sun.shadow.camera.right = 4;
  sun.shadow.camera.top = 4; sun.shadow.camera.bottom = -3;
  sun.shadow.camera.far = 18; sun.shadow.bias = -0.0004;
  scene.add(sun);
  var fill = new THREE.PointLight(0x7fd8cf, 2.2, 16, 2);
  fill.position.set(2.6, 2.6, 3.4); scene.add(fill);
  var pendantSpot = new THREE.SpotLight(0xffc37a, 30, 14, 0.62, 0.55, 1.6);
  pendantSpot.position.set(0.15, 4.4, 0.9);
  pendantSpot.target.position.set(0, 0, 0.2);
  pendantSpot.castShadow = false; // v4.2.1: sun is the only shadow light
  pendantSpot.shadow.mapSize.set(1024, 1024);
  pendantSpot.shadow.bias = -0.0004; pendantSpot.shadow.normalBias = 0.06;
  scene.add(pendantSpot); scene.add(pendantSpot.target);
  var flameLight = new THREE.PointLight(0x4a8cff, 0, 7, 2);
  flameLight.position.set(0, 0.55, -0.38); scene.add(flameLight);
  var moonLight = new THREE.DirectionalLight(0x8fb8e8, 0.32);
  moonLight.position.set(-4, 3.4, 1.5); // v4.2.1: not added — every light
  // in the scene taxes every material's shader on a phone GPU; hemi+fill
  // already carry the cool tone. Kept as an object for intensity blending.
  // dust motes drifting in the pendant shaft
  var DUST_N = 60, dustPos = new Float32Array(DUST_N * 3), dustSeed = [];
  for (var di = 0; di < DUST_N; di++) {
    dustPos[di*3] = (Math.random()-0.5) * 3.4;
    dustPos[di*3+1] = Math.random() * 3.4;
    dustPos[di*3+2] = (Math.random()-0.5) * 3.0 + 0.3;
    dustSeed.push(Math.random() * 10);
  }
  var dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  var dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0xffd9a0, size: 0.022, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false }));
  dust.name = 'dust-motes'; scene.add(dust);
  function updateDust(dt) {
    var arr = dustGeo.attributes.position.array;
    for (var i = 0; i < DUST_N; i++) {
      arr[i*3+1] -= dt * (0.03 + 0.02 * Math.sin(dustSeed[i]));
      arr[i*3] += Math.sin(elapsed * 0.5 + dustSeed[i]) * dt * 0.03;
      if (arr[i*3+1] < 0.05) arr[i*3+1] = 3.4;
    }
    dustGeo.attributes.position.needsUpdate = true;
  }
  var lightBlend = { fridge: 1, cook: 0 };
  function updateLighting(dt) {
    // fridge/menu: cold teal; board/collect: warm pendant; pot: flame
    var cookT = (typeof state !== 'undefined' &&
      (state === 'transfer' || state === 'cooking' || state === 'complete')) ? 1 : 0;
    lightBlend.cook = damp(lightBlend.cook, cookT, 2.2, dt);
    lightBlend.fridge = damp(lightBlend.fridge, camFridge, 2.2, dt);
    var f = lightBlend.fridge, c = lightBlend.cook;
    pendantSpot.intensity = lerp(22, 9, f) * (1 - 0.35 * c);
    sun.intensity = lerp(1.0, 0.5, f);
    hemi.intensity = lerp(0.30, 0.40, f);
    fill.intensity = lerp(1.4, 3.4, f);
    moonLight.intensity = lerp(0.22, 0.5, f);
    flameLight.intensity = c * (5.5 + Math.sin(elapsed * 23) * 1.1 +
      Math.sin(elapsed * 41) * 0.7);
    dust.material.opacity = 0.28 + 0.3 * (1 - f);
  }

  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    if (window.CVK_POST && window.CVK_POST.resize) window.CVK_POST.resize();
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.8 ? 56 : 44;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();

  /* ================= helpers ================= */
  /* Procedural surface detail: seeded value-noise height field -> normal
     map + roughness map + AO map, generated once at 512px, shared by all
     materials. This is the Phase 2 surface-depth layer. */
  var _detailMaps = null;
  function detailMaps() {
    if (_detailMaps) return _detailMaps;
    var S = (typeof IS_TOUCH_DEV !== 'undefined' && IS_TOUCH_DEV) ? 256 : 512,
      grid = [], seed = 1234567;
    function rnd(){ seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var layers = [4, 8, 16, 32, 64].map(function(n){
      var g = []; for (var i = 0; i < n * n; i++) g.push(rnd()); return { n: n, g: g };
    });
    function noise(u, v) {
      var val = 0, amp = 0.5;
      for (var li = 0; li < layers.length; li++) {
        var L = layers[li], x = u * L.n, y = v * L.n;
        var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
        var sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
        function at(a, b){ return L.g[((b % L.n) * L.n) + (a % L.n)]; }
        val += amp * ((at(xi,yi)*(1-sx)+at(xi+1,yi)*sx)*(1-sy) + (at(xi,yi+1)*(1-sx)+at(xi+1,yi+1)*sx)*sy);
        amp *= 0.55;
      }
      return val;
    }
    var hgt = new Float32Array(S * S);
    for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) hgt[y * S + x] = noise(x / S, y / S);
    function makeTex(fn) {
      var c = document.createElement('canvas'); c.width = c.height = S;
      var g = c.getContext('2d'), img = g.createImageData(S, S);
      for (var i = 0; i < S * S; i++) {
        var x = i % S, y = (i / S) | 0, rgb = fn(x, y, hgt[i]);
        img.data[i*4] = rgb[0]; img.data[i*4+1] = rgb[1]; img.data[i*4+2] = rgb[2]; img.data[i*4+3] = 255;
      }
      g.putImageData(img, 0, 0);
      var t = new THREE.CanvasTexture(c);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
      return t;
    }
    var normal = makeTex(function(x, y) {
      var dx = (hgt[y*S + ((x+1)%S)] - hgt[y*S + ((x-1+S)%S)]) * 2.2;
      var dy = (hgt[((y+1)%S)*S + x] - hgt[((y-1+S)%S)*S + x]) * 2.2;
      var inv = 1 / Math.sqrt(dx*dx + dy*dy + 1);
      return [(-dx*inv*0.5+0.5)*255, (-dy*inv*0.5+0.5)*255, inv*255];
    });
    var rough = makeTex(function(x, y, h) { var v = 150 + h * 105; return [v, v, v]; });
    var ao = makeTex(function(x, y, h) { var v = 205 + h * 50; return [v, v, v]; });
    _detailMaps = { normal: normal, rough: rough, ao: ao };
    return _detailMaps;
  }
  var _matCache = {};
  function mat(color, rough, metal) {
    var key = color + '|' + (rough == null ? 0.8 : rough) + '|' + (metal || 0);
    if (_matCache[key]) return _matCache[key];
    var d = detailMaps();
    var m = new THREE.MeshStandardMaterial({ color: col(color),
      roughness: rough == null ? 0.8 : rough, metalness: metal || 0,
      normalMap: d.normal, normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: IS_TOUCH_DEV ? null : d.rough,
      envMapIntensity: 0.4 });
    _matCache[key] = m;
    return m;
  }
  function mesh(geo, material, x, y, z, parent) {
    var m = new THREE.Mesh(geo, material);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true;
    (parent || scene).add(m);
    return m;
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function damp(cur, target, rate, dt) { return lerp(cur, target, 1 - Math.exp(-rate * dt)); }
  function quatFromXZ(xDir, zApprox) {
    var x = xDir.clone().normalize();
    var z = zApprox.clone().addScaledVector(x, -zApprox.dot(x)).normalize();
    var y = new THREE.Vector3().crossVectors(z, x);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  }

  var IS_TOUCH_DEV = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  function canvasTexture(w, h, draw, rx, ry) {
    // v4.1: cap texture resolution on phones (512) — 1024 uploads were
    // part of the fridge-freeze jank on weaker GPUs.
    var scale = (IS_TOUCH_DEV && w > 512) ? 512 / w : 1;
    var c = document.createElement('canvas');
    c.width = Math.round(w * scale); c.height = Math.round(h * scale);
    var g = c.getContext('2d');
    if (scale !== 1) g.scale(scale, scale);
    draw(g, w, h);
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(rx || 1, ry || 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = IS_TOUCH_DEV ? 4 : 8;
    tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
    return tex;
  }
  var tileTex = canvasTexture(512, 512, function (g) {
    g.fillStyle = '#141a20'; g.fillRect(0, 0, 512, 512); // dark grout
    var cols = ['#232d36', '#1d262f', '#27333d', '#202a33'];
    for (var r = 0; r < 4; r++) for (var c = 0; c < 2; c++) {
      g.fillStyle = cols[(r * 2 + c) % 4];
      var x = c * 256 + (r % 2 ? -128 : 0);
      g.fillRect(x + 4, r * 128 + 4, 248, 120);
      g.fillRect(x + 260, r * 128 + 4, 248, 120);
      g.fillStyle = 'rgba(200,225,235,.10)';
      g.fillRect(x + 4, r * 128 + 4, 248, 26); g.fillRect(x + 260, r * 128 + 4, 248, 26);
    }
  }, 5, 2.2);
  function woodTex(base, dark, light) {
    return canvasTexture(512, 512, function (g) {
      g.fillStyle = base; g.fillRect(0, 0, 512, 512);
      for (var i = 0; i < 64; i++) {
        g.strokeStyle = i % 3 ? dark : light; g.globalAlpha = 0.06 + Math.random() * 0.10;
        g.lineWidth = 1 + Math.random() * 3; g.beginPath();
        var y = Math.random() * 512; g.moveTo(0, y);
        g.bezierCurveTo(160, y + 10 - Math.random() * 20, 340, y - 10 + Math.random() * 20, 512, y);
        g.stroke();
      }
      // plank seams + knots for a real dark-wood read
      g.globalAlpha = 0.55; g.strokeStyle = dark; g.lineWidth = 3;
      for (var p = 0; p <= 4; p++) { g.beginPath(); g.moveTo(0, p * 128); g.lineTo(512, p * 128); g.stroke(); }
      for (var k2 = 0; k2 < 7; k2++) {
        var kx = Math.random() * 512, ky = Math.random() * 512;
        for (var rr = 9; rr > 1; rr -= 2.4) {
          g.globalAlpha = 0.16; g.strokeStyle = dark; g.lineWidth = 1.6;
          g.beginPath(); g.ellipse(kx, ky, rr * 1.7, rr, 0.2, 0, 7); g.stroke();
        }
      }
      g.globalAlpha = 1;
    }, 2, 1);
  }
  var counterTex = woodTex('#38261a', '#20140c', '#513824');
  var boardTex = (function () { // scarred dark board: grain, knife marks, stains
    var t = woodTex('#46301a', '#2a1a0c', '#5f4426');
    var c = t.image, g = c.getContext('2d');
    for (var i = 0; i < 90; i++) { // knife scores
      g.strokeStyle = i % 3 ? 'rgba(20,12,5,.45)' : 'rgba(190,150,100,.22)';
      g.lineWidth = 0.8 + Math.random() * 1.4;
      var x = Math.random() * 512, y = Math.random() * 512, a = Math.random() * 3.14, l = 12 + Math.random() * 42;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    for (var j = 0; j < 12; j++) { // old juice stains
      g.fillStyle = ['rgba(90,40,20,.20)','rgba(60,50,20,.22)','rgba(70,30,40,.18)'][j % 3];
      g.beginPath(); g.ellipse(Math.random()*512, Math.random()*512, 24+Math.random()*60, 14+Math.random()*34, Math.random()*3, 0, 7); g.fill();
    }
    t.needsUpdate = true; return t;
  })();

  /* ============ two scenes: overhead board / top-down pot ============ */
  var BOARD_TOP = 0.14;
  var POT_POS = new THREE.Vector3(0, 0, -0.38); // cooking scene only
  var POT_RIM_Y = 0.58, WATER_Y = 0.54;
  var waterMesh = null, waterBase = null, potHit = null, potGlow = null;
  /* Phase 10 method equipment: one group per cooking method, toggled in
     Sequence D. Names start 'method-' so mergeStatic never fuses them. */
  var methodGroups = {}, stoveHobGroup = null, cookUtensil = null;
  var cookRefs = {}; // lid/door/tray/sauce/oil/shimmer/glow parts
  var waterTint = 0;
  var WATER_CLEAR = new THREE.Color(0x1d5a72);
  var WATER_JUICY = new THREE.Color(0xc98a68);
  var fridgeGroup = new THREE.Group(); fridgeGroup.name = 'fridge-scene'; scene.add(fridgeGroup);
  var cutGroup = new THREE.Group(); cutGroup.name = 'cutting-scene';
  cutGroup.visible = false; scene.add(cutGroup);
  var cookGroup = new THREE.Group(); cookGroup.name = 'cooking-scene';
  cookGroup.visible = false; scene.add(cookGroup);
  var trayRing = null;
  var trayGroup = null; // ceramic tray; fades/slides away once empty
  var trayMats = [], trayOpacity = 1;

  /* Cohesive kitchen backdrop (warm cream/orange/tomato/charcoal/green):
     tiled wall, window daylight, cabinets, pendant, utensil rail, spice
     shelf, plant. Depth layers behind the gameplay, never occluding it. */
  function buildKitchenBackdrop(group, wallZ, opts) {
    opts = opts || {};
    var wall = mesh(new THREE.PlaneGeometry(11, 5.2),
      new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.42, envMapIntensity: 0.65 }),
      0, 2.2, wallZ, group);
    wall.castShadow = false;
    // window with daylight + frame + sill plant (left)
    var winG = new THREE.Group(); winG.position.set(-2.55, 2.75, wallZ + 0.06); group.add(winG);
    var sky = mesh(new THREE.PlaneGeometry(1.7, 2.1),
      new THREE.MeshBasicMaterial({ color: col(0x16283e) }), 0, 0, 0, winG);
    sky.castShadow = false;
    var sunDisc = mesh(new THREE.CircleGeometry(0.3, 24),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.65, 1.9) }), -0.4, 0.55, 0.01, winG);
    sunDisc.castShadow = false;
    [[-0.55,0.2],[0.35,-0.35],[0.55,0.62]].forEach(function(cl){
      var cloud = mesh(new THREE.SphereGeometry(0.24, 14, 10), mat(0x2c3a48, 0.95), cl[0], cl[1], 0.01, winG);
      cloud.scale.set(1.7, 0.55, 0.3); cloud.castShadow = false;
    });
    var frameMat = mat(0x2e2620, 0.6);
    [[0,1.09,1.86,0.12],[0,-1.09,1.86,0.12],[-0.9,0,0.12,2.3],[0.9,0,0.12,2.3],[0,0,0.07,2.1],[0,0,1.7,0.07]]
      .forEach(function(f){
        var bar = mesh(new THREE.BoxGeometry(f[2], f[3], 0.09), frameMat, f[0], f[1], 0.05, winG);
        bar.castShadow = false;
      });
    mesh(new THREE.BoxGeometry(2.0, 0.09, 0.3), frameMat, 0, -1.2, 0.14, winG).castShadow = false;
    mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.2, 14), mat(0x6b4230, 0.8), 0.55, -1.05, 0.16, winG);
    for (var li = 0; li < 6; li++) {
      var lf = mesh(new THREE.SphereGeometry(0.11, 10, 8), mat(li % 2 ? 0x2c5a34 : 0x3a6b3e, 0.9),
        0.55 + Math.cos(li * 1.05) * 0.13, -0.82 + (li % 3) * 0.07, 0.16 + Math.sin(li * 1.05) * 0.1, winG);
      lf.scale.set(0.55, 1.3, 0.55); lf.castShadow = false;
    }
    // daylight shaft from the window (quality-scaled, fx-shaft)
    var shaft = new THREE.Mesh(new THREE.ConeGeometry(1.5, 4.6, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: col(0x9fc4e8), transparent: true, opacity: 0.07,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    shaft.position.set(-1.7, 1.7, wallZ + 1.15); shaft.rotation.z = 0.62; shaft.rotation.x = -0.35;
    shaft.name = 'fx-shaft'; shaft.renderOrder = 8; group.add(shaft);
    // wall cabinets (right) with doors + knobs + under-cabinet glow strip
    var cabMat = mat(0x232a30, 0.55), cabDoor = mat(0x2b333b, 0.5);
    [1.55, 2.85].forEach(function(cx){
      mesh(new THREE.BoxGeometry(1.18, 1.7, 0.42), cabMat, cx, 3.15, wallZ + 0.24, group);
      mesh(new THREE.BoxGeometry(1.02, 1.52, 0.05), cabDoor, cx, 3.15, wallZ + 0.47, group).castShadow = false;
      var knob = mesh(new THREE.SphereGeometry(0.05, 12, 10), mat(0xb08a4a, 0.35, 0.8),
        cx + (cx < 2 ? 0.4 : -0.4), 2.62, wallZ + 0.52, group);
      knob.castShadow = false;
    });
    var strip = mesh(new THREE.BoxGeometry(2.5, 0.05, 0.08),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.15, 0.55) }),
      2.2, 2.26, wallZ + 0.42, group);
    strip.castShadow = false;
    // pendant lamp centre-top: cord, tomato-red shade, warm bulb (bloom)
    var pend = new THREE.Group(); pend.position.set(0.15, 0, wallZ + 1.5); group.add(pend);
    mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 8), mat(0x333a44, 0.6), 0, 4.6, 0, pend).castShadow = false;
    var shadeM = mesh(new THREE.ConeGeometry(0.52, 0.5, 28, 1, true),
      new THREE.MeshStandardMaterial({ color: col(0x16191d), roughness: 0.4, metalness: 0.6,
        side: THREE.DoubleSide, envMapIntensity: 0.9 }), 0, 3.72, 0, pend);
    shadeM.castShadow = false;
    var bulb = mesh(new THREE.SphereGeometry(0.13, 16, 12),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.5, 1.3) }), 0, 3.52, 0, pend);
    bulb.castShadow = false;
    var pShaft = new THREE.Mesh(new THREE.ConeGeometry(1.25, 3.4, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: col(0xffd9a0), transparent: true, opacity: 0.032,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    pShaft.position.set(0.15, 1.85, wallZ + 1.5); pShaft.name = 'fx-shaft';
    pShaft.renderOrder = 8; group.add(pShaft);
    // utensil rail with hanging ladle/spatula/whisk silhouettes
    var rail = mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 10),
      mat(0x8b98a4, 0.3, 0.85), 2.2, 1.95, wallZ + 0.3, group);
    rail.rotation.z = Math.PI / 2; rail.castShadow = false;
    [1.45, 2.2, 2.95].forEach(function(ux, ui){
      mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.62, 8), mat(0x4a3220, 0.75),
        ux, 1.62, wallZ + 0.3, group).castShadow = false;
      if (ui === 0) { var cup = mesh(new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI*2, Math.PI/2, Math.PI/2),
        mat(0x9aa8b4, 0.25, 0.85), ux, 1.32, wallZ + 0.3, group); cup.castShadow = false; }
      else if (ui === 1) { mesh(new THREE.BoxGeometry(0.24, 0.34, 0.04), mat(0x3a3f45, 0.5, 0.4),
        ux, 1.18, wallZ + 0.3, group).castShadow = false; }
      else { var whisk = mesh(new THREE.ConeGeometry(0.14, 0.42, 10, 1, true),
        new THREE.MeshStandardMaterial({ color: col(0x8b98a4), roughness: 0.3, metalness: 0.85,
          wireframe: true }), ux, 1.12, wallZ + 0.3, group); whisk.castShadow = false; }
    });
    // hanging pans beside the rail
    [1.08, 3.32].forEach(function(px, pi){
      var pan = mesh(new THREE.CylinderGeometry(0.3 - pi*0.06, 0.26 - pi*0.05, 0.07, 26),
        mat(0x1d2126, 0.45, 0.7), px, 1.42, wallZ + 0.3, group);
      pan.rotation.x = Math.PI / 2; pan.castShadow = false;
      mesh(new THREE.BoxGeometry(0.07, 0.42, 0.04), mat(0x14171b, 0.5, 0.6),
        px, 1.82, wallZ + 0.3, group).castShadow = false;
    });
    // spice shelf (left, below window)
    mesh(new THREE.BoxGeometry(1.9, 0.07, 0.34), mat(0x3a2818, 0.7), -2.5, 1.28, wallZ + 0.22, group);
    [0x7d2a1e, 0xa87c34, 0x2c5a52, 0x9a5a28, 0x4c3464].forEach(function(sc, si){
      var jx = -3.25 + si * 0.38;
      mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.34, 16), mat(sc, 0.35), jx, 1.49, wallZ + 0.22, group);
      mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 16), mat(0x2a2a2e, 0.45, 0.5), jx, 1.69, wallZ + 0.22, group)
        .castShadow = false;
      var lab = mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.15, 16, 1, true), mat(0xcbbfa4, 0.8),
        jx, 1.47, wallZ + 0.22, group);
      lab.castShadow = false;
    });
    if (opts.clock) {
      var clockM = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.07, 28), mat(0xd8cdb4, 0.6),
        3.9, 3.6, wallZ + 0.1, group);
      clockM.rotation.x = Math.PI / 2; clockM.castShadow = false;
      var clockRim = mesh(new THREE.TorusGeometry(0.34, 0.045, 10, 32), mat(0x1c1f24, 0.5, 0.5),
        3.9, 3.6, wallZ + 0.15, group);
      clockRim.castShadow = false;
    }
  }

  (function buildCuttingScene() {
    buildKitchenBackdrop(cutGroup, -3.15, {});
    // wooden table fills the backdrop edges only
    var table = mesh(new THREE.BoxGeometry(9, 0.1, 9),
      new THREE.MeshStandardMaterial({ map: counterTex, roughness: 0.6, envMapIntensity: 0.5 }), 0, -0.05, 0.4, cutGroup);
    table.castShadow = false;
    // big board filling the frame (reference composition)
    var boardShape = new THREE.Shape();
    (function(){ var w2 = 1.62, h2 = 2.55, r = 0.34;
      boardShape.moveTo(-w2 + r, -h2);
      boardShape.lineTo(w2 - r, -h2); boardShape.quadraticCurveTo(w2, -h2, w2, -h2 + r);
      boardShape.lineTo(w2, h2 - r); boardShape.quadraticCurveTo(w2, h2, w2 - r, h2);
      boardShape.lineTo(-w2 + r, h2); boardShape.quadraticCurveTo(-w2, h2, -w2, h2 - r);
      boardShape.lineTo(-w2, -h2 + r); boardShape.quadraticCurveTo(-w2, -h2, -w2 + r, -h2);
    })();
    var boardGeo = new THREE.ExtrudeGeometry(boardShape,
      { depth: 0.13, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
    var boardTex2 = boardTex.clone(); boardTex2.needsUpdate = true;
    boardTex2.repeat.set(0.30, 0.19); boardTex2.offset.set(0.5, 0.5);
    var board = mesh(boardGeo,
      new THREE.MeshStandardMaterial({ map: boardTex2, roughness: 0.62,
        normalMap: detailMaps().normal, normalScale: new THREE.Vector2(0.25,0.25),
        envMapIntensity: 0.45 }), 0, 0.14, 0.25, cutGroup);
    board.rotation.x = Math.PI / 2; board.castShadow = false; board.name = 'board';
    // board edge band (darker end-grain) + hanging hole ring
    var holeRing = mesh(new THREE.TorusGeometry(0.14, 0.03, 10, 24), mat(0x4a3220, 0.65),
      0, BOARD_TOP + 0.01, -2.18, cutGroup);
    holeRing.rotation.x = Math.PI / 2; holeRing.castShadow = false;
    // juice groove inset
    var grooveMat = mat(0x33200f, 0.85);
    [[0,-2.02,2.8,0.045],[0,2.52,2.8,0.045],[-1.4,0.25,0.045,4.6],[1.4,0.25,0.045,4.6]].forEach(function(g){
      var gr = mesh(new THREE.BoxGeometry(g[2],0.012,g[3]), grooveMat, g[0], BOARD_TOP+0.004, g[1], cutGroup);
      gr.castShadow=false;
    });
    // handle hole near top of board
    var hole = mesh(new THREE.CylinderGeometry(0.13,0.13,0.02,20), mat(0x241608,0.95), 0, BOARD_TOP+0.006, -2.18, cutGroup);
    hole.castShadow=false;
    // small props at frame edges only (NO side pot in cutting scene)
    var bowl = mesh(new THREE.SphereGeometry(0.34,24,12,0,Math.PI*2,Math.PI/2,Math.PI/2),
      mat(0x2e343c,0.4,0.3), -1.55, 0.34, -2.05, cutGroup);
    bowl.material.side = THREE.DoubleSide;
    [[1.5,-2.1,0x7d2a1e],[1.72,-1.72,0xa87c34]].forEach(function(j){
      mesh(new THREE.CylinderGeometry(0.12,0.12,0.3,16), mat(j[2],0.4), j[0],0.15,j[1],cutGroup);
      mesh(new THREE.CylinderGeometry(0.13,0.13,0.06,16), mat(0x2a2a2e,0.45,0.5), j[0],0.33,j[1],cutGroup);
    });
    // scattered herbs bottom-left edge
    for (var i=0;i<7;i++){
      var leaf = mesh(new THREE.SphereGeometry(0.07,10,8), mat(0x2c5a34,0.95),
        -1.35+ (i%3)*0.16, BOARD_TOP+0.03, 2.15+Math.floor(i/3)*0.15, cutGroup);
      leaf.scale.set(1.4,0.35,0.7); leaf.rotation.y=i*0.9; leaf.castShadow=false;
    }
  })();

  (function buildCookingScene() {
    buildKitchenBackdrop(cookGroup, -3.15, { clock: true });
    // dark stove top filling frame, glowing burner, HUGE top-down pot
    var stove = mesh(new THREE.BoxGeometry(9,0.1,9), mat(0x14181e,0.5,0.3), 0,-0.05,0.4, cookGroup);
    stove.castShadow=false;
    stoveHobGroup = new THREE.Group(); stoveHobGroup.name = 'method-stove';
    cookGroup.add(stoveHobGroup);
    mesh(new THREE.BoxGeometry(3.3,0.06,5.4), mat(0x1b212a,0.42,0.35), 0,0.02,0.3, stoveHobGroup).castShadow=false;
    var boilGroup = new THREE.Group(); boilGroup.name = 'method-boiling';
    cookGroup.add(boilGroup); methodGroups.boiling = boilGroup;
    var pot = new THREE.Group(); pot.position.copy(POT_POS); pot.name='pot'; boilGroup.add(pot);
    mesh(new THREE.CylinderGeometry(1.52,1.52,0.06,40), mat(0x171d26,0.6), 0,0.06,0,pot);
    potGlow = mesh(new THREE.TorusGeometry(1.38,0.07,10,44),
      new THREE.MeshBasicMaterial({ color: col(0x3a7bff), transparent:true, opacity:0.75 }), 0,0.1,0,pot);
    potGlow.rotation.x=Math.PI/2; potGlow.castShadow=potGlow.receiveShadow=false;
    var lid = mesh(new THREE.CylinderGeometry(1.05,1.12,0.09,40),
      new THREE.MeshStandardMaterial({ color: col(0xaeb9c2), roughness:0.32, metalness:0.9,
        envMapIntensity:1.1 }), -2.05, 0.5, 0.9, boilGroup);
    lid.rotation.z = 1.25; lid.rotation.y = 0.4; lid.name = 'pot-lid';
    var lidKnob = mesh(new THREE.SphereGeometry(0.14,16,12), mat(0x14171b,0.45,0.4), -2.32, 0.95, 0.9, boilGroup);
    lidKnob.castShadow = false;
    var potOuter = mesh(new THREE.CylinderGeometry(1.34,1.18,0.56,44,1,true),
      new THREE.MeshStandardMaterial({ color: col(0xa7b3bd), roughness:0.34, metalness:0.9, side:THREE.DoubleSide, normalMap: detailMaps().normal, normalScale: new THREE.Vector2(0.12,0.12), envMapIntensity:1.15 }),
      0,0.32,0,pot);
    mesh(new THREE.CylinderGeometry(1.18,1.18,0.05,44), mat(0x6d7a85,0.45,0.7), 0,0.07,0,pot);
    var rim = mesh(new THREE.TorusGeometry(1.34,0.065,12,48), mat(0xc3ccd3,0.26,0.9), 0,POT_RIM_Y,0,pot);
    rim.rotation.x=Math.PI/2;
    [-1,1].forEach(function(sd){ // orange handles like a cartoon pot
      var h = mesh(new THREE.TorusGeometry(0.24,0.07,10,20), mat(0x14171b,0.5,0.5), sd*1.5,0.42,0,pot);
      h.rotation.y=Math.PI/2; h.scale.set(1,0.75,1);
    });
    [-1,1].forEach(function(sd){ for (var rv = 0; rv < 3; rv++) {
      var rivet = mesh(new THREE.SphereGeometry(0.045, 10, 8), mat(0xd4dce2, 0.25, 0.9),
        sd * 1.3, 0.34 + rv * 0.09, (rv - 1) * 0.12, pot);
      rivet.castShadow = false;
    }});
    var wgeo = new THREE.CircleGeometry(1.24,44);
    waterBase = wgeo.attributes.position.array.slice();
    waterMesh = new THREE.Mesh(wgeo, new THREE.MeshStandardMaterial({
      color: WATER_CLEAR.clone(), roughness:0.12, metalness:0.08,
      transparent:true, opacity:0.96, emissive:0x0d2f3d, emissiveIntensity:0.4 }));
    waterMesh.rotation.x=-Math.PI/2; waterMesh.position.set(0,WATER_Y,0);
    waterMesh.receiveShadow=true; pot.add(waterMesh);
    // foam ring on water
    var foam = mesh(new THREE.TorusGeometry(1.12,0.035,8,44),
      new THREE.MeshStandardMaterial({color:col(0xe8e2d2),roughness:0.5,transparent:true,opacity:0.5}),0,WATER_Y+0.015,0,pot);
    foam.rotation.x=Math.PI/2; foam.castShadow=false;
    potHit = new THREE.Mesh(new THREE.CylinderGeometry(1.45,1.45,1.2,16),
      new THREE.MeshBasicMaterial({ visible:false }));
    potHit.position.set(0,0.5,0); potHit.name='pot-hit'; pot.add(potHit);
    // stove front panel along the bottom edge, knobs mounted on it
    var panel = mesh(new THREE.BoxGeometry(3.3,0.07,0.68), mat(0x1e242e,0.45,0.4), 0,0.035,2.86,stoveHobGroup);
    panel.castShadow=false; panel.name='stove-panel';
    var panelEdge = mesh(new THREE.BoxGeometry(3.3,0.025,0.05), mat(0x8b98a4,0.3,0.8), 0,0.075,2.54,stoveHobGroup);
    panelEdge.castShadow=false;
    [-0.95,0.95].forEach(function(x){
      var base = mesh(new THREE.CylinderGeometry(0.21,0.21,0.03,24), mat(0x232b36,0.5,0.3), x,0.085,2.86,stoveHobGroup);
      base.castShadow=false;
      var knob = mesh(new THREE.CylinderGeometry(0.16,0.17,0.1,24), mat(0x2a2f36,0.4,0.6), x,0.13,2.86,stoveHobGroup);
      knob.castShadow=false;
      var mark = mesh(new THREE.BoxGeometry(0.04,0.03,0.12), mat(0xb08a4a,0.4,0.7), x,0.19,2.79,stoveHobGroup);
      mark.castShadow=false;
    });
    // small rimmed ceramic tray at bottom holding the 4 pieces in a row
    // (mint + cream rim + side handles: clearly a tray, not a board)
    trayGroup = new THREE.Group(); trayGroup.name='tray-group';
    trayGroup.position.set(0,0,2.02); cookGroup.add(trayGroup);
    var trayShadow = new THREE.Mesh(new THREE.BoxGeometry(3.05,0.012,1.14),
      new THREE.MeshBasicMaterial({ color:0x0d1218, transparent:true, opacity:0.35, depthWrite:false }));
    trayShadow.position.set(0,0.012,0.05); trayGroup.add(trayShadow);
    var tray = mesh(new THREE.BoxGeometry(2.92,0.07,1.02),
      mat(0x232a31,0.38,0.3), 0,0.055,0,trayGroup); // cream ceramic body
    tray.castShadow=false; tray.name='tray';
    var trayInner = mesh(new THREE.BoxGeometry(2.68,0.025,0.8),
      mat(0x2c353e,0.35,0.3), 0,0.095,0,trayGroup); // pale mint glazed inset
    trayInner.castShadow=false;
    [[0,-0.4,2.68,0.035],[0,0.4,2.68,0.035],[-1.34,0,0.035,0.8],[1.34,0,0.035,0.8]].forEach(function(r){
      var trim = mesh(new THREE.BoxGeometry(r[2],0.03,r[3]), mat(0x8a6a34,0.4,0.7), r[0],0.1,r[1],trayGroup);
      trim.castShadow=false; // teal glaze trim inside the rim
    });
    [-0.99,-0.33,0.33,0.99].forEach(function(wx){ // shallow well per piece
      var well = mesh(new THREE.CylinderGeometry(0.27,0.27,0.018,24), mat(0x1b2129,0.4,0.3), wx,0.108,0,trayGroup);
      well.castShadow=false;
      var wellRing = mesh(new THREE.TorusGeometry(0.27,0.016,8,28), mat(0x6d7a85,0.35,0.7), wx,0.115,0,trayGroup);
      wellRing.rotation.x=Math.PI/2; wellRing.castShadow=false;
    });
    [[0,-0.51,2.92,0.07],[0,0.51,2.92,0.07],[-1.46,0,0.07,1.02],[1.46,0,0.07,1.02]].forEach(function(r){
      var rim2 = mesh(new THREE.BoxGeometry(r[2],0.17,r[3]), mat(0x39434e,0.4,0.5), r[0],0.1,r[1],trayGroup);
      rim2.castShadow=false;
    });
    [-1,1].forEach(function(sd){ // little tray handles
      var th = mesh(new THREE.TorusGeometry(0.13,0.035,8,18), mat(0x14171b,0.5,0.5), sd*1.56,0.09,0,trayGroup);
      th.rotation.y=Math.PI/2; th.castShadow=false;
    });
    trayGroup.traverse(function(o){ // collect materials for the empty-tray fade
      if (o.material) { o.material.transparent = true;
        trayMats.push({ m:o.material, base:(o.material.opacity == null ? 1 : o.material.opacity) }); }
    });
    trayRing = mesh(new THREE.TorusGeometry(0.42,0.035,8,32),
      new THREE.MeshBasicMaterial({ color: col(0xffd23f), transparent:true, opacity:0.95 }), 0,0.12,2.02,cookGroup);
    trayRing.rotation.x=Math.PI/2; trayRing.castShadow=false; trayRing.name='next-highlight';
    /* ===== PHASE 10 equipment: wok / skillet / pressure / saucepan /
       oven. Each group is named method-* (mergeStatic skips them) and
       only the active method's group is visible in Sequence D. ===== */
    var steel = function (c, r) {
      return new THREE.MeshStandardMaterial({ color: col(c), roughness: r || 0.32,
        metalness: 0.9, envMapIntensity: 1.1, side: THREE.DoubleSide,
        normalMap: detailMaps().normal,
        normalScale: new THREE.Vector2(0.1, 0.1) });
    };
    var iron = function (c) {
      return new THREE.MeshStandardMaterial({ color: col(c || 0x1d2126),
        roughness: 0.46, metalness: 0.72, envMapIntensity: 0.8,
        side: THREE.DoubleSide, normalMap: detailMaps().normal,
        normalScale: new THREE.Vector2(0.22, 0.22) });
    };
    function burnerGlow(parent, r, color) {
      var g = mesh(new THREE.TorusGeometry(r, 0.06, 10, 44),
        new THREE.MeshBasicMaterial({ color: col(color || 0x3a7bff),
          transparent: true, opacity: 0.7 }), 0, 0.09, 0, parent);
      g.rotation.x = Math.PI / 2; g.castShadow = g.receiveShadow = false;
      return g;
    }
    function longHandle(parent, angle, len, y, thick) {
      var h = new THREE.Group(); h.position.set(0, y, 0);
      h.rotation.y = angle; parent.add(h);
      var bar = mesh(new THREE.CylinderGeometry(thick || 0.075, thick || 0.075,
        len, 14), mat(0x14171b, 0.5, 0.5), 1.18 + len / 2, 0, 0, h);
      bar.rotation.z = Math.PI / 2;
      mesh(new THREE.SphereGeometry((thick || 0.075) * 1.15, 12, 10),
        mat(0x14171b, 0.5, 0.5), 1.18 + len, 0, 0, h).castShadow = false;
      var neck = mesh(new THREE.BoxGeometry(0.34, 0.07, 0.16),
        steel(0x8b98a4, 0.35), 1.22, 0, 0, h);
      neck.castShadow = false;
      return h;
    }
    function liquidDisc(parent, r, y, color, rough, opacity) {
      var d = mesh(new THREE.CircleGeometry(r, 44),
        new THREE.MeshStandardMaterial({ color: col(color),
          roughness: rough == null ? 0.14 : rough, metalness: 0.05,
          transparent: true, opacity: opacity == null ? 0.97 : opacity,
          emissive: col(color), emissiveIntensity: 0.05 }),
        0, y, 0, parent);
      d.rotation.x = -Math.PI / 2; d.castShadow = false;
      d.receiveShadow = true;
      return d;
    }

    /* ---- FRYING: dark iron wok, glossy oil, long handle ---- */
    var wokG = new THREE.Group(); wokG.name = 'method-frying';
    wokG.position.copy(POT_POS); cookGroup.add(wokG);
    methodGroups.frying = wokG;
    burnerGlow(wokG, 1.05, 0xff7a2a);
    var wokPts = [];
    for (var wi = 0; wi <= 12; wi++) {
      var wt = wi / 12;
      wokPts.push(new THREE.Vector2(0.18 + wt * 1.3, 0.1 + wt * wt * 0.5));
    }
    mesh(new THREE.LatheGeometry(wokPts, 44), iron(0x23272d), 0, 0, 0, wokG);
    var wokRim = mesh(new THREE.TorusGeometry(1.48, 0.045, 10, 48),
      steel(0x6d7a85, 0.4), 0, 0.6, 0, wokG);
    wokRim.rotation.x = Math.PI / 2;
    cookRefs.oil = liquidDisc(wokG, 1.08, 0.42, 0x7a4d0e, 0.08, 0.95);
    longHandle(wokG, -0.88, 0.9, 0.52, 0.07);
    var wokLoop = mesh(new THREE.TorusGeometry(0.17, 0.04, 8, 20),
      iron(0x2a2f36), -1.52, 0.52, -0.35, wokG);
    wokLoop.rotation.y = Math.PI / 2; wokLoop.rotation.x = 0.5;

    /* ---- PAN: cast-iron skillet, sauce surface, handle ---- */
    var panG = new THREE.Group(); panG.name = 'method-pan';
    panG.position.copy(POT_POS); cookGroup.add(panG);
    methodGroups.pan = panG;
    burnerGlow(panG, 1.18, 0xff7a2a);
    mesh(new THREE.CylinderGeometry(1.42, 1.28, 0.3, 44, 1, true),
      iron(0x1a1e23), 0, 0.36, 0, panG);
    mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.06, 44), iron(0x22262c),
      0, 0.22, 0, panG);
    var panRim = mesh(new THREE.TorusGeometry(1.42, 0.05, 10, 48),
      iron(0x30363f), 0, 0.51, 0, panG);
    panRim.rotation.x = Math.PI / 2;
    cookRefs.sauce = liquidDisc(panG, 1.3, 0.47, 0x6e1f0e, 0.22, 0.98);
    longHandle(panG, -0.85, 0.88, 0.42, 0.09);
    var panLoop = mesh(new THREE.TorusGeometry(0.15, 0.045, 8, 20),
      iron(0x22262c), -1.5, 0.42, -0.3, panG);
    panLoop.rotation.y = Math.PI / 2;

    /* ---- SIMMERING: steel saucepan, creamy liquid, long handle ---- */
    var simG = new THREE.Group(); simG.name = 'method-simmering';
    simG.position.copy(POT_POS); cookGroup.add(simG);
    methodGroups.simmering = simG;
    burnerGlow(simG, 0.98, 0x3a7bff);
    mesh(new THREE.CylinderGeometry(1.16, 1.04, 0.66, 44, 1, true),
      steel(0xa7b3bd), 0, 0.42, 0, simG);
    mesh(new THREE.CylinderGeometry(1.04, 1.04, 0.05, 44),
      steel(0x6d7a85, 0.45), 0, 0.11, 0, simG);
    var simRim = mesh(new THREE.TorusGeometry(1.16, 0.055, 10, 48),
      steel(0xc3ccd3, 0.26), 0, 0.75, 0, simG);
    simRim.rotation.x = Math.PI / 2;
    cookRefs.simLiquid = liquidDisc(simG, 1.05, 0.66, 0x7a3c16, 0.2, 0.97);
    longHandle(simG, -0.88, 0.9, 0.62, 0.065);
    var simLid = mesh(new THREE.CylinderGeometry(0.82, 0.88, 0.07, 36),
      steel(0xaeb9c2), -1.95, 0.42, 1.05, simG);
    simLid.rotation.z = 1.22; simLid.rotation.y = 0.35;
    mesh(new THREE.SphereGeometry(0.11, 14, 10), mat(0x14171b, 0.45, 0.4),
      -2.16, 0.8, 1.05, simG).castShadow = false;

    /* ---- PRESSURE: tall steel cooker + animated locking lid ---- */
    var presG = new THREE.Group(); presG.name = 'method-pressure';
    presG.position.copy(POT_POS); cookGroup.add(presG);
    methodGroups.pressure = presG;
    burnerGlow(presG, 1.15, 0xff7a2a);
    mesh(new THREE.CylinderGeometry(1.3, 1.16, 0.88, 44, 1, true),
      steel(0x9aa8b4), 0, 0.52, 0, presG);
    mesh(new THREE.CylinderGeometry(1.16, 1.16, 0.06, 44),
      steel(0x6d7a85, 0.45), 0, 0.1, 0, presG);
    var presRim = mesh(new THREE.TorusGeometry(1.3, 0.06, 10, 48),
      steel(0xd4dce2, 0.24), 0, 0.96, 0, presG);
    presRim.rotation.x = Math.PI / 2;
    cookRefs.presLiquid = liquidDisc(presG, 1.18, 0.8, 0x5c1f2a, 0.18, 0.97);
    [-1, 1].forEach(function (sd) {
      var ph = mesh(new THREE.TorusGeometry(0.26, 0.07, 10, 22),
        mat(0x14171b, 0.5, 0.5), sd * 1.48, 0.72, 0, presG);
      ph.rotation.y = Math.PI / 2; ph.scale.set(1, 0.72, 1);
    });
    var presLid = new THREE.Group(); presLid.name = 'method-pressure-lid';
    presG.add(presLid); cookRefs.presLid = presLid;
    var lidDome = mesh(new THREE.SphereGeometry(1.34, 44, 18, 0,
      Math.PI * 2, 0, Math.PI * 0.42), steel(0xc8d2da, 0.38), 0, 0.62, 0,
      presLid);
    lidDome.scale.y = 0.62;
    var lidSkirt = mesh(new THREE.CylinderGeometry(1.36, 1.36, 0.16, 44, 1,
      true), steel(0x8b98a4, 0.35), 0, 0.94, 0, presLid);
    lidSkirt.castShadow = false;
    var lidBar = mesh(new THREE.BoxGeometry(1.7, 0.09, 0.2),
      mat(0x14171b, 0.5, 0.5), 0, 1.56, 0, presLid);
    lidBar.castShadow = false;
    [-0.62, 0.62].forEach(function (lx) {
      mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 10),
        steel(0x6d7a85, 0.4), lx, 1.42, 0, presLid).castShadow = false;
    });
    // whistle valve: stem + black cap (steam bursts from here)
    mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.24, 12),
      steel(0xd4dce2, 0.25), 0.42, 1.34, 0.18, presLid).castShadow = false;
    cookRefs.whistleCap = mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.14,
      14), mat(0x1c1f24, 0.45, 0.5), 0.42, 1.5, 0.18, presLid);
    cookRefs.whistleCap.castShadow = false;
    cookRefs.presPin = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16,
      10), new THREE.MeshStandardMaterial({ color: col(0xd83a2a),
        roughness: 0.4, emissive: col(0xd83a2a), emissiveIntensity: 0.25 }),
      -0.42, 1.3, 0.18, presLid);
    cookRefs.presPin.castShadow = false;

    /* ---- OVEN: glowing cavity, tray, door, dial, heat shimmer ---- */
    var ovenG = new THREE.Group(); ovenG.name = 'method-oven';
    ovenG.position.set(0, 0, POT_POS.z); cookGroup.add(ovenG);
    methodGroups.oven = ovenG;
    var ovenBody = iron(0x232830), ovenInner = iron(0x2e2118);
    // floor + back wall (glowing) + side walls + top frame
    mesh(new THREE.BoxGeometry(3.3, 0.12, 3.1), ovenBody, 0, 0.06, 0, ovenG)
      .castShadow = false;
    var ovenBack = mesh(new THREE.BoxGeometry(3.1, 1.9, 0.14),
      new THREE.MeshStandardMaterial({ color: col(0x3a1c0c), roughness: 0.7,
        emissive: col(0xff5a14), emissiveIntensity: 0.55 }),
      0, 0.95, -1.48, ovenG);
    ovenBack.castShadow = false; cookRefs.ovenBack = ovenBack;
    [-1, 1].forEach(function (sd) {
      mesh(new THREE.BoxGeometry(0.16, 1.5, 3.1), ovenInner, sd * 1.57, 0.75,
        0, ovenG).castShadow = false;
    });
    mesh(new THREE.BoxGeometry(3.3, 0.16, 0.5), ovenBody, 0, 1.52, -1.3,
      ovenG).castShadow = false;
    // heating coils on the back wall (glowing tubes)
    cookRefs.coils = [];
    for (var ci2 = 0; ci2 < 3; ci2++) {
      var coil = mesh(new THREE.TorusGeometry(0.52 - ci2 * 0.13, 0.035, 8,
        36), new THREE.MeshBasicMaterial({ color: col(0xff8a30),
          transparent: true, opacity: 0.95 }), 0, 0.95, -1.38, ovenG);
      coil.castShadow = coil.receiveShadow = false;
      cookRefs.coils.push(coil);
    }
    // control strip with timer dial + red lamp (back top)
    mesh(new THREE.BoxGeometry(3.3, 0.34, 0.18), ovenBody, 0, 1.78, -1.42,
      ovenG).castShadow = false;
    var dial = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.08, 24),
      steel(0xc3ccd3, 0.3), -0.85, 1.78, -1.3, ovenG);
    dial.rotation.x = Math.PI / 2; dial.castShadow = false;
    cookRefs.ovenDialMark = mesh(new THREE.BoxGeometry(0.035, 0.13, 0.03),
      mat(0xd83a2a, 0.4), -0.85, 1.88, -1.24, ovenG);
    cookRefs.ovenDialMark.castShadow = false;
    cookRefs.ovenLamp = mesh(new THREE.SphereGeometry(0.07, 14, 10),
      new THREE.MeshBasicMaterial({ color: col(0xff3a22) }), 0.85, 1.78,
      -1.3, ovenG);
    cookRefs.ovenLamp.castShadow = false;
    // wire rack lines under the tray
    for (var rk = 0; rk < 5; rk++) {
      var rackBar = mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.9, 8),
        steel(0x8b98a4, 0.35), 0, 0.3, -1.0 + rk * 0.5, ovenG);
      rackBar.rotation.z = Math.PI / 2; rackBar.castShadow = false;
    }
    // baking tray (slides out at the end) with rim + handles
    var ovenTray = new THREE.Group(); ovenTray.name = 'method-oven-tray';
    ovenTray.position.set(0, 0.34, 0); ovenG.add(ovenTray);
    cookRefs.ovenTray = ovenTray;
    mesh(new THREE.BoxGeometry(2.7, 0.07, 1.95), iron(0x30363f), 0, 0, 0,
      ovenTray).castShadow = false;
    mesh(new THREE.BoxGeometry(2.5, 0.03, 1.75),
      new THREE.MeshStandardMaterial({ color: col(0x8f7f63), roughness: 0.9 }),
      0, 0.05, 0, ovenTray).castShadow = false; // parchment
    [[0, -0.98, 2.7, 0.07], [0, 0.98, 2.7, 0.07],
     [-1.35, 0, 0.07, 1.95], [1.35, 0, 0.07, 1.95]].forEach(function (r) {
      mesh(new THREE.BoxGeometry(r[2], 0.2, r[3]), iron(0x3a424c), r[0],
        0.08, r[1], ovenTray).castShadow = false;
    });
    // oven door: front panel hinged at the bottom, window + handle
    var ovenDoor = new THREE.Group(); ovenDoor.name = 'method-oven-door';
    ovenDoor.position.set(-1.65, 0.1, 1.55); ovenG.add(ovenDoor);
    cookRefs.ovenDoor = ovenDoor;
    mesh(new THREE.BoxGeometry(3.3, 1.45, 0.12), ovenBody, 1.65, 0.72, 0,
      ovenDoor).castShadow = false;
    var doorWin = mesh(new THREE.BoxGeometry(2.3, 0.85, 0.05),
      new THREE.MeshStandardMaterial({ color: col(0x2a1608), roughness: 0.15,
        metalness: 0.3, emissive: col(0xff6a1e), emissiveIntensity: 0.5,
        transparent: true, opacity: 0.92 }), 1.65, 0.72, 0.07, ovenDoor);
    doorWin.castShadow = false; cookRefs.doorWin = doorWin;
    var doorBar = mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.6, 12),
      steel(0xc3ccd3, 0.28), 1.65, 1.38, 0.18, ovenDoor);
    doorBar.rotation.z = Math.PI / 2; doorBar.castShadow = false;
    // heat shimmer planes above the tray
    cookRefs.shimmer = [];
    for (var sh2 = 0; sh2 < 3; sh2++) {
      var shim = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.9, 12, 1),
        new THREE.MeshBasicMaterial({ color: col(0xffc37a), transparent: true,
          opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false,
          side: THREE.DoubleSide }));
      shim.position.set(0, 0.85, -0.5 + sh2 * 0.5);
      shim.rotation.x = -0.5; shim.renderOrder = 6; shim.castShadow = false;
      ovenG.add(shim); cookRefs.shimmer.push(shim);
    }
    cookRefs.ovenLight = new THREE.PointLight(0xff7a2a, 0, 7, 1.6);
    cookRefs.ovenLight.position.set(0, 1.1, 0.4); ovenG.add(cookRefs.ovenLight);

    /* ---- stir spoon / spatula utensil (animated while cooking) ---- */
    cookUtensil = new THREE.Group(); cookUtensil.name = 'method-utensil';
    cookUtensil.visible = false; cookGroup.add(cookUtensil);
    var spoonHead = mesh(new THREE.SphereGeometry(0.21, 18, 12),
      mat(0x8a5c34, 0.62), 0, 0, 0, cookUtensil);
    spoonHead.scale.set(1, 0.32, 1.35); spoonHead.name = 'utensil-spoon';
    var spatHead = mesh(new THREE.BoxGeometry(0.32, 0.04, 0.42),
      steel(0x5a646e, 0.45), 0, 0, 0, cookUtensil);
    spatHead.name = 'utensil-spatula'; spatHead.visible = false;
    var uHandle = mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.7, 12),
      mat(0x6e4526, 0.66), 0.62, 0.42, -0.62, cookUtensil);
    uHandle.rotation.z = -0.85; uHandle.rotation.x = 0.85;
    cookRefs.spoonHead = spoonHead; cookRefs.spatHead = spatHead;
    Object.keys(methodGroups).forEach(function (k) {
      methodGroups[k].visible = k === 'boiling';
    });
  })();

  /* ================= the ONE potato: parametric slicing =================
     Ellipsoid radii A (x) > B (y): a proper oval potato, wider than tall.
     A deterministic irregular displacement is applied identically to the
     whole, halves and quarters, so pieces reassemble into the original
     silhouette. Displacement fades to zero at the cut planes so caps meet
     the skin exactly. Local origin = original potato centre for EVERY
     piece; separation is just group offsets from that shared origin. */
  var POT = { A: 0.84, B: 0.62, C: 0.58, cutY: -0.02 }; // = CUR.shape, set by setShape()
  var BASE_TILT = -1.02; // face tilted up toward overhead camera
  var REST_Y = BOARD_TOP + 0.46; // resting origin height on board (asserted)
  var TRAY_Y = 0.60; // pieces peek from the collection bowl in Sequence D
  var POT_CENTER = new THREE.Vector3(0, REST_Y, 0.18); // board-centred composition
  var THETA_CUT = Math.acos(POT.cutY / POT.B); // polar angle of horizontal plane
  function setShape(def){ CUR = def; ING = def;
    POT.A = def.shape.A; POT.B = def.shape.B; POT.C = def.shape.C; POT.cutY = def.shape.cutY;
    THETA_CUT = Math.acos(clamp(POT.cutY / POT.B, -1, 1)); }
  function taperFactor(dx){ return CUR.taper ? 1 - CUR.taper * Math.pow(clamp(dx,0,1), 1.4) : 1; }
  /* PHASE 4 REDO: player-aimed cut planes. SLICE.x/y are the plane
     offsets in INGREDIENT-LOCAL units for the piece being built
     (converted from the world-space blade aim by aimToSlice(), which
     accounts for ingredient scale and board tilt — the retired v2.3.0
     build conflated world and local units and had the cut-2 sign
     flipped). The parametric surface is warped so the x=SLICE.x and
     y=cutY+SLICE.y planes are exact while the outer silhouette is
     preserved: patch boundaries stay at dx=0 / dy=cutY/B in parameter
     space and the warp carries them onto the aimed plane. This is
     precomputed parametric slicing, NOT real-time boolean geometry. */
  var SLICE = { x: 0, y: 0 };

  function displacement(dx, dy, dz) {
    var amp = 0.030 * Math.sin(dx * 5.1 + dy * 3.7) * Math.cos(dz * 4.3 - dy * 2.9)
            + 0.016 * Math.sin(dz * 8.3 + dx * 6.1);
    var phi = Math.atan2(dx, dz);
    var id = CUR.id;
    if (id === 'potato') {           // lumpy, dimpled tuber
      amp *= 1.7;
      amp -= 0.028 * Math.pow(Math.max(0, Math.sin(dx * 9.0 + 1.3) * Math.sin(dy * 7.0)), 3);
    } else if (id === 'tomato') {    // 6 gentle lobes + stem dimple on top
      amp = amp * 0.35 + 0.034 * Math.cos(phi * 6);
      if (dy > 0.72) amp -= (dy - 0.72) * 0.38;
      if (dy < -0.82) amp -= (-dy - 0.82) * 0.22;
    } else if (id === 'onion') {     // vertical layered-skin ridges, pinched poles
      amp = amp * 0.3 + 0.016 * Math.cos(phi * 18) + 0.008 * Math.cos(phi * 36);
      amp -= Math.pow(Math.abs(dy), 6) * 0.10;
    } else if (id === 'carrot') {    // growth rings along the taper
      amp = amp * 0.5 + 0.020 * Math.sin(dx * 24.0) * (1 - Math.abs(dx) * 0.4);
    } else if (id === 'pepper') {    // deep lobes handled in surfacePoint
      amp *= 0.3;
      if (dy > 0.78) amp -= (dy - 0.78) * 0.30;
    } else if (id === 'eggplant') {  // smooth glossy teardrop
      amp *= 0.22;
    } else if (id === 'cucumber') {  // long ridges along the body
      amp = amp * 0.3 + 0.030 * Math.cos(phi * 10) + 0.010 * Math.cos(phi * 20);
    } else if (id === 'apple') {     // dimpled top + bottom, gentle lobes
      amp = amp * 0.3 + 0.020 * Math.cos(phi * 5);
      if (dy > 0.68) amp -= (dy - 0.68) * 0.55;
      if (dy < -0.78) amp -= (-dy - 0.78) * 0.4;
    } else if (id === 'beetroot') {  // rough root, pinched bottom
      amp *= 0.9;
      amp += 0.014 * Math.sin(dy * 16.0);
      if (dy < -0.55) amp -= (-dy - 0.55) * 0.35;
    } else if (id === 'strawberry') { // wide shoulders, pointed tip
      amp *= 0.35;
      if (dy < 0.15) amp -= (0.15 - dy) * 0.34;
      if (dy > 0.8) amp -= (dy - 0.8) * 0.3;
    } else if (id === 'lemon') {     // pointed ends, dimpled skin
      amp *= 0.45;
      amp -= Math.pow(Math.abs(dx), 5) * 0.16;
    } else if (id === 'mushroom') {  // wide cap over a narrow stem
      amp *= 0.3;
      if (dy < 0.12) amp -= (0.12 - dy) * 0.36;
      if (dy > 0.82) amp -= (dy - 0.82) * 0.18;
    }
    var nearV = clamp(Math.abs(dx) * 3.2, 0, 1);                    // x=0 plane
    var nearH = clamp(Math.abs(dy - POT.cutY / POT.B) * 3.2, 0, 1); // y=cutY plane
    return 1 + amp * nearV * nearH;
  }
  function surfacePoint(theta, phi, out) {
    var st = Math.sin(theta);
    var dx = st * Math.sin(phi), dy = Math.cos(theta), dz = st * Math.cos(phi);
    var r = displacement(dx, dy, dz);
    if (CUR.lobes) r *= 1 + CUR.lobes * Math.cos(phi * 4) * clamp(Math.abs(dx)*3.2,0,1);
    var tf = taperFactor(dx);
    var wx = POT.A * dx * r + SLICE.x * (1 - dx * dx);
    var wy = POT.B * dy * r * tf + SLICE.y * (1 - dy * dy);
    return out.set(wx, wy, POT.C * dz * r * tf);
  }
  function frontZ(x, y) { // z of the ellipsoid front at (x,y)
    var q = 1 - (x * x) / (POT.A * POT.A) - (y * y) / (POT.B * POT.B);
    return POT.C * Math.sqrt(Math.max(0.02, q)) * taperFactor(x / POT.A);
  }
  function gridGeometry(cols, rows, pointAt, uvAt) {
    var pos = [], uv = [], idx = [], p = new THREE.Vector3();
    for (var r = 0; r <= rows; r++) {
      for (var c = 0; c <= cols; c++) {
        pointAt(c / cols, r / rows, p);
        pos.push(p.x, p.y, p.z);
        var u2 = uvAt(c / cols, r / rows, p);
        uv.push(u2[0], u2[1]);
      }
    }
    for (var r2 = 0; r2 < rows; r2++) for (var c2 = 0; c2 < cols; c2++) {
      var a = r2 * (cols + 1) + c2, b = a + 1, d = a + cols + 1, e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  /* Skin patch clipped by theta (horizontal plane) and phi (vertical). */
  function skinPatch(theta0, theta1, phi0, phi1) {
    var segT = Math.max(6, Math.round(30 * (theta1 - theta0) / Math.PI));
    var segP = Math.max(6, Math.round(44 * (phi1 - phi0) / (Math.PI * 2)));
    return gridGeometry(segP, segT, function (u, v, p) {
      surfacePoint(lerp(theta0, theta1, v), lerp(phi0, phi1, u), p);
    }, function (u, v) {
      return [lerp(phi0, phi1, u) / (Math.PI * 2) * 3, lerp(theta0, theta1, v) / Math.PI * 2];
    });
  }
  /* Vertical cut cap: ellipse segment in the x=SLICE.x plane, warped
     exactly like the skin boundary it meets. Alpha range selects
     top / bottom / full (split where the unwarped y equals cutY). */
  function verticalCap(alpha0, alpha1) {
    var k = Math.sqrt(Math.max(0.05, 1 - (SLICE.x / POT.A) * (SLICE.x / POT.A)));
    return gridGeometry(28, 5, function (u, v, p) {
      var a = lerp(alpha0, alpha1, u), r = v;
      var y0 = r * POT.B * k * Math.cos(a);
      p.set(SLICE.x, y0 + SLICE.y * (1 - (y0 / POT.B) * (y0 / POT.B)),
            r * POT.C * k * Math.sin(a));
    }, function (u, v, p) { return [p.z * 0.9 + 0.5, p.y * 0.9 + 0.5]; });
  }
  function verticalCapAlpha() { // alpha where cap crosses y=cutY plane
    var k = Math.sqrt(Math.max(0.05, 1 - (SLICE.x / POT.A) * (SLICE.x / POT.A)));
    return Math.acos(clamp(POT.cutY / (POT.B * k), -1, 1));
  }
  /* Horizontal cut cap: half-ellipse disc in the y=cutY+SLICE.y plane,
     x warped like the skin so cap and skin edges meet. */
  function horizontalCap(phi0, phi1) {
    var st = Math.sin(THETA_CUT);
    return gridGeometry(24, 5, function (u, v, p) {
      var phi = lerp(phi0, phi1, u), r = v;
      var dx = r * st * Math.sin(phi);
      p.set(r * POT.A * st * Math.sin(phi) + SLICE.x * (1 - dx * dx),
            POT.cutY + SLICE.y * (1 - (POT.cutY / POT.B) * (POT.cutY / POT.B)),
            r * POT.C * st * Math.cos(phi));
    }, function (u, v, p) { return [p.x * 0.9 + 0.5, p.z * 0.9 + 0.5]; });
  }

  var skinTex = canvasTexture(1024, 512, function (g, w, h) {
    g.fillStyle = '#9c6c38'; g.fillRect(0, 0, w, h);
    for (var i = 0; i < 5200; i++) { // mottled natural skin
      var shades = ['#8a5c2e', '#b08148', '#96652f', '#c2945a', '#7d5527'];
      g.fillStyle = shades[i % shades.length];
      g.globalAlpha = 0.16 + Math.random() * 0.22;
      g.beginPath();
      g.ellipse(Math.random() * w, Math.random() * h, 3 + Math.random() * 15,
        2 + Math.random() * 7, Math.random() * 3, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    for (var j = 0; j < 200; j++) { // tiny potato-eye dimples in texture
      var x = Math.random() * w, y = Math.random() * h;
      g.fillStyle = 'rgba(74,44,18,.7)';
      g.beginPath(); g.ellipse(x, y, 4.5, 2.8, 0.4, 0, 7); g.fill();
      g.fillStyle = 'rgba(214,170,110,.45)';
      g.beginPath(); g.ellipse(x - 1.5, y - 2.2, 3.4, 1.6, 0.4, 0, 7); g.fill();
    }
    for (var d2 = 0; d2 < 2600; d2++) { // pores + soil speckle
      g.fillStyle = d2 % 3 ? 'rgba(60,38,16,.5)' : 'rgba(226,190,130,.4)';
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, 1, 1);
  var fleshTex = canvasTexture(512, 512, function (g, w, h) {
    g.fillStyle = '#ecd9a8'; g.fillRect(0, 0, w, h);
    for (var i = 0; i < 700; i++) {
      g.fillStyle = i % 2 ? '#e2c98e' : '#f4e6ba';
      g.globalAlpha = 0.25 + Math.random() * 0.3;
      g.beginPath();
      g.ellipse(Math.random() * w, Math.random() * h, 4 + Math.random() * 14,
        3 + Math.random() * 8, Math.random() * 3, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    // faint juice streaks bleeding in from the cut edge
    for (var j = 0; j < 16; j++) {
      var a = (j / 16) * Math.PI * 2;
      var x0 = w / 2 + Math.cos(a) * w * 0.5, y0 = h / 2 + Math.sin(a) * h * 0.5;
      var grad = g.createLinearGradient(x0, y0, w / 2, h / 2);
      grad.addColorStop(0, 'rgba(180,101,74,.22)');
      grad.addColorStop(1, 'rgba(180,101,74,0)');
      g.strokeStyle = grad; g.lineWidth = 3 + Math.random() * 5;
      g.beginPath(); g.moveTo(x0, y0);
      g.lineTo(w / 2 + Math.cos(a) * w * (0.18 + Math.random() * 0.2),
               h / 2 + Math.sin(a) * h * (0.18 + Math.random() * 0.2));
      g.stroke();
    }
  }, 1, 1);
  function shade(hex, f){ var n = parseInt(hex.slice(1), 16);
    var r = Math.min(255, ((n>>16)&255)*f)|0, g = Math.min(255, ((n>>8)&255)*f)|0,
        b = Math.min(255, (n&255)*f)|0;
    return 'rgb('+r+','+g+','+b+')'; }
  function skinTextureFor(def){
    if (def.id === 'potato') return skinTex;
    return canvasTexture(1024, 1024, function(g, w, h){
      g.fillStyle = def.skin; g.fillRect(0,0,w,h);
      for (var i=0;i<900;i++){ g.fillStyle = shade(def.skin, 0.88+Math.random()*0.3);
        g.globalAlpha = 0.10+Math.random()*0.16; g.beginPath();
        g.ellipse(Math.random()*w, Math.random()*h, 4+Math.random()*18, 3+Math.random()*8, Math.random()*3, 0, 7); g.fill(); }
      g.globalAlpha = 1;
      if (def.id==='onion'){ // layered purple-white rings
        for (var x=8;x<w;x+=26){ g.strokeStyle='rgba(150,105,180,.55)'; g.lineWidth=5;
          g.beginPath(); g.moveTo(x,0);
          g.bezierCurveTo(x+16,h*0.33,x-16,h*0.66,x+6,h); g.stroke();
          g.strokeStyle='rgba(255,255,255,.65)'; g.lineWidth=3;
          g.beginPath(); g.moveTo(x+9,0); g.bezierCurveTo(x+24,h*0.33,x-7,h*0.66,x+14,h); g.stroke(); }
      } else if (def.id==='pepper'){ // vertical lobe grooves
        for (var x2=0;x2<w;x2+=64){ var gr=g.createLinearGradient(x2,0,x2+64,0);
          gr.addColorStop(0,'rgba(90,0,0,.38)'); gr.addColorStop(0.5,'rgba(255,255,255,.16)');
          gr.addColorStop(1,'rgba(90,0,0,.38)'); g.fillStyle=gr; g.fillRect(x2,0,64,h); }
      } else if (def.id==='carrot'){ // ridge speckle bands
        for (var y=10;y<h;y+=30){ g.strokeStyle='rgba(150,70,5,.4)'; g.lineWidth=4;
          g.beginPath(); g.moveTo(0,y); g.lineTo(w,y+8); g.stroke(); }
        for (var j=0;j<160;j++){ g.fillStyle='rgba(255,190,110,.5)';
          g.fillRect(Math.random()*w, Math.random()*h, 7, 3); }
      } else if (def.id==='tomato'){ // vertical gloss gradient + speckle
        var tg = g.createLinearGradient(0,0,0,h);
        tg.addColorStop(0,'rgba(255,190,120,.35)'); tg.addColorStop(0.45,'rgba(255,255,255,0)');
        tg.addColorStop(1,'rgba(140,10,0,.32)'); g.fillStyle=tg; g.fillRect(0,0,w,h);
        for (var k=0;k<420;k++){ g.fillStyle='rgba(255,220,170,.28)';
          g.beginPath(); g.ellipse(Math.random()*w, Math.random()*h, 2.2, 1.4, 0, 0, 7); g.fill(); }
        for (var k2=0;k2<10;k2++){ g.fillStyle='rgba(255,255,255,.16)';
          g.beginPath(); g.ellipse(Math.random()*w, Math.random()*h*0.6, 34+Math.random()*46, 6+Math.random()*8, -0.4, 0, 7); g.fill(); }
      } else if (def.id==='cucumber'){ // dark green ridges + pale stripes + spikes
        for (var cx=0;cx<w;cx+=52){ var cg=g.createLinearGradient(cx,0,cx+52,0);
          cg.addColorStop(0,'rgba(4,40,14,.55)'); cg.addColorStop(0.5,'rgba(190,235,160,.20)');
          cg.addColorStop(1,'rgba(4,40,14,.55)'); g.fillStyle=cg; g.fillRect(cx,0,52,h); }
        for (var cs=0;cs<260;cs++){ g.fillStyle='rgba(230,250,210,.75)';
          g.beginPath(); g.ellipse(Math.random()*w,Math.random()*h,2.6,1.6,0,0,7); g.fill(); }
      } else if (def.id==='apple'){ // glossy red, blush stripes + lenticels
        var ag=g.createLinearGradient(0,0,0,h);
        ag.addColorStop(0,'rgba(255,190,110,.4)'); ag.addColorStop(0.4,'rgba(255,255,255,0)');
        ag.addColorStop(1,'rgba(110,4,14,.4)'); g.fillStyle=ag; g.fillRect(0,0,w,h);
        for (var ax=6;ax<w;ax+=30){ g.strokeStyle='rgba(255,170,90,.28)'; g.lineWidth=7;
          g.beginPath(); g.moveTo(ax,0); g.bezierCurveTo(ax+18,h*0.35,ax-14,h*0.7,ax+6,h); g.stroke(); }
        for (var ap=0;ap<700;ap++){ g.fillStyle='rgba(255,225,180,.4)';
          g.beginPath(); g.ellipse(Math.random()*w,Math.random()*h,2.2,1.4,0,0,7); g.fill(); }
      } else if (def.id==='beetroot'){ // deep magenta, root rings + soil speckle
        for (var by=12;by<h;by+=34){ g.strokeStyle='rgba(40,2,18,.5)'; g.lineWidth=5;
          g.beginPath(); g.moveTo(0,by); g.bezierCurveTo(w*0.3,by+10,w*0.7,by-10,w,by+4); g.stroke();
          g.strokeStyle='rgba(255,120,170,.3)'; g.lineWidth=2.5;
          g.beginPath(); g.moveTo(0,by+7); g.lineTo(w,by+11); g.stroke(); }
        for (var bp=0;bp<500;bp++){ g.fillStyle='rgba(30,10,8,.45)';
          g.fillRect(Math.random()*w,Math.random()*h,3,2); }
      } else if (def.id==='strawberry'){ // seeded red: pale seed pits in rows
        var sg=g.createLinearGradient(0,0,0,h);
        sg.addColorStop(0,'rgba(255,170,140,.35)'); sg.addColorStop(1,'rgba(120,4,24,.4)');
        g.fillStyle=sg; g.fillRect(0,0,w,h);
        for (var sy=26;sy<h;sy+=44) for (var sx=18;sx<w;sx+=44){
          var ox=sx+((sy/44)%2)*22;
          g.fillStyle='rgba(120,6,26,.65)'; g.beginPath();
          g.ellipse(ox,sy,6,9,0,0,7); g.fill();
          g.fillStyle='rgba(255,240,190,.95)'; g.beginPath();
          g.ellipse(ox,sy,3.4,6,0,0,7); g.fill(); }
      } else if (def.id==='lemon'){ // dimpled yellow peel
        for (var lp=0;lp<2600;lp++){ var lx=Math.random()*w, ly=Math.random()*h;
          g.fillStyle='rgba(160,120,4,.4)'; g.beginPath(); g.arc(lx,ly,3.2,0,7); g.fill();
          g.fillStyle='rgba(255,250,190,.55)'; g.beginPath(); g.arc(lx-1.4,ly-1.4,1.8,0,7); g.fill(); }
        var lg=g.createLinearGradient(0,0,0,h);
        lg.addColorStop(0,'rgba(255,255,220,.35)'); lg.addColorStop(1,'rgba(170,125,0,.3)');
        g.fillStyle=lg; g.fillRect(0,0,w,h);
      } else if (def.id==='mushroom'){ // tan cap speckle over pale stem band
        var mg=g.createLinearGradient(0,0,0,h);
        mg.addColorStop(0,'rgba(255,235,205,.3)'); mg.addColorStop(0.55,'rgba(90,60,35,.25)');
        mg.addColorStop(0.62,'rgba(245,235,215,.85)'); mg.addColorStop(1,'rgba(210,190,160,.9)');
        g.fillStyle=mg; g.fillRect(0,0,w,h);
        for (var mp=0;mp<800;mp++){ g.fillStyle=mp%3?'rgba(80,52,30,.35)':'rgba(255,244,220,.4)';
          g.beginPath(); g.ellipse(Math.random()*w,Math.random()*h*0.58,3.4,2.2,0,0,7); g.fill(); }
      } else { // eggplant deep gloss gradient, purple -> magenta sheen
        var eg = g.createLinearGradient(0,0,w,h);
        eg.addColorStop(0,'rgba(200,140,255,.38)'); eg.addColorStop(0.5,'rgba(255,255,255,0)');
        eg.addColorStop(1,'rgba(30,5,60,.42)'); g.fillStyle=eg; g.fillRect(0,0,w,h);
        for (var k3=0;k3<14;k3++){ g.fillStyle='rgba(255,235,255,.20)';
          g.beginPath(); g.ellipse(Math.random()*w, Math.random()*h*0.7, 40+Math.random()*50, 5+Math.random()*7, -0.35, 0, 7); g.fill(); }
      }
      // fine pores + glossy moisture droplets (wet realistic skin)
      for (var p2=0;p2<3200;p2++){ g.fillStyle = p2%3 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.14)';
        g.fillRect(Math.random()*w, Math.random()*h, 2, 2); }
      if (def.id==='tomato'||def.id==='pepper'||def.id==='eggplant'||def.id==='apple'||def.id==='cucumber'||def.id==='strawberry'){
        for (var d3=0;d3<130;d3++){ var dx=Math.random()*w, dy=Math.random()*h, dr=3+Math.random()*8;
          var dg=g.createRadialGradient(dx-dr*0.3,dy-dr*0.3,0.5,dx,dy,dr);
          dg.addColorStop(0,'rgba(255,255,255,.85)'); dg.addColorStop(0.55,'rgba(255,255,255,.18)');
          dg.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=dg;
          g.beginPath(); g.arc(dx,dy,dr,0,7); g.fill(); }
      }
      if (def.id==='onion'){ // dry papery flakes
        for (var f2=0;f2<90;f2++){ g.strokeStyle='rgba(120,84,140,.35)'; g.lineWidth=1.6;
          var fx=Math.random()*w, fy=Math.random()*h;
          g.beginPath(); g.moveTo(fx,fy); g.quadraticCurveTo(fx+14,fy+8,fx+6,fy+26); g.stroke(); }
      }
    },1,1);
  }
  function fleshTextureFor(def){
    if (def.id === 'potato') return fleshTex;
    return canvasTexture(512,512,function(g,w,h){
      g.fillStyle = def.flesh; g.fillRect(0,0,w,h);
      for (var i=0;i<500;i++){ g.fillStyle = shade(def.flesh, 0.9+Math.random()*0.22);
        g.globalAlpha=0.2+Math.random()*0.25; g.beginPath();
        g.ellipse(Math.random()*w,Math.random()*h,3+Math.random()*12,2+Math.random()*7,Math.random()*3,0,7); g.fill(); }
      g.globalAlpha=1;
      if (def.id==='onion'||def.id==='carrot'){ // concentric rings
        for (var r=24;r<380;r+=34){ g.strokeStyle = def.id==='onion'?'rgba(170,130,200,.55)':'rgba(210,110,20,.5)';
          g.lineWidth=5; g.beginPath(); g.arc(w/2,h/2,r,0,7); g.stroke(); }
      }
      if (def.id==='tomato'){ // seed pockets: pale gel chambers + seeds
        for (var pc=0;pc<6;pc++){ var pa=pc/6*Math.PI*2;
          g.fillStyle='rgba(255,170,130,.55)'; g.beginPath();
          g.ellipse(w/2+Math.cos(pa)*w*0.27, h/2+Math.sin(pa)*h*0.27, w*0.16, h*0.11, pa, 0, 7); g.fill(); }
        g.fillStyle='rgba(255,205,170,.8)'; g.beginPath(); g.arc(w/2,h/2,w*0.09,0,7); g.fill();
        for (var j=0;j<70;j++){ var a=Math.random()*7, rr=30+Math.random()*w*0.36;
          g.fillStyle='rgba(255,248,210,.95)'; g.beginPath();
          g.ellipse(w/2+Math.cos(a)*rr, h/2+Math.sin(a)*rr*0.92, 7, 4, a, 0, 7); g.fill(); }
      }
      if (def.id==='pepper'){ // ribs + seed cluster
        for (var rb=0;rb<4;rb++){ var ra=rb/4*Math.PI*2+0.4;
          g.strokeStyle='rgba(255,230,200,.75)'; g.lineWidth=13; g.beginPath();
          g.moveTo(w/2,h/2); g.lineTo(w/2+Math.cos(ra)*w*0.48, h/2+Math.sin(ra)*h*0.48); g.stroke(); }
        for (var j2=0;j2<46;j2++){ var a2=Math.random()*7, rr2=Math.random()*w*0.16;
          g.fillStyle='rgba(255,250,220,.95)'; g.beginPath();
          g.ellipse(w/2+Math.cos(a2)*rr2, h/2+Math.sin(a2)*rr2, 6.5, 4, a2, 0, 7); g.fill(); }
      }
      if (def.id==='eggplant'){ // seed speckle in cream flesh
        for (var j3=0;j3<130;j3++){ var a3=Math.random()*7, rr3=18+Math.random()*w*0.4;
          g.fillStyle='rgba(190,160,110,.75)'; g.beginPath();
          g.ellipse(w/2+Math.cos(a3)*rr3, h/2+Math.sin(a3)*rr3*0.92, 4.4, 2.8, a3, 0, 7); g.fill(); }
      }
      if (def.id==='carrot'){ // pale core
        g.fillStyle='rgba(255,205,140,.85)'; g.beginPath(); g.arc(w/2,h/2,w*0.13,0,7); g.fill();
        g.strokeStyle='rgba(210,110,20,.65)'; g.lineWidth=6; g.beginPath(); g.arc(w/2,h/2,w*0.13,0,7); g.stroke();
      }
      if (def.id==='cucumber'){ // pale seeded core, seed rows
        g.fillStyle='rgba(240,250,220,.8)'; g.beginPath();
        g.ellipse(w/2,h/2,w*0.3,h*0.22,0,0,7); g.fill();
        g.strokeStyle='rgba(120,180,90,.6)'; g.lineWidth=6; g.beginPath();
        g.ellipse(w/2,h/2,w*0.42,h*0.36,0,0,7); g.stroke();
        for (var cj=0;cj<36;cj++){ var ca2=cj/36*Math.PI*2;
          g.fillStyle='rgba(255,252,230,.95)'; g.beginPath();
          g.ellipse(w/2+Math.cos(ca2)*w*0.2, h/2+Math.sin(ca2)*h*0.14, 6, 3.6, ca2, 0, 7); g.fill(); }
      }
      if (def.id==='apple'){ // cream flesh, core + brown seeds
        g.fillStyle='rgba(255,250,230,.85)'; g.beginPath();
        g.ellipse(w/2,h/2,w*0.17,h*0.24,0,0,7); g.fill();
        g.strokeStyle='rgba(200,170,110,.7)'; g.lineWidth=5; g.beginPath();
        g.ellipse(w/2,h/2,w*0.17,h*0.24,0,0,7); g.stroke();
        for (var aj=0;aj<6;aj++){ var aa=aj/6*Math.PI*2;
          g.fillStyle='rgba(90,50,20,.95)'; g.beginPath();
          g.ellipse(w/2+Math.cos(aa)*w*0.07, h/2+Math.sin(aa)*h*0.11, 5.5, 9, aa, 0, 7); g.fill(); }
      }
      if (def.id==='beetroot'){ // magenta rings, strong stain
        for (var br=18;br<380;br+=30){ g.strokeStyle=br%60?'rgba(90,4,36,.65)':'rgba(255,150,190,.55)';
          g.lineWidth=8; g.beginPath(); g.arc(w/2,h/2,br,0,7); g.stroke(); }
        g.fillStyle='rgba(255,170,200,.8)'; g.beginPath(); g.arc(w/2,h/2,w*0.07,0,7); g.fill();
      }
      if (def.id==='strawberry'){ // pale core, radiating flesh
        g.fillStyle='rgba(255,235,225,.9)'; g.beginPath();
        g.ellipse(w/2,h/2,w*0.13,h*0.3,0,0,7); g.fill();
        for (var sj=0;sj<16;sj++){ var sa=sj/16*Math.PI*2;
          g.strokeStyle='rgba(255,200,205,.8)'; g.lineWidth=5; g.beginPath();
          g.moveTo(w/2,h/2); g.lineTo(w/2+Math.cos(sa)*w*0.48,h/2+Math.sin(sa)*h*0.48); g.stroke(); }
      }
      if (def.id==='lemon'){ // segments with membranes + seeds
        for (var lj=0;lj<8;lj++){ var la=lj/8*Math.PI*2;
          g.fillStyle='rgba(255,244,160,.75)'; g.beginPath();
          g.moveTo(w/2,h/2); g.arc(w/2,h/2,w*0.46,la+0.05,la+Math.PI/4-0.05); g.closePath(); g.fill();
          g.strokeStyle='rgba(255,252,235,.95)'; g.lineWidth=7; g.beginPath();
          g.moveTo(w/2,h/2); g.lineTo(w/2+Math.cos(la)*w*0.48,h/2+Math.sin(la)*h*0.48); g.stroke(); }
        for (var lk=0;lk<8;lk++){ var la2=lk/8*Math.PI*2+0.4;
          g.fillStyle='rgba(255,250,220,.95)'; g.beginPath();
          g.ellipse(w/2+Math.cos(la2)*w*0.24,h/2+Math.sin(la2)*h*0.24,5,8,la2,0,7); g.fill(); }
      }
      if (def.id==='mushroom'){ // pale flesh, gill lines
        for (var mj=0;mj<28;mj++){ var ma=mj/28*Math.PI*2;
          g.strokeStyle='rgba(170,140,105,.65)'; g.lineWidth=4; g.beginPath();
          g.moveTo(w/2+Math.cos(ma)*w*0.12,h/2+Math.sin(ma)*h*0.12);
          g.lineTo(w/2+Math.cos(ma)*w*0.48,h/2+Math.sin(ma)*h*0.48); g.stroke(); }
        g.fillStyle='rgba(255,250,238,.9)'; g.beginPath(); g.arc(w/2,h/2,w*0.12,0,7); g.fill();
      }
      // juice streaks from the cut edge, ingredient coloured
      var jc = '#'+def.juice.toString(16).padStart(6,'0');
      for (var s2=0;s2<14;s2++){ var a2=s2/14*Math.PI*2;
        g.strokeStyle=jc; g.globalAlpha=0.28; g.lineWidth=3+Math.random()*4;
        g.beginPath(); g.moveTo(w/2+Math.cos(a2)*w*0.5, h/2+Math.sin(a2)*h*0.5);
        g.lineTo(w/2+Math.cos(a2)*w*0.22, h/2+Math.sin(a2)*h*0.22); g.stroke(); }
      g.globalAlpha=1;
      for (var m2=0;m2<160;m2++){ // moist glisten on the cut face
        g.fillStyle='rgba(255,255,255,.20)';
        g.beginPath(); g.ellipse(Math.random()*w, Math.random()*h, 2.6, 1.5, Math.random()*3, 0, 7); g.fill(); }
    },1,1);
  }
  function physMat(params) {
    // Touch GPUs: MeshPhysicalMaterial (clearcoat/sheen/thickness) is a
    // much heavier shader; Standard with same maps reads near-identical.
    if (!IS_TOUCH_DEV) return new THREE.MeshPhysicalMaterial(params);
    var q = {};
    Object.keys(params).forEach(function (k) {
      if (['clearcoat','clearcoatRoughness','sheen','sheenColor',
           'sheenRoughness','thickness','attenuationColor',
           'attenuationDistance'].indexOf(k) < 0) q[k] = params[k];
    });
    return new THREE.MeshStandardMaterial(q);
  }
  function matsFor(def){
    if (!def._mats){
      def._mats = {
        skin: physMat({ map: skinTextureFor(def), roughness: def.rough,
          side: THREE.DoubleSide, normalMap: detailMaps().normal,
          normalScale: new THREE.Vector2(0.55, 0.55), roughnessMap: detailMaps().rough,
          clearcoat: def.rough < 0.4 ? 0.9 : 0.28, clearcoatRoughness: 0.22,
          sheen: 0.55, sheenColor: col(def.flesh), sheenRoughness: 0.6,
          thickness: 0.9, attenuationColor: col(def.juice), attenuationDistance: 1.4,
          envMapIntensity: 1.05 }),
        flesh: physMat({ map: fleshTextureFor(def), roughness: 0.3,
          clearcoat: 0.55, clearcoatRoughness: 0.3,
          side: THREE.DoubleSide, normalMap: detailMaps().normal,
          normalScale: new THREE.Vector2(0.3, 0.3),
          sheen: 0.8, sheenColor: col(def.flesh), sheenRoughness: 0.5,
          thickness: 1.6, attenuationColor: col(def.juice), attenuationDistance: 0.7,
          emissive: col(def.juice), emissiveIntensity: 0.03, envMapIntensity: 0.8 }),
        juice: physMat({ color: col(def.juice), roughness: 0.05,
          clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.3,
          transparent: true, opacity: 0.97, emissive: col(def.juice), emissiveIntensity: 0.16 }),
        lid: mat(def.lid, 0.8)
      };
    }
    return def._mats;
  }
  var skinMat = matsFor(INGREDIENTS.potato).skin;
  var fleshMat = matsFor(INGREDIENTS.potato).flesh;
  var juiceMat = matsFor(INGREDIENTS.potato).juice;

  /* Potato-eye dimples (3D): fixed list on the original surface; each piece
     keeps only the dimples belonging to its region. Face area stays clear. */
  var SPOTS = [];
  (function makeSpots() {
    var p = new THREE.Vector3();
    for (var i = 0; i < 34; i++) {
      var theta = Math.acos(1 - 2 * (i + 0.5) / 34);
      var phi = i * 2.39996 + 0.7;
      surfacePoint(theta, phi, p);
      if (p.z > 0.22 && Math.abs(p.x) < 0.62 && p.y > -0.5 && p.y < 0.52) continue;
      SPOTS.push({ x: p.x, y: p.y, z: p.z, s: 0.75 + (i % 4) * 0.16 });
    }
  })();
  var spotGeo = new THREE.SphereGeometry(0.036, 10, 8);
  var spotMat = mat(0x7d5527, 0.95);
  function addSpots(inner, side, vert) {
    if (IS_TOUCH_DEV) return; // v4.2.2 perf: skin texture has the speckles
    SPOTS.forEach(function (s) {
      // region test against the AIMED planes, position warped with skin
      if (side !== 0 && Math.sign(s.x - SLICE.x) !== side) return;
      if (vert === 'top' && s.y < POT.cutY + SLICE.y) return;
      if (vert === 'bottom' && s.y >= POT.cutY + SLICE.y) return;
      var m = new THREE.Mesh(spotGeo, spotMat);
      var dxn = s.x / POT.A, dyn = s.y / POT.B;
      m.position.set((s.x + SLICE.x * (1 - dxn * dxn)) * 0.995,
        (s.y + SLICE.y * (1 - dyn * dyn)) * 0.995, s.z * 0.995);
      m.scale.set(s.s, s.s * 0.62, s.s * 0.4);
      m.lookAt(s.x * 3, s.y * 3, s.z * 3);
      m.castShadow = false; m.receiveShadow = true;
      inner.add(m);
    });
  }

  /* ---- facial fragments: each feature belongs to exactly one region ---- */
  var eyeWhiteMat = physMat({ color: col(0xf2ead9), roughness: 0.12,
    clearcoat: 0.9, clearcoatRoughness: 0.1, envMapIntensity: 1.1 });
  var pupilMat = physMat({ color: col(0x120a06), roughness: 0.05,
    clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.4 });
  var irisTex = canvasTexture(128, 128, function (g, w, h) {
    var rg = g.createRadialGradient(64, 64, 8, 64, 64, 62);
    rg.addColorStop(0, '#3a1f0d'); rg.addColorStop(0.45, '#6b3d16');
    rg.addColorStop(0.8, '#8a5a24'); rg.addColorStop(1, '#2a1508');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
    for (var i = 0; i < 90; i++) { var a = Math.random() * 7;
      g.strokeStyle = i % 2 ? 'rgba(220,170,90,.5)' : 'rgba(30,15,5,.55)';
      g.lineWidth = 1.2; g.beginPath();
      g.moveTo(64 + Math.cos(a) * 16, 64 + Math.sin(a) * 16);
      g.lineTo(64 + Math.cos(a) * 58, 64 + Math.sin(a) * 58); g.stroke(); }
  }, 1, 1);
  var irisMat = physMat({ map: irisTex, roughness: 0.08,
    clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.3 });
  var browMat = mat(0x2e1a08, 0.92);
  var EYE_X = 0.32, EYE_Y = 0.20;
  function makeEye(side) {
    var eye = new THREE.Group();
    eye.name = 'eye-' + (side < 0 ? 'L' : 'R');
    eye.position.set(side * CUR.face.eyeX, CUR.face.eyeY, frontZ(CUR.face.eyeX, CUR.face.eyeY) - 0.01);
    eye.scale.setScalar(CUR.face.eyeScale);
    var white = mesh(new THREE.SphereGeometry(0.148, 24, 18), eyeWhiteMat, 0, 0, 0, eye);
    white.scale.set(CUR.rig.eyeW, CUR.rig.eyeH, 0.46); white.castShadow = false;
    var pupil = new THREE.Group(); pupil.position.set(0, 0.01, 0.058); eye.add(pupil);
    var iris = mesh(new THREE.CircleGeometry(0.088, 24), irisMat, 0, 0, 0.012, pupil);
    iris.scale.set(CUR.rig.pupil, CUR.rig.pupil * 1.16, 1); iris.castShadow = false;
    var p = mesh(new THREE.SphereGeometry(0.076, 20, 14), pupilMat, 0, 0, 0, pupil);
    p.scale.set(CUR.rig.pupil, CUR.rig.pupil * 1.16, 0.5); p.castShadow = false;
    (IS_TOUCH_DEV ? [[0.03, 0.038, 0.028]]
      : [[0.03, 0.038, 0.028], [-0.028, -0.033, 0.015]]).forEach(function (hl) {
      var h = mesh(new THREE.SphereGeometry(hl[2], 10, 8),
        new THREE.MeshBasicMaterial({ color: col(0xffffff) }), hl[0], hl[1], 0.036, pupil);
      h.castShadow = h.receiveShadow = false;
    });
    var lid = mesh(new THREE.SphereGeometry(0.158, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2.7),
      matsFor(CUR).lid, 0, 0.033, 0.01, eye);
    lid.scale.set(0.95, 1.06, 0.5); lid.rotation.x = -0.92; lid.castShadow = false;
    var bead = mesh(new THREE.SphereGeometry(0.052, 14, 10),
      physMat({ color: col(0xa8d4e8), roughness: 0.03, clearcoat: 1, envMapIntensity: 1.6, transparent: true, opacity: 0.9 }),
      side * 0.08, -0.135 * CUR.rig.eyeH, 0.062, eye);
    bead.scale.set(1.15 * CUR.rig.tearSize, 0.5 * CUR.rig.tearSize, 0.55); bead.castShadow = false;
    return { side: side, group: eye, pupil: pupil, lid: lid, bead: bead,
             blinkTimer: 1.2 + (side < 0 ? 0 : 0.9), blinkPhase: -1, blinkCount: 0,
             tearTimer: Math.random() * 0.4 };
  }
  function makeBrow(side) {
    // curved arc brow sitting on the FRONT face above the eye, tilted to
    // the surface tangent so it reads as a brow, not a hole on the crown
    var brow = arcTube(0.115, 0.25, Math.PI - 0.25, CUR.rig.browThick, browMat, 0);
    brow.name = 'brow-' + (side < 0 ? 'L' : 'R');
    brow.position.set(side * (CUR.face.eyeX + 0.01), CUR.face.eyeY + 0.2, frontZ(CUR.face.eyeX, CUR.face.eyeY + 0.22) + 0.015);
    brow.scale.set(1.18, CUR.rig.browArch, 1);
    brow.rotation.x = -0.48;
    brow.castShadow = false;
    return { side: side, mesh: brow, baseY: CUR.face.eyeY + 0.2 };
  }
  function makeCheek(side) {
    var c = mesh(new THREE.SphereGeometry(0.105, 16, 12),
      new THREE.MeshStandardMaterial({ color: col(0xb85448), roughness: 0.75, transparent: true, opacity: 0.34 }),
      side * CUR.face.cheekX, CUR.face.cheekY, frontZ(CUR.face.cheekX, CUR.face.cheekY) - 0.01);
    c.scale.set(CUR.rig.cheek, 0.72 * CUR.rig.cheek, 0.35); c.castShadow = false;
    return c;
  }
  function makeNoseHalf(side) { // two halves = one tiny nose, split by the plane
    var n = mesh(new THREE.SphereGeometry(0.052, 14, 10), mat(CUR.nose, 0.85),
      side * 0.027, 0.015, frontZ(0, 0.015) - 0.005);
    n.name = 'nose-half';
    n.scale.set(0.58, 0.82, 0.62); n.castShadow = false;
    return n;
  }
  function arcTube(radius, a0, a1, tubeR, material, cy) {
    var pts = [];
    for (var i = 0; i <= 12; i++) {
      var a = lerp(a0, a1, i / 12);
      pts.push(new THREE.Vector3(Math.cos(a) * radius, cy + Math.sin(a) * radius, 0));
    }
    var curve = new THREE.CatmullRomCurve3(pts);
    var m = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, tubeR, 8), material);
    m.castShadow = false;
    return m;
  }
  var MOUTH_Y = -0.27;
  function makeMouthHalf(side) {
    var g = new THREE.Group();
    g.name = 'mouth-half-' + (side < 0 ? 'L' : 'R');
    g.position.set(0, CUR.face.mouthY, frontZ(0, CUR.face.mouthY) + 0.012);
    var mouthMat = new THREE.MeshStandardMaterial({ color: col(0x54200f), roughness: 0.45, transparent: true });
    // NO SMILE MESH EXISTS (hard rule). Neutral mouth = tiny FLAT line half
    // with the outer end drooping slightly DOWN (sad), never upturned.
    // Frown = top arc half. Both cut exactly at centre.
    var neutral = new THREE.Mesh(new THREE.BoxGeometry(0.13 * CUR.rig.mouthW, 0.034, 0.02),
      mouthMat.clone());
    neutral.name = 'mouth-neutral';
    neutral.position.set(side * 0.062 * CUR.rig.mouthW, -0.012, 0.004);
    neutral.rotation.z = -side * CUR.rig.mouthDroop; // outer end DOWN = droop, not smile
    neutral.castShadow = false;
    var frown = side > 0 ? arcTube(0.105 * CUR.rig.mouthW, -0.12, Math.PI / 2, 0.021, mouthMat.clone(), -0.075)
                         : arcTube(0.105 * CUR.rig.mouthW, Math.PI / 2, Math.PI + 0.12, 0.021, mouthMat.clone(), -0.075);
    frown.name = 'mouth-frown';
    g.add(neutral); g.add(frown);
    // scream: half-oval (half disc), half tongue, half tooth
    var scream = new THREE.Group(); scream.position.set(0, -0.01, 0.004); g.add(scream);
    var oval = new THREE.Mesh(
      new THREE.CircleGeometry(0.105, 22, side > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI),
      new THREE.MeshStandardMaterial({ color: col(0x3d0f08), roughness: 0.4, side: THREE.DoubleSide }));
    oval.scale.set(0.92 * CUR.rig.mouthW, CUR.rig.mouthH, 1); oval.castShadow = false;
    scream.add(oval);
    var tongue = new THREE.Mesh(
      new THREE.CircleGeometry(0.062, 18, side > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI),
      new THREE.MeshStandardMaterial({ color: col(0xc45a6e), roughness: 0.35, side: THREE.DoubleSide }));
    tongue.position.set(0, -0.075, 0.008); tongue.scale.set(0.95 * CUR.rig.mouthW, 0.8, 1); tongue.castShadow = false;
    scream.add(tongue);
    var tooth = mesh(new THREE.BoxGeometry(0.052, 0.042, 0.016), mat(0xf2ead9, 0.3),
      side * 0.027, 0.098, 0.008, scream);
    tooth.castShadow = false;
    return { side: side, group: g, neutral: neutral, frown: frown, scream: scream, curve: 0 };
  }

  /* Juice sheen line along a cut edge (front of the piece). */
  function juiceEdgeLine(points, def) {
    var curve = new THREE.CatmullRomCurve3(points);
    var m = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.04, 8), matsFor(def || CUR).juice);
    m.castShadow = false; m.name = 'juice-edge';
    return m;
  }
  function verticalEdgePoints(theta0, theta1) {
    var pts = [], p = new THREE.Vector3();
    for (var i = 0; i <= 14; i++) {
      surfacePoint(lerp(theta0, theta1, i / 14), 0, p); // p.x = SLICE.x
      pts.push(new THREE.Vector3(p.x, p.y, p.z + 0.012));
    }
    return pts;
  }
  function horizontalEdgePoints(phi0, phi1) {
    var pts = [], p = new THREE.Vector3();
    for (var i = 0; i <= 12; i++) {
      surfacePoint(THETA_CUT, lerp(phi0, phi1, i / 12), p); // p.y = plane
      pts.push(new THREE.Vector3(p.x, p.y, p.z + 0.012));
    }
    return pts;
  }


  /* Ingredient decorations, split by region like the face: stems/sprouts
     on top pieces (halved), carrot/eggplant foliage on left pieces. */
  function addDecor(inner, def, kind, side, vert){
    var green = mat(0x2c6b34, 0.6), greenD = mat(0x1d4a26, 0.65), greenL = mat(0x3f7d3a, 0.6);
    function leaf(x,y,z,rx,ry,rz,s,material){
      var l = mesh(new THREE.ConeGeometry(0.1, 0.46, 8), material || green, x,y,z, inner);
      l.rotation.set(rx,ry,rz); l.scale.set(1.15, s||1, 0.4); l.castShadow=false; return l;
    }
    function curvedStem(x, y, z, lean, len, r, material){
      var pts = [new THREE.Vector3(x, y, z),
        new THREE.Vector3(x + lean * 0.4, y + len * 0.55, z),
        new THREE.Vector3(x + lean, y + len, z + 0.03)];
      var tube = new THREE.Mesh(new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(pts), 10, r, 8), material || greenD);
      tube.castShadow = false; inner.add(tube); return tube;
    }
    if (def.id==='potato' && vert!=='bottom'){ // little sprouts, split by side
      [[-0.34,0.5],[0.3,0.54],[0.02,0.6]].forEach(function(sp2){
        if (kind!=='whole' && Math.sign(sp2[0]-SLICE.x)!==side && Math.abs(sp2[0])>0.1) return;
        var sprout = mesh(new THREE.ConeGeometry(0.045, 0.17, 8), mat(0xcbb98a,0.75),
          sp2[0] + (Math.abs(sp2[0])<=0.1 ? SLICE.x : 0), sp2[1], 0.18, inner);
        sprout.rotation.z = -sp2[0] * 0.8; sprout.castShadow = false;
        var tip = mesh(new THREE.SphereGeometry(0.035, 8, 8), greenL,
          sp2[0] - sp2[0]*0.12 + (Math.abs(sp2[0])<=0.1 ? SLICE.x : 0), sp2[1] + 0.09, 0.18, inner);
        tip.castShadow = false;
      });
    }
    if ((def.id==='tomato'||def.id==='pepper'||def.id==='onion') && vert!=='bottom'){
      var topY = def.shape.B * 0.94, off = kind==='whole' ? 0 : SLICE.x + side*0.07;
      if (def.id==='onion'){ // layered sprout blades + papery tip
        for (var b=0;b<4;b++){
          var blade = mesh(new THREE.ConeGeometry(0.055, 0.5, 8),
            mat(b%2 ? 0x7d9a5c : 0x9ab878, 0.6),
            off + (b-1.5)*0.07, topY + 0.2, (b%2)*0.05, inner);
          blade.rotation.z = (b-1.5) * 0.32 + (kind==='whole'?0:-side*0.15);
          blade.scale.z = 0.45; blade.castShadow=false;
        }
      } else if (def.id==='tomato'){ // star calyx (6 sepals) + curved stem
        curvedStem(off, topY - 0.02, 0, 0.16, 0.34, 0.05);
        for (var i=0;i<6;i++){ var a=i/6*Math.PI*2 + 0.3;
          if (kind!=='whole' && Math.sign(Math.cos(a))!==side && Math.abs(Math.cos(a))>0.3) continue;
          leaf(off+Math.cos(a)*0.24, topY+0.015, Math.sin(a)*0.24,
            Math.sin(a)*1.35, 0, -Math.cos(a)*1.35, 0.95, i%2 ? green : greenL);
        }
        var hub = mesh(new THREE.SphereGeometry(0.11, 12, 10), greenD, off, topY + 0.03, 0, inner);
        hub.scale.y = 0.55; hub.castShadow = false;
      } else { // pepper: thick curved stem + calyx disc
        curvedStem(off, topY - 0.03, 0, 0.3, 0.42, 0.085);
        var disc = mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.09, 18), greenD, off, topY + 0.01, 0, inner);
        disc.castShadow = false;
        for (var i2=0;i2<5;i2++){ var a2=i2/5*Math.PI*2;
          if (kind!=='whole' && Math.sign(Math.cos(a2))!==side && Math.abs(Math.cos(a2))>0.3) continue;
          leaf(off+Math.cos(a2)*0.3, topY-0.02, Math.sin(a2)*0.3,
            Math.sin(a2)*1.5, 0, -Math.cos(a2)*1.5, 0.7);
        }
      }
    }
    if (def.id==='onion' && vert!=='top'){ // root beard at the bottom
      for (var r2=0;r2<7;r2++){
        var root = mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.16, 6),
          mat(0xb8a078, 0.95), (r2-3)*0.07, -def.shape.B*0.98, (r2%2)*0.05, inner);
        root.rotation.z = (r2-3) * 0.16; root.castShadow = false;
        root.position.x += SLICE.x;
        if (kind!=='whole' && Math.sign((r2-3)*0.07)!==side && r2!==3) root.visible = false;
      }
    }
    if ((def.id==='carrot'||def.id==='eggplant') && side<=0){
      var ex = -def.shape.A*0.94, n = vert==='all'?7:4;
      if (def.id==='eggplant'){ // lobed calyx cap + stem nub
        var cal = mesh(new THREE.SphereGeometry(def.shape.B*0.86,20,14), greenD, ex+0.12, 0, 0, inner);
        cal.scale.set(0.52,1.02,1.02); cal.castShadow=false;
        for (var c2=0;c2<5;c2++){ var ca=c2/5*Math.PI*2;
          leaf(ex+0.28, Math.cos(ca)*def.shape.B*0.72, Math.sin(ca)*def.shape.B*0.72,
            0, 0, 2.5, 0.75, c2%2 ? green : greenD);
        }
        curvedStem(ex - 0.05, 0.05, 0, -0.3, 0.3, 0.06);
      } else { // carrot leafy top: frond cluster
        for (var j=0;j<n;j++){
          var yy = vert==='top'?0.1:vert==='bottom'?-0.1:(j-(n-1)/2)*0.11;
          leaf(ex-0.2, yy+0.16, (j%3-1)*0.14, (j%3-1)*0.35, 0, 1.85+ (j%3)*0.4, 1.25, j%2 ? greenL : green);
          leaf(ex-0.12, yy+0.1, (j%2)*0.16-0.08, 0.3, 0, 2.2, 0.9, greenD);
        }
      }
    }
    /* PHASE 9 decorations, region-split like the face */
    if ((def.id==='apple'||def.id==='strawberry'||def.id==='beetroot') && vert!=='bottom'){
      var topY9 = def.shape.B * 0.92, off9 = kind==='whole' ? 0 : SLICE.x + side*0.06;
      if (def.id==='apple'){ // brown stem + green leaf
        curvedStem(off9, topY9 - 0.04, 0, 0.14, 0.36, 0.045, mat(0x5c3a1a, 0.85));
        leaf(off9 + 0.2, topY9 + 0.3, 0.02, 0.2, 0, -1.15, 1.05, greenL);
      } else if (def.id==='strawberry'){ // leafy cap star
        curvedStem(off9, topY9 - 0.02, 0, 0.1, 0.26, 0.04);
        for (var si=0;si<7;si++){ var sa2=si/7*Math.PI*2 + 0.2;
          if (kind!=='whole' && Math.sign(Math.cos(sa2))!==side && Math.abs(Math.cos(sa2))>0.3) continue;
          leaf(off9+Math.cos(sa2)*0.26, topY9+0.01, Math.sin(sa2)*0.22,
            Math.sin(sa2)*1.45, 0, -Math.cos(sa2)*1.45, 0.9, si%2 ? green : greenL);
        }
        var hub9 = mesh(new THREE.SphereGeometry(0.12, 12, 10), greenD, off9, topY9 + 0.02, 0, inner);
        hub9.scale.y = 0.5; hub9.castShadow = false;
      } else { // beetroot leaf stems (magenta stalks, green blades)
        for (var bi=0;bi<4;bi++){
          curvedStem(off9 + (bi-1.5)*0.08, topY9 - 0.03, (bi%2)*0.05,
            (bi-1.5)*0.16, 0.4, 0.032, mat(0xa8123e, 0.6));
          leaf(off9 + (bi-1.5)*0.2, topY9 + 0.42, (bi%2)*0.05,
            (bi%2)*0.4-0.2, 0, (bi-1.5)*0.45, 1.0, bi%2 ? greenL : green);
        }
      }
    }
    if (def.id==='beetroot' && vert!=='top'){ // root tail
      var tail = mesh(new THREE.ConeGeometry(0.07, 0.5, 10), mat(0x6e1030, 0.7),
        SLICE.x, -def.shape.B - 0.16, 0, inner);
      tail.rotation.x = Math.PI; tail.rotation.z = 0.12; tail.castShadow = false;
    }
    if (def.id==='cucumber' && side<=0){ // blossom-end nub on the left end
      var nub = mesh(new THREE.SphereGeometry(0.09, 10, 8), greenD,
        -def.shape.A*0.98, 0, 0, inner);
      nub.scale.set(0.6, 1, 1); nub.castShadow = false;
    }
    if (def.id==='lemon' && side!==0){ // pointed end nub on each side piece
      var lnub = mesh(new THREE.ConeGeometry(0.1, 0.24, 10), mat(0xd8b414, 0.55),
        side*def.shape.A*0.99, 0, 0, inner);
      lnub.rotation.z = side > 0 ? -Math.PI/2 : Math.PI/2; lnub.castShadow = false;
    }
    if (def.id==='lemon' && kind==='whole'){
      [-1,1].forEach(function(sd){
        var ln2 = mesh(new THREE.ConeGeometry(0.1, 0.24, 10), mat(0xd8b414, 0.55),
          sd*def.shape.A*0.99, 0, 0, inner);
        ln2.rotation.z = sd > 0 ? -Math.PI/2 : Math.PI/2; ln2.castShadow = false;
      });
      leaf(0.1, def.shape.B*0.95, 0, 0.2, 0, -1.0, 0.85, greenL);
    }
    if (def.id==='mushroom' && vert!=='bottom'){ // gill disc under the cap
      var gill = mesh(new THREE.CylinderGeometry(def.shape.A*0.8, def.shape.A*0.62, 0.07, 22),
        mat(0xd8c0a0, 0.85), kind==='whole' ? 0 : SLICE.x + side*0.05,
        def.shape.B*0.16, 0, inner);
      gill.castShadow = false;
    }
    if (def.id==='carrot'){ // ridge arcs across the front, split by region
      var ridgeMat = mat(0x9a480c, 0.75);
      [-0.72,-0.38,0.02,0.42,0.78].forEach(function(x0){
        if (side!==0 && Math.sign(x0-SLICE.x)!==side) return;
        var pts=[], ymax=def.shape.B*Math.sqrt(Math.max(0.05,1-(x0/def.shape.A)*(x0/def.shape.A)))*taperFactor(x0/def.shape.A)*0.92;
        var y0=vert==='top'?0.01:-ymax, y1=vert==='bottom'?-0.01:ymax;
        for (var i=0;i<=8;i++){ var y=lerp(y0,y1,i/8);
          pts.push(new THREE.Vector3(x0 + SLICE.x*(1-(x0/def.shape.A)*(x0/def.shape.A)), y + SLICE.y*(1-(y/def.shape.B)*(y/def.shape.B)), frontZ(x0,y)+0.008)); }
        var tube=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),12,0.018,6),ridgeMat);
        tube.castShadow=false; inner.add(tube);
      });
    }
  }

  /* Build one piece of the original ingredient.
     kind: 'whole' | 'half' | 'quarter'; side: -1/0/+1; vert: 'all'|'top'|'bottom' */
  var pieceUidCounter = 0;
  /* offX/offY: aimed plane offsets in ingredient-local units;
     worldX/worldZ: the same planes in world units (blade aim). */
  function makePiece(kind, side, vert, seed, def, ingIdx, offX, offY, worldX, worldZ) {
    def = def || INGREDIENTS.potato; setShape(def);
    SLICE.x = kind === 'whole' ? 0 : (offX || 0);
    SLICE.y = kind === 'quarter' ? (offY || 0) : 0;
    var dm = matsFor(def);
    var group = new THREE.Group();
    group.position.copy(POT_CENTER);
    group.scale.setScalar(def.scale);
    group.rotation.x = BASE_TILT;
    var inner = new THREE.Group(); group.add(inner);
    var phi0 = side > 0 ? 0 : Math.PI, phi1 = side > 0 ? Math.PI : Math.PI * 2;
    var theta0 = vert === 'bottom' ? THETA_CUT : 0;
    var theta1 = vert === 'top' ? THETA_CUT : Math.PI;
    if (kind === 'whole') { phi0 = 0; phi1 = Math.PI * 2; theta0 = 0; theta1 = Math.PI; }
    var skin = new THREE.Mesh(skinPatch(theta0, theta1, phi0, phi1), dm.skin);
    skin.castShadow = true; skin.receiveShadow = true;
    inner.add(skin);
    if (kind !== 'whole') {
      var aC = verticalCapAlpha();
      var vCap = new THREE.Mesh(
        vert === 'top' ? verticalCap(-aC, aC)
        : vert === 'bottom' ? verticalCap(aC, Math.PI * 2 - aC)
        : verticalCap(0, Math.PI * 2), dm.flesh);
      vCap.castShadow = false; vCap.receiveShadow = true;
      inner.add(vCap);
      inner.add(juiceEdgeLine(verticalEdgePoints(theta0, theta1), def));
    }
    if (kind === 'quarter') {
      var hCap = new THREE.Mesh(horizontalCap(phi0, phi1), dm.flesh);
      hCap.castShadow = false; hCap.receiveShadow = true;
      inner.add(hCap);
      inner.add(juiceEdgeLine(horizontalEdgePoints(phi0, phi1), def));
    }
    if (def.id==='potato') addSpots(inner, kind === 'whole' ? 0 : side, vert);
    addDecor(inner, def, kind, side, vert);
    var piece = { uid: ++pieceUidCounter, kind: kind, side: side, vert: vert, group: group, inner: inner,
      seed: seed, eyes: [], brows: [], mouths: [], cheeks: [], noses: [],
      cutOffX: SLICE.x, cutOffY: SLICE.y,
      cutWorldX: kind === 'whole' ? 0 : (worldX || 0),
      cutWorldZ: kind === 'quarter' ? (worldZ || 0) : 0,
      slot: POT_CENTER.clone(), slotRot: new THREE.Euler(BASE_TILT, 0, 0), restY: def.restY,
      def: def, ingIdx: ingIdx||0, scaleFactor: 1, scaleTarget: 1,
      vel: new THREE.Vector3(), rotVel: new THREE.Vector3(),
      squash: 0, squashV: 0, state: 'board', potTarget: null, potCenter: null,
      potSlotIndex: -1, bowlASlotIndex: -1,
      id: null, parentId: null, rootId: null, location: 'board',
      collected: false, cooking: false, claims: {},
      juiceState: { wetness: 0, color: def.juice, trail: def.trail },
      bobPhase: seed * 1.7, reactT: 0, dragOffset: new THREE.Vector3(),
      juiceTimer: 0.4 + (seed % 1) * 0.8, puddleTimer: 1.4 + (seed % 1) * 1.6 };
    piece.personality = makePersonality(seed, def);
    piece.emo = makeEmotionState(piece.personality);
    piece.sepTimer = 0;
    var sides = kind === 'whole' ? [-1, 1] : [side];
    sides.forEach(function (s) {
      if (vert !== 'bottom') {
        var eye = makeEye(s); inner.add(eye.group); piece.eyes.push(eye);
        var brow = makeBrow(s); inner.add(brow.mesh); piece.brows.push(brow);
        var nose = makeNoseHalf(s); inner.add(nose); piece.noses.push(nose);
      }
      if (vert !== 'top') {
        piece.cheeks.push(makeCheek(s)); inner.add(piece.cheeks[piece.cheeks.length - 1]);
        var mh = makeMouthHalf(s); inner.add(mh.group); piece.mouths.push(mh);
      }
    });
    /* Facial fragments split by the ACTUAL aimed planes: mouth + nose
       halves shift with the vertical plane (eyes/brows stay with their
       side — the aim clamp keeps the plane between the eyes, so each
       half keeps exactly one original eye); in quarters mouth/nose/
       cheeks also shift with the horizontal plane. Z re-seated on the
       ellipsoid front at the shifted position. */
    piece.mouths.forEach(function (m) {
      m.group.position.x += SLICE.x;
      m.group.position.y += SLICE.y;
      m.group.position.z = frontZ(SLICE.x, CUR.face.mouthY + SLICE.y) + 0.012;
    });
    piece.noses.forEach(function (n) {
      n.position.x += SLICE.x;
      n.position.y += SLICE.y;
      n.position.z = frontZ(SLICE.x, 0.015 + SLICE.y) - 0.005;
    });
    piece.cheeks.forEach(function (c) { c.position.y += SLICE.y * 0.6; });
    var sliceUsed = { x: SLICE.x, y: SLICE.y };
    SLICE.x = 0; SLICE.y = 0;
    // generous invisible drag target around this piece's region
    var hit = new THREE.Mesh(new THREE.BoxGeometry(
      kind === 'whole' ? 1.8 : 0.95, vert === 'all' ? 1.35 : 0.78, 1.1),
      new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(kind === 'whole' ? 0 : side * 0.42 + sliceUsed.x * 0.5,
      (vert === 'top' ? 0.3 : vert === 'bottom' ? -0.32 : 0) + sliceUsed.y * 0.5, 0.1);
    hit.name = 'piece-hit';
    hit.userData.piece = piece;
    group.add(hit);
    piece.hit = hit;
    // contact blob shadow (always readable overhead, plus real shadows)
    var blob = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24),
      new THREE.MeshBasicMaterial({ color: 0x7a4a1e, transparent: true, opacity: 0.18, depthWrite: false }));
    blob.rotation.x = -Math.PI / 2; blob.position.set(POT_CENTER.x, BOARD_TOP + 0.012, POT_CENTER.z + 0.05);
    // shadow sized to the piece: whole > half > quarter, tight underneath
    piece.blobScale = kind === 'whole' ? 0.95 : kind === 'half' ? 0.68 : 0.52;
    blob.scale.set(1.05 * piece.blobScale, 0.78 * piece.blobScale, 1);
    blob.name = 'contact-shadow';
    scene.add(blob); piece.blob = blob;
    group.name = 'piece-' + piece.uid + '-' + def.id + '-' + kind;
    scene.add(group);
    return piece;
  }

  /* ===== hands: right = knife/collecting, left = bowl hand (Seq C) =====
     PHASE 4 REDO: detailed STYLISED hands (honestly not photoreal):
     shaped palm/back plate/thenar/heel/finger-base pads, 4 fingers x
     3 tapered segments with knuckles + nails, opposing 3-segment
     thumb, wrist/forearm/sleeve. Skin is a physical material with a
     procedural canvas map + detail normal/roughness maps and a
     sheen/thickness SSS approximation, consistent with Phase 2. */
  var handSkinTex = canvasTexture(256, 256, function (g, w, h) {
    g.fillStyle = '#c98a5e'; g.fillRect(0, 0, w, h);
    for (var i = 0; i < 900; i++) { // mottled skin + pores
      g.fillStyle = ['#b87a4e', '#d69a6e', '#c08454', '#e0aa7c'][i % 4];
      g.globalAlpha = 0.10 + Math.random() * 0.16;
      g.beginPath();
      g.ellipse(Math.random() * w, Math.random() * h,
        3 + Math.random() * 12, 2 + Math.random() * 6, Math.random() * 3, 0, 7);
      g.fill();
    }
    g.globalAlpha = 0.25; g.fillStyle = '#9a6238';
    for (var j = 0; j < 500; j++)
      g.fillRect(Math.random() * w, Math.random() * h, 1.4, 1.4);
    g.globalAlpha = 1;
  }, 2, 2);
  var skinMatHand = physMat({ map: handSkinTex,
    roughness: 0.58, normalMap: detailMaps().normal,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughnessMap: detailMaps().rough,
    sheen: 0.7, sheenColor: col(0xffb088), sheenRoughness: 0.55,
    thickness: 0.7, attenuationColor: col(0xd96a4a),
    attenuationDistance: 0.9, clearcoat: 0.08, clearcoatRoughness: 0.6,
    envMapIntensity: 0.45 });
  var sleeveMat = new THREE.MeshStandardMaterial({ color: col(0x232a31),
    roughness: 0.85, normalMap: detailMaps().normal,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughnessMap: detailMaps().rough, envMapIntensity: 0.25 });
  var cuffMat = new THREE.MeshStandardMaterial({ color: col(0x3a332a),
    roughness: 0.85, normalMap: detailMaps().normal,
    normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 0.25 });
  function limbSeg(a, b, r, material, parent, name) {
    // tapered capsule-ish segment between two points (finger phalanx)
    var dir = new THREE.Vector3().subVectors(b, a);
    var len = dir.length();
    var m = mesh(new THREE.CylinderGeometry(r * 0.86, r, len, 14), material, 0, 0, 0, parent);
    m.position.copy(a).addScaledVector(dir, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.name = name || 'finger-segment';
    var joint = mesh(new THREE.SphereGeometry(r * 0.98, 14, 10), material, b.x, b.y, b.z, parent);
    joint.name = name || 'finger-segment';
    return m;
  }
  /* v4.1 HAND REBUILD — user: "looks like a fist, no way I would call
     that a hand". Old hand had fingers pre-curled in geometry around a
     huge palm blob, so every pose read as a fist. New hand: real jointed
     finger chains (3 phalanges each, straight when open), separated
     fingers with gaps, opposing thumb, elongated palm, visible nails.
     Local axes: x = across knuckles (thumb side -x), z = finger
     direction when open, y = back of hand. Curl rotates each joint
     about x so fingertips sweep down (-y) and under (-z): a real grip. */
  function makeGripHand(name) {
    var hand = new THREE.Group(); hand.name = name || 'right-hand';
    var nailMat = new THREE.MeshStandardMaterial({ color: col(0xf3d9c8),
      roughness: 0.35, envMapIntensity: 0.6 });
    var creaseMat = new THREE.MeshStandardMaterial({ color: col(0x9a6a4e),
      roughness: 0.8 });
    // palm: elongated, tapered — clearly longer than wide, not a ball
    var palm = mesh(new THREE.SphereGeometry(0.2, 26, 20), skinMatHand, 0, 0, -0.1, hand);
    palm.scale.set(0.92, 0.42, 1.18); palm.name = 'palm';
    var palmBack = mesh(new THREE.SphereGeometry(0.19, 24, 16), skinMatHand, 0, 0.035, -0.08, hand);
    palmBack.scale.set(0.88, 0.36, 1.05); palmBack.name = 'back-of-hand';
    // thenar (thumb mound) + hypothenar heel, low and to the sides
    var thenar = mesh(new THREE.SphereGeometry(0.1, 18, 12), skinMatHand, -0.13, -0.01, -0.02, hand);
    thenar.scale.set(0.75, 0.62, 1.35); thenar.rotation.y = 0.35; thenar.name = 'thenar';
    var heel = mesh(new THREE.SphereGeometry(0.09, 16, 12), skinMatHand, 0.13, -0.015, -0.16, hand);
    heel.scale.set(0.7, 0.55, 1.2); heel.name = 'heel';
    // wrist: narrow, skin, leads into forearm
    var wristMound = mesh(new THREE.SphereGeometry(0.105, 18, 12), skinMatHand, 0, 0, -0.33, hand);
    wristMound.scale.set(0.95, 0.62, 0.9); wristMound.name = 'wrist';
    // knuckle row bar so finger bases read as a row, not merged blob
    var knuckleBar = mesh(new THREE.SphereGeometry(0.16, 20, 12), skinMatHand, 0, 0.01, 0.1, hand);
    knuckleBar.scale.set(1.12, 0.42, 0.55); knuckleBar.name = 'knuckle-row';

    function phalanx(parent, len, r, isTip) {
      // one finger segment extending +z from its joint group
      var seg = mesh(new THREE.CylinderGeometry(r * 0.88, r, len, 14),
        skinMatHand, 0, 0, len / 2, parent);
      seg.rotation.x = Math.PI / 2; seg.name = 'finger-segment';
      var jointBall = mesh(new THREE.SphereGeometry(r * 1.02, 14, 10),
        skinMatHand, 0, 0, 0, parent);
      jointBall.scale.set(1, 0.92, 1); jointBall.name = 'knuckle';
      if (isTip) {
        var tip = mesh(new THREE.SphereGeometry(r * 0.92, 14, 10),
          skinMatHand, 0, -r * 0.12, len, parent);
        tip.scale.set(0.92, 0.9, 1.15); tip.name = 'fingertip';
        // nail: flat oval on top of the fingertip, clearly visible
        var nail = mesh(new THREE.SphereGeometry(r * 0.78, 14, 10), nailMat,
          0, r * 0.72, len - r * 0.55, parent);
        nail.scale.set(0.82, 0.32, 1.25); nail.rotation.x = -0.18;
        nail.castShadow = false; nail.name = 'nail';
      } else {
        // crease ring at the joint
        var crease = mesh(new THREE.TorusGeometry(r * 0.94, r * 0.16, 8, 16),
          creaseMat, 0, 0, len * 0.96, parent);
        crease.castShadow = false; crease.name = 'finger-crease';
      }
      var next = new THREE.Group(); next.position.set(0, 0, len);
      parent.add(next);
      return next;
    }
    // four separated fingers: index, middle, ring, pinky (thumb side -x)
    var fingerData = [ // x, total length, radius, base z (knuckle arc)
      [-0.135, 0.34, 0.037, 0.115],
      [-0.045, 0.385, 0.039, 0.135],
      [ 0.045, 0.36, 0.037, 0.125],
      [ 0.13,  0.27, 0.032, 0.1]
    ];
    var fingers = [];
    fingerData.forEach(function (fd, i) {
      var base = new THREE.Group(); base.name = 'finger-' + i;
      base.position.set(fd[0], 0.005, fd[3]);
      hand.add(base);
      var L = fd[1], r = fd[2];
      var j1 = phalanx(base, L * 0.42, r, false);
      var j2 = phalanx(j1, L * 0.33, r * 0.9, false);
      phalanx(j2, L * 0.25, r * 0.8, true);
      fingers.push({ base: base, j1: j1, j2: j2, x: fd[0] });
    });
    // thumb: 2 phalanges + metacarpal, opposing, angled across palm front
    var thumbBase = new THREE.Group(); thumbBase.name = 'thumb';
    thumbBase.position.set(-0.16, -0.02, -0.06);
    thumbBase.rotation.y = 0.72; // points forward-left when open
    hand.add(thumbBase);
    var tj1 = phalanx(thumbBase, 0.15, 0.046, false);
    var tj2 = phalanx(tj1, 0.125, 0.041, false);
    phalanx(tj2, 0.1, 0.036, true);
    var thumb = { base: thumbBase, j1: tj1, j2: tj2 };

    hand.userData.fingers = fingers;
    hand.userData.thumb = thumb;
    hand.userData.grip = 0.3;
    hand.userData.poseName = 'idle';
    hand.userData.poseHistory = ['idle'];
    hand.userData.curl = [0.3, 0.3, 0.3, 0.3];
    hand.userData.curlTarget = [0.3, 0.3, 0.3, 0.3];
    hand.userData.thumbCurl = 0.3; hand.userData.thumbTarget = 0.3;
    hand.userData.spread = 0.06; hand.userData.spreadTarget = 0.06;
    hand.userData.setPose = function (poseName, curl, thumbCurl, spread) {
      if (hand.userData.poseName !== poseName) {
        hand.userData.poseName = poseName;
        hand.userData.poseHistory.push(poseName);
        if (hand.userData.poseHistory.length > 60)
          hand.userData.poseHistory.shift();
      }
      for (var i = 0; i < 4; i++)
        hand.userData.curlTarget[i] = clamp(
          (Array.isArray(curl) ? curl[i] : curl) + (i === 3 ? 0.06 : 0), 0, 1);
      hand.userData.thumbTarget = clamp(thumbCurl, 0, 1);
      hand.userData.spreadTarget = spread;
      hand.userData.grip = hand.userData.curlTarget[1];
    };
    hand.userData.setGrip = function (g) {
      hand.userData.setPose(hand.userData.poseName, g,
        0.2 + g * 0.7, hand.userData.spreadTarget);
    };
    hand.userData.updatePose = function (dt, t, phase) {
      var u = hand.userData;
      var k = 1 - Math.exp(-7.5 * dt); // smooth, frame-rate independent
      u.thumbCurl += (u.thumbTarget - u.thumbCurl) * k;
      u.spread += (u.spreadTarget - u.spread) * k;
      fingers.forEach(function (f, i) {
        u.curl[i] += (u.curlTarget[i] - u.curl[i]) * k;
        var c = u.curl[i];
        var micro = Math.sin(t * 1.9 + phase + i * 1.37) * 0.012;
        // joint angles: base curls most, tip follows — natural grip arc.
        // Open (c=0): fingers straight + slightly arched up. Closed
        // (c=1): full wrap, fingertips tucked under, still separated.
        f.base.rotation.x = -0.06 + c * 1.28 + micro;
        f.j1.rotation.x = c * 1.42;
        f.j2.rotation.x = c * 1.05;
        f.base.rotation.y = (i - 1.5) * u.spread +
          Math.sin(t * 1.5 + phase + i) * 0.005;
      });
      var tc = u.thumbCurl;
      thumb.base.rotation.y = 0.72 - tc * 0.95; // swings across fingers
      thumb.base.rotation.x = -0.05 + tc * 0.55;
      thumb.j1.rotation.x = tc * 0.85;
      thumb.j2.rotation.x = tc * 0.7;
      var g = u.curl[1];
      palm.scale.set(0.92 - g * 0.03,
        0.42 + Math.sin(t * 1.6 + phase) * 0.006, 1.18);
    };
    hand.userData.setGrip(0.3);
    hand.userData.wristLocal = new THREE.Vector3(0, 0, -0.38);
    scene.add(hand);
    return hand;
  }
  function makeForearm(name) {
    var g = new THREE.Group(); g.name = name || 'right-forearm'; scene.add(g);
    var arm = mesh(new THREE.CylinderGeometry(0.058, 0.082, 1, 20), sleeveMat, 0, 0, 0, g);
    var cuff = mesh(new THREE.CylinderGeometry(0.078, 0.086, 0.12, 20), cuffMat, 0, 0, 0, g);
    var wrist = mesh(new THREE.SphereGeometry(0.072, 18, 14), skinMatHand, 0, 0, 0, g);
    wrist.scale.set(1.05, 0.92, 0.95);
    return { group: g, arm: arm, cuff: cuff, wrist: wrist };
  }
  var _fd = new THREE.Vector3(), _fq = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
  var RIGHT_ARM_ANCHOR = new THREE.Vector3(2.3, -0.4, 3.6);
  var LEFT_ARM_ANCHOR = new THREE.Vector3(-2.5, -0.5, 3.9);
  function poseForearm(fa, wristPos, anchor) {
    _fd.copy(anchor || RIGHT_ARM_ANCHOR).sub(wristPos);
    var len = _fd.length(); _fd.normalize();
    _fq.setFromUnitVectors(_up, _fd);
    fa.arm.position.copy(wristPos).addScaledVector(_fd, len / 2);
    fa.arm.quaternion.copy(_fq);
    fa.arm.scale.set(1, len, 1);
    fa.cuff.position.copy(wristPos).addScaledVector(_fd, 0.3);
    fa.cuff.quaternion.copy(_fq);
    fa.wrist.position.copy(wristPos).addScaledVector(_fd, -0.02);
  }
  var rightHand = makeGripHand();
  var RIGHT_REST_POS = new THREE.Vector3(1.05, 0.34, 2.02);
  var RIGHT_REST_QUAT = quatFromXZ(new THREE.Vector3(1, 0, 0.3),
                                   new THREE.Vector3(0.1, -0.45, -1)); // fingers fwd-down
  var HAND_OFFSCREEN = new THREE.Vector3(2.1, 0.2, 3.2);
  rightHand.scale.setScalar(1.02);
  rightHand.position.copy(RIGHT_REST_POS);
  rightHand.quaternion.copy(RIGHT_REST_QUAT);
  var rightForearm = makeForearm();
  /* Left bowl hand: same jointed hand, mirrored. Hidden until Sequence C
     (the user removed the idle left hand in Phase 1.1; it now has a job). */
  var leftHand = makeGripHand('left-hand');
  leftHand.scale.set(-1.02, 1.02, 1.02); // mirror
  leftHand.visible = false;
  var leftForearm = makeForearm('left-forearm');
  leftForearm.group.visible = false;
  var HAND_GRAB_QUAT = quatFromXZ(new THREE.Vector3(0.85, 0.35, 0.2),
                                  new THREE.Vector3(-0.45, -0.85, -0.25)); // fingers down over front of piece
  var HAND_FRIDGE_QUAT = quatFromXZ(new THREE.Vector3(0.3, 1, 0.15),
                                    new THREE.Vector3(-1, 0.18, -0.3)); // reach from right, fingers spread across front
  /* Named pose library (curl per finger, thumb, spread). The driver
     in updateGrip() picks/blends these per interaction; grab/carry
     curl is sized by ingredient, knifeGrip tightens through the cut. */
  var HAND_POSES = {
    idle:       { curl: [0.30, 0.30, 0.32, 0.36], thumb: 0.35, spread: 0.05 },
    fridgeReach:{ curl: [0.08, 0.08, 0.10, 0.14], thumb: 0.12, spread: 0.16 },
    grab:       { curl: [0.72, 0.74, 0.74, 0.78], thumb: 0.82, spread: 0.03 },
    carry:      { curl: [0.70, 0.72, 0.72, 0.76], thumb: 0.78, spread: 0.03 },
    knifeGrip:  { curl: [0.78, 0.80, 0.80, 0.84], thumb: 0.82, spread: 0.045 },
    bowlHold:   { curl: [0.55, 0.52, 0.50, 0.55], thumb: 0.62, spread: 0.09 },
    catchReady: { curl: [0.14, 0.14, 0.16, 0.20], thumb: 0.18, spread: 0.17 },
    catch:      { curl: [0.88, 0.90, 0.90, 0.92], thumb: 0.82, spread: 0.03 },
    release:    { curl: [0.06, 0.06, 0.08, 0.12], thumb: 0.10, spread: 0.18 },
    potAdd:     { curl: [0.82, 0.84, 0.84, 0.88], thumb: 0.80, spread: 0.04 }
  };
  var grabCurlByIngredient = {}; // measured grab sizing (test hook)

  /* ================= knife ================= */
  var knife = new THREE.Group(); knife.name = 'knife'; scene.add(knife);
  (function buildKnife() {
    // brushed cool-blue steel: gradient + fine horizontal brushing +
    // a soft diagonal sheen, so the flat reads as polished metal overhead
    var bladeTex = canvasTexture(512, 256, function (g, w, h) {
      var grad = g.createLinearGradient(0, 0, w * 0.25, h);
      grad.addColorStop(0, '#d7dee4'); grad.addColorStop(0.38, '#9fabb6');
      grad.addColorStop(0.62, '#8b98a4'); grad.addColorStop(0.82, '#c3ccd3');
      grad.addColorStop(1, '#98a4ae');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 340; i++) { // brushed grain along blade length
        g.strokeStyle = i % 3 ? 'rgba(255,255,255,.16)' : 'rgba(40,50,60,.22)';
        g.lineWidth = 1;
        var y = Math.random() * h;
        g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (Math.random() - 0.5) * 7); g.stroke();
      }
      var sheen = g.createLinearGradient(0, h, w, 0); // diagonal light band
      sheen.addColorStop(0.32, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,.5)');
      sheen.addColorStop(0.66, 'rgba(255,255,255,0)');
      g.fillStyle = sheen; g.fillRect(0, 0, w, h);
    }, 1, 1);
    bladeTex.wrapS = bladeTex.wrapT = THREE.ClampToEdgeWrapping;
    bladeTex.repeat.set(0.82, 2.1); bladeTex.offset.set(0.94, 0.47);
    var steelMat = new THREE.MeshStandardMaterial({ map: bladeTex,
      color: col(0xe8edf0), roughness: 0.3, metalness: 0.85, envMapIntensity: 1.25 });
    var edgeMat = new THREE.MeshStandardMaterial({ color: col(0xeef4f8),
      roughness: 0.08, metalness: 0.95, emissive: 0x2a3d4a, emissiveIntensity: 0.3, envMapIntensity: 1.5 });
    var darkSteel = new THREE.MeshStandardMaterial({ color: col(0x5d6a75),
      roughness: 0.32, metalness: 0.85 });
    // chef-knife profile: straight spine, curved tip, bellied edge, heel
    var shape = new THREE.Shape();
    shape.moveTo(0.02, 0.13);
    shape.lineTo(-0.62, 0.135);
    shape.quadraticCurveTo(-0.94, 0.13, -1.12, -0.015); // sweeping point
    shape.quadraticCurveTo(-0.9, -0.125, -0.58, -0.185); // curved belly edge
    shape.quadraticCurveTo(-0.28, -0.22, 0.02, -0.19);   // heel
    shape.lineTo(0.02, 0.13);
    var blade = mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.034, bevelEnabled: true,
      bevelThickness: 0.009, bevelSize: 0.007, bevelSegments: 2 }),
      steelMat, 0, 0, -0.017, knife);
    blade.name = 'knife-blade';
    // sharpened bevel: bright polished strip along the cutting edge
    var edgeShape = new THREE.Shape();
    edgeShape.moveTo(0.02, -0.19);
    edgeShape.quadraticCurveTo(-0.28, -0.22, -0.58, -0.185);
    edgeShape.quadraticCurveTo(-0.9, -0.125, -1.12, -0.015);
    edgeShape.quadraticCurveTo(-0.87, -0.07, -0.56, -0.115);
    edgeShape.quadraticCurveTo(-0.26, -0.145, 0.02, -0.12);
    edgeShape.lineTo(0.02, -0.19);
    var edge = mesh(new THREE.ExtrudeGeometry(edgeShape, { depth: 0.05, bevelEnabled: false }),
      edgeMat, 0, 0, -0.025, knife);
    edge.name = 'knife-edge'; edge.castShadow = false;
    // fuller groove + spine highlight define the flat from overhead
    var fullerShape = new THREE.Shape();
    fullerShape.moveTo(-0.06, 0.045);
    fullerShape.quadraticCurveTo(-0.5, 0.06, -0.88, 0.035);
    fullerShape.quadraticCurveTo(-0.5, 0.005, -0.06, -0.005);
    fullerShape.lineTo(-0.06, 0.045);
    var fuller = mesh(new THREE.ExtrudeGeometry(fullerShape, { depth: 0.052, bevelEnabled: false }),
      darkSteel, 0, 0, -0.026, knife);
    fuller.name = 'knife-fuller'; fuller.castShadow = false;
    var shineShape = new THREE.Shape();
    shineShape.moveTo(0.0, 0.128);
    shineShape.lineTo(-0.62, 0.133);
    shineShape.quadraticCurveTo(-0.9, 0.125, -1.05, 0.03);
    shineShape.quadraticCurveTo(-0.86, 0.085, -0.6, 0.095);
    shineShape.lineTo(0.0, 0.09);
    shineShape.lineTo(0.0, 0.128);
    var shine = mesh(new THREE.ExtrudeGeometry(shineShape, { depth: 0.052, bevelEnabled: false }),
      new THREE.MeshStandardMaterial({ color: col(0xffffff), roughness: 0.08, metalness: 0.7,
        transparent: true, opacity: 0.75 }), 0, 0, -0.026, knife);
    shine.name = 'knife-shine'; shine.castShadow = false;
    // etched maker's dots near the heel
    [-0.16, -0.24, -0.32].forEach(function (x) {
      var dot = mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.056, 10), darkSteel, x, 0.075, 0, knife);
      dot.rotation.x = Math.PI / 2; dot.castShadow = false;
    });
    // bolster: tapered steel collar between blade and handle
    var bolster = mesh(new THREE.CylinderGeometry(0.105, 0.12, 0.11, 20),
      new THREE.MeshStandardMaterial({ color: col(0xb9c3cb), roughness: 0.28, metalness: 0.9, envMapIntensity: 1.2 }),
      0.075, -0.03, 0, knife);
    bolster.rotation.z = Math.PI / 2; bolster.scale.set(1, 1, 0.78);
    bolster.name = 'knife-bolster';
    // shaped grip: oval-section handle, finger grooves, rivets, pommel
    var handleMat = new THREE.MeshStandardMaterial({ map: woodTex('#2e1c10', '#170d06', '#4a3220'), roughness: 0.55, metalness: 0.05, normalMap: detailMaps().normal, normalScale: new THREE.Vector2(0.3,0.3) });
    var handle = mesh(new THREE.CylinderGeometry(0.088, 0.1, 0.56, 22), handleMat, 0.4, -0.03, 0, knife);
    handle.rotation.z = Math.PI / 2; handle.scale.set(1, 1, 0.8);
    handle.name = 'knife-handle';
    [0.24, 0.38, 0.52].forEach(function (x) { // grip grooves
      var groove = mesh(new THREE.TorusGeometry(0.093, 0.013, 8, 24),
        mat(0x170d06, 0.6), x, -0.03, 0, knife);
      groove.rotation.y = Math.PI / 2; groove.scale.set(1, 1, 0.8);
      groove.castShadow = false;
    });
    [0.22, 0.4, 0.56].forEach(function (x) { // steel rivets through grip
      var r = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.17, 14),
        new THREE.MeshStandardMaterial({ color: col(0xc9d2d9), roughness: 0.22, metalness: 0.92, envMapIntensity: 1.3 }),
        x, -0.03, 0, knife);
      r.rotation.x = Math.PI / 2; r.castShadow = false; r.name = 'knife-rivet';
    });
    var pommel = mesh(new THREE.SphereGeometry(0.102, 18, 14), mat(0x8b98a4, 0.3, 0.9), 0.69, -0.03, 0, knife);
    pommel.scale.set(0.72, 1, 0.8); pommel.name = 'knife-pommel';
    var hit = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.95, 0.9),
      new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(-0.15, 0, 0); hit.name = 'knife-hit';
    knife.add(hit); knife.userData.hit = hit;
    // pulsing gold ring around the handle while waiting for pickup
    var glow = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 10, 44),
      new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.9 }));
    // ring in the blade plane (local XY, normal +z = world up) around the
    // guard/handle, centred inboard so it is not cropped at the edge
    glow.position.set(0.12, -0.03, 0.06);
    glow.name = 'knife-handle-glow'; glow.visible = false;
    knife.add(glow); knife.userData.glow = glow;
  })();
  knife.scale.setScalar(0.82);
  /* Knife local: origin at guard, blade extends -x (tip at -1.02),
     handle +x, cutting edge toward -y, blade flat normal +z. */
  // Overhead knife: blade flat reads from above, tip up-screen, handle
  // down-right toward the player (reference composition). Right hand only.
  var KNIFE_REST = { pos: new THREE.Vector3(1.02, 0.34, 1.25),
    quat: quatFromXZ(new THREE.Vector3(0.42, 0.02, 0.91), new THREE.Vector3(0, 1, 0)) };
  var KNIFE_SETDOWN = { pos: new THREE.Vector3(1.22, 0.3, 1.98),
    quat: quatFromXZ(new THREE.Vector3(0.5, 0.02, 0.86), new THREE.Vector3(0, 1, 0)) };
  var KNIFE_AIM_QUAT = quatFromXZ(new THREE.Vector3(0.42, 0.18, 0.89),
                                  new THREE.Vector3(0, 1, -0.1));
  // Cut 1 blade runs diagonally: pointed tip up-screen over the top of
  // the potato on the centre cut line, heel/handle to the right, so the
  // profile reads from overhead and nose+mouth stay visible.
  var KNIFE_CHOP1_QUAT = quatFromXZ(new THREE.Vector3(0.52, 0.38, 0.76),
                                    new THREE.Vector3(0.35, 1, -0.2));
  var KNIFE_CHOP2_QUAT = quatFromXZ(new THREE.Vector3(0.85, 0.38, 0.36),
                                    new THREE.Vector3(0.2, 1, -0.15));
  var KNIFE_HOVER = new THREE.Vector3(0.78, 0.95, 0.88);
  var KNIFE_HOVER2 = new THREE.Vector3(0.85, 0.95, 0.80);
  knife.position.copy(KNIFE_REST.pos);
  knife.quaternion.copy(KNIFE_REST.quat);

  /* ===== PHASE 4 REDO: blade-aligned aim =====
     aimOffset is the player-chosen cut-plane offset in WORLD units:
     cut 1 = world X from ingredient centre; cut 2 = world Z from the
     centre plane's board projection. The knife target is placed so
     the visible blade EDGE sits exactly on the guide line, doCut()
     derives the locked plane from the actual blade-edge world
     transform, and the press/sweep keeps the edge locked to that
     plane. Visible range = real range (clamp below). */
  var aimOffset = 0, cutOffsetLocked = 0, cutSliceLocked = 0, lastCutInfo = null;
  var contactFiredAt = -1, splitFiredAt = -1, juiceSpawnNearBlade = 0;
  var EDGE_LOCAL = new THREE.Vector3(-0.45, -0.205, 0); // edge midpoint
  function aimClamp() {
    var d = curDef();
    if (cuts === 0) {
      // plane stays BETWEEN the eyes without slicing an eye white:
      // local limit = eyeX - eye half-width - margin, converted to
      // world by ingredient scale. (Retired +-0.18 world would cut
      // through the eye whites of tomato/onion/pepper/eggplant.)
      var eyeHalf = 0.148 * 0.92 * d.face.eyeScale;
      return Math.max(0.05, (d.face.eyeX - eyeHalf - 0.02) * d.scale);
    }
    // cut 2: local plane offset +-0.10 (between eye bottoms and mouth
    // tops for every ingredient), converted through scale + tilt.
    return 0.10 * Math.abs(Math.sin(BASE_TILT)) * d.scale;
  }
  function aimBaselineZ() { // board Z of the un-aimed horizontal plane
    return POT_CENTER.z + Math.sin(BASE_TILT) * curDef().scale *
      curDef().shape.cutY;
  }
  function aimToSlice(worldOffset) { // world aim -> ingredient-local
    var d = curDef();
    return cuts === 0 ? worldOffset / d.scale
      : -worldOffset / (Math.abs(Math.sin(BASE_TILT)) * d.scale);
  }
  var _edge = new THREE.Vector3();
  function bladeEdgeWorld(out) { // actual cutting-edge midpoint, world
    knife.updateMatrixWorld();
    return knife.localToWorld((out || _edge).copy(EDGE_LOCAL));
  }
  function bladePlaneOffset() { // plane offset implied by visible blade
    var e = bladeEdgeWorld(new THREE.Vector3());
    return cuts === 0 ? e.x - POT_CENTER.x : e.z - aimBaselineZ();
  }
  function planeWorldX() { return POT_CENTER.x + cutOffsetLocked; }
  function planeWorldZ() { return aimBaselineZ() + cutOffsetLocked; }
  var _edgeOff = new THREE.Vector3();
  function positionKnifeTargetForAim() {
    // knife origin placed so the visible EDGE sits on the guide line,
    // in front of (cut 1) / beside (cut 2) the ingredient face
    _edgeOff.copy(EDGE_LOCAL).applyQuaternion(KNIFE_AIM_QUAT)
      .multiplyScalar(knife.scale.x);
    if (cuts === 0) {
      knifeTarget.set(POT_CENTER.x + aimOffset - _edgeOff.x, 0.95,
        POT_CENTER.z + 0.80 - _edgeOff.z);
    } else {
      knifeTarget.set(POT_CENTER.x + 0.55 - _edgeOff.x, 0.95,
        aimBaselineZ() + aimOffset - _edgeOff.z);
    }
  }
  /* Dashed guide line = exact cut line. Built from dash meshes (line
     width is ignored on most phones, retired 1px line was near
     invisible): white dashes with a red underlay, depth-test off so
     it reads over the face, never over HUD (DOM is above canvas). */
  var guideGroup = new THREE.Group(); guideGroup.name = 'cut-guide';
  guideGroup.visible = false; guideGroup.renderOrder = 50; scene.add(guideGroup);
  var guideDashes = [];
  (function buildGuide() {
    var under = new THREE.MeshBasicMaterial({ color: col(0xe63946),
      depthTest: false, transparent: true, opacity: 0.9 });
    var core = new THREE.MeshBasicMaterial({ color: col(0xffffff),
      depthTest: false, transparent: true, opacity: 0.95 });
    for (var i = 0; i < 11; i++) {
      var u = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.012, 0.085), under);
      var c = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.016, 0.085), core);
      u.renderOrder = 50; c.renderOrder = 51;
      u.castShadow = u.receiveShadow = c.castShadow = c.receiveShadow = false;
      guideGroup.add(u); guideGroup.add(c);
      guideDashes.push({ under: u, core: c });
    }
  })();
  function updateGuideLine() {
    var show = state === 'aim';
    guideGroup.visible = show;
    if (!show) return;
    var y = curDef().restY + (cuts === 0 ? 0.42 : 0.04);
    guideDashes.forEach(function (d, i) {
      var t = -0.62 + i * 0.124; // along the cut line
      if (cuts === 0) {
        d.under.position.set(POT_CENTER.x + aimOffset, y, POT_CENTER.z + 0.18 + t);
        d.core.position.copy(d.under.position);
        d.under.rotation.y = d.core.rotation.y = 0;
      } else {
        d.under.position.set(POT_CENTER.x + t * 1.25, y, aimBaselineZ() + aimOffset);
        d.core.position.copy(d.under.position);
        d.under.rotation.y = d.core.rotation.y = Math.PI / 2;
      }
    });
  }

  /* ================= particles (all pooled) ================= */
  var _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
  /* PHASE 5 JUICE: pooled, quality-scaled, event-accounted. Counts are
     scaled by the live quality tier (Low still clearly visible). */
  var juiceEvents = { contact:0, separation:0, resting:0, escape:0,
    trail:0, pickup:0, carried:0, bowl:0, cooking:0, foam:0 };
  var juiceByColor = {}, juiceMaxOpacity = 0;
  function juiceQuality() {
    var tier = window.CVK_POST && window.CVK_POST.qualityInfo
      ? window.CVK_POST.qualityInfo().tier : 'medium';
    return tier === 'high' ? 1 : tier === 'low' ? 0.45 : 0.75;
  }
  function qCount(n, min) { return Math.max(min == null ? 1 : min, Math.round(n * juiceQuality())); }
  function noteJuice(event, colorHex, count) {
    if (event && juiceEvents[event] != null) juiceEvents[event] += count;
    var key = '#' + (colorHex || 0).toString(16).padStart(6, '0');
    juiceByColor[key] = (juiceByColor[key] || 0) + count;
  }
  function juiceOpacityFor(colorHex) {
    return colorHex === INGREDIENTS.onion.juice || colorHex === INGREDIENTS.onion.trail
      ? 0.55 : 0.94; // onion translucent white, others rich + opaque
  }
  // tears
  var tearGeo = new THREE.SphereGeometry(0.052, 12, 10);
  var tearMat = new THREE.MeshStandardMaterial({ color: col(0x35b6ff), roughness: 0.05,
    transparent: true, opacity: 0.95, emissive: 0x1a6ab0, emissiveIntensity: 0.45 });
  /* Tear lifecycle (Phase 2): form at the eye (grow, attached) -> roll
     down the cheek -> detach + fall with gravity -> splash into tiny
     droplets on the board/shelf -> leave a fading wet spot. Pooled. */
  var tears = [], tearsSpawned = 0;
  var tearsFormed = 0, tearsRolled = 0, tearsFell = 0, tearSplashes = 0,
      wetSpotsSpawned = 0;
  for (var ti = 0; ti < 150; ti++) {
    var tm = new THREE.Mesh(tearGeo, tearMat);
    tm.visible = false; tm.castShadow = false; scene.add(tm);
    tears.push({ mesh: tm, active: false, vx: 0, vy: 0, vz: 0, splash: 0,
      size: 1, floorY: BOARD_TOP + 0.03, phase: 'fall', phaseT: 0,
      eye: null, side: 1 });
  }
  function spawnTear(x, y, z, vx, vy, vz, size, floorY, eye) {
    for (var i = 0; i < tears.length; i++) {
      var t = tears[i];
      if (t.active) continue;
      t.active = true; t.splash = 0; t.size = size || 1;
      t.floorY = floorY == null ? BOARD_TOP + 0.03 : floorY;
      t.mesh.visible = true;
      t.mesh.position.set(x, y, z);
      t.vx = vx; t.vy = vy; t.vz = vz;
      t.eye = eye || null;
      t.side = eye ? eye.side : (vx < 0 ? -1 : 1);
      // tears born at an eye FORM first (grow on the eye), then roll
      t.phase = eye ? 'form' : 'roll';
      t.phaseT = 0;
      t.formDur = 0.16 + Math.random() * 0.2;
      t.rollDur = 0.34 + Math.random() * 0.3;
      if (eye) tearsFormed++;
      t.mesh.scale.setScalar(0.15);
      tearsSpawned++;
      return;
    }
  }
  function burstTearsFromEyes(pieces, count, power) {
    count = qCount(count, 1); // v4.2.2 fewer tear meshes on Low (draw calls)
    pieces.forEach(function (piece) {
      piece.eyes.forEach(function (e) {
        e.group.getWorldPosition(_v);
        for (var i = 0; i < count; i++) {
          spawnTear(_v.x + e.side * 0.1, _v.y - 0.13, _v.z + 0.07,
            e.side * (0.28 + Math.random() * 0.4) * power,
            (-0.25 + Math.random() * 0.35) * power, // stream DOWN the cheek
            0.16 + Math.random() * 0.24,
            0.62 + Math.random() * 0.42,
            (typeof sceneMode !== 'undefined' && sceneMode === 'fridge') ? 1.27 : null,
            e);
        }
      });
    });
  }
  function updateTears(dt) {
    for (var i = 0; i < tears.length; i++) {
      var t = tears[i];
      if (!t.active) continue;
      if (t.phase === 'splash') {
        t.splash -= dt;
        var s = t.size * (1.7 - t.splash * 2.4);
        t.mesh.scale.set(s, t.size * 0.2, s);
        if (t.splash <= 0) { t.active = false; t.mesh.visible = false; }
        continue;
      }
      if (t.phase === 'form') { // growing on the eye, attached to it
        t.phaseT += dt;
        if (t.eye) {
          t.eye.group.getWorldPosition(_v);
          t.mesh.position.set(_v.x + t.side * 0.1, _v.y - 0.13, _v.z + 0.08);
        }
        var fs = t.size * clamp(t.phaseT / t.formDur, 0.15, 1);
        t.mesh.scale.set(fs, fs * 1.25, fs);
        if (t.phaseT >= t.formDur) { t.phase = 'roll'; t.phaseT = 0; tearsRolled++; }
        continue;
      }
      if (t.phase === 'roll') { // rolling down the cheek path
        t.phaseT += dt;
        var rk = clamp(t.phaseT / t.rollDur, 0, 1);
        t.mesh.position.x += (t.side * 0.34 * (1 - rk * 0.5)) * dt;
        t.mesh.position.y -= (0.55 + rk * 0.75) * dt;
        t.mesh.position.z += 0.22 * dt;
        var rs = t.size * (1 + rk * 0.18);
        t.mesh.scale.set(rs * 0.9, rs * (1.3 + rk * 0.5), rs * 0.9);
        if (rk >= 1 || t.mesh.position.y <= t.floorY + 0.05) {
          t.phase = 'fall'; tearsFell++;
          t.vx = t.side * (0.1 + Math.random() * 0.18);
          t.vy = -0.55; t.vz = 0.14 + Math.random() * 0.12;
        }
        continue;
      }
      // fall: gravity takes it to the board/shelf/water
      t.vy -= 5.6 * dt;
      t.mesh.position.x += t.vx * dt;
      t.mesh.position.y += t.vy * dt;
      t.mesh.position.z += t.vz * dt;
      var stretch = clamp(1.3 + Math.abs(t.vy) * 0.32, 1.3, 2.0);
      t.mesh.scale.set(t.size * 0.9, t.size * stretch, t.size * 0.9);
      if (t.mesh.position.y <= t.floorY && t.vy < 0) {
        t.mesh.position.y = t.floorY;
        t.phase = 'splash'; t.splash = 0.34;
        tearSplashes++;
        // tiny splash droplets + a fading wet spot where it landed
        for (var k = 0; k < 3; k++)
          spawnDrop(t.mesh.position.x, t.floorY + 0.03, t.mesh.position.z,
            (Math.random() - 0.5) * 0.85, 0.5 + Math.random() * 0.6,
            (Math.random() - 0.5) * 0.85, 0.1 + Math.random() * 0.09,
            0x7ec8ff, false, t.floorY);
        if (spawnPuddle(t.mesh.position.x, t.mesh.position.z, 0x9fd8f2,
            { y: t.floorY + 0.004, max: 0.17, life: 5, opacity: 0.18, exact: true }))
          wetSpotsSpawned++;
        if (Math.random() < 0.14) CVKAudio.plip();
      }
    }
  }
  /* Juice + splash droplets: one pool, per-particle colour. Juice spawns
     exactly along the cut line; some land as puddles on the board. */
  var drops = [], juiceSpawned = 0;
  var dropGeo = new THREE.SphereGeometry(0.04, 10, 8);
  for (var di = 0; di < 360; di++) {
    var dm = new THREE.Mesh(dropGeo, new THREE.MeshStandardMaterial({
      color: col(0xf2c94c), roughness: 0.1, transparent: true, opacity: 0.95,
      emissive: 0x5a2a1a, emissiveIntensity: 0.25 }));
    dm.visible = false; dm.castShadow = false; scene.add(dm);
    drops.push({ mesh: dm, active: false, vx: 0, vy: 0, vz: 0, size: 1,
                 puddle: 0, floorY: BOARD_TOP + 0.02, isJuice: false, event: null });
  }
  function spawnDrop(x, y, z, vx, vy, vz, size, colorHex, isJuice, floorY, event) {
    for (var i = 0; i < drops.length; i++) {
      var d = drops[i];
      if (d.active) continue;
      d.active = true; d.puddle = 0; d.size = size; d.isJuice = !!isJuice; d.event = event || null;
      d.colorHex = colorHex;
      d.floorY = floorY == null ? BOARD_TOP + 0.02 : floorY;
      d.mesh.material.color.copy(col(colorHex));
      d.mesh.material.emissive.copy(col(colorHex));
      d.mesh.material.emissiveIntensity = isJuice ? 0.38 : 0.25;
      d.mesh.material.opacity = isJuice ? juiceOpacityFor(colorHex) : 0.92;
      if (isJuice) juiceMaxOpacity = Math.max(juiceMaxOpacity, d.mesh.material.opacity);
      d.mesh.visible = true;
      d.mesh.position.set(x, y, z);
      d.vx = vx; d.vy = vy; d.vz = vz;
      d.mesh.scale.set(size, size * 1.3, size);
      if (isJuice) { juiceSpawned++; noteJuice(event, colorHex, 1); }
      return;
    }
  }
  function spawnJuiceAt(x, y, z, count, power, colorHex, event) {
    var n = qCount(count), cHex = colorHex || CUR.juice;
    for (var i = 0; i < n; i++) {
      spawnDrop(x + (Math.random() - 0.5) * 0.1, y + (Math.random() - 0.5) * 0.06,
        z + (Math.random() - 0.5) * 0.1,
        (Math.random() - 0.5) * 1.15 * power,
        (0.35 + Math.random() * 0.85) * power,
        (Math.random() - 0.5) * 0.95 * power,
        0.55 + Math.random() * 0.65, cHex, true, null, event || 'contact');
    }
    return n;
  }
  /* One visible drip from a piece (resting ooze / pickup / carried). */
  function spawnJuiceDrip(piece, event) {
    var c = pieceVisualCenter(piece);
    spawnDrop(c.x + (Math.random() - 0.5) * 0.22, c.y - 0.05,
      c.z + 0.12 + (Math.random() - 0.5) * 0.15,
      (Math.random() - 0.5) * 0.08, -0.12, (Math.random() - 0.5) * 0.08,
      0.6 + Math.random() * 0.45, piece.def.juice, true,
      sceneMode === 'cook' ? 0.12 : BOARD_TOP + 0.02, event);
    piece.juiceState.wetness = Math.min(1, piece.juiceState.wetness + 0.05);
  }
  function spawnJuiceBurst(pos, def, count, power, event, floorY) {
    var n = qCount(count);
    for (var i = 0; i < n; i++)
      spawnDrop(pos.x + (Math.random() - 0.5) * 0.16, pos.y + 0.06,
        pos.z + (Math.random() - 0.5) * 0.16,
        (Math.random() - 0.5) * 1.0 * power, (0.7 + Math.random() * 0.9) * power,
        (Math.random() - 0.5) * 1.0 * power, 0.5 + Math.random() * 0.6,
        def.juice, true, floorY == null ? BOARD_TOP + 0.02 : floorY, event);
    return n;
  }
  /* Juice/wet puddles (Phase 2 accumulation): droplets landing near an
     existing puddle of the same colour MERGE into it (it grows, capped);
     otherwise a new decal disc starts. Puddles fade slowly at end of
     life. Colour is a parameter: ingredient-coloured juice,
     Sequence C trails light golden, tear wet spots pale blue. */
  var puddles = [], puddleTimer = 0;
  var puddlesSpawned = 0, puddleMerges = 0, puddleGrowthTotal = 0;
  for (var pi2 = 0; pi2 < 56; pi2++) {
    var pm = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20),
      new THREE.MeshStandardMaterial({ color: col(0x9a5638), roughness: 0.08,
        transparent: true, opacity: 0, emissive: 0x3a1c10, emissiveIntensity: 0.06 }));
    pm.rotation.x = -Math.PI / 2; pm.visible = false; pm.receiveShadow = true; scene.add(pm);
    puddles.push({ mesh: pm, active: false, grow: 0, max: 1, life: 0,
      opacity: 0.55, colorHex: 0, bornSeq: null, elong: 1.35 });
  }
  function spawnPuddle(x, z, colorHex, opts) {
    if (typeof sceneMode !== 'undefined' && sceneMode === 'cook') return false;
    opts = opts || {};
    var cHex = colorHex || ING.juice;
    var px = opts.exact ? x : x + (Math.random() - 0.5) * 0.35;
    var pz = opts.exact ? z : z + (Math.random() - 0.5) * 0.35;
    var py = opts.y == null ? BOARD_TOP + 0.014 : opts.y;
    // merge into a nearby same-colour puddle: it grows (accumulation)
    for (var j = 0; j < puddles.length; j++) {
      var q = puddles[j];
      if (!q.active || q.colorHex !== cHex) continue;
      if (Math.abs(q.mesh.position.y - py) > 0.05) continue;
      var dx = q.mesh.position.x - px, dz = q.mesh.position.z - pz;
      if (dx * dx + dz * dz < 0.09) { // within 0.3
        q.max = Math.min(1.45, q.max + (opts.growBy || 0.16));
        puddleGrowthTotal += (opts.growBy || 0.09);
        q.life = Math.max(q.life, opts.life || 14);
        puddleMerges++;
        return true;
      }
    }
    for (var i = 0; i < puddles.length; i++) {
      var pd = puddles[i]; if (pd.active) continue;
      pd.active = true; pd.grow = 0.05;
      pd.max = opts.max || (0.55 + Math.random() * 0.5);
      pd.life = opts.life || 16;
      pd.opacity = opts.opacity == null ? juiceOpacityFor(cHex) * 0.62 : opts.opacity;
      pd.elong = opts.elong || 1.35;
      pd.bornSeq = (typeof sequenceId !== 'undefined') ? sequenceId : null;
      pd.colorHex = cHex;
      pd.mesh.material.color.copy(col(cHex));
      if (cHex !== 0x9fd8f2) pd.mesh.material.color.multiplyScalar(0.62);
      pd.mesh.material.emissive.copy(col(cHex === 0x9fd8f2 ? 0x1a4a6a : cHex));
      pd.mesh.material.emissiveIntensity = cHex === 0x9fd8f2 ? 0.06 : 0.12;
      pd.mesh.rotation.z = opts.rot || 0;
      juiceMaxOpacity = Math.max(juiceMaxOpacity, pd.opacity);
      pd.mesh.visible = true;
      pd.mesh.position.set(px, py, pz);
      pd.mesh.scale.setScalar(0.06);
      puddlesSpawned++; puddleGrowthTotal += pd.max;
      return true;
    }
    return false;
  }
  function puddleArea() {
    var a = 0;
    puddles.forEach(function (pd) {
      if (pd.active) a += Math.PI * (pd.grow * (pd.elong || 1.35) * 0.16) * (pd.grow * 0.16);
    });
    return a;
  }
  function updatePuddles(dt) {
    puddles.forEach(function (pd) {
      if (!pd.active) return;
      pd.grow = Math.min(pd.max, pd.grow + dt * 0.5);
      // juice puddles PERSIST B -> C -> D stains until level reset
      // (pool cap + merging bound the count); tear wet spots fade.
      if (pd.colorHex === 0x9fd8f2) pd.life -= dt;
      pd.mesh.scale.set(pd.grow * (pd.elong || 1.35), pd.grow, 1);
      var fade = clamp(pd.life / 2.5, 0, 1); // slow fade at end of life
      pd.mesh.material.opacity = Math.min(pd.opacity, pd.grow * 1.2) * fade;
      if (pd.life <= 0) { pd.active = false; pd.mesh.visible = false; }
    });
  }
  // splash rings on the water
  var rings = [];
  for (var ri = 0; ri < 14; ri++) {
    var rm = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.022, 8, 36),
      new THREE.MeshBasicMaterial({ color: col(0xffffff), transparent: true, opacity: 0 }));
    rm.rotation.x = Math.PI / 2; rm.visible = false; scene.add(rm);
    rings.push({ mesh: rm, active: false, t: 0 });
  }
  function spawnRing(x, z, big) {
    for (var i = 0; i < rings.length; i++) {
      var r = rings[i]; if (r.active) continue;
      r.active = true; r.t = 0; r.big = big ? 2.4 : 1.5;
      r.mesh.visible = true;
      r.mesh.position.set(x, ((typeof cook !== 'undefined' && cook) ? cookSurfaceY() : WATER_Y) + 0.03, z);
      r.mesh.scale.setScalar(0.35);
      return;
    }
  }
  function updateRings(dt) {
    rings.forEach(function (r) {
      if (!r.active) return;
      r.t += dt * 1.5;
      if (r.t >= 1) { r.active = false; r.mesh.visible = false; return; }
      r.mesh.scale.setScalar(0.35 + r.t * r.big);
      r.mesh.material.opacity = 0.85 * (1 - r.t);
    });
  }
  /* Cooking juice foam: pooled coloured discs drifting on the water. */
  var juiceFoam = [], foamTimer = 0;
  for (var fi = 0; fi < 40; fi++) {
    var fm = new THREE.Mesh(new THREE.CircleGeometry(0.11, 18),
      new THREE.MeshStandardMaterial({ color: col(0xffffff), roughness: 0.25,
        transparent: true, opacity: 0, emissive: 0xffffff, emissiveIntensity: 0.18,
        depthWrite: false }));
    fm.rotation.x = -Math.PI / 2; fm.visible = false; fm.renderOrder = 3;
    scene.add(fm);
    juiceFoam.push({ mesh: fm, active: false, life: 0, maxLife: 1, vx: 0, vz: 0, size: 1 });
  }
  function spawnJuiceFoam(x, z, colorHex, count) {
    var n = qCount(count || 3);
    for (var i = 0; i < n; i++) {
      for (var j = 0; j < juiceFoam.length; j++) {
        var f = juiceFoam[j]; if (f.active) continue;
        f.active = true; f.life = 0; f.maxLife = 1.6 + Math.random() * 1.6;
        f.size = 0.7 + Math.random() * 1.15;
        f.vx = (Math.random() - 0.5) * 0.12; f.vz = (Math.random() - 0.5) * 0.12;
        f.mesh.visible = true;
        f.mesh.position.set(x + (Math.random() - 0.5) * 0.5, ((typeof cook !== 'undefined' && cook) ? cookSurfaceY() : WATER_Y) + 0.045,
          z + (Math.random() - 0.5) * 0.5);
        f.mesh.material.color.copy(col(colorHex));
        f.mesh.material.emissive.copy(col(colorHex));
        f.mesh.scale.setScalar(0.2);
        noteJuice('foam', colorHex, 1);
        break;
      }
    }
  }
  function updateJuiceFoam(dt) {
    juiceFoam.forEach(function (f) {
      if (!f.active) return;
      f.life += dt;
      var t = f.life / f.maxLife;
      if (t >= 1) { f.active = false; f.mesh.visible = false; return; }
      f.mesh.position.x += f.vx * dt; f.mesh.position.z += f.vz * dt;
      var sc = f.size * clamp(t * 3, 0.2, 1);
      f.mesh.scale.set(sc * 1.3, sc, 1);
      f.mesh.material.opacity = 0.62 * Math.sin(Math.min(1, t * 1.15) * Math.PI);
    });
  }
  function spawnSplash(x, y, z, count) {
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2, r = 0.12 + Math.random() * 0.33;
      spawnDrop(x, y, z, Math.cos(a) * r * 1.5, 1.15 + Math.random() * 1.1, Math.sin(a) * r * 1.5,
        0.36 + Math.random() * 0.5, waterTint > 0.4 ? 0xd9a37e : 0x9fdcf5, false, WATER_Y + 0.02);
    }
  }
  function updateDrops(dt) {
    for (var i = 0; i < drops.length; i++) {
      var d = drops[i];
      if (!d.active) continue;
      if (d.puddle > 0) {
        d.puddle -= dt;
        var grow = clamp(1 - d.puddle / 5, 0, 1);
        d.mesh.scale.set(d.size * (1.05 + grow * 0.55), d.size * 0.16, d.size * (1.05 + grow * 0.55));
        d.mesh.material.opacity = 0.68 * clamp(d.puddle / 1.6, 0, 1);
        if (d.puddle <= 0) { d.active = false; d.mesh.visible = false; }
        continue;
      }
      d.vy -= 8.5 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.mesh.scale.set(d.size, d.size * clamp(1.2 + Math.abs(d.vy) * 0.25, 1.2, 1.9), d.size);
      if (d.mesh.position.y <= d.floorY && d.vy < 0) {
        d.mesh.position.y = d.floorY;
        if (d.isJuice && Math.random() < 0.88) {
          // landed juice ACCUMULATES: grows/merges a board puddle of the
          // same colour (ingredient-coloured juice + trails)
          spawnPuddle(d.mesh.position.x, d.mesh.position.z,
            d.colorHex || ING.juice,
            { y: d.floorY + 0.006, max: 0.62, life: 20, exact: true, growBy: 0.11 });
          d.active = false; d.mesh.visible = false;
        } else { d.active = false; d.mesh.visible = false; }
      }
    }
  }
  // boiling bubbles (pooled)
  var bubbles = [], bubbleTimer = 0;
  var bubbleGeo = new THREE.SphereGeometry(0.07, 12, 10);
  var bubbleMat = new THREE.MeshStandardMaterial({ color: col(0xeaf9ff), roughness: 0.05,
    transparent: true, opacity: 0.5, emissive: 0x3a8ab0, emissiveIntensity: 0.5 });
  for (var bi = 0; bi < 120; bi++) {
    var bm = new THREE.Mesh(bubbleGeo, bubbleMat);
    bm.visible = false; bm.castShadow = false; scene.add(bm);
    bubbles.push({ mesh: bm, active: false, vy: 0, size: 1, wob: 0 });
  }
  function spawnBubble(big) {
    for (var i = 0; i < bubbles.length; i++) {
      var b = bubbles[i];
      if (b.active) continue;
      var a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 1.08;
      var bx = POT_POS.x + Math.cos(a) * r, bz = POT_POS.z + Math.sin(a) * r;
      if (pieces.length === 4 && Math.random() < 0.65) { // cluster round pieces
        var pc = pieces[Math.floor(Math.random() * 4)].group.position;
        if (pc.y > WATER_Y - 0.3) {
          bx = pc.x + pc.x * 0.55 + (Math.random() - 0.5) * 0.85;
          bz = pc.z + (Math.random() - 0.5) * 0.8;
          var rr = Math.hypot(bx - POT_POS.x, bz - POT_POS.z);
          if (rr > 1.12) { bx = POT_POS.x + (bx - POT_POS.x) / rr * 1.12;
                           bz = POT_POS.z + (bz - POT_POS.z) / rr * 1.12; }
        }
      }
      b.active = true;
      b.size = (big ? 0.62 : 0.42) + Math.random() * 0.36;
      b.vy = 0.24 + Math.random() * 0.3;
      b.wob = Math.random() * 9;
      b.mesh.visible = true;
      b.mesh.position.set(bx, ((typeof cook !== 'undefined' && cook) ? cookSurfaceY() : WATER_Y) - 0.04 + Math.random() * 0.05, bz);
      b.mesh.scale.setScalar(b.size * 0.4);
      return;
    }
  }
  function updateBubbles(dt, boiling) {
    if (boiling > 0) {
      bubbleTimer -= dt * boiling;
      while (bubbleTimer <= 0) { bubbleTimer += 0.011; spawnBubble(Math.random()<0.3); }
    }
    for (var i = 0; i < bubbles.length; i++) {
      var b = bubbles[i];
      if (!b.active) continue;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.x += Math.sin(elapsed * 9 + b.wob) * 0.12 * dt;
      var grow = clamp(1 - (((typeof cook !== 'undefined' && cook) ? cookSurfaceY() : WATER_Y) - b.mesh.position.y) / 0.3, 0.35, 1.15);
      b.mesh.scale.setScalar(b.size * grow);
      if (b.mesh.position.y >= ((typeof cook !== 'undefined' && cook) ? cookSurfaceY() : WATER_Y) + 0.08) {
        b.active = false; b.mesh.visible = false;
        if (Math.random() < 0.1) CVKAudio.bubblePop();
      }
    }
  }
  // steam sprites (pooled)
  var steamTex = canvasTexture(128, 128, function (g) {
    // stacked soft puffs = a wisp with blue-grey shading so it reads
    // against the pale water in a still frame
    [[64,88,46],[52,62,38],[74,44,32],[62,24,24]].forEach(function(b){
      var grad = g.createRadialGradient(b[0], b[1], 2, b[0], b[1], b[2]);
      grad.addColorStop(0, 'rgba(255,255,255,.95)');
      grad.addColorStop(0.55, 'rgba(222,238,250,.55)');
      grad.addColorStop(0.85, 'rgba(180,205,228,.22)');
      grad.addColorStop(1, 'rgba(180,205,228,0)');
      g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    });
  }, 1, 1);
  var steam = [], steamTimer = 0;
  for (var si = 0; si < 54; si++) {
    var sm = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true,
      opacity: 0, depthWrite: false, color: col(0xf4faff) }));
    sm.renderOrder = 5;
    sm.visible = false; scene.add(sm);
    steam.push({ mesh: sm, active: false, life: 0, maxLife: 1, vx: 0, vy: 0 });
  }
  function spawnSteamAt(x, y, z, power) {
    for (var i = 0; i < steam.length; i++) {
      var s = steam[i];
      if (s.active) continue;
      s.active = true; s.life = 0; s.maxLife = 1.9 + Math.random() * 1.1;
      s.vx = (Math.random() - 0.5) * 0.1 * (power || 1);
      s.vy = (0.42 + Math.random() * 0.26) * (power || 1);
      s.mesh.visible = true;
      s.mesh.position.set(x, y, z);
      s.mesh.scale.set(0.5, 0.72, 1);
      return;
    }
  }
  function spawnSteam() {
    var sa = Math.random() * Math.PI * 2, sr = Math.sqrt(Math.random()) * 0.85;
    var sy = (typeof cook !== 'undefined' && cook) ? cookSurfaceY() : WATER_Y;
    spawnSteamAt(POT_POS.x + Math.cos(sa) * sr, sy + 0.16,
      POT_POS.z + Math.sin(sa) * sr, 1);
  }
  function updateSteam(dt, boiling) {
    if (boiling > 0) {
      steamTimer -= dt * boiling;
      while (steamTimer <= 0) { steamTimer += 0.17; spawnSteam(); }
    }
    for (var i = 0; i < steam.length; i++) {
      var s = steam[i];
      if (!s.active) continue;
      s.life += dt;
      var t = s.life / s.maxLife;
      if (t >= 1) { s.active = false; s.mesh.visible = false; continue; }
      s.mesh.position.x += (s.vx + Math.sin(elapsed * 2.4 + i) * 0.08) * dt;
      s.mesh.position.y += s.vy * dt;
      var ss = 0.32 + t * 0.42;
      s.mesh.scale.set(ss, ss * 1.45, 1); // tall wisp, not a round blob
      s.mesh.material.opacity = 0.17 * Math.sin(Math.min(1, t * 1.12) * Math.PI);
    }
  }
  // celebration confetti
  var confetti = [];
  var confettiCols = [0x9a7434, 0xd8ab5e, 0x6b7d6b, 0x4a6b72, 0x8a4a42, 0x5a4a72];
  for (var ci = 0; ci < 90; ci++) {
    var cm = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.14),
      new THREE.MeshBasicMaterial({ color: col(confettiCols[ci % confettiCols.length]), side: THREE.DoubleSide }));
    cm.visible = false; scene.add(cm);
    confetti.push({ mesh: cm, active: false, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, life: 0 });
  }
  function burstConfetti() {
    confetti.forEach(function (c) {
      c.active = true; c.life = 2.6 + Math.random();
      c.mesh.visible = true;
      c.mesh.position.set(POT_POS.x + (Math.random() - 0.5) * 2.2, 1.7 + Math.random() * 0.5, POT_POS.z + (Math.random()-0.5)*1.6);
      c.vx = (Math.random() - 0.5) * 1.6; c.vy = 1.2 + Math.random() * 1.4; c.vz = (Math.random() - 0.5) * 0.8;
      c.rx = (Math.random() - 0.5) * 9; c.rz = (Math.random() - 0.5) * 9;
    });
  }
  function updateConfetti(dt) {
    confetti.forEach(function (c) {
      if (!c.active) return;
      c.life -= dt;
      if (c.life <= 0) { c.active = false; c.mesh.visible = false; return; }
      c.vy -= 2.6 * dt; c.vx *= (1 - 0.7 * dt);
      c.mesh.position.x += (c.vx + Math.sin(c.life * 7) * 0.25) * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.x += c.rx * dt; c.mesh.rotation.z += c.rz * dt;
      if (c.mesh.position.y < WATER_Y + 0.05) { c.mesh.position.y = WATER_Y + 0.05; c.vy = 0; }
    });
  }

  /* ================= collection bowl (same bowl A -> C -> D) ================= */
  function makeBowl(radius, name) {
    var bowl = new THREE.Group(); bowl.name = name || 'collection-bowl';
    var mats = [];
    function bm(color, rough, opacity) {
      var m = new THREE.MeshStandardMaterial({ color: col(color), roughness: rough,
        transparent: opacity != null, opacity: opacity == null ? 1 : opacity,
        side: THREE.DoubleSide });
      mats.push({ m: m, base: m.opacity });
      return m;
    }
    var bowlTex = canvasTexture(512, 256, function(g, w, h){
      g.fillStyle = '#232a31'; g.fillRect(0,0,w,h);
      g.fillStyle = '#171d24'; g.fillRect(0,h*0.55,w,h*0.45);
      for (var i=0;i<16;i++){ var x=i/16*w;
        g.fillStyle = i%2 ? '#8a6a34' : '#4a5560';
        g.beginPath(); g.arc(x+16, h*0.3, 11, 0, 7); g.fill();
        g.fillStyle = '#b08a4a'; g.beginPath(); g.arc(x+16, h*0.3, 5, 0, 7); g.fill();
        g.strokeStyle = 'rgba(255,243,214,.8)'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(x, h*0.52); g.lineTo(x+16, h*0.62); g.lineTo(x+32, h*0.52); g.stroke();
      }
    }, 1, 1);
    var bodyMat = physMat({ map: bowlTex, roughness: 0.28,
      clearcoat: 0.7, clearcoatRoughness: 0.25, side: THREE.DoubleSide, envMapIntensity: 0.9 });
    mats.push({ m: bodyMat, base: 1 });
    var body = mesh(new THREE.SphereGeometry(radius, 36, 20, 0, Math.PI * 2,
      Math.PI / 2, Math.PI / 2), bodyMat, 0, 0, 0, bowl);
    body.scale.set(1, 0.86, 1); body.name = 'bowl-body';
    var inner = mesh(new THREE.CircleGeometry(radius * 0.93, 30),
      bm(0x39434e, 0.15, 0.6), 0, -radius * 0.24, 0, bowl); // tear-sheen inside
    inner.rotation.x = -Math.PI / 2; inner.castShadow = false; inner.name = 'bowl-inner';
    var rim = mesh(new THREE.TorusGeometry(radius, radius * 0.07, 12, 40),
      bm(0x8a6a34, 0.36, 0.8), 0, 0, 0, bowl);
    rim.rotation.x = Math.PI / 2; rim.name = 'bowl-rim';
    var stripe = mesh(new THREE.TorusGeometry(radius * 0.93, radius * 0.045, 10, 40),
      bm(0x8a6a34, 0.38, 0.8), 0, -radius * 0.34, 0, bowl);
    stripe.rotation.x = Math.PI / 2; stripe.castShadow = false;
    var dots = 8;
    for (var i = 0; i < dots; i++) { // painted dots round the bowl
      var a = i / dots * Math.PI * 2;
      var d = mesh(new THREE.SphereGeometry(radius * 0.055, 10, 8),
        bm(0xb08a4a, 0.4, 0.7), Math.cos(a) * radius * 0.97, -radius * 0.18,
        Math.sin(a) * radius * 0.97, bowl);
      d.castShadow = false;
    }
    mesh(new THREE.CylinderGeometry(radius * 0.36, radius * 0.42, radius * 0.1, 24),
      bm(0x14181e, 0.45, 0.3), 0, -radius * 0.86, 0, bowl);
    bowl.userData.mats = mats;
    bowl.setOpacity = bowl.userData.setOpacity = function (o) {
      mats.forEach(function (t) { t.m.transparent = true; t.m.opacity = t.base * o; });
      bowl.visible = o > 0.02;
    };
    return bowl;
  }
  var BOWL_C_POS = new THREE.Vector3(-0.52, 0.7, 1.5);   // held, Sequence C
  var fridgeBowl = makeBowl(0.62, 'fridge-bowl');
  fridgeBowl.position.set(0.7, -0.08, 1.48); fridgeBowl.visible = false; // hidden behind level select
  fridgeGroup.add(fridgeBowl);
  var collectBowl = makeBowl(0.58, 'collect-bowl');
  collectBowl.position.copy(BOWL_C_POS); collectBowl.visible = false; scene.add(collectBowl);
  var cutBowl = makeBowl(0.58, 'cut-bowl');
  var waitTray = new THREE.Group();
  (function(){ var base = mesh(new THREE.CylinderGeometry(0.85,0.7,0.1,28), mat(0x232a31,0.38,0.3), 0,0,0, waitTray);
    base.scale.z = 0.72; var rim = mesh(new THREE.TorusGeometry(0.85,0.045,10,36), mat(0x8a6a34,0.4,0.7), 0,0.05,0, waitTray);
    rim.rotation.x = Math.PI/2; rim.scale.y = 0.72;
    waitTray.position.set(-0.55, 0.42, -0.88); waitTray.scale.set(0.92, 1, 0.72); waitTray.visible = false; })();
  cutBowl.position.set(-0.82, 0.54, 1.74); cutBowl.visible = false; scene.add(cutBowl); scene.add(waitTray);
  var cookBowl = makeBowl(0.98, 'cook-bowl');
  cookBowl.position.set(0, 0.54, 2.04); cookGroup.add(cookBowl);
  var cookBowlOpacity = 1;

  /* ================= Sequence A: fridge scene (original art) =================
     Composition inspired by the user's reference (wire shelves, warm
     interior light, collection bowl, checklist) — all geometry original.
     Only the required potato character lives here; jars/carton/bottle are
     decorative non-character shapes. */
  var FRIDGE_X = 0.28;
  var FRIDGE_POTATO = new THREE.Vector3(FRIDGE_X, 1.7, -0.02); // on middle shelf
  var fridgeDoor = null, fridgeLight = null, fridgeLampMat = null,
      fridgeBackMat = null, fridgeHit = null, doorHit = null, fridgeHandleGlow = null;
  var fridgeDecor = null, fridgeDoorDecor = null, fridgeShelfDecor = null; // v4.2.2 hidden on Low in A
  (function buildFridgeScene() {
    fridgeDecor = new THREE.Group(); fridgeDecor.name = 'fridge-decor';
    fridgeGroup.add(fridgeDecor);
    var wall = mesh(new THREE.PlaneGeometry(11, 8),
      new THREE.MeshStandardMaterial({ map: tileTex, color: col(0x9fb4c0), roughness: 0.5, envMapIntensity: 0.6 }), 0, 1.9, -1.18, fridgeDecor);
    wall.castShadow = false;
    // warm side glow panels + bunting across the top
    [-2.6, 2.6].forEach(function (x) {
      var p = mesh(new THREE.PlaneGeometry(1.5, 8), mat(0x1d3a3e, 0.9), x, 1.9, -1.14, fridgeDecor);
      p.castShadow = false; p.material.transparent = true; p.material.opacity = 0.35;
    });
    var buntCols = [0x1d2126, 0x2a2f36, 0x1a2027, 0x232a31, 0x1d2126];
    for (var bi2 = 0; bi2 < 9; bi2++) {
      var tri = mesh(new THREE.ConeGeometry(0.17, 0.34, 3), mat(buntCols[bi2 % 5], 0.8),
        -2.2 + bi2 * 0.55, 4.28 - Math.sin(bi2 / 8 * Math.PI) * 0.18, -1.0, fridgeDecor);
      tri.rotation.z = Math.PI; tri.rotation.y = Math.PI / 2; tri.scale.z = 0.25;
      tri.castShadow = false;
    }
    // side cabinets + pendant lamp (depth layers around the fridge)
    [-2.75, 3.35].forEach(function(cx){
      mesh(new THREE.BoxGeometry(1.5, 2.0, 0.4), mat(0x232a30, 0.55), cx, 3.3, -0.95, fridgeDecor);
      mesh(new THREE.BoxGeometry(1.32, 1.8, 0.05), mat(0x2b333b, 0.5), cx, 3.3, -0.72, fridgeDecor)
        .castShadow = false;
      var kb = mesh(new THREE.SphereGeometry(0.055, 12, 10), mat(0xb08a4a, 0.35, 0.8),
        cx + (cx < 0 ? 0.52 : -0.52), 2.72, -0.66, fridgeDecor);
      kb.castShadow = false;
    });
    mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 8), mat(0x333a44, 0.6), 0.28, 5.1, 1.6, fridgeDecor)
      .castShadow = false;
    var fShade = mesh(new THREE.ConeGeometry(0.55, 0.52, 28, 1, true),
      new THREE.MeshStandardMaterial({ color: col(0x16191d), roughness: 0.4, metalness: 0.6,
        side: THREE.DoubleSide, envMapIntensity: 0.9 }), 0.28, 4.42, 1.6, fridgeDecor);
    fShade.castShadow = false;
    var fBulb = mesh(new THREE.SphereGeometry(0.14, 16, 12),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.5, 1.3) }), 0.28, 4.22, 1.6, fridgeDecor);
    fBulb.castShadow = false;
    var fShaft = new THREE.Mesh(new THREE.ConeGeometry(1.5, 4.2, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: col(0xffd9a0), transparent: true, opacity: 0.06,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    fShaft.position.set(0.28, 2.2, 1.6); fShaft.name = 'fx-shaft'; fShaft.renderOrder = 8;
    fridgeDecor.add(fShaft);
    var rug = mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.03, 40), mat(0x3a2a30, 0.95),
      0.28, -0.6, 2.2, fridgeDecor);
    rug.scale.z = 0.55; rug.castShadow = false;
    var rugInner = mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.035, 40), mat(0x4a3a34, 0.95),
      0.28, -0.6, 2.2, fridgeDecor);
    rugInner.scale.z = 0.55; rugInner.castShadow = false;
    // counter the bowl sits on
    var counter = mesh(new THREE.BoxGeometry(9, 0.2, 4.6),
      new THREE.MeshStandardMaterial({ map: counterTex, roughness: 0.6 }), 0, -0.72, 0.9, fridgeDecor);
    counter.castShadow = false;
    mesh(new THREE.BoxGeometry(9, 0.5, 0.12), mat(0x2e2014, 0.85), 0, -1.05, 3.12, fridgeDecor).castShadow = false;
    // wall clock + picture at frame edges
    var clockM = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.07, 28), mat(0xd8cdb4, 0.6), 2.15, 3.55, -1.05, fridgeDecor);
    clockM.rotation.x = Math.PI / 2; clockM.castShadow = false;
    var clockRim = mesh(new THREE.TorusGeometry(0.34, 0.045, 10, 32), mat(0x1c1f24, 0.5, 0.5), 2.15, 3.55, -1.0, fridgeDecor);
    clockRim.castShadow = false;
    [[0, 0.16, 0.05, 0.3], [0.11, -0.02, 0.24, 0.05]].forEach(function (h) {
      var hand = mesh(new THREE.BoxGeometry(h[2], h[3], 0.02), mat(0x2b1a12, 0.6),
        2.15 + h[0], 3.55 + h[1], -0.99, fridgeDecor);
      hand.castShadow = false;
    });
    // fridge shell: mint retro body, warm cream interior
    var mint = new THREE.MeshStandardMaterial({ color: col(0x707c86), roughness: 0.42, metalness: 0.85, normalMap: detailMaps().normal, normalScale: new THREE.Vector2(0.08,0.08), envMapIntensity: 0.75 }), mintDark = mat(0x6d7a85, 0.4, 0.8);
    var cream = mat(0x7d9498, 0.55);
    mesh(new THREE.BoxGeometry(2.5, 4.3, 0.1), mintDark, FRIDGE_X, 1.53, -0.56, fridgeGroup);
    [-1, 1].forEach(function (sd) {
      mesh(new THREE.BoxGeometry(0.16, 4.3, 1.08), mint, FRIDGE_X + sd * 1.17, 1.53, 0, fridgeGroup);
      mesh(new THREE.BoxGeometry(0.05, 3.95, 0.92), cream, FRIDGE_X + sd * 1.07, 1.53, -0.02, fridgeGroup)
        .castShadow = false;
      mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 14), mat(0x2b1a12, 0.7),
        FRIDGE_X + sd * 1.02, -0.66, 0.36, fridgeGroup); // feet
    });
    mesh(new THREE.BoxGeometry(2.5, 0.18, 1.08), mint, FRIDGE_X, 3.62, 0, fridgeGroup);
    mesh(new THREE.BoxGeometry(2.5, 0.24, 1.08), mint, FRIDGE_X, -0.5, 0, fridgeGroup);
    mesh(new THREE.BoxGeometry(2.18, 0.07, 0.92), cream, FRIDGE_X, 3.5, -0.02, fridgeGroup).castShadow = false;
    fridgeBackMat = new THREE.MeshStandardMaterial({ color: col(0xb8d4d8), roughness: 0.55,
      emissive: 0x2e7d8a, emissiveIntensity: 0.04 });
    var back = mesh(new THREE.PlaneGeometry(2.18, 3.95), fridgeBackMat, FRIDGE_X, 1.53, -0.47, fridgeGroup);
    back.castShadow = false;
    // interior lamp + real light (turns on when the door opens)
    fridgeLampMat = new THREE.MeshStandardMaterial({ color: col(0xd8f2f2), roughness: 0.3,
      emissive: 0x9fe8e0, emissiveIntensity: 0.05 });
    var lamp = mesh(new THREE.BoxGeometry(0.56, 0.09, 0.2), fridgeLampMat, FRIDGE_X, 3.44, 0.12, fridgeGroup);
    lamp.castShadow = false; lamp.name = 'fridge-lamp';
    fridgeLight = new THREE.PointLight(0x9fe0e8, 0, 7, 2);
    fridgeLight.position.set(FRIDGE_X, 3.05, 0.45); fridgeGroup.add(fridgeLight);
    // wire shelves
    var chrome = new THREE.MeshStandardMaterial({ color: col(0xb9c3cb), roughness: 0.28, metalness: 0.9, envMapIntensity: 1.2 });
    function wireShelf(y) {
      var g = new THREE.Group(); g.position.set(FRIDGE_X, y, -0.02); fridgeGroup.add(g);
      for (var z = -0.4; z <= 0.41; z += 0.115) {
        var rod = mesh(new THREE.CylinderGeometry(0.013, 0.013, 2.14, 8), chrome, 0, 0, z, g);
        rod.rotation.z = Math.PI / 2; rod.castShadow = false;
      }
      [-0.42, 0.42].forEach(function (z) {
        var rail = mesh(new THREE.CylinderGeometry(0.026, 0.026, 2.14, 10), chrome, 0, 0.01, z, g);
        rail.rotation.z = Math.PI / 2; rail.castShadow = false;
      });
      return g;
    }
    wireShelf(2.44); wireShelf(1.2); wireShelf(0.04);
    // crisper drawer (translucent, no characters inside)
    var crisper = mesh(new THREE.BoxGeometry(2.05, 0.52, 0.85),
      new THREE.MeshStandardMaterial({ color: col(0x9fc4c8), roughness: 0.22,
        transparent: true, opacity: 0.55 }), FRIDGE_X, -0.24, -0.02, fridgeGroup);
    crisper.castShadow = false;
    mesh(new THREE.BoxGeometry(0.7, 0.06, 0.06), chrome, FRIDGE_X, -0.08, 0.44, fridgeGroup).castShadow = false;
    fridgeShelfDecor = new THREE.Group();
    fridgeShelfDecor.name = 'fridge-decor-shelf';
    fridgeGroup.add(fridgeShelfDecor);
    // decorative jars / carton / bottle (shapes only, NOT characters)
    function jar(x, y, z, r, h, bodyCol, lidCol) {
      mesh(new THREE.CylinderGeometry(r, r * 0.94, h, 18), mat(bodyCol, 0.3), x, y + h / 2, z, fridgeShelfDecor);
      mesh(new THREE.CylinderGeometry(r * 1.05, r * 1.05, 0.07, 18), mat(lidCol, 0.45), x, y + h + 0.035, z, fridgeShelfDecor);
      var label = mesh(new THREE.CylinderGeometry(r * 1.01, r * 1.01, h * 0.42, 18, 1, true),
        mat(0xcbbfa4, 0.8), x, y + h * 0.45, z, fridgeShelfDecor);
      label.castShadow = false;
    }
    jar(FRIDGE_X - 0.78, 2.46, -0.12, 0.19, 0.5, 0x7d2a1e, 0x2a2a2e);
    jar(FRIDGE_X - 0.34, 2.46, -0.2, 0.16, 0.42, 0xa87c34, 0x2a2a2e);
    jar(FRIDGE_X + 0.88, 2.46, -0.22, 0.15, 0.38, 0x9a5a28, 0x2a2a2e);
    // milk carton (top shelf)
    var carton = new THREE.Group(); carton.position.set(FRIDGE_X + 0.45, 2.46, -0.1); fridgeShelfDecor.add(carton);
    mesh(new THREE.BoxGeometry(0.36, 0.56, 0.36), mat(0xd8d2c2, 0.65), 0, 0.28, 0, carton);
    mesh(new THREE.BoxGeometry(0.37, 0.2, 0.37), mat(0x3a5a7d, 0.6), 0, 0.3, 0, carton).castShadow = false;
    var roof = mesh(new THREE.ConeGeometry(0.27, 0.2, 4), mat(0x3a5a7d, 0.6), 0, 0.66, 0, carton);
    roof.rotation.y = Math.PI / 4;
    // bottom shelf: bottle + jars + egg box
    var bottle = new THREE.Group(); bottle.position.set(FRIDGE_X - 0.8, 0.06, -0.08); fridgeShelfDecor.add(bottle);
    mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.62, 18), mat(0x5d7d8a, 0.18), 0, 0.31, 0, bottle);
    mesh(new THREE.CylinderGeometry(0.07, 0.13, 0.24, 14), mat(0x5d7d8a, 0.18), 0, 0.73, 0, bottle);
    mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 14), mat(0x7d2a1e, 0.5), 0, 0.89, 0, bottle);
    jar(FRIDGE_X - 0.32, 0.06, -0.18, 0.17, 0.44, 0x4c3464, 0x2a2a2e);
    jar(FRIDGE_X + 0.78, 0.06, -0.14, 0.18, 0.48, 0x2c5a52, 0x2a2a2e);
    var eggBox = mesh(new THREE.BoxGeometry(0.62, 0.14, 0.42), mat(0xb8a888, 0.9),
      FRIDGE_X + 0.28, 0.13, 0.05, fridgeShelfDecor);
    eggBox.castShadow = false;
    for (var ei = 0; ei < 6; ei++) {
      var egg = mesh(new THREE.SphereGeometry(0.075, 12, 10), mat(0xe8e0cc, 0.5),
        FRIDGE_X + 0.08 + (ei % 3) * 0.2, 0.24, -0.05 + Math.floor(ei / 3) * 0.2, fridgeShelfDecor);
      egg.scale.y = 1.25; egg.castShadow = false;
    }
    // little plate the potato stands/scoots on
    var plate = mesh(new THREE.CylinderGeometry(0.66, 0.5, 0.05, 28), mat(0xd8d2c2, 0.35),
      FRIDGE_X, 1.22, -0.02, fridgeGroup);
    plate.name = 'potato-plate'; plate.castShadow = false;
    var plateRim = mesh(new THREE.TorusGeometry(0.64, 0.028, 10, 36), mat(0x8a6a34, 0.4, 0.6),
      FRIDGE_X, 1.25, -0.02, fridgeGroup);
    plateRim.rotation.x = Math.PI / 2; plateRim.castShadow = false;
    // plant on top of the fridge
    mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.26, 16), mat(0x6b4230, 0.8), FRIDGE_X - 0.85, 3.84, 0, fridgeDecor);
    for (var li = 0; li < 7; li++) {
      var leaf = mesh(new THREE.SphereGeometry(0.15, 10, 8), mat(0x2c5a34, 0.95),
        FRIDGE_X - 0.85 + Math.cos(li * 0.9) * 0.17, 4.08 + (li % 3) * 0.09,
        Math.sin(li * 0.9) * 0.17, fridgeDecor);
      leaf.scale.set(0.55, 1.25, 0.55); leaf.rotation.z = Math.cos(li * 0.9) * 0.6;
      leaf.castShadow = false;
    }
    /* ---- the door: hinged on the left, swings toward the player ---- */
    fridgeDoor = new THREE.Group(); fridgeDoor.name = 'fridge-door';
    fridgeDoor.position.set(FRIDGE_X - 1.25, 1.53, 0.54); fridgeGroup.add(fridgeDoor);
    fridgeDoorDecor = new THREE.Group(); fridgeDoorDecor.name = 'fridge-decor-door';
    fridgeDoor.add(fridgeDoorDecor);
    var doorPanel = mesh(new THREE.BoxGeometry(2.5, 4.3, 0.15), new THREE.MeshStandardMaterial({ color: col(0x78838d), roughness: 0.4, metalness: 0.88, normalMap: detailMaps().normal, normalScale: new THREE.Vector2(0.08,0.08), envMapIntensity: 0.8 }),
      1.25, 0, 0, fridgeDoor);
    doorPanel.name = 'fridge-door-panel';
    mesh(new THREE.BoxGeometry(2.2, 3.95, 0.06), cream, 1.25, 0, -0.1, fridgeDoor).castShadow = false;
    // freezer groove + badge + handle on the front
    mesh(new THREE.BoxGeometry(2.34, 0.045, 0.03), mintDark, 1.25, 1.02, 0.085, fridgeDoor).castShadow = false;
    var badge = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 24), mat(0xb08a4a, 0.35, 0.8),
      0.42, 1.62, 0.09, fridgeDoorDecor);
    badge.rotation.x = Math.PI / 2; badge.castShadow = false;
    var badgeDot = mesh(new THREE.SphereGeometry(0.085, 14, 10), mat(0x7d2a1e, 0.45),
      0.42, 1.62, 0.12, fridgeDoorDecor);
    badgeDot.scale.z = 0.5; badgeDot.castShadow = false;
    var handle = mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.25, 14), chrome,
      2.34, 0.3, 0.2, fridgeDoor);
    handle.name = 'fridge-handle';
    [0.85, -0.25].forEach(function (y) {
      var mount = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 10), chrome, 2.34, y, 0.12, fridgeDoor);
      mount.rotation.x = Math.PI / 2; mount.castShadow = false;
    });
    // shopping note + magnets
    var noteTex = canvasTexture(128, 160, function (g, w, h) {
      g.fillStyle = '#e6dcc2'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#7d2a1e'; g.font = 'bold 21px sans-serif';
      g.fillText('SOUP!', 24, 32);
      g.strokeStyle = '#8a97a5'; g.lineWidth = 3;
      [58, 84, 110, 136].forEach(function (y, i) {
        g.beginPath(); g.moveTo(16, y); g.lineTo(w - 16 - (i % 2) * 26, y); g.stroke();
      });
      g.fillStyle = '#c98d4e'; g.beginPath();
      g.ellipse(96, 128, 15, 11, 0.3, 0, 7); g.fill(); // potato doodle
    }, 1, 1);
    noteTex.wrapS = noteTex.wrapT = THREE.ClampToEdgeWrapping;
    var note = mesh(new THREE.PlaneGeometry(0.52, 0.65),
      new THREE.MeshStandardMaterial({ map: noteTex, roughness: 0.85 }), 1.55, 0.62, 0.085, fridgeDoorDecor);
    note.rotation.z = -0.06; note.castShadow = false;
    [[0.55, -0.5, 0x7d2a1e], [0.95, -0.85, 0xa87c34], [1.9, -0.35, 0x2c5a52],
     [1.55, 1.05, 0x8a5a6b], [0.7, 0.15, 0x3f6b3a]].forEach(function (mg) {
      var magnet = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.045, 16),
        mat(mg[2], 0.4), mg[0], mg[1], 0.09, fridgeDoorDecor);
      magnet.rotation.x = Math.PI / 2; magnet.castShadow = false;
    });
    // door pockets with tiny jars (seen when open)
    [1.15, 0.05, -1.05].forEach(function (y, pi3) {
      var pocket = mesh(new THREE.BoxGeometry(1.9, 0.34, 0.2),
        new THREE.MeshStandardMaterial({ color: col(0x8fb4b8), roughness: 0.22,
          transparent: true, opacity: 0.6 }), 1.25, y, -0.22, fridgeDoorDecor);
      pocket.castShadow = false;
      for (var ji = 0; ji < 3; ji++) {
        var jj = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.3, 14),
          mat([0x7d2a1e, 0xa87c34, 0x2c5a52][(ji + pi3) % 3], 0.35),
          0.62 + ji * 0.62, y + 0.3, -0.22, fridgeDoorDecor);
        jj.castShadow = false;
        mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 14), mat(0x2a2a2e, 0.45, 0.5),
          0.62 + ji * 0.62, y + 0.47, -0.22, fridgeDoorDecor).castShadow = false;
      }
    });
    // pulsing glow ring around the handle while the fridge is closed
    fridgeHandleGlow = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.045, 10, 36),
      new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.9 }));
    fridgeHandleGlow.position.set(2.34, 0.3, 0.24);
    fridgeHandleGlow.scale.set(0.62, 1.55, 1);
    fridgeHandleGlow.name = 'fridge-handle-glow';
    fridgeDoor.add(fridgeHandleGlow);
    doorHit = new THREE.Mesh(new THREE.BoxGeometry(2.7, 4.5, 0.9),
      new THREE.MeshBasicMaterial({ visible: false }));
    doorHit.position.set(1.25, 0, 0.1); doorHit.name = 'fridge-door-hit';
    fridgeDoor.add(doorHit);
    fridgeHit = new THREE.Mesh(new THREE.BoxGeometry(2.9, 4.6, 1.4),
      new THREE.MeshBasicMaterial({ visible: false }));
    fridgeHit.position.set(FRIDGE_X, 1.53, 0.2); fridgeHit.name = 'fridge-hit';
    fridgeGroup.add(fridgeHit);
  })();
  /* cold mist puffs when the door opens */
  var mist = [];
  for (var mi = 0; mi < 26; mi++) {
    var mm = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true,
      opacity: 0, depthWrite: false, color: col(0xd8f4ff) }));
    mm.renderOrder = 6; mm.visible = false; scene.add(mm);
    mist.push({ mesh: mm, active: false, life: 0, maxLife: 1, vx: 0, vy: 0, vz: 0 });
  }
  function spawnMist(count) {
    for (var i = 0; i < count; i++) {
      for (var j = 0; j < mist.length; j++) {
        var m = mist[j]; if (m.active) continue;
        m.active = true; m.life = 0; m.maxLife = 1.1 + Math.random() * 0.9;
        m.vx = (Math.random() - 0.5) * 0.35; m.vy = -0.28 - Math.random() * 0.25;
        m.vz = 0.55 + Math.random() * 0.5;
        m.mesh.visible = true;
        m.mesh.position.set(FRIDGE_X + (Math.random() - 0.5) * 1.9,
          0.4 + Math.random() * 2.6, 0.62);
        m.mesh.scale.set(0.55, 0.7, 1);
        break;
      }
    }
  }
  function updateMist(dt) {
    mist.forEach(function (m) {
      if (!m.active) return;
      m.life += dt;
      var t = m.life / m.maxLife;
      if (t >= 1) { m.active = false; m.mesh.visible = false; return; }
      m.mesh.position.x += m.vx * dt;
      m.mesh.position.y += m.vy * dt;
      m.mesh.position.z += m.vz * dt;
      var sc = 0.55 + t * 0.85;
      m.mesh.scale.set(sc, sc * 1.2, 1);
      m.mesh.material.opacity = 0.34 * Math.sin(Math.min(1, t * 1.15) * Math.PI);
    });
  }

  /* ================= emotion system (Phase 2) =================
     Named states per character/piece, smooth blended parameters.
     HARD RULE: there is NO happy/smiling state, for the potato or any
     future ingredient. Idle is calm (neutral flat mouth, slightly sad).
     Allowed mouths: neutral flat line, worried wobble, frown, frightened
     open, scream oval, sad/tired droop. Mouth curvature is clamped
     <= 0 inside applyMouthHalf itself (see below). */
  var EMOTIONS = {
    //          fear eyeOpen browRaise browAngle pupil tremble tearRate worried cheek squeeze
    calm:      { fear: 0.08, eyeOpen: 0.86, browRaise: 0.05, browAngle: 0.22,
                 pupil: 1.0,  tremble: 0.05, tearRate: 0,    worried: 0.16, cheek: 0.3,  squeeze: 0 },
    nervous:   { fear: 0.45, eyeOpen: 1.05, browRaise: 0.45, browAngle: 0.55,
                 pupil: 0.88, tremble: 0.35, tearRate: 0.15, worried: 0.55, cheek: 0.45, squeeze: 0 },
    scared:    { fear: 0.82, eyeOpen: 1.22, browRaise: 0.85, browAngle: 0.85,
                 pupil: 0.76, tremble: 0.7,  tearRate: 0.6,  worried: 0.9,  cheek: 0.6,  squeeze: 0 },
    crying:    { fear: 0.75, eyeOpen: 0.95, browRaise: 0.7,  browAngle: 0.92,
                 pupil: 0.85, tremble: 0.45, tearRate: 1.0,  worried: 1.0,  cheek: 0.65, squeeze: 0.12 },
    screaming: { fear: 1.0,  eyeOpen: 1.15, browRaise: 1.0,  browAngle: 1.0,
                 pupil: 0.7,  tremble: 1.0,  tearRate: 1.2,  worried: 1.0,  cheek: 0.7,  squeeze: 0.5 },
    trembling: { fear: 0.65, eyeOpen: 1.1,  browRaise: 0.6,  browAngle: 0.8,
                 pupil: 0.8,  tremble: 0.95, tearRate: 0.35, worried: 0.8,  cheek: 0.5,  squeeze: 0 },
    escaping:  { fear: 0.85, eyeOpen: 1.18, browRaise: 0.8,  browAngle: 0.85,
                 pupil: 0.75, tremble: 0.8,  tearRate: 0.7,  worried: 0.9,  cheek: 0.6,  squeeze: 0 },
    grabbed:   { fear: 1.0,  eyeOpen: 1.2,  browRaise: 1.0,  browAngle: 1.0,
                 pupil: 0.7,  tremble: 1.0,  tearRate: 0.9,  worried: 1.0,  cheek: 0.68, squeeze: 0.25 },
    beingCut:  { fear: 1.0,  eyeOpen: 1.05, browRaise: 1.0,  browAngle: 1.0,
                 pupil: 0.68, tremble: 1.0,  tearRate: 1.3,  worried: 1.0,  cheek: 0.72, squeeze: 0.65 },
    separated: { fear: 0.9,  eyeOpen: 0.9,  browRaise: 0.75, browAngle: 0.95,
                 pupil: 0.82, tremble: 0.6,  tearRate: 1.1,  worried: 1.0,  cheek: 0.66, squeeze: 0.3 },
    sad:       { fear: 0.38, eyeOpen: 0.72, browRaise: 0.25, browAngle: 0.7,
                 pupil: 0.95, tremble: 0.12, tearRate: 0.25, worried: 0.75, cheek: 0.25, squeeze: 0.18 }
  };
  var EMOTION_PARAMS = ['fear', 'eyeOpen', 'browRaise', 'browAngle', 'pupil',
    'tremble', 'tearRate', 'worried', 'cheek', 'squeeze'];
  var emotionHistory = []; // "calm>scared" transitions, capped (test hook)
  var maxMouthCurveEver = -1; // sampled every mouth update; must stay <= 0
  function seededRand(seed, salt) {
    var x = Math.sin(seed * 127.1 + salt * 311.7) * 43758.5453;
    return x - Math.floor(x);
  }
  /* Independent piece personalities: differing blink rates, tear timing,
     tremble frequency, whimper pitch, face offsets, blend speed. */
  function makePersonality(seed, def) {
    var rig = (def && def.rig) || RIG_PROFILES.potato;
    return {
      blinkFactor: 0.75 + seededRand(seed, 1) * 0.55,
      tearPhase: seededRand(seed, 2),
      tearFactor: rig.tearRate * (0.8 + seededRand(seed, 3) * 0.45),
      trembleFreq: rig.trembleFreq * (0.85 + seededRand(seed, 4) * 0.35),
      whimperPitch: rig.voicePitch * (0.9 + seededRand(seed, 5) * 0.22),
      browOffset: (seededRand(seed, 6) - 0.5) * 0.1,
      eyeOpenOffset: (seededRand(seed, 7) - 0.5) * 0.12,
      blendRate: (4.2 + seededRand(seed, 8) * 2.6) * rig.blend,
      sepDelay: rig.sepDelay * (0.75 + seededRand(seed, 9) * 0.6),
      voiceAmp: rig.mouthAmp * (0.88 + seededRand(seed, 10) * 0.24),
      mouthLag: rig.mouthLag * (0.85 + seededRand(seed, 11) * 0.35),
      phase: seededRand(seed, 12) * Math.PI * 2,
      escapePhase: seededRand(seed, 13) * Math.PI * 2,
      juicePhase: seededRand(seed, 14)
    };
  }
  function makeEmotionState(personality) {
    var params = {};
    EMOTION_PARAMS.forEach(function (k) { params[k] = EMOTIONS.calm[k]; });
    return { state: 'calm', params: params, mouthOpen: 0, tearBead: 0,
             personality: personality };
  }
  function setEmotion(piece, name) {
    if (!piece || !piece.emo || piece.emo.state === name) return;
    var tr = piece.emo.state + '>' + name;
    if (emotionHistory[emotionHistory.length - 1] !== tr) {
      emotionHistory.push(tr);
      if (emotionHistory.length > 90) emotionHistory.shift();
    }
    piece.emo.state = name;
  }
  function setEmotionAll(name) {
    pieces.forEach(function (p) { setEmotion(p, name); });
  }
  /* Aggregate view for legacy hooks/shake (average fear, voice mouth). */
  var emo = { fear: 0, mouthOpen: 0, worried: 0, tearBead: 0, cheek: 0.3 };
  var pupilLook = new THREE.Vector2(0, 0);
  var blinkTotal = 0;

  function applyEye(e, dt, piece) {
    var P = piece.emo.params, pers = piece.personality;
    // each eye blinks on its own timer — left/right react independently;
    // blink rate is per-piece personality, faster when scared
    if (e.blinkPhase >= 0) {
      e.blinkPhase += dt / piece.def.rig.blinkDur;
      if (e.blinkPhase >= 1) e.blinkPhase = -1;
    } else {
      e.blinkTimer -= dt;
      if (e.blinkTimer <= 0) {
        e.blinkPhase = 0; e.blinkCount++; blinkTotal++;
        e.blinkTimer = lerp(piece.def.rig.blinkSlow, piece.def.rig.blinkFast, P.fear) * pers.blinkFactor *
          (0.65 + Math.random() * 0.75);
      }
    }
    var bp = e.blinkPhase >= 0 ? Math.min(1, e.blinkPhase) : 0;
    var blinkAmt = e.blinkPhase < 0 ? 0
      : piece.def.rig.blinkStyle === 'double' ? Math.abs(Math.sin(bp * Math.PI * 2))
      : piece.def.rig.blinkStyle === 'flutter' ? Math.abs(Math.sin(bp * Math.PI * 3))
      : piece.def.rig.blinkStyle === 'droopy' ? Math.sin(bp * Math.PI) * 0.85 + bp * 0.15
      : Math.sin(bp * Math.PI);
    var wide = P.eyeOpen + pers.eyeOpenOffset;
    var lidDown = clamp(blinkAmt * 1.15 + P.squeeze +
      Math.max(0, 0.92 - P.eyeOpen) * 0.55, 0, 1); // calm/sad = droopy lids
    e.group.scale.set(wide, wide * (1 - lidDown * 0.8), 1);
    e.lid.rotation.x = -0.92 + lidDown * 1.38;
    e.lid.position.y = 0.033 - lidDown * 0.048;
    e.pupil.position.x = pupilLook.x * 0.05 + Math.sin(elapsed * piece.def.rig.dartFreq + pers.phase + e.side) * 0.02 * piece.def.rig.dartAmp * P.fear;
    e.pupil.position.y = 0.01 + pupilLook.y * 0.046 + Math.cos(elapsed * piece.def.rig.dartFreq * 0.83 + pers.phase) * 0.014 * piece.def.rig.dartAmp * P.fear;
    e.pupil.scale.set(P.pupil * piece.def.rig.pupil, P.pupil * piece.def.rig.pupil * 1.16, 0.5); // tiny scared pupils
    var beadS = piece.emo.tearBead * piece.def.rig.tearSize *
      (0.85 + 0.15 * Math.sin(elapsed * 9 + e.side * 2.1 + pers.tearPhase * 6));
    e.bead.scale.set(1.5 * beadS, 0.65 * beadS, 0.7 * beadS);
    e.bead.visible = beadS > 0.03;
  }
  function applyBrow(b, piece) {
    var P = piece.emo.params, pers = piece.personality;
    b.mesh.position.y = b.baseY + P.browRaise * piece.def.rig.browMove + pers.browOffset * 0.3;
    // flatter brow when calm/sad, arched+angled when scared; never cheerful
    b.mesh.scale.set(1.18, piece.def.rig.browArch * (0.5 + P.browRaise * 0.62), 1);
    b.mesh.rotation.z = -b.side * (P.browAngle * 0.5 * piece.def.rig.browTilt) + pers.browOffset
      + Math.sin(elapsed * piece.def.rig.browFreq + pers.phase + b.side * 1.7) * 0.035 * P.tremble;
  }
  function applyMouthHalf(m, piece) {
    var P = piece.emo.params, pers = piece.personality;
    var open = piece.emo.mouthOpen;
    /* NO-SMILE CLAMP (hard rule, enforced HERE in the mouth-update
       function itself, not just at call sites): curvature is signed
       0 = neutral flat, negative = frown/droop. It can NEVER go
       positive (smile) in any state or transition, whatever any
       caller or future ingredient asks for. */
    var rawCurve = -(P.worried * (1 - open * 1.2));
    var curve = Math.min(0, rawCurve);
    m.curve = curve;
    if (curve > maxMouthCurveEver) maxMouthCurveEver = curve;
    var frownAmt = clamp(-curve, 0, 1);
    var neutralAmt = clamp(1 - frownAmt * 1.6 - open * 1.6, 0, 1);
    m.neutral.material.opacity = neutralAmt;
    m.neutral.visible = neutralAmt > 0.03;
    // worried wobble on the flat line; droop deepens with sadness
    m.neutral.rotation.z = -m.side * (piece.def.rig.mouthDroop + P.worried * 0.1)
      + Math.sin(elapsed * piece.def.rig.mouthFreq + pers.phase + m.side * 2) * piece.def.rig.mouthWobble * P.worried;
    m.frown.material.opacity = frownAmt;
    m.frown.visible = frownAmt > 0.03;
    m.frown.scale.setScalar(0.8 + frownAmt * 0.35);
    m.frown.rotation.z = Math.sin(elapsed * piece.def.rig.mouthFreq * 1.07 + pers.phase + m.side) *
      piece.def.rig.mouthWobble * 1.4 * P.worried;
    // mouth halves open ONLY with the actual voice envelope
    m.scream.scale.set((0.55 + open * 0.55) * piece.def.rig.mouthW, 0.15 + open * piece.def.rig.mouthH * 0.78, 1);
    m.scream.visible = open > 0.04;
  }

  /* ================= game state ================= */
  // start|fridgeClosed|fridgeOpening|fridgeOpen|fridgeCatch|toCutting|placing|
  // idle|grabbing|aim|chopping|collectIntro|collect|collectDone|transition|transfer|complete
  var state = 'start';
  var sceneMode = 'fridge'; // 'fridge' | 'cut' overhead board | 'cook' top-down pot
  /* Sequence A/C flow state */
  var doorAngle = 0, doorT = 0, checklistChecked = false;
  var fridgeDodgeCount = 0, fridgeDodgeCooldown = 0, fridgeHopT = -1;
  var fridgeHopFrom = new THREE.Vector3(), fridgeHopTo = new THREE.Vector3();
  var fridgeCatchT = -1, fridgeCatchFrom = new THREE.Vector3(), fridgeGasped = false;
  var fridgeHandFrom = new THREE.Vector3(2.05, 0.1, 2.7);
  var toCutT = -1, toCutSwapped = false, placingT = -1;
  var collectCount = 0, collectIntroT = -1, collectDoneT = -1;
  var catchAnim = null, bowlBob = 0, collectVoiceTimer = 1, pendingCatch = false;
  var goldenJuiceSpawned = 0;
  var cuts = 0, pieces = [], fearTarget = 0, cryTimer = 0;
  var cutIndex = 0, collectedCount = 0, checkedSet = {};
  var fridgeCatchPiece = null, placingPiece = null, nextIngT = -1;
  var nextIngFrom = [];
  function curDef(){ return INGREDIENTS[levelDef().items[cutIndex]]; }
  function curPieces(){ return pieces.filter(function(q){ return q.ingIdx === cutIndex; }); }
  function fridgePieces(){ return pieces.filter(function(q){ return q.state === 'fridge'; }); }
  function centerPos(def){ return new THREE.Vector3(0, def.restY, 0.18); }
  function pieceRestY(q){ return BOARD_TOP + (q.def.restY - BOARD_TOP) * q.scaleFactor; }
  function setVoiceFor(q){ if (CVKAudio.setVoice) CVKAudio.setVoice(q && q.def ? q.def.id : curDef().id); }
  /* ===== COUNT/VISIBILITY AUDIT (v2.0.3) =====
     ROOT CAUSE of "8 pieces in, only 7 showing": a quarter's group origin
     is the ORIGINAL ingredient centre, so its visible body sits entirely
     to one side of group.position (left pieces extend left, right pieces
     right). Old pot/bowl/collect layouts spaced group ORIGINS on a grid,
     so a right piece in one cell landed exactly on a left piece in the
     next cell and hid it. Every layout below now places VISUAL CENTRES:
     groupPosForCenter() subtracts the piece's rotated centre offset. */
  function pieceCenterOffset(p, scaleFactor, rot) {
    var sh = p.def.shape;
    var v = new THREE.Vector3(
      p.kind === 'whole' ? 0 : p.side * sh.A * 0.48 + (p.cutOffX || 0) * 0.5,
      (p.vert === 'top' ? sh.B * 0.42 : p.vert === 'bottom' ? -sh.B * 0.42 : 0) +
        (p.cutOffY || 0) * 0.5,
      0);
    v.applyEuler(rot || p.group.rotation);
    return v.multiplyScalar(p.def.scale * (scaleFactor == null ? p.scaleFactor : scaleFactor));
  }
  function pieceVisualCenter(p, out) {
    out = out || new THREE.Vector3();
    return out.copy(p.group.position).add(pieceCenterOffset(p));
  }
  function groupPosForCenter(p, center, scaleFactor, rot) {
    return center.clone().sub(pieceCenterOffset(p, scaleFactor, rot));
  }
  function gridCenter(i, cols, rows, sx, sz, cx, cy, cz, yStep) {
    var col = i % cols, row = Math.floor(i / cols);
    return new THREE.Vector3(cx + (col - (cols - 1) / 2) * sx,
      cy + row * (yStep || 0), cz + (row - (rows - 1) / 2) * sz);
  }
  /* Pot visual centres: 4 = 2x2, 8 = 4x2, 16 = 4x4, all well inside the
     water radius (1.24) with spacing wider than any piece at pot scale. */
  function potCenterFor(i, n) {
    var y = (typeof cook !== 'undefined' && cook) ? cookPieceY() : WATER_Y + 0.15;
    if (typeof cook !== 'undefined' && cook && cook.method === 'oven') {
      if (n <= 4) return gridCenter(i, 2, 2, 1.15, 0.85, POT_POS.x, y, POT_POS.z, 0.012);
      if (n <= 8) return gridCenter(i, 4, 2, 0.62, 0.8, POT_POS.x, y, POT_POS.z, 0.012);
      return gridCenter(i, 4, 4, 0.6, 0.44, POT_POS.x, y, POT_POS.z, 0.01);
    }
    if (n <= 4) return gridCenter(i, 2, 2, 0.92, 0.88, POT_POS.x, y, POT_POS.z, 0.012);
    if (n <= 8) return gridCenter(i, 4, 2, 0.52, 0.74, POT_POS.x, y, POT_POS.z, 0.012);
    return gridCenter(i, 4, 4, 0.5, 0.5, POT_POS.x, y, POT_POS.z, 0.01);
  }
  /* Cooking-bowl visual centres (bowl r=0.98 at z=2.04, x1.18 at 16). */
  function cookBowlCenterFor(i, n) {
    if (n <= 4) return gridCenter(i, 2, 2, 0.58, 0.52, 0, TRAY_Y, 2.04, 0.03);
    if (n <= 8) { // 3-2-3 inside the round bowl
      var rows8 = [[-0.52, 0, 0.52], [-0.62, 0.62], [-0.52, 0, 0.52]];
      var r8 = i < 3 ? 0 : i < 5 ? 1 : 2, c8 = i - (r8 === 0 ? 0 : r8 === 1 ? 3 : 5);
      return new THREE.Vector3(rows8[r8][c8], TRAY_Y + r8 * 0.03, 2.04 + (r8 - 1) * 0.48);
    }
    return gridCenter(i, 4, 4, 0.44, 0.44, 0, TRAY_Y, 2.04, 0.025);
  }
  /* Escaping-piece start centres on the board (bowl sits bottom-left). */
  function collectCenterFor(i, n) {
    if (n <= 4) return gridCenter(i, 2, 2, 0.92, 0.98, 0, 0, -0.08, 0);
    if (n <= 8) return gridCenter(i, 2, 4, 1.08, 0.7, 0, 0, 0.04, 0);
    return gridCenter(i, 4, 4, 0.56, 0.62, 0, 0, 0.08, 0);
  }
  /* Held-bowl (Sequence C) centre offsets, by catch order. */
  function heldBowlCenterFor(i, n) {
    if (n <= 4) return gridCenter(i, 2, 2, 0.44, 0.4, 0, 0.2, 0, 0.04);
    if (n <= 8) {
      var rows8 = [[-0.34, 0, 0.34], [-0.4, 0.4], [-0.34, 0, 0.34]];
      var r8 = i < 3 ? 0 : i < 5 ? 1 : 2, c8 = i - (r8 === 0 ? 0 : r8 === 1 ? 3 : 5);
      return new THREE.Vector3(rows8[r8][c8], 0.2 + r8 * 0.035, (r8 - 1) * 0.32);
    }
    return gridCenter(i, 4, 4, 0.27, 0.27, 0, 0.2, 0, 0.03);
  }
  /* Waiting-tray centres (top of board, tray moved fully on-board). */
  function waitTrayCenterFor(i) {
    return gridCenter(i, 4, 3, 0.34, 0.28, -0.55, 0.7, -0.88, 0.02);
  }
  function actualCount(st) {
    return pieces.filter(function (q) { return q.state === st; }).length;
  }

  /* ============ PHASE 3 REDO: CENTRAL GAME STATE MANAGER ============
     Single source of truth for the whole run. `pieces` IS
     GameState.entities (same array reference, mutated in place, never
     reassigned): every live ingredient/piece is registered exactly once
     under a stable ID (whole L2-tomato-1; halves #L/#R; quarters
     #TL/#TR/#BL/#BR) with parent lineage. The SAME object/group travels
     fridge -> hand -> bowl -> board -> tray -> escaping -> held bowl ->
     cooking bowl -> pot -> completion; transitions animate existing
     objects, never recreate/teleport/scale-snap them. Counters,
     checklist, completion and water tint derive from these entities.
     Juice puddles live in the registry and persist B -> C -> D stains. */
  var LOCATION_OF = { fridge: 'fridge', catching: 'hand', bowlA: 'bowl',
    waitingBowl: 'bowl', placingWait: 'bowl', board: 'board',
    waitingTray: 'tray', escape: 'escaping', caught: 'hand',
    bowlC: 'collected', tray: 'bowl', trayTravel: 'bowl', drag: 'hand',
    falling: 'cooking', pot: 'cooking' };
  var GameState = {
    level: 0, recipe: null, sequence: 'A', entities: pieces, byId: {},
    lineage: {}, checklist: checkedSet, puddles: puddles,
    continuity: { maxJump: 0, maxSpeed: 0, atState: null, prev: {} },
    register: function (p, id, parentId) {
      if (this.byId[id]) throw new Error('duplicate entity id ' + id);
      p.id = id; p.parentId = parentId || null;
      p.rootId = parentId ? id.split('#')[0] : id;
      p.group.name = 'entity-' + id;
      p.group.userData.entityId = id;
      this.byId[id] = p;
      if (this.entities.indexOf(p) < 0) this.entities.push(p);
      if (!this.lineage[id]) this.lineage[id] = { parentId: p.parentId, children: [] };
      if (parentId && this.lineage[parentId] &&
          this.lineage[parentId].children.indexOf(id) < 0)
        this.lineage[parentId].children.push(id);
      this.continuity.prev[id] = p.group.position.clone();
      return p;
    },
    unregister: function (p) { // lineage record stays; live registry drops it
      var i = this.entities.indexOf(p);
      if (i >= 0) this.entities.splice(i, 1);
      if (p.id && this.byId[p.id] === p) delete this.byId[p.id];
      if (p.id) delete this.continuity.prev[p.id];
    },
    clearEntities: function () {
      while (this.entities.length) removePiece(this.entities[0]);
      this.byId = {}; this.lineage = {}; this.continuity.prev = {};
      this.continuity.maxJump = 0; this.continuity.maxSpeed = 0;
      this.continuity.atState = null;
      Object.keys(this.checklist).forEach(function (k) { delete checkedSet[k]; });
    },
    setEntityState: function (p, st) {
      p.state = st;
      p.location = LOCATION_OF[st] || p.location;
      if (st === 'bowlC') p.collected = true;
      if (st === 'pot' || st === 'falling') p.cooking = true;
      return p;
    },
    count: function (st) { return actualCount(st); },
    syncCounts: function () { // caches always derived from actual entities
      var seenIng = {};
      this.entities.forEach(function (p) {
        if (p.collected) seenIng[p.ingIdx] = true; });
      collectedCount = Object.keys(seenIng).length;
      collectCount = actualCount('bowlC');
      potCount = actualCount('pot');
      this.level = levelIndex; this.recipe = levelDef().name;
      this.sequence = sequenceId;
      return { collected: collectedCount, collect: collectCount, pot: potCount };
    },
    activePuddles: function () {
      return this.puddles.filter(function (pd) { return pd.active; });
    },
    validate: function () {
      var errors = [], seen = {}, slots = { pot: {}, bowlA: {}, bowlC: {}, cookBowl: {} };
      this.entities.forEach(function (p) {
        if (!p.id) errors.push('entity without id uid=' + p.uid);
        else if (seen[p.id]) errors.push('duplicate id ' + p.id);
        seen[p.id] = true;
        if (GameState.byId[p.id] !== p) errors.push('registry mismatch ' + p.id);
        if (!p.group.parent) errors.push('detached group ' + p.id);
        if (p.potSlotIndex >= 0 && (p.state === 'pot' || p.state === 'falling')) {
          if (slots.pot[p.potSlotIndex]) errors.push('pot slot shared ' + p.potSlotIndex);
          slots.pot[p.potSlotIndex] = p.id;
        }
        if (p.bowlASlotIndex >= 0 && p.kind === 'whole') {
          if (slots.bowlA[p.bowlASlotIndex]) errors.push('bowlA slot shared');
          slots.bowlA[p.bowlASlotIndex] = p.id;
        }
        if (p.claims.bowlC != null && p.state === 'bowlC') {
          if (slots.bowlC[p.claims.bowlC]) errors.push('bowlC slot shared');
          slots.bowlC[p.claims.bowlC] = p.id;
        }
        if (p.claims.cookBowl != null &&
            (p.state === 'tray' || p.state === 'trayTravel')) {
          if (slots.cookBowl[p.claims.cookBowl]) errors.push('cookBowl slot shared');
          slots.cookBowl[p.claims.cookBowl] = p.id;
        }
      });
      if (Object.keys(this.byId).length !== this.entities.length)
        errors.push('byId size != entities');
      return { ok: errors.length === 0, errors: errors };
    },
    trackContinuity: function (dt) { // per-step travel; teleports spike speed
      var c = this.continuity;
      this.entities.forEach(function (p) {
        var prev = c.prev[p.id];
        if (prev && dt > 0) {
          var d = prev.distanceTo(p.group.position);
          if (d > c.maxJump) { c.maxJump = d; c.atState = state;
            c.atId = p.id; c.from = [+prev.x.toFixed(3), +prev.y.toFixed(3), +prev.z.toFixed(3)];
            c.to = [+p.group.position.x.toFixed(3), +p.group.position.y.toFixed(3),
                    +p.group.position.z.toFixed(3)]; }
          if (d / dt > c.maxSpeed) c.maxSpeed = d / dt;
        }
        if (!c.prev[p.id]) c.prev[p.id] = new THREE.Vector3();
        c.prev[p.id].copy(p.group.position); // no per-step allocation
      });
    },
    snapshot: function () {
      this.syncCounts();
      var counts = {}, locations = {};
      this.entities.forEach(function (p) {
        counts[p.state] = (counts[p.state] || 0) + 1;
        locations[p.location] = (locations[p.location] || 0) + 1;
      });
      return {
        version: VERSION, level: levelIndex, recipe: levelDef().name,
        sequence: sequenceId, state: state, sceneMode: sceneMode,
        cutIndex: cutIndex, totalPieces: totalPieces(),
        counts: counts, locations: locations,
        collected: collectedCount, collect: collectCount, pot: potCount,
        checklist: levelDef().items.map(function (id, i) {
          return { ingredient: id, checked: !!checkedSet[i] }; }),
        puddles: this.activePuddles().length,
        puddleBornSeq: this.activePuddles().map(function (pd) { return pd.bornSeq; }),
        continuity: { maxJump: +this.continuity.maxJump.toFixed(3),
          maxSpeed: +this.continuity.maxSpeed.toFixed(2),
          atState: this.continuity.atState, atId: this.continuity.atId || null,
          from: this.continuity.from || null, to: this.continuity.to || null },
        validation: this.validate(),
        lineage: JSON.parse(JSON.stringify(this.lineage)),
        entities: this.entities.map(function (p) {
          return { id: p.id, parentId: p.parentId, rootId: p.rootId,
            type: p.def.id, kind: p.kind, side: p.side, vert: p.vert,
            state: p.state, location: p.location, ingIdx: p.ingIdx,
            collected: p.collected, cooking: p.cooking,
            emotion: p.emo.state,
            personalityPhase: +p.personality.tearPhase.toFixed(4),
            juiceWetness: +p.juiceState.wetness.toFixed(3),
            claims: { bowlA: p.bowlASlotIndex,
              bowlC: p.claims.bowlC == null ? -1 : p.claims.bowlC,
              cookBowl: p.claims.cookBowl == null ? -1 : p.claims.cookBowl,
              pot: p.potSlotIndex },
            pos: [+p.group.position.x.toFixed(3), +p.group.position.y.toFixed(3),
                  +p.group.position.z.toFixed(3)],
            rot: [+p.group.rotation.x.toFixed(3), +p.group.rotation.y.toFixed(3),
                  +p.group.rotation.z.toFixed(3)] };
        })
      };
    }
  };
  /* Children inherit the parent's personality phase, emotion params and
     juice state (slight deterministic variation), never a fresh reset. */
  function inheritIdentity(child, parent, salt) {
    var pp = parent.personality, cp = {};
    Object.keys(pp).forEach(function (k) { cp[k] = pp[k]; });
    cp.tearPhase = (pp.tearPhase + salt * 0.07) % 1;
    cp.blinkFactor = pp.blinkFactor * (1 + (salt - 1.5) * 0.04);
    cp.whimperPitch = pp.whimperPitch * (1 + (salt - 1.5) * 0.03);
    cp.phase = pp.phase + salt * 1.37;
    cp.escapePhase = pp.escapePhase + salt * 2.11;
    cp.juicePhase = (pp.juicePhase + salt * 0.23) % 1;
    child.personality = cp;
    child.emo = makeEmotionState(cp);
    EMOTION_PARAMS.forEach(function (k) { child.emo.params[k] = parent.emo.params[k]; });
    child.emo.state = parent.emo.state;
    child.emo.mouthOpen = parent.emo.mouthOpen;
    child.emo.tearBead = parent.emo.tearBead;
    child.juiceState.wetness = Math.min(1, parent.juiceState.wetness + 0.35);
    child.bobPhase = parent.bobPhase + salt * 0.9;
    child.collected = parent.collected;
    return child;
  }
  var knifeHeld = false, grabT = 0, chopT = -1, chopDidSplit = false, chopIndex = 0;
  var chopSpeed = 1, chopFrom = new THREE.Vector3(), chopFromQuat = new THREE.Quaternion();
  var knifeTarget = KNIFE_HOVER.clone();
  var shakeAmp = 0, elapsed = 0, frames = 0;
  var pointerActiveAt = -10; // last pointerdown/move (game time)
  var pointerDown = false;
  var collectElapsed = 0; // Sequence C timer (mercy slow-down)
  var chaosStats = null, fridgeStats = { dodges: 0, shuffles: 0, fearReactions: 0 };
  var collVoiceAt = -10;
  var pointerNDC = new THREE.Vector2(0.55, 0.25), pointerSeen = false;
  var downInfo = null; // MUST stay declared: strict mode throws on undeclared assignment, killing all canvas taps
  var raycaster = new THREE.Raycaster(); // MUST stay declared: was missing in v2.0.1, so every raycast tap (knife pickup, pot drag) threw ReferenceError
  var sobTimer = 1, whimperTimer = 2, gaspCooldown = 0, complainTimer = 2;
  var mutterDone = false;
  var boiling = 0, boilTimer = 0, potCount = 0, setDownT = -1;
  var cutLine = null, cutLine2 = [];
  var selectedPiece = null, dragPiece = null;
  var dragTarget = new THREE.Vector3(); // MUST stay declared: was missing, pot-piece drag/tap threw ReferenceError
  var CUT_MAIN = [2.45, 2.6];      // main press/sweep seconds (game-time)
  var cutDurations = [0, 0];       // measured main-action durations
  var chopContact = false, chopProg = 0, transitionT = -1, transitionSwapped = false;
  var juiceAtCutStart = 0;

  /* Haptics: light vibration where supported; always safe/guarded.
     Independent of the sound toggle (separate sense), never throws. */
  var hapticCalls = 0, lastHaptic = null;
  function buzz(pattern) {
    hapticCalls++; lastHaptic = pattern;
    if (!hapticsOn) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(pattern);
    } catch (e) { /* unsupported: ignore */ }
  }
  function removePiece(p) {
    GameState.unregister(p);
    scene.remove(p.group);
    if (p.blob) { scene.remove(p.blob); p.blob.geometry.dispose(); p.blob.material.dispose(); }
    // free per-piece geometry (shared skin/flesh/face materials are kept)
    p.group.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
  }
  var FRIDGE_SLOTS = [ // shelf homes by ingredient count
    [[0, 1.7]],
    [[-0.58, 1.7], [0.62, 1.7]],
    [[-0.6, 2.92], [0.62, 2.92], [-0.6, 1.7], [0.62, 1.7]]
  ];
  var spawnedLevel = -1;
  function spawnWhole() { // spawn ALL level ingredients alive in the fridge
    spawnedLevel = levelIndex;
    GameState.clearEntities();
    var items = levelDef().items;
    var slots = FRIDGE_SLOTS[items.length >= 4 ? 2 : items.length - 1];
    items.forEach(function (id, i) {
      var def = INGREDIENTS[id];
      var q = makePiece('whole', 0, 'all', 1.7 + i * 2.3, def, i);
      GameState.register(q, 'L' + (levelIndex + 1) + '-' + def.id + '-' + (i + 1), null);
      GameState.setEntityState(q, 'fridge');
      q.home = new THREE.Vector3(FRIDGE_X + slots[i][0], slots[i][1], -0.02);
      q.group.position.copy(q.home);
      q.group.rotation.set(-0.14, 0, 0);
      q.scaleFactor = q.scaleTarget = items.length >= 4 ? 0.82 : 0.95;
      GameState.continuity.prev[q.id] = q.group.position.clone();
      q.dodgeCount = 0; q.dodgeCooldown = 0; q.hopT = -1;
      q.shuffleTimer = 0.7 + i * 0.5 + Math.random() * 0.7;
      q.fearReactAt = -10;
      q.hopFrom = new THREE.Vector3(); q.hopTo = new THREE.Vector3();
    });
    setShape(curDef());
  }
  spawnWhole();

  var $ = function (id) { return document.getElementById(id); };
  /* v4.0 UI state: pause that actually freezes gameplay, best stars,
     haptics + touch sensitivity, all persisted. */
  var paused = false, levelStartAt = 0, lastComplete = null, uiGuardUntil = 0;
  /* bestStars + unlockedLevel loaded/migrated with LEVELS (Phase 10) */
  var hapticsOn = true, touchSensitivity = 1;
  try { var _ui = JSON.parse(localStorage.getItem('cvk-ui-v1') || '{}');
    if (typeof _ui.haptics === 'boolean') hapticsOn = _ui.haptics;
    if (_ui.sensitivity) touchSensitivity = clamp(_ui.sensitivity, 0.5, 1.6);
  } catch (e) {}
  function saveUiSettings() {
    try { localStorage.setItem('cvk-ui-v1', JSON.stringify(
      { haptics: hapticsOn, sensitivity: touchSensitivity })); } catch (e) {}
  }
  function paintSound() {
    var on = CVKAudio.isEnabled();
    var el = $('menu-sound');
    if (el) el.innerHTML = '<svg class="ic"><use href="#i-sound"/></svg> Sound: ' +
      (on ? 'On' : 'Off');
    var sm = $('btn-sound-menu');
    if (sm) sm.innerHTML = '<svg class="ic"><use href="#i-sound"/></svg> ' +
      (on ? 'Sound' : 'Muted');
  }
  function paintFeelSettings() {
    var h = $('set-haptics');
    if (h) h.textContent = 'Haptics: ' + (hapticsOn ? 'On' : 'Off');
    var sl = $('set-sensitivity'), sv = $('set-sensitivity-val');
    if (sl) sl.value = Math.round(touchSensitivity * 100);
    if (sv) sv.textContent = Math.round(touchSensitivity * 100) + '%';
  }
  var settingsReturn = 'menu'; // 'menu' | 'pause'
  function openSettings(from) {
    settingsReturn = from;
    $('overlay-settings').classList.remove('hidden');
    if (from === 'pause') $('menu-panel').classList.add('hidden');
    paintSound(); paintFeelSettings();
  }
  function closeSettings() {
    $('overlay-settings').classList.add('hidden');
    if (settingsReturn === 'pause' && paused)
      $('menu-panel').classList.remove('hidden');
  }
  function setPaused(on) {
    paused = !!on;
    $('menu-panel').classList.toggle('hidden', !paused);
    $('btn-menu').setAttribute('aria-expanded', paused ? 'true' : 'false');
  }
  var instructionEl = $('instruction');
  function setInstruction(text) { instructionEl.textContent = text; }
  /* v4.2.2 subtitle bubble: every spoken line is shown as text too */
  var subtitleTimer = null;
  function showSubtitle(name, text, secs) {
    var el = $('subtitle'); if (!el || !text) return;
    el.innerHTML = '<b>' + name + ':</b> “' + text + '”';
    el.classList.remove('hidden');
    if (subtitleTimer) clearTimeout(subtitleTimer);
    subtitleTimer = setTimeout(function () {
      el.classList.add('hidden');
    }, (secs || 3.6) * 1000);
  }
  window.__cvkShowSubtitle = showSubtitle;
  function setOpenFridgeBtn(show) {
    var b = $('btn-open-fridge');
    if (b) b.classList.toggle('hidden', !show);
  }
  /* v4.2.2 perf-lite: on Low, Sequence A renders fridge+ingredients+
     bowl only (background decor hidden). */
  function applyPerfLite() {
    if (!fridgeDecor) return;
    var tier = window.CVK_POST && window.CVK_POST.qualityInfo
      ? window.CVK_POST.qualityInfo().tier : 'medium';
    var inA = state === 'fridgeClosed' || state === 'fridgeOpening' ||
              state === 'fridgeOpen' || state === 'fridgeCatch';
    fridgeDecor.visible = !(tier === 'low' && inA);
    if (fridgeDoorDecor) fridgeDoorDecor.visible = fridgeDecor.visible;
    if (fridgeShelfDecor) fridgeShelfDecor.visible = fridgeDecor.visible;
  }
  var SEQUENCE_LABELS = { A: 'Sequence A · Fridge', B: 'Sequence B · Cutting',
    C: 'Sequence C · Collect', D: 'Sequence D · Cooking' };
  var sequenceId = 'A';
  function setSequence(id) {
    sequenceId = id; GameState.sequence = id;
    var el = $('sequence-label');
    if (el) { el.textContent = SEQUENCE_LABELS[id]; el.classList.remove('hidden'); }
  }
  function updateProgress() {
    for (var i = 0; i < 2; i++) $('dot-' + i).classList.toggle('done', i < cuts);
  }
  function buildChecklist() {
    var el = $('checklist'); if (!el) return;
    var html = '<div id="checklist-title">' + levelDef().name + '</div>' +
      '<div id="checklist-method">' + methodLabel(levelDef()) + '</div>';
    levelDef().items.forEach(function (id, i) {
      var d = INGREDIENTS[id];
      html += '<div class="checklist-row" id="check-row-' + i + '">' +
        '<span class="checklist-box" id="check-box-' + i + '">' +
        '<svg class="ic"><use href="#i-check"/></svg></span>' +
        '<span class="check-dot" style="background:' + d.skin + '"></span>' +
        '<span class="check-name">' + d.name + '</span></div>';
    });
    el.innerHTML = html;
  }
  function updateChecklist(pop) {
    var el = $('checklist'); if (!el) return;
    if (!$('check-row-0')) buildChecklist();
    levelDef().items.forEach(function (id, i) {
      var row = $('check-row-' + i), box = $('check-box-' + i);
      if (row) row.classList.toggle('done', !!checkedSet[i]);
      if (box) box.style.color = checkedSet[i] ? '' : 'transparent';
    });
    GameState.syncCounts();
    checklistChecked = collectedCount >= levelDef().items.length;
    el.classList.toggle('done', checklistChecked);
    if (pop) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  }
  function updateCollectCounter(pop) {
    var el = $('collect-counter'); if (!el) return;
    // display the ACTUAL landed count so UI can never disagree with scene
    var shown = sequenceId === 'D' ? actualCount('pot') : actualCount('bowlC');
    el.textContent = (sequenceId === 'D' ? '' : '') +
      shown + '/' + totalPieces();
    if (pop) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  }
  function startGame(levelIdx) {
    if (levelIdx != null) {
      if (levelIdx < MAIN_LEVEL_COUNT && levelIdx > unlockedLevel) return false;
      levelIndex = levelIdx;
    }
    CVKAudio.unlock(); // inside the PLAY tap: gesture-unlocks audio
    CVKAudio.startMusic(); CVKAudio.click();
    if (CVKAudio.preloadLevel) CVKAudio.preloadLevel(levelDef().items);
    paused = false; levelStartAt = elapsed;
    uiGuardUntil = performance.now() + 160; // PLAY tap must not fall through
    resetGame();
    state = 'fridgeClosed';
    $('overlay-start').classList.add('hidden');
    $('overlay-levels').classList.add('hidden');
    $('overlay-settings').classList.add('hidden');
    $('overlay-howto').classList.add('hidden');
    $('menu-panel').classList.add('hidden');
    $('banner-complete').classList.add('hidden');
    fridgeBowl.visible = true;
    $('hud-top').classList.remove('hidden');
    instructionEl.classList.remove('hidden');
    $('progress').classList.add('hidden');
    $('checklist').classList.remove('hidden');
    $('collect-counter').classList.add('hidden');
    updateChecklist(false);
    setSequence('A');
    updateCollectCounter(false);
    enterFridgeClosed();
    return true;
  }
  function showLevels() {
    paused = false;
    resetGame();
    state = 'start';
    $('overlay-start').classList.remove('hidden');
    $('overlay-levels').classList.add('hidden');
    $('overlay-settings').classList.add('hidden');
    $('overlay-howto').classList.add('hidden');
    $('menu-panel').classList.add('hidden');
    $('banner-complete').classList.add('hidden');
    $('sequence-label').classList.add('hidden');
    fridgeBowl.visible = false; // menu: live fridge behind the title
    $('hud-top').classList.add('hidden');
    instructionEl.classList.add('hidden');
    $('checklist').classList.add('hidden');
    $('collect-counter').classList.add('hidden');
    $('progress').classList.add('hidden');
    $('btn-cut').classList.add('hidden');
    var _ch2 = $('cook-hud'); if (_ch2) _ch2.classList.add('hidden');
    setCookActionBtn(null);
    setOpenFridgeBtn(false);
    var subEl = $('subtitle'); if (subEl) subEl.classList.add('hidden');
    applyPerfLite();
    renderLevelCards();
  }
  function renderLevelCards() {
    var wrap = $('level-cards'); if (!wrap) return;
    wrap.innerHTML = '';
    LEVELS.forEach(function (lv, i) {
      if (lv.bonus && i === MAIN_LEVEL_COUNT) {
        var sec = document.createElement('div');
        sec.className = 'level-section';
        sec.textContent = 'BONUS — ALWAYS UNLOCKED';
        wrap.appendChild(sec);
      }
      var locked = !lv.bonus && i > unlockedLevel;
      var card = document.createElement('button');
      card.className = 'level-card' + (locked ? ' locked' : '') + (i === levelIndex ? ' current' : '');
      card.id = 'level-card-' + i;
      var first = INGREDIENTS[lv.items[0]];
      var stars = bestStars[i] || 0, starHtml = '';
      for (var si2 = 0; si2 < 3; si2++)
        starHtml += '<svg class="ic' + (si2 < stars ? ' on' : '') +
          '"><use href="#i-star"/></svg>';
      card.innerHTML =
        '<span class="lc-face" style="background:radial-gradient(circle at 35% 30%,' +
          'rgba(255,255,255,.45),transparent 55%),' + first.skin + '"><i></i></span>' +
        '<span class="lc-main"><span class="lc-kicker">' + (lv.bonus ? 'BONUS' : 'LEVEL ' + (i + 1)) + '</span>' +
        '<b>' + lv.name + '</b><small>' +
        lv.items.map(function (id) { return INGREDIENTS[id].name; }).join(' · ') +
        ' · ' + (lv.items.length * 4) + ' pieces</small>' +
        '<span class="lc-method">' + methodLabel(lv) + '</span></span>' +
        '<span class="lc-side"><span class="lc-stars">' + starHtml + '</span>' +
        (locked ? '<svg class="ic lc-lock"><use href="#i-lock"/></svg>'
                : '<span class="lc-play">PLAY</span>') + '</span>';
      card.addEventListener('click', function () { if (!locked) startGame(i); });
      wrap.appendChild(card);
    });
    var sub = $('start-subtitle');
    if (sub) sub.textContent = (levelDef().bonus ? 'Bonus — ' : 'Level ' + (levelIndex + 1) + ' — ') + levelDef().name;
    var done = bestStars.slice(0, MAIN_LEVEL_COUNT).filter(function (v) { return v > 0; }).length;
    var pn = $('menu-progress-num'), pf = $('menu-progress-fill'),
        px = $('menu-progress-next'), lb = $('levels-badge');
    if (pn) pn.textContent = done + ' / ' + MAIN_LEVEL_COUNT;
    if (pf) pf.style.width = Math.round(done / MAIN_LEVEL_COUNT * 100) + '%';
    if (px) px.textContent = done >= MAIN_LEVEL_COUNT
      ? 'Every dish complete. Try the new-ingredient bonus cards!'
      : 'Next dish: ' + LEVELS[Math.min(unlockedLevel, MAIN_LEVEL_COUNT - 1)].name;
    if (lb) lb.textContent = done + ' / ' + MAIN_LEVEL_COUNT;
  }
  function pickupKnife() {
    if (state !== 'idle') return;
    state = 'grabbing'; grabT = 0; aimOffset = 0; mutterDone = false; whimperTimer = 0.9; positionKnifeTargetForAim();
    curPieces().forEach(function(q){ setEmotion(q,'scared'); });
    setVoiceFor(curPieces()[0]);
    CVKAudio.pickup();
    setInstruction('Oh no… the ' + curDef().name.toLowerCase() + ' sees it! ');
  }
  function doCut(speed) {
    if (state !== 'aim' || cuts >= 2) return false;
    state = 'chopping'; chopT = 0; chopDidSplit = false; chopIndex = cuts;
    setShape(curDef()); setVoiceFor(curPieces()[0]);
    chopContact = false; chopProg = 0;
    // settle the blade exactly on the guide first (a fast CUT/Space
    // tap mid-lerp must still cut where the guide line shows), then
    // derive the cut plane from the ACTUAL blade edge world transform
    aimOffset = clamp(aimOffset, -aimClamp(), aimClamp());
    positionKnifeTargetForAim();
    knife.position.copy(knifeTarget);
    knife.quaternion.copy(KNIFE_AIM_QUAT);
    knife.updateMatrixWorld(true);
    var bladeOff = bladePlaneOffset();
    cutOffsetLocked = clamp(bladeOff, -aimClamp(), aimClamp());
    cutSliceLocked = aimToSlice(cutOffsetLocked); // before cuts increments
    aimOffset = cutOffsetLocked;
    contactFiredAt = -1; splitFiredAt = -1; juiceSpawnNearBlade = 0;
    lastCutInfo = { index: cuts, bladeOffset: +bladeOff.toFixed(4),
      planeOffset: +cutOffsetLocked.toFixed(4),
      sliceOffset: +cutSliceLocked.toFixed(4),
      contactBeforeSplit: false, contactAt: -1, splitAt: -1,
      contactProg: -1, splitProg: -1, juiceNearBlade: 0 };
    chopSpeed = clamp(speed || 1, 0.92, 1.08); // gesture barely changes slow cut
    CVKAudio.speak(curDef().id, 'cut'); // pleading line as the knife moves
    chopFrom.copy(knife.position); chopFromQuat.copy(knife.quaternion);
    juiceAtCutStart = juiceSpawned;
    $('btn-cut').classList.add('hidden');
    if (cuts === 0) {
      SLICE.x = cutSliceLocked; SLICE.y = 0;
      cutLine = juiceEdgeLine(verticalEdgePoints(0, Math.PI), curDef());
      cutLine.geometry.setDrawRange(0, 0);
      curPieces()[0].inner.add(cutLine);
      SLICE.x = 0;
      setInstruction('Slowly… NOOO! ');
    } else {
      var parentOffX = curPieces()[0].cutOffX || 0;
      SLICE.x = parentOffX; SLICE.y = cutSliceLocked;
      cutLine2 = curPieces().map(function (p) {
        var pts = horizontalEdgePoints(p.side > 0 ? 0 : Math.PI, p.side > 0 ? Math.PI : Math.PI * 2);
        if (p.side < 0) pts.reverse();
        var line = juiceEdgeLine(pts, curDef());
        line.geometry.setDrawRange(0, 0);
        p.inner.add(line);
        return line;
      });
      SLICE.x = 0; SLICE.y = 0;
      setInstruction('Not again!! ');
    }
    CVKAudio.sliceWhoosh();
    return true;
  }
  function beginContact() { // blade touches skin BEFORE separation:
    // scream + squash + juice at the blade line, throughout the cut
    chopContact = true; contactFiredAt = elapsed;
    if (lastCutInfo && !chopDidSplit) {
      lastCutInfo.contactBeforeSplit = true;
      lastCutInfo.contactAt = +elapsed.toFixed(3);
      lastCutInfo.contactProg = +chopProg.toFixed(3);
    }
    buzz([14, 40, 14]); addShake(0.32, 'knife-contact');
    curPieces().forEach(function(q){ setEmotion(q,'screaming'); q.squashV -= 2.4; });
    CVKAudio.scream(chopIndex + (cutIndex % 2) * 2); // 4 variations
    CVKAudio.sliceScrape();
    cryTimer = 3.4;
    burstTearsFromEyes(curPieces(), 5, 0.9);
    var e = bladeEdgeWorld(new THREE.Vector3());
    juiceSpawnNearBlade += spawnJuiceAt(e.x, Math.max(e.y, curDef().restY + 0.2),
      e.z, 16, 0.85, curDef().juice, 'contact');
    if (lastCutInfo) lastCutInfo.juiceNearBlade = juiceSpawnNearBlade;
  }
  function splitVertical() {
    cuts = 1; updateProgress(); buzz(35);
    cutDurations[0] = CUT_MAIN[0] / chopSpeed;
    CVKAudio.sliceCut(); CVKAudio.separation(0);
    CVKAudio.separationCry(0); // reaction sob queued after the scream tail
    cryTimer = Math.max(cryTimer, 2.2); addShake(0.5, 'separation');
    var old = curPieces()[0];
    splitFiredAt = elapsed;
    if (lastCutInfo) { lastCutInfo.splitAt = +elapsed.toFixed(3);
      lastCutInfo.splitProg = +chopProg.toFixed(3); }
    var sliceX = cutSliceLocked;
    var left = makePiece('half', -1, 'all', 3.1 + cutIndex * 7, curDef(), cutIndex,
      sliceX, 0, cutOffsetLocked, 0);
    var right = makePiece('half', 1, 'all', 5.9 + cutIndex * 7, curDef(), cutIndex,
      sliceX, 0, cutOffsetLocked, 0);
    [left, right].forEach(function (h) {
      h.group.position.copy(old.group.position);
      h.group.rotation.copy(old.group.rotation);
      h.slot.set(POT_CENTER.x + cutOffsetLocked + h.side * 0.17,
        curDef().restY, POT_CENTER.z + 0.04);
      h.slotRot.set(BASE_TILT + 0.06, h.side * 0.22, h.side * -0.05);
      h.vel.set(h.side * 0.85 * h.def.rig.sepBounce, 0.9 * h.def.rig.sepBounce, 0.25);
      h.rotVel.z = h.side * -0.5;
      h.squashV = -2.8;
    });
    old.juiceState.wetness = Math.min(1, old.juiceState.wetness + 0.4);
    GameState.register(left, old.id + '#L', old.id);
    GameState.register(right, old.id + '#R', old.id);
    inheritIdentity(left, old, 1); inheritIdentity(right, old, 2);
    [left, right].forEach(function (h) {
      GameState.setEntityState(h, 'board');
      h.sepTimer = h.personality.sepDelay; setEmotion(h, 'separated');
    });
    removePiece(old);
    burstTearsFromEyes([left, right], 6, 1.0);
    for (var i = 0; i < 5; i++) // juice burst along the aimed plane
      juiceSpawnNearBlade += spawnJuiceAt(planeWorldX(),
        curDef().restY + 0.25 - i * 0.09, POT_CENTER.z + (i - 2) * 0.16,
        6, 0.9, curDef().juice, 'separation');
    if (lastCutInfo) lastCutInfo.juiceNearBlade = juiceSpawnNearBlade;
    for (var j = 0; j < 4; j++)
      spawnPuddle(planeWorldX(), POT_CENTER.z + (j - 1.5) * 0.3, curDef().juice,
        { max: 0.85, exact: false });
  }
  function splitHorizontal() {
    cuts = 2; updateProgress(); buzz([30, 50, 45]);
    cutDurations[1] = CUT_MAIN[1] / chopSpeed;
    CVKAudio.sliceCut(); CVKAudio.separation(1);
    CVKAudio.separationCry(1);
    cryTimer = Math.max(cryTimer, 2.6); addShake(0.62, 'separation');
    var olds = curPieces();
    var defs = [
      { side: -1, vert: 'top', seed: 7.3 }, { side: -1, vert: 'bottom', seed: 9.1 },
      { side: 1, vert: 'top', seed: 11.7 }, { side: 1, vert: 'bottom', seed: 13.9 }
    ];
    splitFiredAt = elapsed;
    if (lastCutInfo) { lastCutInfo.splitAt = +elapsed.toFixed(3);
      lastCutInfo.splitProg = +chopProg.toFixed(3); }
    var parentWorldX = olds[0].cutWorldX || 0;
    var newQuarters = defs.map(function (d) {
      var p = makePiece('quarter', d.side, d.vert, d.seed + cutIndex * 7,
        curDef(), cutIndex, olds[0].cutOffX || 0, cutSliceLocked,
        parentWorldX, cutOffsetLocked);
      var half = d.side < 0 ? olds.filter(function(q){return q.side<0;})[0]
                            : olds.filter(function(q){return q.side>0;})[0];
      p.group.position.copy(half.group.position);
      p.group.rotation.copy(half.group.rotation);
      // final 2x2 resting on the board, all visible, none stacked/floating
      p.slot.set(POT_CENTER.x + parentWorldX + d.side * 0.15, curDef().restY,
        POT_CENTER.z + cutOffsetLocked + (d.vert === 'top' ? -0.44 : 0.46));
      p.slotRot.set(BASE_TILT + (d.vert === 'top' ? 0.1 : -0.04), d.side * 0.18,
        d.side * (d.vert === 'top' ? -0.04 : 0.04));
      p.vel.set(d.side * 0.5 * p.def.rig.sepBounce, 0.85 * p.def.rig.sepBounce, (d.vert === 'top' ? -0.55 : 0.6) * p.def.rig.sepBounce);
      p.rotVel.z = d.side * -0.4;
      p.squashV = -3.2;
      return p;
    });
    newQuarters.forEach(function (p, qi) {
      var half = p.side < 0 ? olds.filter(function(q){return q.side<0;})[0]
                            : olds.filter(function(q){return q.side>0;})[0];
      half.juiceState.wetness = Math.min(1, half.juiceState.wetness + 0.3);
      GameState.register(p, half.rootId + '#' +
        (p.vert === 'top' ? 'T' : 'B') + (p.side < 0 ? 'L' : 'R'), half.id);
      inheritIdentity(p, half, qi + 1);
      GameState.setEntityState(p, 'board');
      p.sepTimer = p.personality.sepDelay; setEmotion(p, 'separated');
    });
    olds.forEach(removePiece);
    burstTearsFromEyes(newQuarters, 6, 1.1);
    for (var i = 0; i < 6; i++) // juice burst along the aimed plane
      juiceSpawnNearBlade += spawnJuiceAt(POT_CENTER.x - 0.55 + i * 0.22,
        curDef().restY + 0.18, planeWorldZ(), 5, 0.85, curDef().juice, 'separation');
    if (lastCutInfo) lastCutInfo.juiceNearBlade = juiceSpawnNearBlade;
    for (var j = 0; j < 4; j++)
      spawnPuddle(POT_CENTER.x - 0.5 + j * 0.34, planeWorldZ() + 0.1, curDef().juice,
        { max: 0.8, exact: false });
  }
  /* ===== PHASE 10 cooking state machine (Sequence D) =====
     adding pieces -> (pressure/oven: CLOSE action, auto-closes so the
     player can never be stuck) -> cooking: meter fills with time AND
     with STIR/TOSS taps or canvas tap-drag, guaranteed to complete ->
     finishing (steam release / oven ding + tray out) -> complete.
     L8 runs two stages: frying, then simmering, same pieces. */
  var cook = { stage: 0, method: 'boiling', phase: 'adding', progress: 0,
    actions: 0, lidT: 0, autoT: 0, finishT: 0, swapT: 0, stirAmt: 0,
    stirAngle: 0, tossT: -1, brown: 0, lineStage: 0, whistleT: 0,
    sizzleT: 0, camOff: new THREE.Vector3(), camOffTarget: new THREE.Vector3(),
    lookOff: new THREE.Vector3(), lookOffTarget: new THREE.Vector3() };
  var COOK_CAM = {
    boiling:  { pos: [0, 0, 0],        look: [0, 0, 0] },
    frying:   { pos: [0, -0.35, 0.25], look: [0, 0.05, 0] },
    pan:      { pos: [0, -0.3, 0.2],   look: [0, 0.05, 0] },
    pressure: { pos: [0, 0.25, 0.35],  look: [0, 0.25, 0] },
    simmering:{ pos: [0, -0.15, 0.15], look: [0, 0.08, 0] },
    oven:     { pos: [0, -1.15, 0.85], look: [0, 0.35, -0.25] }
  };
  function cookSurfaceY() {
    return cook.method === 'frying' ? 0.46 : cook.method === 'pan' ? 0.49
      : cook.method === 'oven' ? 0.44 : cook.method === 'pressure' ? 0.82
      : cook.method === 'simmering' ? 0.68 : WATER_Y;
  }
  function cookPieceY() {
    return cook.method === 'oven' ? 0.56 : cook.method === 'frying' ? 0.62
      : cook.method === 'pan' ? 0.64 : cook.method === 'pressure' ? 0.86
      : cook.method === 'simmering' ? 0.8 : WATER_Y + 0.15;
  }
  function updateCookHud() {
    var hud = $('cook-hud'); if (!hud) return;
    var inD = sceneMode === 'cook' && state !== 'complete';
    hud.classList.toggle('hidden', !inD);
    if (!inD) { setCookActionBtn(null); return; }
    var stages = levelDef().methods.length;
    $('cook-method').textContent = METHODS[cook.method].label +
      (stages > 1 ? ' ' + (cook.stage + 1) + '/' + stages : '');
    var pct = Math.round(clamp(cook.progress, 0, 1) * 100);
    $('cook-meter-fill').style.width = pct + '%';
    $('cook-meter-pct').textContent =
      cook.phase === 'adding' ? actualCount('pot') + '/' + totalPieces() + ' in'
      : pct + '%';
    if (cook.phase === 'action' || cook.phase === 'cooking')
      setCookActionBtn(cook.phase === 'cooking' &&
        (cook.method === 'pressure' || cook.method === 'oven')
        ? 'WAIT…' : METHODS[cook.method].verb);
    else setCookActionBtn(null);
  }
  function setCookActionBtn(label) {
    var b = $('btn-cook-action'); if (!b) return;
    if (!label) { b.classList.add('hidden'); return; }
    b.textContent = label;
    b.classList.remove('hidden');
    b.disabled = label.indexOf('WAIT') >= 0;
  }
  function speakCooking() {
    var inPot = pieces.filter(function (q) { return q.state === 'pot'; });
    var pool = inPot.length ? inPot : pieces;
    if (!pool.length) return false;
    var q = pool[Math.floor(Math.random() * pool.length)];
    setVoiceFor(q);
    return CVKAudio.speak(q.def.id, 'cooking');
  }
  function setupCookMethod(stage) {
    cook.stage = stage;
    cook.method = levelDef().methods[stage];
    cook.phase = 'adding'; cook.progress = 0; cook.actions = 0;
    cook.lidT = 0; cook.finishT = 0; cook.swapT = 0; cook.stirAmt = 0;
    cook.tossT = -1; cook.lineStage = 0; cook.whistleT = 0.6;
    Object.keys(methodGroups).forEach(function (k) {
      methodGroups[k].visible = k === cook.method;
    });
    if (stoveHobGroup) stoveHobGroup.visible = cook.method !== 'oven';
    if (cookUtensil) cookUtensil.visible = false;
    if (cookRefs.spoonHead) {
      cookRefs.spoonHead.visible = cook.method !== 'frying';
      cookRefs.spatHead.visible = cook.method === 'frying';
    }
    var cam = COOK_CAM[cook.method] || COOK_CAM.boiling;
    cook.camOffTarget.set(cam.pos[0], cam.pos[1], cam.pos[2]);
    cook.lookOffTarget.set(cam.look[0], cam.look[1], cam.look[2]);
    // sauce / liquid tinted by the dish's own juices
    var tint = WATER_JUICY.clone();
    if (cookRefs.sauce) cookRefs.sauce.material.color
      .copy(col(0x6e1f0e)).lerp(tint, 0.22);
    if (cookRefs.simLiquid) cookRefs.simLiquid.material.color
      .copy(col(0x7a3c16)).lerp(tint, 0.25);
    if (cookRefs.presLiquid) cookRefs.presLiquid.material.color
      .copy(col(0x5c1f2a)).lerp(tint, 0.3);
    applyCookTransforms(0);
    updateCookHud();
  }
  function applyCookTransforms(dt) {
    // pressure lid: leaning open at left -> locked on top (arc)
    if (cookRefs.presLid && methodGroups.pressure.visible) {
      var t = smooth(cook.lidT);
      cookRefs.presLid.position.set(lerp(-1.95, 0, t),
        lerp(0.1, 0, t) + Math.sin(t * Math.PI) * 0.55, lerp(1.15, 0, t));
      cookRefs.presLid.rotation.set(0, lerp(0.4, 0, t), lerp(1.12, 0, t));
      if (cookRefs.presPin)
        cookRefs.presPin.position.y = 1.3 + cook.progress * 0.07;
      if (cookRefs.whistleCap)
        cookRefs.whistleCap.rotation.y += dt * cook.progress * 9;
    }
    // oven door swings open on its side hinge; tray slides out at end
    if (cookRefs.ovenDoor && methodGroups.oven.visible) {
      cookRefs.ovenDoor.rotation.y = lerp(1.62, 0, smooth(cook.lidT));
      var slide = cook.phase === 'finishing' || state === 'complete'
        ? smooth(clamp(cook.finishT / 1.1, 0, 1)) : 0;
      if (cookRefs.ovenTray)
        cookRefs.ovenTray.position.z = slide * 0.85;
      if (cookRefs.ovenLight)
        cookRefs.ovenLight.intensity = 2.5 + cook.progress * 4.5 +
          Math.sin(elapsed * 7) * 1.2;
      if (cookRefs.ovenBack)
        cookRefs.ovenBack.material.emissiveIntensity =
          0.45 + cook.progress * 0.75;
      if (cookRefs.doorWin)
        cookRefs.doorWin.material.emissiveIntensity =
          0.35 + cook.progress * 0.8;
      (cookRefs.coils || []).forEach(function (c, i) {
        c.material.opacity = 0.55 + 0.4 * Math.abs(
          Math.sin(elapsed * 2.2 + i * 1.1)) * (0.4 + cook.progress);
      });
      (cookRefs.shimmer || []).forEach(function (sh, i) {
        sh.material.opacity = (0.025 + cook.progress * 0.06) *
          (0.6 + 0.4 * Math.sin(elapsed * 5 + i * 2.1));
        sh.position.x = Math.sin(elapsed * 3.1 + i * 2.4) * 0.09;
        sh.rotation.z = Math.sin(elapsed * 4.3 + i) * 0.06;
      });
      if (cookRefs.ovenDialMark)
        cookRefs.ovenDialMark.rotation.z = -cook.progress * 2.4;
    }
    // utensil orbits the vessel while stirring / tossing
    if (cookUtensil) {
      var showU = sceneMode === 'cook' &&
        (cook.phase === 'cooking' || cook.phase === 'action') &&
        cook.method !== 'pressure' && cook.method !== 'oven';
      cookUtensil.visible = !!showU;
      if (showU) {
        cook.stirAngle += dt * (1.6 + cook.stirAmt * 5.5);
        var r = 0.52;
        cookUtensil.position.set(POT_POS.x + Math.cos(cook.stirAngle) * r,
          cookSurfaceY() + 0.16 + Math.sin(elapsed * 3) * 0.03,
          POT_POS.z + Math.sin(cook.stirAngle) * r);
        cookUtensil.rotation.y = -cook.stirAngle;
        cookUtensil.rotation.z = Math.sin(elapsed * 2.4) * 0.08;
      }
    }
  }
  function beginCookPhase() {
    var m = cook.method;
    cook.progress = 0; cook.lineStage = 0;
    if (m === 'pressure' || m === 'oven') {
      cook.phase = 'action'; cook.autoT = 6; // auto-close: never stuck
      setInstruction(m === 'pressure'
        ? 'All in! Tap CLOSE LID! ' : 'All on the tray! Tap CLOSE DOOR! ');
    } else {
      cook.phase = 'cooking';
      setInstruction(METHODS[m].cookText + ' ');
    }
    if (CVKAudio.cookLoop) CVKAudio.cookLoop(m, true);
    else CVKAudio.boilingLoop(true);
    speakCooking();
    cryTimer = Math.max(cryTimer, 2.2);
    updateCookHud();
  }
  function cookAction() {
    if (state !== 'transfer') return false;
    if (cook.phase === 'action') {
      cook.phase = 'closing'; cook.autoT = 0;
      if (CVKAudio.clank) CVKAudio.clank();
      setInstruction(cook.method === 'pressure'
        ? 'Lid locked! Pressure building… ' : 'Door closed! Baking… ');
      buzz(30); addShake(0.18, 'cook-close');
      speakCooking();
      updateCookHud();
      return true;
    }
    if (cook.phase !== 'cooking') return false;
    cook.actions++;
    cook.progress = clamp(cook.progress + 0.13, 0, 1);
    cook.stirAmt = 1;
    if (cook.method === 'frying') cook.tossT = 0;
    pieces.forEach(function (q) {
      if (q.state === 'pot') q.reactT = Math.max(q.reactT, 0.85);
    });
    if (CVKAudio.stir) CVKAudio.stir(cook.method);
    if (cook.method === 'frying' || cook.method === 'pan') {
      if (CVKAudio.sizzle) CVKAudio.sizzle();
      for (var i = 0; i < qCount(10); i++) {
        var a = Math.random() * Math.PI * 2, rr = Math.random() * 0.95;
        spawnDrop(POT_POS.x + Math.cos(a) * rr, cookSurfaceY() + 0.08,
          POT_POS.z + Math.sin(a) * rr, (Math.random() - 0.5) * 0.7,
          0.9 + Math.random() * 0.9, (Math.random() - 0.5) * 0.7,
          0.22 + Math.random() * 0.25, 0xffc37a, false, cookSurfaceY());
      }
    }
    if (cook.actions % 3 === 0) speakCooking();
    buzz(14);
    updateCookHud();
    return true;
  }
  function finishCookStage() {
    if (cook.stage < levelDef().methods.length - 1) {
      cook.phase = 'stageSwap'; cook.swapT = 0;
      setInstruction('Now simmer them gently… ');
      if (CVKAudio.cookLoop) CVKAudio.cookLoop(cook.method, false);
      speakCooking(); updateCookHud();
      return;
    }
    cook.phase = 'finishing'; cook.finishT = 0;
    if (cook.method === 'pressure') {
      setInstruction('Steam released! Opening… ');
      if (CVKAudio.whistle) CVKAudio.whistle(true);
      for (var i = 0; i < 16; i++)
        spawnSteamAt(POT_POS.x + 0.42, 1.62, POT_POS.z + 0.18, 1.6);
      addShake(0.3, 'pressure-release');
    } else if (cook.method === 'oven') {
      setInstruction('Ding! Tray coming out… ');
      if (CVKAudio.ding) CVKAudio.ding();
    } else {
      setInstruction(levelDef().name + ' is ready… ');
    }
    if (CVKAudio.cookLoop) CVKAudio.cookLoop(cook.method, false);
    speakCooking(); updateCookHud();
  }
  function applyBrowning() {
    var brownable = cook.method === 'frying' || cook.method === 'pan' ||
      cook.method === 'oven';
    cook.brown = brownable ? cook.progress : cook.brown;
    levelDef().items.forEach(function (id) {
      var mats = INGREDIENTS[id]._mats; if (!mats) return;
      var b = clamp(cook.brown, 0, 1);
      mats.skin.color.setRGB(1 - b * 0.34, 1 - b * 0.46, 1 - b * 0.52);
      mats.flesh.color.setRGB(1 - b * 0.2, 1 - b * 0.32, 1 - b * 0.42);
    });
  }
  function resetBrowning() {
    cook.brown = 0;
    Object.keys(INGREDIENTS).forEach(function (id) {
      var mats = INGREDIENTS[id]._mats; if (!mats) return;
      mats.skin.color.setRGB(1, 1, 1);
      mats.flesh.color.setRGB(1, 1, 1);
    });
  }

  /* Smooth fade+camera transition to the SEPARATE cooking scene. */
  function beginTransition() {
    state = 'transition'; transitionT = 0; transitionSwapped = false;
    setSequence('D');
    knifeHeld = false;
    updateCollectCounter(false);
    setupCookMethod(0);
    setInstruction('To the ' + METHODS[cook.method].vessel + '… ');
    CVKAudio.bubbleStart(); CVKAudio.steamHiss();
    if (CVKAudio.cookLoop) CVKAudio.cookLoop(cook.method, true);
    else CVKAudio.boilingLoop(true);
  }
  function traySlotFor(i, n, piece) {
    var center = cookBowlCenterFor(i, n);
    if (piece) piece.slotCenter = center.clone();
    var rot = piece ? new THREE.Euler(BASE_TILT, piece.side * 0.12, 0) : null;
    return piece ? groupPosForCenter(piece, center, piece.scaleTarget, rot) : center;
  }
  function trayOrder() { // eyes first (top quarters), then mouth halves
    return pieces.slice().sort(function (a, b) {
      return (a.vert === 'top' ? 0 : 1) - (b.vert === 'top' ? 0 : 1) || a.ingIdx - b.ingIdx;
    });
  }
  function swapToCooking() {
    sceneMode = 'cook'; camCollect = 0;
    cutGroup.visible = false; cookGroup.visible = true; fridgeGroup.visible = false;
    knife.visible = false; rightHand.visible = false; rightForearm.group.visible = false;
    leftHand.visible = false; leftForearm.group.visible = false;
    collectBowl.visible = false; cutBowl.visible = false; if (waitTray) waitTray.visible = false;
    if (trayGroup) trayGroup.visible = false; // bowl replaces the tray
    cookBowlOpacity = 1; cookBowl.setOpacity(1);
    cookBowl.position.set(0, 0.54, 2.04);
    cookBowl.scale.setScalar(totalPieces() > 8 ? 1.18 : 1);
    tears.forEach(function (t) { t.active = false; t.mesh.visible = false; });
    drops.forEach(function (d) { if (d.isJuice) { d.active = false; d.mesh.visible = false; } });
    // board juice puddles PERSIST (registry): counter stains into D,
    // fading naturally; only a level reset clears them.
    GameState.activePuddles().forEach(function (pd) {
      pd.active = false; pd.mesh.visible = false; }); // no board stains in D
    var n = totalPieces();
    trayOrder().forEach(function (p, i) {
      // SAME objects arc held-bowl -> cooking-bowl slots during the
      // transition (animated in updateKnifeAndHands): no teleport,
      // no scale snap, rotation/emotion/personality preserved.
      GameState.setEntityState(p, 'trayTravel');
      p.scaleTarget = n > 8 ? 0.48 : n > 4 ? 0.6 : 0.88;
      p.potSlotIndex = -1; p.potCenter = null; p.claims.cookBowl = i;
      p.slot.copy(traySlotFor(i, n, p)); p.restY = p.slot.y;
      p.travelFrom = p.group.position.clone();
      p.travelRotFrom = p.group.rotation.clone();
      p.slotRot.set(BASE_TILT, p.side * 0.12, 0);
      p.vel.set(0, 0, 0);
    });
    boiling = 0.6;
    setupCookMethod(0);
  }
  function nextTrayPiece() {
    var order = trayOrder();
    for (var i = 0; i < order.length; i++) if (order[i].state === 'tray') return order[i];
    return null;
  }
  function potSlotFor(i, n, piece) {
    var center = potCenterFor(i, n);
    if (piece) {
      piece.potCenter = center.clone();
      var rot = new THREE.Euler(BASE_TILT, piece.side * 0.12, 0);
      return groupPosForCenter(piece, center, piece.scaleTarget, rot);
    }
    return center;
  }
  function dropIntoPot(piece) {
    if (piece.state === 'pot' || piece.state === 'falling') return;
    // claim the lowest UNUSED pot slot: two pieces can never share one,
    // even with tap-spam / multiple pieces falling at once
    var used = {};
    pieces.forEach(function (q) {
      if ((q.state === 'pot' || q.state === 'falling') && q.potSlotIndex >= 0)
        used[q.potSlotIndex] = true;
    });
    var slotIdx = 0;
    while (used[slotIdx]) slotIdx++;
    piece.potSlotIndex = slotIdx;
    GameState.setEntityState(piece, 'falling');
    piece.claims.pot = slotIdx;
    piece.potTarget = potSlotFor(slotIdx, totalPieces(), piece);
    setVoiceFor(piece);
    piece.fallFrom = piece.group.position.clone();
    piece.fallT = 0;
    selectedPiece = null; dragPiece = null;
    setInstruction('In goes the ' + piece.def.name.toLowerCase() + '… ');
    if (!CVKAudio.speak(piece.def.id, 'cooking'))
      CVKAudio.panicCry(piece.personality.whimperPitch);
  }
  function landInPot(piece) {
    GameState.setEntityState(piece, 'pot');
    piece.juiceState.wetness = 1;
    setEmotion(piece, 'crying');
    piece.reactT = 1;
    buzz(22); addShake(0.34, 'cooking-splash');
    GameState.syncCounts();
    // liquid tint blended from the ACTUAL entities now in the vessel
    WATER_JUICY.setRGB(0, 0, 0);
    var inPotNow = pieces.filter(function (q) { return q.state === 'pot'; });
    inPotNow.forEach(function (q) {
      var c = new THREE.Color(q.juiceState.color).convertSRGBToLinear();
      WATER_JUICY.r += c.r / inPotNow.length;
      WATER_JUICY.g += c.g / inPotNow.length;
      WATER_JUICY.b += c.b / inPotNow.length;
    });
    waterTint = clamp(inPotNow.length * 1.08 / totalPieces(), 0, 1);
    var sy = cookSurfaceY(), px = piece.group.position.x,
        pz = piece.group.position.z;
    if (cook.method === 'boiling' || cook.method === 'simmering' ||
        cook.method === 'pressure') {
      spawnSplash(px, sy + 0.04, pz, 26);
      spawnRing(px, pz, true); spawnRing(px, pz, false);
      spawnJuiceFoam(px, pz, piece.def.juice, 9);
      for (var i = 0; i < 9; i++) spawnBubble(true);
      CVKAudio.splash(potCount);
    } else if (cook.method === 'frying' || cook.method === 'pan') {
      // hot oil / sauce: sizzle burst, no water splash
      for (var k = 0; k < qCount(22); k++) {
        var a = Math.random() * Math.PI * 2;
        spawnDrop(px, sy + 0.1, pz, Math.cos(a) * (0.3 + Math.random() * 0.6),
          1.0 + Math.random() * 1.1, Math.sin(a) * (0.3 + Math.random() * 0.6),
          0.24 + Math.random() * 0.3, 0xffc37a, false, sy);
      }
      spawnJuiceFoam(px, pz, piece.def.juice, 5);
      if (CVKAudio.sizzle) CVKAudio.sizzle(); else CVKAudio.splash(potCount);
    } else { // oven tray: soft thud + heat shimmer puff
      if (CVKAudio.clank) CVKAudio.clank(); else CVKAudio.splash(potCount);
    }
    spawnJuiceAt(px, sy + 0.12, pz, 16, 0.65, piece.def.juice, 'cooking');
    for (var j = 0; j < 8; j++) spawnSteam();
    CVKAudio.cookingYelp(piece.personality.whimperPitch);
    CVKAudio.steamHiss();
    if (CVKAudio.cookLoop) CVKAudio.cookLoop(cook.method, true);
    cryTimer = Math.max(cryTimer, 1.8);
    updateCollectCounter(true);
    var inPot = actualCount('pot');
    if (inPot >= totalPieces()) beginCookPhase();
    else {
      setInstruction(METHODS[cook.method].addText + ' ' +
        inPot + '/' + totalPieces() + ' ');
      updateCookHud();
    }
  }
  function completeLevel() {
    state = 'complete';
    buzz([40, 60, 40, 60, 90]);
    if (!levelDef().bonus)
      unlockedLevel = Math.max(unlockedLevel,
        Math.min(levelIndex + 1, MAIN_LEVEL_COUNT - 1));
    saveProgress();
    setInstruction(levelDef().name + ' is ready… ');
    pieces.forEach(function(q){ q.location = 'done'; setEmotion(q, 'sad'); });
    GameState.syncCounts();
    burstConfetti();
    if (CVKAudio.cookLoop) CVKAudio.cookLoop(cook.method, false);
    CVKAudio.boilingLoop(false); CVKAudio.fanfare();
    setCookActionBtn(null);
    var chud = $('cook-hud'); if (chud) chud.classList.add('hidden');
    var secs = Math.max(1, Math.round(elapsed - levelStartAt));
    var par = 55 + totalPieces() * 9;
    var stars = secs <= par ? 3 : secs <= par * 1.7 ? 2 : 1;
    lastComplete = { level: levelIndex, seconds: secs, stars: stars,
      pieces: totalPieces(), method: cook.method,
      methods: levelDef().methods.slice() };
    if (stars > (bestStars[levelIndex] || 0)) {
      bestStars[levelIndex] = stars; saveProgress();
    }
    $('complete-title').textContent = levelDef().name + ' Complete!';
    $('complete-text').textContent = METHODS[cook.method].doneText;
    var cs = $('complete-stars'), starHtml2 = '';
    for (var si3 = 0; si3 < 3; si3++)
      starHtml2 += '<svg class="ic' + (si3 < stars ? ' on' : '') +
        '"><use href="#i-star"/></svg>';
    if (cs) cs.innerHTML = starHtml2;
    var cst = $('complete-stats');
    if (cst) cst.innerHTML = '<span>' + levelDef().name + '</span><span>' +
      methodLabel(levelDef()) + '</span><span>' +
      totalPieces() + ' pieces</span><span>' +
      Math.floor(secs / 60) + ':' + ('0' + (secs % 60)).slice(-2) + '</span>';
    $('btn-next').classList.toggle('hidden',
      !!levelDef().bonus || levelIndex >= MAIN_LEVEL_COUNT - 1);
    setTimeout(function () {
      if (state !== 'complete') return;
      $('banner-complete').classList.remove('hidden');
      instructionEl.classList.add('hidden');
      $('progress').classList.add('hidden');
      $('collect-counter').classList.add('hidden');
    }, 1500);
  }
  function resetGame() {
    var wasStart = state === 'start';
    cuts = 0; cutIndex = 0; fridgeCatchPiece = null; updateProgress();
    GameState.level = levelIndex; GameState.recipe = levelDef().name;
    WATER_JUICY.setRGB(0,0,0);
    levelDef().items.forEach(function(id){ var c=new THREE.Color(INGREDIENTS[id].juice);
      WATER_JUICY.r+=c.r/levelDef().items.length; WATER_JUICY.g+=c.g/levelDef().items.length; WATER_JUICY.b+=c.b/levelDef().items.length; });
    cryTimer = 0; knifeHeld = false; chopT = -1; potCount = 0;
    cook.stage = 0; cook.method = levelDef().methods[0];
    cook.phase = 'adding'; cook.progress = 0; cook.actions = 0;
    cook.lidT = 0; cook.finishT = 0; cook.stirAmt = 0; cook.tossT = -1;
    resetBrowning();
    Object.keys(methodGroups).forEach(function (k) {
      methodGroups[k].visible = k === cook.method;
    });
    if (stoveHobGroup) stoveHobGroup.visible = cook.method !== 'oven';
    if (cookUtensil) cookUtensil.visible = false;
    var _ch = $('cook-hud'); if (_ch) _ch.classList.add('hidden');
    setCookActionBtn(null);
    if (CVKAudio.cookLoop) CVKAudio.cookLoop(cook.method, false);
    boiling = 0; boilTimer = 0; waterTint = 0; setDownT = -1;
    sceneMode = 'fridge'; camBlend = 0; camFridge = 1; camCollect = 0;
    camPush = 0; camParX = 0; camParY = 0; shakeTrauma = 0; shakeAmpNow = 0;
    shakeEvents = {}; collectElapsed = 0; chaosStats = null;
    fridgeStats = { dodges: 0, shuffles: 0, fearReactions: 0 };
    _prevCamPos = null; _prevCamDir = null; // restart cut is behind overlay
    camTrack = { maxStep: 0, maxSpeed: 0, maxAngDeg: 0, maxAngSpeed: 0,
      samples: 0 };
    transitionT = -1; toCutT = -1; placingT = -1; nextIngT = -1;
    placingPiece = null; fridgeCatchPiece = null;
    collectIntroT = -1; collectDoneT = -1; catchAnim = null; pendingCatch = false; collectCount = 0;
    doorAngle = 0; doorT = 0; checklistChecked = false;
    fridgeDodgeCount = 0; fridgeDodgeCooldown = 0; fridgeHopT = -1;
    fridgeCatchT = -1; fridgeGasped = false; bowlBob = 0;
    if (fridgeDoor) fridgeDoor.rotation.y = 0;
    if (fridgeLight) fridgeLight.intensity = 0;
    if (fridgeLampMat) fridgeLampMat.emissiveIntensity = 0.05;
    if (fridgeBackMat) fridgeBackMat.emissiveIntensity = 0.04;
    if (CVKAudio.fridgeHum) CVKAudio.fridgeHum(false);
    if (CVKAudio.boilingLoop) CVKAudio.boilingLoop(false);
    cutDurations = [0, 0]; chopProg = 0; chopContact = false;
    aimOffset = 0; cutOffsetLocked = 0; lastCutInfo = null;
    contactFiredAt = -1; splitFiredAt = -1; juiceSpawnNearBlade = 0;
    guideGroup.visible = false;
    rightHand.userData.setPose('fridgeReach', HAND_POSES.fridgeReach.curl,
      HAND_POSES.fridgeReach.thumb, HAND_POSES.fridgeReach.spread);
    leftHand.userData.setPose('bowlHold', HAND_POSES.bowlHold.curl,
      HAND_POSES.bowlHold.thumb, HAND_POSES.bowlHold.spread);
    fridgeGroup.visible = true; cutGroup.visible = false; cookGroup.visible = false;
    knife.visible = false; rightHand.visible = false; rightForearm.group.visible = false;
    leftHand.visible = false; leftForearm.group.visible = false;
    collectBowl.visible = false; cutBowl.visible = false;
    if (waitTray) waitTray.visible = false;
    if (trayRing) trayRing.visible = false;
    cookBowlOpacity = 1; cookBowl.setOpacity(1);
    cookBowl.position.set(0, 0.54, 2.04); cookBowl.scale.setScalar(1);
    collectBowl.scale.setScalar(1); cutBowl.scale.setScalar(1.22);
    fridgeBowl.visible = true; fridgeBowl.position.set(0.7, -0.08, 1.48);
    fridgeBowl.scale.setScalar(1);
    selectedPiece = null; dragPiece = null; camZoom = 0; camPanX = 0;
    emo.fear = emo.worried = emo.mouthOpen = emo.tearBead = 0; emo.cheek = 0.3;
    knife.position.copy(KNIFE_REST.pos); knife.quaternion.copy(KNIFE_REST.quat);
    rightHand.position.copy(RIGHT_REST_POS); rightHand.quaternion.copy(RIGHT_REST_QUAT);
    knifeTarget.copy(KNIFE_HOVER);
    [tears, drops, bubbles, steam, confetti, rings, mist, juiceFoam].forEach(function (pool) {
      pool.forEach(function (o) { o.active = false; o.mesh.visible = false; });
    });
    puddles.forEach(function (pd) { pd.active = false; pd.mesh.visible = false; });
    Object.keys(juiceEvents).forEach(function (k) { juiceEvents[k] = 0; });
    juiceByColor = {}; juiceMaxOpacity = 0;
    if (potGlow) potGlow.material.opacity = 0.55;
    var fade = $('fade'); if (fade) fade.style.opacity = '0';
    buildChecklist();
    // v4.2.1: PLAY from menu reuses the already-spawned menu ingredients
    // (respawn disposed/rebuilt every mesh + texture upload = PLAY lag).
    var reuseWhole = wasStart && spawnedLevel === levelIndex &&
      pieces.length === levelDef().items.length &&
      pieces.every(function (q) { return q.kind === 'whole'; });
    if (reuseWhole) {
      Object.keys(checkedSet).forEach(function (k) { delete checkedSet[k]; });
      pieces.forEach(function (q) {
        GameState.setEntityState(q, 'fridge');
        q.collected = false; q.cooking = false;
        q.group.position.copy(q.home); q.group.rotation.set(-0.14, 0, 0);
        q.dodgeCount = 0; q.dodgeCooldown = 0; q.hopT = -1;
        q.scaleFactor = q.scaleTarget =
          levelDef().items.length >= 4 ? 0.82 : 0.95;
        GameState.continuity.prev[q.id] = q.group.position.clone();
      });
      GameState.syncCounts();
    } else spawnWhole(); // all level ingredients back on fridge shelves
    $('banner-complete').classList.add('hidden');
    $('btn-cut').classList.add('hidden');
    $('progress').classList.add('hidden');
    $('collect-counter').classList.add('hidden');
    updateChecklist(false);
    if (wasStart) { state = 'start'; renderLevelCards(); return; }
    instructionEl.classList.remove('hidden');
    $('checklist').classList.remove('hidden');
    state = 'fridgeClosed';
    setSequence('A');
    updateCollectCounter(false);
    enterFridgeClosed();
  }

  /* ================= Sequences A + C logic ================= */
  var RIGHT_FREE_POS = new THREE.Vector3(0.92, 0.64, 1.52);
  var RIGHT_COLLECT_ANCHOR = new THREE.Vector3(3.1, 0.35, 1.55);
  var LEFT_COLLECT_ANCHOR = new THREE.Vector3(-2.6, -0.3, 3.1);
  var HAND_BOWL_QUAT = quatFromXZ(new THREE.Vector3(-0.8, 0, 0.45),
                                  new THREE.Vector3(0.55, 0.8, -0.2)); // fingers up under bowl rim
  var seqFlags = {};
  var bowlPosC = BOWL_C_POS.clone();
  var collectIntroFrom = { hand: new THREE.Vector3(), knife: new THREE.Vector3() };
  var BOWL_C_OFFSETS = [[-0.27, 0.16, -0.2], [0.27, 0.16, -0.2],
                        [-0.27, 0.24, 0.24], [0.27, 0.24, 0.24]];
  function poseArm(fa, hand, anchor) {
    _wrist.copy(hand.userData.wristLocal).applyQuaternion(hand.quaternion).add(hand.position);
    poseForearm(fa, _wrist, anchor);
  }
  function setGripBoth(right, left) {
    // Pose driver (updateGrip) owns hand poses now; sequence code only
    // records the intended grip amount so poses never fight per-frame.
    if (right != null) gripAmount = right;
  }
  /* ---- Sequence A ---- */
  var doorOpenedAtMs = 0, fridgeCatchAtMs = 0;
  var fridgeClosedAtMs = 0, fridgeLineDone = false;
  /* v4.2.2 GUARANTEED FRIDGE: Sequence A auto-opens after 0.6s of
     WALL-CLOCK time (setTimeout, independent of frame rate), with a big
     HTML OPEN FRIDGE button as backup. No tap can be missed/intercepted
     because no tap is required. */
  function enterFridgeClosed() {
    state = 'fridgeClosed';
    fridgeClosedAtMs = performance.now();
    fridgeLineDone = false;
    setOpenFridgeBtn(true);
    setInstruction('The fridge is opening… ');
    applyPerfLite();
    setTimeout(function () {
      if (state === 'fridgeClosed' && !paused) openFridge();
    }, 600);
  }
  function finishFridgeOpen() {
    if (state !== 'fridgeOpening') return;
    doorT = 1; doorAngle = -1.82;
    if (fridgeDoor) fridgeDoor.rotation.y = doorAngle;
    state = 'fridgeOpen';
    setOpenFridgeBtn(false);
    var f0 = fridgePieces()[0];
    if (f0) {
      setInstruction(levelDef().items.length > 1
        ? 'Catch them all: ' + levelDef().items.map(function(id){return INGREDIENTS[id].name;}).join(' + ')
        : 'Tap the ' + f0.def.name.toLowerCase() + ' to catch it! ');
      if (!fridgeLineDone) {
        fridgeLineDone = true;
        // first ingredient speaks 0.5s after the door is open
        setTimeout(function () {
          if (state !== 'fridgeOpen' && state !== 'fridgeCatch') return;
          setVoiceFor(f0);
          CVKAudio.speak(f0.def.id, 'fridge');
        }, 500);
      }
    }
    applyPerfLite();
  }
  function openFridge() {
    if (state !== 'fridgeClosed') return false;
    if (fridgeHandleGlow) fridgeHandleGlow.visible = false;
    state = 'fridgeOpening'; doorT = 0; fridgeGasped = false; seqFlags.mist = false;
    doorOpenedAtMs = performance.now(); // wall clock: door opens in 0.8s
    // of REAL time even at 5fps (game-time door = slow-motion freeze)
    CVKAudio.unlock();
    CVKAudio.fridgeOpen(); CVKAudio.mistHiss();
    buzz(22);
    setInstruction('He sees you… ');
    // forced open at 1.2s wall-clock even if frames drop to zero
    setTimeout(function () { finishFridgeOpen(); }, 1200);
    return true;
  }
  function fridgeTireFactor(q){ return q && q.dodgeCount >= q.def.rig.tireAfter ? 0.45 : 1; }
  function dodgeFridgePiece(q, dirSign) {
    if (!q || state !== 'fridgeOpen' || q.hopT >= 0 || q.dodgeCooldown > 0) return false;
    var amp = 0.34 * q.def.dodge * q.def.rig.dodgeAmp * (q.dodgeCount >= q.def.rig.tireAfter ? 0.65 : 1);
    var targetX = clamp(q.group.position.x + dirSign * amp,
      q.home.x - 0.34, q.home.x + 0.34);
    if (Math.abs(targetX - q.group.position.x) < 0.16)
      targetX = clamp(q.home.x - dirSign * amp, q.home.x - 0.34, q.home.x + 0.34);
    q.hopFrom.copy(q.group.position);
    q.hopTo.set(targetX, q.home.y, q.home.z);
    q.hopT = 0; q.dodgeCount++;
    q.dodgeCooldown = (q.dodgeCount >= q.def.rig.tireAfter ? 1.7 : 0.95) / (q.def.dodge * q.def.rig.dodgeSpeed);
    fridgeDodgeCount++; fridgeStats.dodges++;
    q.squashV -= 2.4;
    cryTimer = Math.max(cryTimer, 1.4);
    burstTearsFromEyes([q], 2, 0.55);
    setVoiceFor(q);
    if (!CVKAudio.voiceBusy()) CVKAudio.escapeCry(q.personality.whimperPitch);
    setInstruction(q.dodgeCount >= q.def.rig.tireAfter ? "The " + q.def.name.toLowerCase() + " is tired… catch it! "
      : 'Catch the ' + q.def.name.toLowerCase() + '! ');
    return true;
  }
  function dodgeFridgePotato(dirSign){ return dodgeFridgePiece(fridgePieces()[0], dirSign); }
  function catchFridgePiece(q) {
    if (state !== 'fridgeOpen' || !q || q.state !== 'fridge') return false;
    state = 'fridgeCatch'; fridgeCatchT = 0; fridgeCatchPiece = q;
    fridgeCatchAtMs = performance.now();
    GameState.setEntityState(q, 'catching');
    q.bowlASlotIndex = actualCount('bowlA') + actualCount('catching') - 1;
    q.claims.bowlA = q.bowlASlotIndex;
    fridgeCatchFrom.copy(q.group.position);
    fridgeHandFrom.copy(rightHand.position);
    seqFlags = { screamed: false, landed: false, closed: false };
    rightHand.visible = true; rightForearm.group.visible = true;
    rightHand.scale.setScalar(1.04);
    rightHand.position.set(2.05, 0.1, 2.7);
    rightHand.quaternion.copy(HAND_FRIDGE_QUAT);
    setVoiceFor(q);
    setInstruction('Got the ' + q.def.name.toLowerCase() + '…! ');
    return true;
  }
  function catchFridgePotato(q){ return catchFridgePiece(q || fridgePieces()[0]); }
  function beginToCutting() {
    state = 'toCutting'; toCutT = 0; toCutSwapped = false;
    setInstruction('To the cutting board… ');
  }
  function fridgeBowlSlotFor(i, n) {
    if (n <= 1) return new THREE.Vector3(0.7, 0.16, 1.48);
    if (n === 2) return new THREE.Vector3(0.7 + (i - 0.5) * 0.56, 0.16, 1.48);
    return gridCenter(i, 2, 2, 0.54, 0.42, 0.7, 0.16, 1.48, 0.05);
  }
  function bowlWaitPos(i, n) {
    if (n <= 1) return new THREE.Vector3(-0.82, 0.76, 1.74);
    if (n === 2) return new THREE.Vector3(-0.82 + (i - 0.5) * 0.62, 0.76, 1.74);
    return gridCenter(i, 2, 2, 0.58, 0.5, -0.82, 0.74, 1.74, 0.05);
  }
  function swapToCutting() {
    sceneMode = 'cut';
    fridgeGroup.visible = false; cutGroup.visible = true;
    knife.visible = true;
    knife.position.copy(KNIFE_REST.pos); knife.quaternion.copy(KNIFE_REST.quat);
    rightHand.visible = true; rightForearm.group.visible = true;
    rightHand.scale.setScalar(1.02);
    rightHand.position.copy(RIGHT_REST_POS); rightHand.quaternion.copy(RIGHT_REST_QUAT);
    cutBowl.visible = true; cutBowl.setOpacity(1);
    if (waitTray) waitTray.visible = levelDef().items.length > 1;
    cutBowl.position.set(-0.82, 0.54, 1.74); cutBowl.scale.setScalar(1.22);
    cutIndex = 0; cuts = 0; updateProgress(); aimOffset = 0;
    pieces.forEach(function (q, i) {
      // SAME objects arc fridge bowl -> cutting bowl during toCutting
      // (animated in updateSequences): no teleport/scale snap,
      // rotation/emotion/personality/juice preserved.
      GameState.setEntityState(q, 'waitingBowl');
      q.scaleTarget = 0.5;
      q.travelFrom = q.group.position.clone();
      q.travelRotFrom = q.group.rotation.clone();
      q.travelTo = bowlWaitPos(i, pieces.length);
      q.travelRotTo = new THREE.Euler(BASE_TILT,
        (q.def.id === 'carrot' || q.def.id === 'eggplant') ? 0.55 : 0.15, 0);
    });
    placingPiece = curPieces()[0];
    GameState.setEntityState(placingPiece, 'placingWait');
    $('checklist').classList.add('hidden');
    $('progress').classList.remove('hidden');
    setSequence('B');
  }
  function beginNextIngredient() {
    // quarters of finished ingredient -> waiting tray (top of board);
    // next whole arcs from bowl to board; knife stays held.
    state = 'nextIngredient'; nextIngT = 0;
    nextIngFrom = pieces.map(function(q){ return q.group.position.clone(); });
    cutIndex++; cuts = 0; updateProgress(); aimOffset = 0;
    placingPiece = curPieces()[0];
    GameState.setEntityState(placingPiece, 'placingWait');
    pieces.forEach(function (q) { q.rotFrom = q.group.rotation.clone(); });
    setShape(curDef()); setVoiceFor(placingPiece);
    setInstruction('Now cut the ' + curDef().name.toLowerCase() + '! ' +
      ' (' + (cutIndex + 1) + '/' + levelDef().items.length + ')');
    if (!CVKAudio.voiceBusy()) CVKAudio.mutter(placingPiece.personality.whimperPitch);
    cryTimer = Math.max(cryTimer, 1.6);
  }
  /* ---- Sequence C ---- */
  function beginCollect() {
    state = 'collectIntro'; collectIntroT = 0; collectCount = 0; catchAnim = null;
    knifeHeld = false;
    setSequence('C');
    $('progress').classList.add('hidden');
    $('collect-counter').classList.remove('hidden');
    updateCollectCounter(false);
    setInstruction('Catch the escaping pieces! ');
    collectIntroFrom.hand.copy(rightHand.position);
    collectIntroFrom.knife.copy(knife.position);
    leftHand.visible = true; leftForearm.group.visible = true;
    collectBowl.visible = true; collectBowl.setOpacity(1);
    cutBowl.visible = false; if (waitTray) waitTray.visible = false;
    bowlPosC.set(-1.9, 0.3, 2.6);
    collectBowl.position.copy(bowlPosC);
    // juice puddles from cutting PERSIST into Sequence C (registry):
    // refresh their life instead of clearing at the transition.
    GameState.activePuddles().forEach(function (pd) {
      pd.life = Math.max(pd.life, 24); });
    var nAll = totalPieces();
    collectElapsed = 0;
    chaosStats = { dirChanges: 0, darts: 0, edgeSeeks: 0, edgeApproaches: 0,
      avoidEvents: 0, collisions: 0, hops: 0, pauses: 0, maxSpeed: 0,
      outOfBounds: 0, speedCap: 0.46, countScale: nAll > 8 ? 0.62 :
        nAll > 4 ? 0.82 : 1 };
    // Pre-relax escape-start centres (separation + bowl-avoid + bounds)
    // BEFORE the intro travel, so pieces land legally and the first
    // collect frame never clamp/separation-snaps them (continuity).
    var escCenters = pieces.map(function (p, i) {
      return collectCenterFor(i, nAll); });
    var sepWant = nAll > 8 ? 0.52 : nAll > 4 ? 0.66 : 0.82;
    for (var iter = 0; iter < 80; iter++) {
      escCenters.forEach(function (c) {
        c.x = clamp(c.x, -1.02, 1.06); c.z = clamp(c.z, -1.52, 1.12);
        var bx = (c.x + 0.52) / 0.8, bz = (c.z - 1.5) / 0.68;
        if (bx * bx + bz * bz < 1)
          c.z = Math.min(c.z, 1.5 - 0.68 * Math.sqrt(Math.max(0, 1 - bx * bx)) - 0.02);
        if (c.x > 0.7 && c.z > 0.95) c.z = 0.95;
      });
      for (var a = 0; a < escCenters.length; a++)
        for (var b = a + 1; b < escCenters.length; b++) {
          var dx = escCenters[b].x - escCenters[a].x;
          var dz = escCenters[b].z - escCenters[a].z;
          var d = Math.hypot(dx, dz);
          if (d > 0.001 && d < sepWant) {
            var push = (sepWant - d) * 0.5;
            escCenters[a].x -= dx / d * push; escCenters[a].z -= dz / d * push;
            escCenters[b].x += dx / d * push; escCenters[b].z += dz / d * push;
          }
        }
    }
    pieces.forEach(function (p, i) {
      GameState.setEntityState(p, 'escape');
      p.juiceState.wetness = Math.min(1, p.juiceState.wetness + 0.15);
      p.scaleTarget = nAll > 8 ? 0.62 : nAll > 4 ? 0.8 : 1;
      var cCenter = escCenters[i];
      cCenter.y = BOARD_TOP + (p.def.restY - BOARD_TOP) * p.scaleTarget;
      p.escStart = groupPosForCenter(p, cCenter, p.scaleTarget,
        new THREE.Euler(BASE_TILT + (p.vert === 'top' ? 0.1 : -0.04), p.side * 0.18, 0));
      p.escFrom = p.group.position.clone();
      p.escRotFrom = p.group.rotation.clone();
      p.escAngle = p.seed * 1.37 + i * 1.7;
      p.wanderAngle = p.escAngle;
      p.escVX = 0; p.escVZ = 0; p.escSpeedNow = 0; p.escBurst = 1;
      p.escMode = 'slide';
      p.escModeTimer = 1.4 + (i % 5) * 0.55 + Math.random() * 1.2;
      p.dartTimer = 1.1 + i * 0.43 + Math.random() * 1.4;
      p.edgeTimer = 0; p.edgeCooldown = 2.2 + i * 0.61 + Math.random() * 2;
      p.edgeX = 0; p.edgeZ = 0; p.inEdgeBand = false; p.avoidActive = false;
      p.collCooldown = 0;
      p.escSpeed = (0.16 + (i % 5) * 0.02) * p.def.escape *
        p.def.rig.escapeSpeed * chaosStats.countScale;
      p.hopCooldown = 0.7 + i * 0.4;
      p.hopT = -1; p.dodges = 0;
      p.hopFrom = new THREE.Vector3(); p.hopTo = new THREE.Vector3();
      p.juiceTimer = 0.3 + i * 0.22; p.puddleTimer = 1.2 + i * 0.5;
      p.slideTimer = 0.6 + i * 0.37;
      p.bowlOffset = null;
    });
    cryTimer = Math.max(cryTimer, 2.2);
    if (!CVKAudio.voiceBusy() && pieces.length &&
        !CVKAudio.speak(pieces[0].def.id, 'escape'))
      CVKAudio.escapeCry(pieces[0].personality.whimperPitch);
    buzz(18);
  }
  function clampEscapeCenter(p) {
    var c = pieceVisualCenter(p);
    var cx = clamp(c.x, -1.02, 1.06), cz = clamp(c.z, -1.52, 1.12);
    // never slide under the held bowl (bottom-left) or the right hand
    var bx = (cx + 0.52) / 0.8, bz = (cz - 1.5) / 0.68;
    if (bx * bx + bz * bz < 1)
      cz = Math.min(cz, 1.5 - 0.68 * Math.sqrt(Math.max(0, 1 - bx * bx)) - 0.02);
    if (cx > 0.7 && cz > 0.95) cz = 0.95;
    p.group.position.x += cx - c.x;
    p.group.position.z += cz - c.z;
    return { x: cx, z: cz };
  }
  function triggerEscapeHop(p, awayX, awayZ) {
    if (p.state !== 'escape' || p.hopT >= 0 || p.hopCooldown > 0) return false;
    var tired = p.dodges >= p.def.rig.tireAfter;
    var len = Math.hypot(awayX, awayZ) || 1;
    var dist = tired ? p.def.rig.hopDist * 0.58 : p.def.rig.hopDist;
    p.hopFrom.copy(p.group.position);
    var cur = pieceVisualCenter(p);
    var dest = new THREE.Vector3(
      clamp(cur.x + awayX / len * dist, -1.02, 1.06), pieceRestY(p),
      clamp(cur.z + awayZ / len * dist, -1.52, 1.12));
    if (Math.hypot(dest.x - cur.x, dest.z - cur.z) < 0.14) { // cornered
      dest.x = clamp(cur.x * 0.3, -1.02, 1.06);
      dest.z = clamp(cur.z * 0.3, -1.52, 1.12);
    }
    var dbx = (dest.x + 0.52) / 0.8, dbz = (dest.z - 1.5) / 0.68;
    if (dbx * dbx + dbz * dbz < 1) // never hop under the held bowl
      dest.z = Math.min(dest.z,
        1.5 - 0.68 * Math.sqrt(Math.max(0, 1 - dbx * dbx)) - 0.04);
    if (chaosStats) chaosStats.hops++;
    p.hopTo.copy(groupPosForCenter(p, dest, p.scaleTarget));
    p.hopTo.y = pieceRestY(p);
    p.hopT = 0; p.dodges++;
    p.hopCooldown = tired ? 1.8 : 1.15 / p.def.rig.escapeSpeed;
    p.escAngle = Math.atan2(p.hopTo.z - p.hopFrom.z, p.hopTo.x - p.hopFrom.x);
    p.squashV -= 2.2;
    cryTimer = Math.max(cryTimer, 1.1);
    burstTearsFromEyes([p], 2, 0.5);
    setVoiceFor(p);
    if (!CVKAudio.voiceBusy()) CVKAudio.whimper(p.personality.whimperPitch);
    return true;
  }
  function catchPiece(p) {
    if (state !== 'collect' || !p || catchAnim) return false;
    if (p.state !== 'escape') {
      // resume guard: a caught piece with no animation gets re-carried
      var stuck = pieces.filter(function (q) { return q.state === 'caught'; })[0];
      if (!stuck) return false;
      p = stuck;
    }
    setEmotion(p, 'grabbed');
    p.scaleTarget = totalPieces() > 8 ? 0.42 : totalPieces() > 4 ? 0.55 : 0.75;
    // slot index frozen at grab time: landCatch increments the derived
    // count mid-animation, and recomputing the slot from it would move
    // the piece to the NEXT slot then snap it back (continuity bug)
    catchAnim = { piece: p, t: 0, from: p.group.position.clone(),
      slotIndex: collectCount,
      handFrom: rightHand.position.clone(), screamed: false, landed: false };
    GameState.setEntityState(p, 'caught');
    setInstruction('Grab him…! ');
    return true;
  }
  function nearestEscapePiece(clientX, clientY) {
    var best = null, bestD = 1e9;
    pieces.forEach(function (p) {
      if (p.state !== 'escape') return;
      var sp = toScreen(pieceVisualCenter(p));
      var d = Math.hypot(sp.x - clientX, sp.y - clientY);
      if (d < bestD) { bestD = d; best = p; }
    });
    return { piece: best, dist: bestD };
  }
  function poseBowlHand(dt) {
    // bowl hand sways/bobs naturally and leans subtly toward the action
    bowlBob = Math.max(0, bowlBob - dt * 2.2);
    var bounce = Math.sin(bowlBob * Math.PI) * 0.09;
    collectBowl.position.set(bowlPosC.x,
      bowlPosC.y + Math.sin(elapsed * 2.0) * 0.025 - bounce, bowlPosC.z);
    collectBowl.rotation.z = Math.sin(elapsed * 1.6) * 0.045;
    collectBowl.rotation.x = Math.cos(elapsed * 1.35) * 0.035;
    var bs = 1 + Math.sin(bowlBob * Math.PI) * 0.07;
    collectBowl.scale.set(bs, 1, bs);
    leftHand.position.set(collectBowl.position.x - 0.3,
      collectBowl.position.y - 0.24, collectBowl.position.z + 0.44);
    leftHand.quaternion.copy(HAND_BOWL_QUAT);
    poseArm(leftForearm, leftHand, LEFT_COLLECT_ANCHOR);
    // caught pieces peek/cry from inside the held bowl
    pieces.forEach(function (p) {
      if (p.state !== 'bowlC' || !p.bowlOffset) return;
      var bk = 1 - Math.exp(-14 * dt);
      p.group.position.x += (collectBowl.position.x + p.bowlOffset[0] - p.group.position.x) * bk;
      p.group.position.y += (collectBowl.position.y + p.bowlOffset[1] - p.group.position.y) * bk;
      p.group.position.z += (collectBowl.position.z + p.bowlOffset[2] - p.group.position.z) * bk;
      p.group.rotation.set(BASE_TILT + 0.12, p.side * 0.2,
        Math.sin(elapsed * 5 + p.seed) * 0.05);
    });
  }
  function updateEscape(dt, canCatch) {
    /* PHASE 6 CHAOS: steering-based escaping. Each piece wanders by rig
       profile, darts (sudden direction change + speed burst), seeks a
       board edge, avoids the finger / held bowl / neighbours, pauses,
       then escapes again. Fairness: absolute speed cap, count scaling
       (16-piece levels slower), tire system, mercy slow-down over time,
       hard board bounds (never falls off / unreachable). */
    collectElapsed += dt;
    var mercy = collectElapsed > 45 ? 0.45 : collectElapsed > 25 ? 0.65 : 1;
    collectVoiceTimer -= dt;
    if (collectVoiceTimer <= 0 && !CVKAudio.voiceBusy()) {
      collectVoiceTimer = 1.7 + Math.random() * 1.3;
      var ep = pieces.filter(function (q) { return q.state === 'escape'; })[0];
      if (ep) setVoiceFor(ep);
      var roll = Math.random();
      if (roll < 0.4) CVKAudio.escapeCry(ep ? ep.personality.whimperPitch : 1);
      else if (roll < 0.75) CVKAudio.sob(ep ? ep.personality.whimperPitch : 1);
      else CVKAudio.mutter(ep ? ep.personality.whimperPitch : 1);
      cryTimer = Math.max(cryTimer, 0.9);
    }
    var finger = null;
    if (pointerSeen && (pointerDown || elapsed - pointerActiveAt < 1.2))
      finger = pointerOnYPlane(BOARD_TOP, new THREE.Vector3());
    var sepR0 = totalPieces() > 8 ? 0.52 : totalPieces() > 4 ? 0.66 : 0.82;
    pieces.forEach(function (p) {
      if (p.state !== 'escape') return;
      p.hopCooldown -= dt;
      if (p.collCooldown > 0) p.collCooldown -= dt;
      var tired = p.dodges >= p.def.rig.tireAfter;
      if (p.hopT >= 0) {
        p.hopT += dt / (tired ? p.def.rig.hopDur * 1.3 : p.def.rig.hopDur);
        var ht = clamp(p.hopT, 0, 1);
        p.group.position.lerpVectors(p.hopFrom, p.hopTo, smooth(ht));
        p.group.position.y = pieceRestY(p) + Math.sin(ht * Math.PI) * (tired ? p.def.rig.hopHeight * 0.55 : p.def.rig.hopHeight);
        p.group.rotation.z = Math.sin(ht * Math.PI) * 0.22 * (p.hopTo.x >= p.hopFrom.x ? -1 : 1);
        p.escSpeedNow = 0;
        if (p.hopT >= 1) {
          p.hopT = -1; p.group.position.y = pieceRestY(p); // rests ON the board
          p.squashV -= 2.0;
          addShake(0.06, 'piece-landing');
          spawnJuiceBurst(p.group.position, p.def, 5, 0.55, 'escape');
          if (Math.random() < 0.5) CVKAudio.plip();
          CVKAudio.sliding();
        }
      } else {
        var vc0 = pieceVisualCenter(p);
        // --- pause / slide state machine (independent per piece) ---
        p.escModeTimer -= dt;
        if (p.escModeTimer <= 0) {
          if (p.escMode === 'slide') {
            p.escMode = 'pause';
            p.escModeTimer = (0.45 + Math.random() * 0.7) *
              (1.25 / p.def.rig.escapeSpeed) * (tired ? 1.7 : 1);
            if (chaosStats) chaosStats.pauses++;
          } else {
            p.escMode = 'slide';
            p.escModeTimer = (2.2 + Math.random() * 2.6) /
              p.def.rig.escapeSpeed * (tired ? 0.7 : 1);
            p.wanderAngle += (Math.random() - 0.5) * 2.4;
            if (chaosStats) chaosStats.dirChanges++;
          }
        }
        // --- dart: sudden direction change + burst ---
        p.dartTimer -= dt;
        if (p.dartTimer <= 0 && p.escMode === 'slide') {
          p.dartTimer = (1.6 + Math.random() * 2.4) / p.def.rig.escapeTurn;
          p.wanderAngle += (Math.random() - 0.5) * 2.6 * p.def.rig.escapeTurn;
          p.escBurst = 1.75;
          if (chaosStats) { chaosStats.darts++; chaosStats.dirChanges++; }
          p.squashV -= 1.1;
        }
        p.escBurst = damp(p.escBurst, 1, 2.2, dt);
        // --- wander heading (rig turn rate) ---
        p.wanderAngle += Math.sin(elapsed * (0.6 + p.def.rig.escapeTurn) +
          p.personality.escapePhase) * p.def.rig.escapeTurn * 1.5 * dt;
        var steerX = Math.cos(p.wanderAngle), steerZ = Math.sin(p.wanderAngle);
        // --- edge seeking: periodically run for the nearest edge ---
        if (p.edgeTimer > 0) {
          p.edgeTimer -= dt;
          var ex = p.edgeX - vc0.x, ez = p.edgeZ - vc0.z;
          var el = Math.hypot(ex, ez) || 1;
          steerX += ex / el * 1.7; steerZ += ez / el * 1.7;
          if (el < 0.22) p.edgeTimer = 0; // reached it: turn back in
        } else {
          p.edgeCooldown -= dt;
          if (p.edgeCooldown <= 0 && p.escMode === 'slide') {
            p.edgeCooldown = 3.5 + Math.random() * 4;
            p.edgeTimer = 1.4 + Math.random() * 0.9;
            var dL = vc0.x + 1.02, dR = 1.06 - vc0.x;
            var dT = vc0.z + 1.52, dB = 1.12 - vc0.z;
            var m = Math.min(dL, dR, dT, dB);
            if (m === dL) { p.edgeX = -0.98; p.edgeZ = vc0.z; }
            else if (m === dR) { p.edgeX = 1.02; p.edgeZ = vc0.z; }
            else if (m === dT) { p.edgeX = vc0.x; p.edgeZ = -1.46; }
            else { p.edgeX = vc0.x; p.edgeZ = 1.04; }
            if (chaosStats) { chaosStats.edgeSeeks++; chaosStats.dirChanges++; }
          }
        }
        // --- finger avoidance ---
        var avoiding = false;
        if (finger && canCatch) {
          var fx = vc0.x - finger.x, fz = vc0.z - finger.z;
          var fd = Math.hypot(fx, fz);
          if (fd < 0.9 && fd > 0.001) {
            var fw = (1 - fd / 0.9) * 2.6;
            steerX += fx / fd * fw; steerZ += fz / fd * fw;
            avoiding = true;
          }
        }
        if (avoiding && !p.avoidActive && chaosStats) chaosStats.avoidEvents++;
        p.avoidActive = avoiding;
        // --- held-bowl avoidance ---
        var bx2 = vc0.x - bowlPosC.x, bz2 = vc0.z - bowlPosC.z;
        var bd = Math.hypot(bx2, bz2);
        if (bd < 1.05 && bd > 0.001) {
          var bw = (1 - bd / 1.05) * 2.2;
          steerX += bx2 / bd * bw; steerZ += bz2 / bd * bw;
        }
        // --- neighbour avoidance (steer around, separation is backup) ---
        pieces.forEach(function (q) {
          if (q === p || q.state !== 'escape') return;
          var qc = pieceVisualCenter(q);
          var nx = vc0.x - qc.x, nz = vc0.z - qc.z;
          var nd = Math.hypot(nx, nz);
          if (nd < sepR0 * 1.2 && nd > 0.001) {
            var nw = (1 - nd / (sepR0 * 1.2)) * 1.5;
            steerX += nx / nd * nw; steerZ += nz / nd * nw;
          }
        });
        // --- soft bounds: steer back in before the hard clamp ---
        if (vc0.x < -0.78) steerX += (-0.78 - vc0.x) * 5;
        if (vc0.x > 0.82) steerX += (0.82 - vc0.x) * 5;
        if (vc0.z < -1.28) steerZ += (-1.28 - vc0.z) * 5;
        if (vc0.z > 0.88) steerZ += (0.88 - vc0.z) * 5;
        var sl = Math.hypot(steerX, steerZ) || 1;
        steerX /= sl; steerZ /= sl;
        var sp = p.escMode === 'pause' ? 0 :
          Math.min(p.escSpeed * p.escBurst * (tired ? 0.5 : 1) *
            (canCatch ? 1 : 0.45) * mercy, chaosStats ? chaosStats.speedCap : 0.46);
        var turnRate = 2.2 + p.def.rig.escapeTurn * 2.4;
        p.escVX = damp(p.escVX, steerX * sp, turnRate, dt);
        p.escVZ = damp(p.escVZ, steerZ * sp, turnRate, dt);
        p.group.position.x += p.escVX * dt;
        p.group.position.z += p.escVZ * dt;
        p.escSpeedNow = Math.hypot(p.escVX, p.escVZ);
        if (chaosStats && p.escSpeedNow > chaosStats.maxSpeed)
          chaosStats.maxSpeed = p.escSpeedNow;
        if (p.escSpeedNow > 0.02)
          p.escAngle = Math.atan2(p.escVZ, p.escVX);
        var cc = clampEscapeCenter(p);
        if (chaosStats && (cc.x < -1.04 || cc.x > 1.08 ||
            cc.z < -1.54 || cc.z > 1.14)) chaosStats.outOfBounds++;
        var inBand = cc.x < -0.85 || cc.x > 0.88 || cc.z < -1.35 || cc.z > 0.95;
        if (inBand && !p.inEdgeBand && chaosStats) chaosStats.edgeApproaches++;
        p.inEdgeBand = inBand;
        p.group.position.y = pieceRestY(p); // never floating between hops
        p.slideTimer = (p.slideTimer || 1) - dt;
        if (p.slideTimer <= 0) { p.slideTimer = 1.1 + Math.random() * 1.4;
          if (p.escSpeedNow > 0.05 && Math.random() < 0.6) CVKAudio.sliding(); }
        var wig = p.escMode === 'pause' ? 0.5 : 1;
        p.group.rotation.set(BASE_TILT + (p.vert === 'top' ? 0.1 : -0.04),
          p.side * 0.18 + Math.sin(elapsed * 3.1 * p.def.rig.escapeSpeed + p.personality.escapePhase) * 0.12 * wig,
          Math.sin(elapsed * 6.2 * p.def.rig.escapeSpeed + p.personality.escapePhase) * p.def.rig.escapeWiggle * wig);
      }
      // PHASE 5: strong ingredient-coloured juice trail (elongated
      // decal along travel) + drips + puddles while escaping
      p.juiceTimer -= dt; p.puddleTimer -= dt;
      var vc = pieceVisualCenter(p);
      if (p.juiceTimer <= 0) {
        p.juiceTimer = (0.3 + Math.random() * 0.2) / juiceQuality();
        goldenJuiceSpawned++;
        spawnDrop(vc.x, BOARD_TOP + 0.14, vc.z,
          (Math.random() - 0.5) * 0.1, 0.1, (Math.random() - 0.5) * 0.1,
          0.55 + Math.random() * 0.4, p.def.trail, true, BOARD_TOP + 0.02, 'escape');
        spawnPuddle(vc.x, vc.z, p.def.trail,
          { max: 0.5, exact: true, elong: 2.4, rot: -p.escAngle,
            opacity: juiceOpacityFor(p.def.trail) * 0.9 });
        noteJuice('trail', p.def.trail, 1);
      }
      if (p.puddleTimer <= 0) {
        p.puddleTimer = 1.3 + Math.random() * 0.9;
        spawnPuddle(vc.x, vc.z, p.def.juice, { max: 0.72, exact: true });
      }
    });
    // separation on VISUAL centres so bodies never stack/hide each other;
    // PHASE 6: real collisions (body contact) react: squash/yelp/juice/shake
    var sepR = sepR0;
    for (var i = 0; i < pieces.length; i++) for (var j = i + 1; j < pieces.length; j++) {
      var a = pieces[i], b = pieces[j];
      if (a.state !== 'escape' || b.state !== 'escape') continue;
      var ca = pieceVisualCenter(a), cb = pieceVisualCenter(b);
      var dx = cb.x - ca.x, dz = cb.z - ca.z;
      var d = Math.hypot(dx, dz);
      if (d > 0.001 && d < sepR * 0.99 && a.hopT < 0 && b.hopT < 0 &&
          a.collCooldown <= 0 && b.collCooldown <= 0) {
        a.collCooldown = 0.9; b.collCooldown = 0.9;
        a.squashV -= 1.7; b.squashV -= 1.7;
        a.wanderAngle += 0.9; b.wanderAngle -= 0.9;
        if (chaosStats) { chaosStats.collisions++; chaosStats.dirChanges += 2; }
        addShake(0.1, 'collect-collision');
        spawnJuiceBurst(a.group.position, a.def, 5, 0.55, 'escape');
        burstTearsFromEyes([a, b], 1, 0.45);
        if (elapsed - collVoiceAt > 1.4 && !CVKAudio.voiceBusy()) {
          collVoiceAt = elapsed;
          setVoiceFor(a);
          CVKAudio.whimper(a.personality.whimperPitch);
        }
      }
      if (d > 0.001 && d < sepR) {
        // capped per-step push: a hop landing on a neighbour separates
        // smoothly over a few frames, never a one-frame teleport shove
        var push = Math.min((sepR - d) * 0.5, 2.4 * dt);
        a.group.position.x -= dx / d * push; a.group.position.z -= dz / d * push;
        b.group.position.x += dx / d * push; b.group.position.z += dz / d * push;
      } else if (d <= 0.001) { // exact overlap: nudge apart deterministically
        var nudge = Math.min(sepR / 2, 2.4 * dt);
        a.group.position.x -= nudge; b.group.position.x += nudge;
      }
    }
    pieces.forEach(function (p) {
      if (p.state === 'escape' && p.hopT < 0) clampEscapeCenter(p);
    });
  }
  function heldBowlOffsetFor(i, n, p) {
    var center = heldBowlCenterFor(i, n);
    var rot = new THREE.Euler(BASE_TILT + 0.12, p.side * 0.2, 0);
    var g = groupPosForCenter(p, center, p.scaleTarget, rot);
    return [g.x, g.y, g.z];
  }
  function landCatch(ca) {
    if (ca.landed) return;
    ca.landed = true;
    var p = ca.piece;
    var slot = heldBowlOffsetFor(ca.slotIndex, totalPieces(), p);
    p.claims.bowlC = ca.slotIndex;
    GameState.setEntityState(p, 'bowlC'); p.bowlOffset = slot;
    // no position snap: poseBowlHand eases the piece into its slot
    GameState.syncCounts(); updateCollectCounter(true);
    bowlBob = 1; buzz(26); addShake(0.28, 'bowl-drop');
    setEmotion(p, 'crying');
    CVKAudio.bowlDrop();
    spawnJuiceBurst(p.group.position, p.def, 14, 0.85, 'bowl',
      collectBowl.position.y + 0.05);
    spawnPuddle(p.group.position.x, p.group.position.z, p.def.juice,
      { y: collectBowl.position.y + 0.32, max: 0.55, exact: true });
    burstTearsFromEyes([p], 3, 0.6);
    setInstruction(actualCount('bowlC') >= totalPieces() ? 'All caught! '
      : 'Catch the escaping pieces! ' + actualCount('bowlC') + '/' + totalPieces() + ' ');
  }
  function updateCatchAnim(dt) {
    if (!catchAnim) return;
    var ca = catchAnim, p = ca.piece;
    ca.t += dt / (totalPieces() > 8 ? 1.05 : 1.3);
    var t = clamp(ca.t, 0, 1);
    var slot = heldBowlOffsetFor(ca.slotIndex, totalPieces(), p); // frozen at grab
    var bowlTop = new THREE.Vector3(collectBowl.position.x + slot[0],
      collectBowl.position.y + 0.62, collectBowl.position.z + slot[2]);
    if (t < 0.3) { // hand reaches in, fingers open
      var k = smooth(t / 0.3);
      rightHand.position.lerpVectors(ca.handFrom,
        _v.set(p.group.position.x + 0.34, p.group.position.y + 0.4,
          p.group.position.z + 0.38), k);
      rightHand.quaternion.slerp(HAND_GRAB_QUAT, 1 - Math.exp(-10 * dt));
      setGripBoth(lerp(0.35, 0.08, k), null);
      p.squash = Math.sin(elapsed * 40) * 0.03;
    } else if (t < 0.46) { // fingers close around him
      rightHand.position.set(p.group.position.x + 0.34,
        p.group.position.y + 0.38, p.group.position.z + 0.38);
      setGripBoth(lerp(0.08, 0.95, smooth((t - 0.3) / 0.16)), null);
      if (!ca.screamed) {
        ca.screamed = true;
        setVoiceFor(p);
        if (!CVKAudio.speak(p.def.id, 'pickup')) CVKAudio.pieceYelp(collectCount + 1);
        CVKAudio.grab(); buzz(18); addShake(0.14, 'catch');
        spawnJuiceBurst(p.group.position, p.def, 8, 0.7, 'pickup');
        cryTimer = Math.max(cryTimer, 1.2);
        burstTearsFromEyes([p], 4, 0.8);
        p.squashV -= p.def.rig.pickupSquash * 0.85;
      }
    } else if (t < 0.84) { // lift + carry to the bowl, wiggling
      var k2 = smooth((t - 0.46) / 0.38);
      p.group.position.lerpVectors(ca.from, bowlTop, k2);
      p.group.position.y += Math.sin(k2 * Math.PI) * 0.42;
      p.group.rotation.z = Math.sin(elapsed * p.def.rig.pickupWiggle + p.personality.phase) * 0.13;
      rightHand.position.set(p.group.position.x + 0.34,
        p.group.position.y + 0.38, p.group.position.z + 0.38);
      setGripBoth(0.95, null);
      if (Math.random() < 0.35) burstTearsFromEyes([p], 1, 0.5);
    } else if (t < 0.93) { // release: drops into the bowl
      var k3 = smooth((t - 0.84) / 0.09);
      p.group.position.lerpVectors(bowlTop, _v.set(collectBowl.position.x + slot[0],
        collectBowl.position.y + slot[1], collectBowl.position.z + slot[2]), k3);
      setGripBoth(lerp(0.95, 0.25, k3), null);
      rightHand.position.y += dt * 0.7;
      if (k3 > 0.97) landCatch(ca); // land at release end: no snap
    } else { // hand returns, ready for the next piece
      landCatch(ca); // forced land: a catch can never get stuck
      var k4 = smooth((t - 0.93) / 0.07);
      rightHand.position.lerp(RIGHT_FREE_POS, 1 - Math.exp(-9 * dt));
      setGripBoth(lerp(0.25, 0.35, k4), null);
    }
    poseArm(rightForearm, rightHand, RIGHT_COLLECT_ANCHOR);
    if (ca.t >= 1) {
      landCatch(ca);
      catchAnim = null;
      if (collectCount >= totalPieces()) {
        state = 'collectDone'; collectDoneT = 0; addShake(0.24, 'collect-done');
        CVKAudio.checklistChime(); CVKAudio.bowlClink();
        buzz([30, 50, 30, 50, 70]);
        cryTimer = Math.max(cryTimer, 2.0);
        setInstruction('All caught! To the pot… ');
      }
    }
  }
  /* Master A/C updater, called after updatePieces so it owns transforms
     for fridge/carried/escape/caught/bowl piece states. */
  function updateFridgeIdle(dt, active) {
    pieces.forEach(function (q) {
      if (q.state !== 'fridge') return;
      if (q.dodgeCooldown > 0) q.dodgeCooldown -= dt;
      if (active && q.hopT >= 0) {
        q.hopT += dt / (q.dodgeCount >= q.def.rig.tireAfter ? 0.62 : 0.46 / (q.def.dodge * q.def.rig.dodgeSpeed));
        var ht = clamp(q.hopT, 0, 1);
        q.group.position.lerpVectors(q.hopFrom, q.hopTo, smooth(ht));
        q.group.position.y = q.home.y + Math.sin(ht * Math.PI) * q.def.rig.dodgeHeight;
        q.group.rotation.z = Math.sin(ht * Math.PI) * 0.24 *
          (q.hopTo.x >= q.hopFrom.x ? -1 : 1);
        if (q.hopT >= 1) { q.hopT = -1; q.group.position.y = q.home.y; q.squashV -= 2.2; }
      } else if (active && (state === 'fridgeOpen' || state === 'fridgeCatch')) {
        // PHASE 6 shelf shuffle: occasionally hop to a new spot on the
        // shelf (rig-paced: carrot shuffles often, eggplant rarely),
        // never into a neighbour, never counted as a dodge (fair catch).
        q.shuffleTimer -= dt;
        if (q.shuffleTimer <= 0) {
          q.shuffleTimer = (2.6 + Math.random() * 2.6) /
            (q.def.dodge * q.def.rig.dodgeSpeed);
          var tx = clamp(q.home.x + (Math.random() < 0.5 ? -1 : 1) *
            (0.22 + Math.random() * 0.1), q.home.x - 0.32, q.home.x + 0.32);
          var clear = fridgePieces().every(function (o) {
            return o === q || Math.abs(o.group.position.x - tx) > 0.54 ||
              Math.abs(o.home.y - q.home.y) > 0.4;
          });
          if (clear && Math.abs(tx - q.group.position.x) > 0.18) {
            q.hopFrom.copy(q.group.position);
            q.hopTo.set(tx, q.home.y, q.home.z);
            q.hopT = 0; q.squashV -= 1.4;
            fridgeStats.shuffles++;
            if (Math.random() < 0.4 && !CVKAudio.voiceBusy()) {
              setVoiceFor(q); CVKAudio.mutter(q.personality.whimperPitch);
            }
          }
        }
        var tireS = fridgeTireFactor(q), phS = q.seed * 2.1;
        q.group.position.x = damp(q.group.position.x,
          q.home.x + Math.sin(elapsed * 2.3 * q.def.dodge * q.def.rig.dodgeSpeed + phS) *
            (levelDef().items.length >= 4 ? 0.09 : 0.13) * q.def.rig.dodgeAmp * tireS, 2.6, dt);
        q.group.position.y = q.home.y +
          Math.abs(Math.sin(elapsed * 3.1 * q.def.rig.dodgeSpeed + phS)) *
          q.def.rig.dodgeHeight * 0.16 * tireS;
        q.group.position.z = q.home.z;
        q.group.rotation.set(-0.14,
          Math.sin(elapsed * 3.1 * q.def.dodge + phS) * 0.16 * tireS,
          Math.sin(elapsed * 7.5 * q.def.rig.dodgeSpeed + phS) * 0.06 * q.def.rig.trembleAmp * tireS);
      } else { // each scoots/wiggles with its own personality
        var tire = fridgeTireFactor(q), ph = q.seed * 2.1;
        q.group.position.x = damp(q.group.position.x,
          q.home.x + Math.sin(elapsed * 2.3 * q.def.dodge * q.def.rig.dodgeSpeed + ph) *
            (levelDef().items.length >= 4 ? 0.09 : 0.13) * q.def.rig.dodgeAmp * tire, 2.6, dt);
        q.group.position.y = q.home.y +
          Math.abs(Math.sin(elapsed * 3.1 * q.def.rig.dodgeSpeed + ph)) *
          q.def.rig.dodgeHeight * 0.16 * tire; // tomato bounces, eggplant barely
        q.group.position.z = q.home.z;
        q.group.rotation.set(-0.14,
          Math.sin(elapsed * 3.1 * q.def.dodge + ph) * 0.16 * tire,
          Math.sin(elapsed * 7.5 * q.def.rig.dodgeSpeed + ph) * 0.06 * q.def.rig.trembleAmp * tire);
      }
    });
  }
  function updateSequences(dt) {
    if (knife.userData.glow) { // pulsing ring while waiting for pickup
      var knifeGlowOn = state === 'idle';
      knife.userData.glow.visible = knifeGlowOn;
      if (knifeGlowOn) {
        var kPulse = 1 + Math.sin(elapsed * 5.2) * 0.18;
        knife.userData.glow.scale.set(kPulse, kPulse, kPulse);
        knife.userData.glow.material.opacity = 0.65 + Math.sin(elapsed * 5.2) * 0.3;
      }
    }
    if (state === 'start') { // main menu over the live dark kitchen:
      // fridge door ajar, teal cold glow, idle crying veggies on shelves
      doorAngle = damp(doorAngle, -1.82, 2.4, dt);
      if (fridgeDoor) fridgeDoor.rotation.y = doorAngle;
      var mAmt = clamp(-doorAngle / 1.82, 0, 1);
      if (fridgeLight) fridgeLight.intensity = 2.6 * mAmt;
      if (fridgeLampMat) fridgeLampMat.emissiveIntensity = 0.05 + 1.6 * mAmt;
      if (fridgeBackMat) fridgeBackMat.emissiveIntensity = 0.04 + 0.5 * mAmt;
      if (fridgeHandleGlow) fridgeHandleGlow.visible = false;
      updateFridgeIdle(dt, false);
    } else if (state === 'fridgeClosed') {
      // wall-clock auto-open (also fires via setTimeout in enterFridgeClosed)
      if (fridgeClosedAtMs && performance.now() - fridgeClosedAtMs > 600)
        openFridge();
      if (fridgeHandleGlow) {
        var glowOn = state === 'fridgeClosed';
        fridgeHandleGlow.visible = glowOn;
        if (glowOn) {
          var pulse = 1 + Math.sin(elapsed * 5.2) * 0.16;
          fridgeHandleGlow.scale.set(0.62 * pulse, 1.55 * pulse, 1);
          fridgeHandleGlow.material.opacity = 0.65 + Math.sin(elapsed * 5.2) * 0.3;
        }
      }
      updateFridgeIdle(dt, false);
    } else if (state === 'fridgeOpening' || state === 'fridgeOpen' ||
               state === 'fridgeCatch') {
      if (state === 'fridgeOpening') {
        doorT += dt / 0.8;
        if (timeScale === 1 && doorOpenedAtMs)
          doorT = Math.max(doorT, (performance.now() - doorOpenedAtMs) / 800);
        doorAngle = -1.82 * smooth(clamp(doorT, 0, 1));
        if (!seqFlags.mist && doorT > 0.22) { seqFlags.mist = true;
          if (!IS_TOUCH_DEV) spawnMist(16); } // no mist on touch Low
        if (!fridgeGasped && doorT > 0.45) {
          fridgeGasped = true;
          setVoiceFor(fridgePieces()[0]);
          CVKAudio.gasp(1);
          cryTimer = Math.max(cryTimer, 2.6);
          pieces.forEach(function(q){ q.squashV -= q.def.rig.pickupSquash; });
          burstTearsFromEyes(pieces, 4, 0.8);
          if (!IS_TOUCH_DEV) spawnMist(8);
        }
        if (doorT >= 1) finishFridgeOpen();
      }
      if (fridgeDoor) fridgeDoor.rotation.y = doorAngle;
      var lightAmt = clamp(-doorAngle / 1.82, 0, 1);
      if (fridgeLight) fridgeLight.intensity = 2.7 * lightAmt;
      if (fridgeLampMat) fridgeLampMat.emissiveIntensity = 0.05 + 1.7 * lightAmt;
      if (fridgeBackMat) fridgeBackMat.emissiveIntensity = 0.04 + 0.55 * lightAmt;
      if (state === 'fridgeOpen') updateFridgeIdle(dt, true);
      if (state === 'fridgeCatch' && fridgeCatchPiece) {
        var q = fridgeCatchPiece;
        updateFridgeIdle(dt, true); // the others keep dodging
        fridgeCatchT += dt / 2.35;
        if (timeScale === 1 && fridgeCatchAtMs)
          fridgeCatchT = Math.max(fridgeCatchT,
            (performance.now() - fridgeCatchAtMs) / 2350);
        var t = clamp(fridgeCatchT, 0, 1);
        var bowlSlot = fridgeBowlSlotFor(q.bowlASlotIndex, levelDef().items.length);
        var bowlTopA = bowlSlot.clone(); bowlTopA.y = 0.4;
        if (t < 0.27) {
          var k = smooth(t / 0.27);
          rightHand.position.lerpVectors(fridgeHandFrom,
            _v2.set(fridgeCatchFrom.x + 0.5, fridgeCatchFrom.y + 0.22,
              fridgeCatchFrom.z + 0.62), k);
          setGripBoth(lerp(0.3, 0.08, k), null);
          q.group.rotation.z = Math.sin(elapsed * 34) * 0.045;
        } else if (t < 0.4) {
          setGripBoth(lerp(0.08, 0.95, smooth((t - 0.27) / 0.13)), null);
          if (!seqFlags.screamed) {
            seqFlags.screamed = true;
            setEmotion(q, 'screaming');
            setVoiceFor(q);
            if (!CVKAudio.speak(q.def.id, 'pickup')) CVKAudio.catchScream();
            CVKAudio.grab(); buzz(24);
            cryTimer = Math.max(cryTimer, 2.2);
            q.squashV -= 3.0;
            burstTearsFromEyes([q], q.def.rig.pickupTears, 1.0);
            spawnJuiceBurst(q.group.position, q.def, 7, 0.65, 'pickup', 1.27);
          }
        } else if (t < 0.76) {
          var k2 = smooth((t - 0.4) / 0.36);
          q.group.position.lerpVectors(fridgeCatchFrom, bowlTopA, k2);
          q.group.position.y += Math.sin(k2 * Math.PI) * 0.55;
          q.group.rotation.set(-0.3, 0, Math.sin(elapsed * q.def.rig.pickupWiggle) * 0.13);
          rightHand.position.set(q.group.position.x + 0.5,
            q.group.position.y + 0.22, q.group.position.z + 0.62);
          setGripBoth(0.95, null);
          if (Math.random() < 0.4) burstTearsFromEyes([q], 1, 0.55);
        } else if (t < 0.86) {
          var k3 = smooth((t - 0.76) / 0.1);
          q.group.position.lerpVectors(bowlTopA, bowlSlot, k3);
          q.group.rotation.set(-0.35, 0, Math.sin(elapsed * 16) * 0.06);
          setGripBoth(lerp(0.95, 0.25, k3), null);
          rightHand.position.y += dt * 0.8;
          if (!seqFlags.landed && k3 > 0.7) {
            seqFlags.landed = true;
            GameState.setEntityState(q, 'bowlA'); q.scaleTarget = 0.5;
            q.collected = true; q.squashV -= 3.2; // settle squash on drop
            checkedSet[q.ingIdx] = true; GameState.syncCounts();
            bowlBob = 1; buzz([26, 40, 26]); addShake(0.22, 'bowl-drop');
            CVKAudio.bowlClink();
            updateChecklist(true);
            CVKAudio.checklistChime();
            setInstruction('Got the ' + q.def.name.toLowerCase() + '! ' +
              ' ' + collectedCount + '/' + levelDef().items.length);
            spawnJuiceBurst(bowlSlot, q.def, 10, 0.8, 'bowl', 0.02);
            burstTearsFromEyes([q], 4, 0.7);
          }
        } else { // hand retreats; door closes only when ALL collected
          // v4.2.1: a slow frame can jump t past the landing window;
          // landing must still register or the catch soft-locks.
          if (!seqFlags.landed) {
            seqFlags.landed = true;
            q.group.position.copy(bowlSlot);
            GameState.setEntityState(q, 'bowlA'); q.scaleTarget = 0.5;
            q.collected = true; q.squashV -= 3.2;
            checkedSet[q.ingIdx] = true; GameState.syncCounts();
            bowlBob = 1; buzz([26, 40, 26]); addShake(0.22, 'bowl-drop');
            CVKAudio.bowlClink(); updateChecklist(true);
            CVKAudio.checklistChime();
            setInstruction('Got the ' + q.def.name.toLowerCase() + '! ' +
              ' ' + collectedCount + '/' + levelDef().items.length);
          }
          rightHand.position.lerp(_v.set(2.1, 0.5, 2.8), 1 - Math.exp(-6 * dt));
          setGripBoth(0.3, null);
          q.group.position.set(bowlSlot.x,
            bowlSlot.y + Math.abs(Math.sin(elapsed * 6)) * 0.02, bowlSlot.z);
          if (collectedCount >= levelDef().items.length) {
            if (!seqFlags.closed) {
              seqFlags.closed = true;
              CVKAudio.fridgeClose(); buzz(16);
            }
            doorAngle = damp(doorAngle, 0, 7, dt);
            if (fridgeDoor) fridgeDoor.rotation.y = doorAngle;
            var la = clamp(-doorAngle / 1.82, 0, 1);
            if (fridgeLight) fridgeLight.intensity = 3.5 * la;
            if (fridgeLampMat) fridgeLampMat.emissiveIntensity = 0.05 + 1.7 * la;
            if (fridgeBackMat) fridgeBackMat.emissiveIntensity = 0.04 + 0.55 * la;
          }
        }
        if (bowlBob > 0) {
          bowlBob = Math.max(0, bowlBob - dt * 2.0);
          var bs = 1 + Math.sin(bowlBob * Math.PI) * 0.08;
          fridgeBowl.scale.set(bs, 1, bs);
        }
        poseArm(rightForearm, rightHand);
        if (fridgeCatchT >= 1) {
          fridgeCatchPiece = null;
          if (collectedCount >= levelDef().items.length) beginToCutting();
          else {
            state = 'fridgeOpen';
            var nxt = fridgePieces()[0];
            if (nxt) setInstruction('Now catch the ' + nxt.def.name.toLowerCase() + '! ');
          }
        }
      }
    } else if (state === 'toCutting') {
      toCutT += dt / 1.5;
      var tt = clamp(toCutT, 0, 1);
      camFridge = 1 - smooth(tt);
      var fade = $('fade');
      if (fade) fade.style.opacity = String(Math.sin(tt * Math.PI) * 0.92);
      if (tt >= 0.5 && !toCutSwapped) { toCutSwapped = true; swapToCutting(); }
      if (toCutSwapped) { // same wholes arc fridge bowl -> cutting bowl
        var dk = smooth(clamp((tt - 0.5) * 2, 0, 1));
        pieces.forEach(function (q) {
          if (!q.travelFrom || !q.travelTo) return;
          q.group.position.lerpVectors(q.travelFrom, q.travelTo, dk);
          q.group.position.y += Math.sin(dk * Math.PI) * 0.45;
          q.group.rotation.set(
            lerp(q.travelRotFrom.x, q.travelRotTo.x, dk),
            lerp(q.travelRotFrom.y, q.travelRotTo.y, dk),
            lerp(q.travelRotFrom.z, q.travelRotTo.z, dk));
        });
      }
      if (toCutT >= 1) {
        if (fade) fade.style.opacity = '0';
        camFridge = 0;
        state = 'placing'; placingT = 0;
        setInstruction('Onto the board… ');
        setVoiceFor(placingPiece);
        if (!CVKAudio.voiceBusy()) CVKAudio.sob();
        cryTimer = Math.max(cryTimer, 1.4);
      }
    } else if (state === 'placing') {
      placingT += dt / 1.05;
      var pt = clamp(placingT, 0, 1);
      var q2 = placingPiece;
      if (q2) {
        q2.scaleTarget = 1;
        q2.group.position.lerpVectors(q2.travelTo || bowlWaitPos(q2.ingIdx, levelDef().items.length),
          centerPos(q2.def), smooth(pt));
        q2.group.position.y += Math.sin(pt * Math.PI) * 0.5;
        q2.group.rotation.set(BASE_TILT,
          lerp(q2.travelRotTo ? q2.travelRotTo.y : 0.15, 0, pt),
          Math.sin(pt * Math.PI * 3) * 0.07);
      }
      if (placingT >= 1 && q2) {
        GameState.setEntityState(q2, 'board'); q2.slot.copy(centerPos(q2.def)); q2.restY = q2.def.restY;
        q2.group.position.copy(centerPos(q2.def));
        q2.group.rotation.set(BASE_TILT, 0, 0);
        q2.vel.set(0, 0, 0); q2.squashV -= 2.6;
        state = 'idle'; addShake(0.18, 'piece-landing');
        setSequence('B');
        setInstruction('Cut the ' + curDef().name.toLowerCase() + '! ' +
          ' (' + (cutIndex + 1) + '/' + levelDef().items.length + ') Tap the knife! ');
        CVKAudio.plip(); buzz(14);
      }
    } else if (state === 'nextIngredient') {
      nextIngT += dt / 1.35;
      var nt = clamp(nextIngT, 0, 1), ne = smooth(nt);
      pieces.forEach(function (q, i) {
        var from = nextIngFrom[i] || q.group.position;
        if (q === placingPiece) {
          q.scaleTarget = 1;
          q.group.position.lerpVectors(from, centerPos(q.def), ne);
          q.group.position.y += Math.sin(nt * Math.PI) * 0.55;
          q.group.rotation.set(
            lerp(q.rotFrom ? q.rotFrom.x : BASE_TILT, BASE_TILT, ne),
            lerp(q.rotFrom ? q.rotFrom.y : 0.15, 0, ne),
            Math.sin(nt * Math.PI * 3) * 0.07);
        } else if (q.state === 'board') { // finished quarters -> waiting tray
          var wIdx = q.ingIdx * 4 + (q.vert === 'top' ? 0 : 2) + (q.side > 0 ? 1 : 0);
          q.scaleTarget = 0.46;
          var wCenter = waitTrayCenterFor(wIdx);
          q.slotCenter = wCenter.clone();
          var wPos = groupPosForCenter(q, wCenter, 0.46,
            new THREE.Euler(BASE_TILT, q.side * 0.12, 0));
          q.group.position.lerpVectors(from, wPos, ne);
          q.group.position.y += Math.sin(nt * Math.PI) * 0.3;
          q.group.rotation.set(
            lerp(q.rotFrom ? q.rotFrom.x : BASE_TILT, BASE_TILT, ne),
            lerp(q.rotFrom ? q.rotFrom.y : q.side * 0.12, q.side * 0.12, ne),
            lerp(q.rotFrom ? q.rotFrom.z : 0, 0, ne));
        }
      });
      // knife hovers, held (hand anchored to handle), next ingredient
      knifeTarget.set(0.72, 1.05, -0.55);
      knife.position.lerp(knifeTarget, 1 - Math.exp(-6 * dt));
      knife.quaternion.slerp(KNIFE_AIM_QUAT, 1 - Math.exp(-7 * dt));
      syncRightHandToKnife();
      poseArm(rightForearm, rightHand);
      if (nextIngT >= 1) {
        pieces.forEach(function (q) {
          if (q.state === 'board' && q.ingIdx !== cutIndex)
            GameState.setEntityState(q, 'waitingTray');
        });
        GameState.setEntityState(placingPiece, 'board');
        placingPiece.slot.copy(centerPos(placingPiece.def));
        placingPiece.group.position.copy(centerPos(placingPiece.def));
        placingPiece.group.rotation.set(BASE_TILT, 0, 0);
        placingPiece.squashV -= 2.4;
        state = 'aim'; fearTarget = 0.8; knifeHeld = true;
        aimOffset = 0; positionKnifeTargetForAim();
        $('btn-cut').classList.remove('hidden');
        setInstruction('Aim + swipe DOWN: ' + curDef().name + '! ' +
          '(' + (cutIndex + 1) + '/' +
          levelDef().items.length + ')');
        CVKAudio.plip(); buzz(14);
      }
    } else if (state === 'collectIntro') {
      collectIntroT += dt / 1.2;
      var ct = clamp(collectIntroT, 0, 1), ce = smooth(ct);
      knife.position.lerpVectors(collectIntroFrom.knife,
        _v.set(1.62, 0.16, 2.55), ce);
      knife.quaternion.slerp(KNIFE_SETDOWN.quat, 1 - Math.exp(-7 * dt));
      rightHand.position.lerpVectors(collectIntroFrom.hand, RIGHT_FREE_POS, ce);
      rightHand.position.y += Math.sin(ce * Math.PI) * 0.3;
      rightHand.quaternion.slerp(HAND_GRAB_QUAT, 1 - Math.exp(-7 * dt));
      setGripBoth(lerp(0.7, 0.35, ce), null);
      poseArm(rightForearm, rightHand, RIGHT_COLLECT_ANCHOR);
      bowlPosC.lerpVectors(_v.set(-1.9, 0.3, 2.6), BOWL_C_POS, ce);
      poseBowlHand(dt);
      pieces.forEach(function (q) { // spread all quarters onto the board
        if (q.escStart && q.escFrom) {
          q.group.position.lerpVectors(q.escFrom, q.escStart, ce);
          q.group.position.y += Math.sin(ct * Math.PI) * 0.22;
        }
      });
      // intro is pure travel: escape physics (slide/separation/clamp)
      // starts only in 'collect', so pieces never snap during B -> C.
      pieces.forEach(function (q) { // rotation continuity to escape pose
        if (!q.escRotFrom) return;
        q.group.rotation.set(
          lerp(q.escRotFrom.x, BASE_TILT + (q.vert === 'top' ? 0.1 : -0.04), ce),
          lerp(q.escRotFrom.y, q.side * 0.18, ce),
          lerp(q.escRotFrom.z, 0, ce));
      });
      camCollect = damp(camCollect, 1, 3.5, dt);
      if (collectIntroT >= 1) {
        knife.visible = false;
        state = 'collect';
        setInstruction('Catch the escaping pieces! 0/' + totalPieces() + ' ');
      }
    } else if (state === 'collect' || state === 'collectDone' ||
               state === 'transition') {
      camCollect = damp(camCollect, state === 'transition' ? 0 : 1, 3.5, dt);
      var avgX = 0, nEsc = 0;
      pieces.forEach(function (p) {
        if (p.state === 'escape') { avgX += p.group.position.x; nEsc++; }
      });
      if (nEsc) avgX /= nEsc;
      bowlPosC.x = damp(bowlPosC.x, BOWL_C_POS.x + clamp(avgX, -1, 1) * 0.14, 2.2, dt);
      bowlPosC.y = damp(bowlPosC.y, BOWL_C_POS.y, 4, dt);
      bowlPosC.z = damp(bowlPosC.z, BOWL_C_POS.z, 4, dt);
      if (state !== 'transition') poseBowlHand(dt);
      else {
        pieces.forEach(function (p) {
          if (p.state === 'bowlC' && p.bowlOffset)
            p.group.position.set(collectBowl.position.x + p.bowlOffset[0],
              collectBowl.position.y + p.bowlOffset[1],
              collectBowl.position.z + p.bowlOffset[2]);
        });
      }
      if (state === 'collect') {
        updateEscape(dt, true);
        if (!catchAnim) {
          rightHand.position.x = damp(rightHand.position.x,
            RIGHT_FREE_POS.x + Math.sin(elapsed * 1.8) * 0.05, 6, dt);
          rightHand.position.y = damp(rightHand.position.y,
            RIGHT_FREE_POS.y + Math.sin(elapsed * 2.3) * 0.04, 6, dt);
          rightHand.position.z = damp(rightHand.position.z, RIGHT_FREE_POS.z, 6, dt);
          rightHand.quaternion.slerp(HAND_GRAB_QUAT, 1 - Math.exp(-7 * dt));
          setGripBoth(0.32, null);
          poseArm(rightForearm, rightHand, RIGHT_COLLECT_ANCHOR);
        } else updateCatchAnim(dt);
      } else if (state === 'collectDone') {
        collectDoneT += dt / 1.55;
        bowlBob = Math.max(bowlBob, 0.55 + Math.sin(elapsed * 7) * 0.3);
        rightHand.position.y = damp(rightHand.position.y,
          RIGHT_FREE_POS.y + 0.25 + Math.abs(Math.sin(elapsed * 6)) * 0.12, 8, dt);
        poseArm(rightForearm, rightHand, RIGHT_COLLECT_ANCHOR);
        if (collectDoneT >= 1) beginTransition();
      }
    }
    updateMist(dt);
  }

  function pointerNDCFromEvent(e) {
    pointerNDC.set((e.clientX / window.innerWidth) * 2 - 1,
                   -(e.clientY / window.innerHeight) * 2 + 1);
    pointerSeen = true;
    pointerActiveAt = elapsed;
  }
  function pointerOnYPlane(yPlane, out) {
    return withBaseCamera(function () { // shake never offsets input
      raycaster.setFromCamera(pointerNDC, camera);
      var o = raycaster.ray.origin, d = raycaster.ray.direction;
      var t = (yPlane - o.y) / d.y;
      return out.copy(o).addScaledVector(d, t);
    });
  }
  function raycastPiece() {
    return withBaseCamera(function () {
      raycaster.setFromCamera(pointerNDC, camera);
      var hits = raycaster.intersectObjects(pieces.map(function (p) { return p.hit; }));
      return hits.length ? hits[0].object.userData.piece : null;
    });
  }
  var lastPointerEventAt = 0;
  function onDown(e) {
    if (performance.now() < uiGuardUntil) return; // UI transition tap-through guard
    pointerDown = true;
    pointerNDCFromEvent(e);
    downInfo = { x: e.clientX, y: e.clientY, t: e.timeStamp, swiped: false, piece: null };
    if (state === 'fridgeClosed') {
      // Foolproof: ANY tap on the scene opens the fridge (door, handle,
      // body, or near it). HUD buttons are DOM above the canvas and never
      // reach this handler, so this cannot misfire from menu taps.
      openFridge();
    } else if (state === 'fridgeOpen') {
      var bestF = null, bestFd = 1e9, bestPs = null;
      fridgePieces().forEach(function (q) {
        var sp = toScreen(q.group.position);
        var d = Math.hypot(sp.x - e.clientX, sp.y - e.clientY);
        if (d < bestFd) { bestFd = d; bestF = q; bestPs = sp; }
      });
      // v4.2.2 huge target: tap anywhere near the ingredient catches it
      if (bestF && bestFd < 360) catchFridgePiece(bestF);
      else if (bestF) dodgeFridgePiece(bestF, e.clientX < bestPs.x ? 1 : -1);
    } else if (state === 'collect') {
      var near = nearestEscapePiece(e.clientX, e.clientY);
      if (near.piece && near.dist < 155) catchPiece(near.piece);
      else if (near.piece && near.dist < 245) {     // tap missed near: hop away
        var sp2 = toScreen(pieceVisualCenter(near.piece));
        if (triggerEscapeHop(near.piece, sp2.x - e.clientX, sp2.y - e.clientY))
          setInstruction('Missed! He\'s quick! ');
      }
    } else if (state === 'idle') {
      // Foolproof like the fridge: ANY tap on the scene picks up the
      // knife (blade, handle, hand, board). HUD buttons are DOM above
      // the canvas and never reach this handler. Pickup fires on
      // pointerdown; downInfo.swiped stays false and state leaves
      // 'idle' immediately, so this tap cannot also trigger a cut.
      pickupKnife();
    } else if (state === 'transfer' &&
        (cook.phase === 'cooking' || cook.phase === 'action')) {
      cookAction(); // tap anywhere on the vessel stirs/tosses/closes
    } else if (state === 'transfer') {
      var piece = raycastPiece();
      if (!piece || piece.state !== 'tray') {
        var best = null, bestD = 175;
        pieces.forEach(function (q) {
          if (q.state !== 'tray') return;
          var sp = toScreen(pieceVisualCenter(q));
          var d = Math.hypot(sp.x - e.clientX, sp.y - e.clientY);
          if (d < bestD) { bestD = d; best = q; }
        });
        if (best) piece = best;
      }
      if (piece && piece.state === 'tray') {
        downInfo.piece = piece;
        dragPiece = piece; GameState.setEntityState(piece, 'drag');
        selectedPiece = null;
        pointerOnYPlane(0.9, dragTarget);
        piece.dragOffset.copy(piece.group.position).sub(dragTarget);
        piece.squashV -= 1.6;
        buzz(12);
        CVKAudio.grab();
      } else if (selectedPiece) {
        var hitPot = withBaseCamera(function () {
          raycaster.setFromCamera(pointerNDC, camera);
          return raycaster.intersectObject(potHit).length > 0;
        });
        if (hitPot) dropIntoPot(selectedPiece);
      }
    }
  }
  function onMove(e) {
    pointerNDCFromEvent(e);
    if (state === 'fridgeClosed' && downInfo &&
        Math.abs(e.clientX - downInfo.x) > 48) openFridge(); // drag door open
    if (state === 'fridgeOpen') { // approach: nearest one scoots away
      fridgePieces().forEach(function (q) {
        var sp = toScreen(q.group.position);
        var pd = Math.hypot(sp.x - e.clientX, sp.y - e.clientY);
        if (pd < 132) dodgeFridgePiece(q, e.clientX < sp.x ? 1 : -1);
        else if (pd < 215 && elapsed - q.fearReactAt > 1.6) {
          // PHASE 6: finger nearby but not touching = visible fear
          q.fearReactAt = elapsed;
          q.squashV -= 1.3 * q.def.rig.trembleAmp;
          burstTearsFromEyes([q], 1, 0.5);
          fridgeStats.fearReactions++;
          cryTimer = Math.max(cryTimer, 0.8);
        }
      });
    }
    if (state === 'collect' && !catchAnim) { // hand/pointer approaches: hop!
      var near2 = nearestEscapePiece(e.clientX, e.clientY);
      if (near2.piece && near2.dist < 148) {
        var sp4 = toScreen(pieceVisualCenter(near2.piece));
        triggerEscapeHop(near2.piece, sp4.x - e.clientX, sp4.y - e.clientY);
      }
    }
    if (state === 'aim') { // drag aims the BLADE EDGE; guide follows.
      // Cut 1: horizontal drag moves the vertical plane between the
      // eyes. Cut 2: vertical drag moves the horizontal plane.
      var ac = aimClamp();
      if (cuts === 0) aimOffset = clamp(pointerNDC.x * 0.30 * touchSensitivity, -ac, ac);
      else aimOffset = clamp(-pointerNDC.y * 0.30 * touchSensitivity, -ac, ac);
      positionKnifeTargetForAim();
    }
    if (dragPiece) {
      pointerOnYPlane(0.9, dragTarget);
      dragTarget.add(dragPiece.dragOffset);
      dragTarget.x = clamp(dragTarget.x, -1.35, 1.35);
      dragTarget.z = clamp(dragTarget.z, -1.5, 2.35);
      dragTarget.y = 1.05; // lifted above tray/pot while dragging
    }
    if (downInfo && state === 'transfer' && cook.phase === 'cooking' &&
        Math.hypot(e.clientX - downInfo.x, e.clientY - downInfo.y) > 70) {
      downInfo.x = e.clientX; downInfo.y = e.clientY; // drag-stir, repeatable
      cookAction();
    }
    if (downInfo && !downInfo.swiped && state === 'aim') {
      var dx = e.clientX - downInfo.x, dy = e.clientY - downInfo.y;
      var dtMs = Math.max(16, e.timeStamp - downInfo.t);
      if (cuts === 0) {
        if (Math.abs(dx) < 150 && ((dy > 55 && dtMs < 1000) || dy > 105)) {
          downInfo.swiped = true; doCut(1);
        }
      } else {
        if (Math.abs(dy) < 130 && ((Math.abs(dx) > 58 && dtMs < 1000) || Math.abs(dx) > 110)) {
          downInfo.swiped = true; doCut(1);
        }
      }
    }
  }
  function pointerEnd(e) {
    pointerDown = false;
    if (!dragPiece && state === 'transfer' && downInfo &&
        (e.timeStamp - downInfo.t) < 4000 &&
        Math.hypot(e.clientX - downInfo.x, e.clientY - downInfo.y) < 20) {
      // tap fallback if pointerdown raycast missed the small tray piece
      var best = null, bestD = 175;
      pieces.forEach(function (q) {
        if (q.state !== 'tray') return;
        var sp = toScreen(pieceVisualCenter(q));
        var d = Math.hypot(sp.x - e.clientX, sp.y - e.clientY);
        if (d < bestD) { bestD = d; best = q; }
      });
      if (best) dropIntoPot(best);
    }
    if (dragPiece) {
      var piece = dragPiece;
      var wasTap = downInfo && (e.timeStamp - downInfo.t) < 4000 &&
        Math.hypot(e.clientX - downInfo.x, e.clientY - downInfo.y) < 16;
      dragPiece = null;
      var overPot = Math.hypot(piece.group.position.x - POT_POS.x,
                               piece.group.position.z - POT_POS.z) < 1.3;
      if (wasTap) { // tap piece -> it arcs into the pot (one at a time)
        dropIntoPot(piece);
      } else if (overPot) {
        dropIntoPot(piece);
      } else {
        GameState.setEntityState(piece, 'tray'); CVKAudio.click();
      }
    }
    downInfo = null;
  }
  canvas.addEventListener('pointerdown', function (e) {
    lastPointerEventAt = performance.now(); onDown(e);
  });
  canvas.addEventListener('pointermove', function (e) {
    lastPointerEventAt = performance.now(); onMove(e);
  });
  canvas.addEventListener('pointerup', pointerEnd);
  canvas.addEventListener('pointercancel', pointerEnd);
  /* v4.2.2 touch fallback: some Android file viewers/WebViews deliver
     touch events unreliably as pointer events. If pointer events are
     flowing (Chrome), touch handlers stand down (dedupe window). */
  function touchPoint(e) {
    var t = (e.changedTouches && e.changedTouches[0]) ||
            (e.touches && e.touches[0]);
    return t ? { clientX: t.clientX, clientY: t.clientY,
                 timeStamp: e.timeStamp } : null;
  }
  canvas.addEventListener('touchstart', function (e) {
    if (performance.now() - lastPointerEventAt < 800) return;
    var pt = touchPoint(e); if (pt) { e.preventDefault(); onDown(pt); }
  }, { passive: false });
  canvas.addEventListener('touchmove', function (e) {
    if (performance.now() - lastPointerEventAt < 800) return;
    var pt = touchPoint(e); if (pt) { e.preventDefault(); onMove(pt); }
  }, { passive: false });
  canvas.addEventListener('touchend', function (e) {
    if (performance.now() - lastPointerEventAt < 800) return;
    var pt = touchPoint(e); if (pt) pointerEnd(pt);
  }, { passive: false });
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  document.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });

  $('btn-start').addEventListener('click', function () { startGame(levelIndex); });
  var cookActionBtn = $('btn-cook-action');
  if (cookActionBtn) cookActionBtn.addEventListener('click', function () {
    CVKAudio.unlock(); cookAction();
  });
  var openFridgeBtn = $('btn-open-fridge');
  if (openFridgeBtn) openFridgeBtn.addEventListener('click', function () {
    CVKAudio.unlock(); openFridge();
  });
  /* v4.2.2: decode first level's fridge/pickup lines during menu idle
     (AudioContext starts suspended pre-gesture; decode still works), so
     the potato can speak the moment the door opens. */
  setTimeout(function () {
    try {
      CVKAudio.ensure();
      if (CVKAudio.preloadLevel) CVKAudio.preloadLevel(levelDef().items);
    } catch (e) {}
  }, 700);
  $('btn-next').addEventListener('click', function () {
    CVKAudio.click(); startGame(Math.min(levelIndex + 1, MAIN_LEVEL_COUNT - 1)); });
  $('btn-levels').addEventListener('click', function () { CVKAudio.click(); showLevels();
    renderLevelCards(); $('overlay-levels').classList.remove('hidden'); });
  function closeMenu() { setPaused(false); }
  $('btn-menu').addEventListener('click', function () {
    CVKAudio.click(); setPaused(!paused);
  });
  $('btn-resume').addEventListener('click', function () {
    CVKAudio.click(); setPaused(false);
  });
  $('btn-main-menu').addEventListener('click', function () {
    CVKAudio.click(); showLevels();
  });
  $('btn-levels-menu').addEventListener('click', function () {
    CVKAudio.click(); renderLevelCards();
    $('overlay-levels').classList.remove('hidden');
  });
  $('btn-back-levels').addEventListener('click', function () {
    CVKAudio.click(); $('overlay-levels').classList.add('hidden');
  });
  $('btn-settings-menu').addEventListener('click', function () {
    CVKAudio.click(); openSettings('menu');
  });
  $('menu-settings').addEventListener('click', function () {
    CVKAudio.click(); openSettings('pause');
  });
  $('btn-back-settings').addEventListener('click', function () {
    CVKAudio.click(); closeSettings();
  });
  $('btn-howto').addEventListener('click', function () {
    CVKAudio.click(); $('overlay-howto').classList.remove('hidden');
  });
  $('btn-back-howto').addEventListener('click', function () {
    CVKAudio.click(); $('overlay-howto').classList.add('hidden');
  });
  $('btn-sound-menu').addEventListener('click', function () {
    CVKAudio.setEnabled(!CVKAudio.isEnabled()); paintSound();
    if (CVKAudio.isEnabled()) CVKAudio.click();
  });
  $('set-haptics').addEventListener('click', function () {
    hapticsOn = !hapticsOn; saveUiSettings(); paintFeelSettings();
    CVKAudio.click(); if (hapticsOn) buzz(24);
  });
  $('set-sensitivity').addEventListener('input', function (e) {
    touchSensitivity = clamp(e.target.value / 100, 0.5, 1.6);
    saveUiSettings(); paintFeelSettings();
  });
  paintSound(); paintFeelSettings();
  $('menu-levels').addEventListener('click', function () { CVKAudio.click(); showLevels();
    renderLevelCards(); $('overlay-levels').classList.remove('hidden'); });
  $('btn-cut').addEventListener('click', function () { CVKAudio.click(); doCut(1); });
  $('btn-replay').addEventListener('click', function () { CVKAudio.click(); startGame(levelIndex); });
  $('menu-restart').addEventListener('click', function () { CVKAudio.click(); startGame(levelIndex); });
  $('menu-sound').addEventListener('click', function () {
    var on = !CVKAudio.isEnabled();
    CVKAudio.setEnabled(on);
    paintSound();
    if (on) CVKAudio.click();
  });
  /* Phase 6 camera-shake setting: Off/Low/Normal, persisted. */
  setShakeSetting(shakeSetting); // paint label from stored value
  $('menu-shake').addEventListener('click', function () {
    var order = ['normal', 'low', 'off'];
    setShakeSetting(order[(order.indexOf(shakeSetting) + 1) % 3]);
    CVKAudio.click();
    addShake(0.45, 'setting-preview'); // feel the new level at once
  });
  /* Phase 5 volume sliders: Master/Music/SFX/Voices, persisted. */
  (function wireVolumes() {
    var vols = CVKAudio.volumes();
    paintSound();
    ['master', 'music', 'sfx', 'voices'].forEach(function (bus) {
      var el = $('vol-' + bus), out = $('vol-' + bus + '-val');
      if (!el) return;
      el.value = Math.round(vols[bus] * 100);
      if (out) out.textContent = el.value + '%';
      el.addEventListener('input', function () {
        CVKAudio.ensure();
        CVKAudio.setVolume(bus, el.value / 100);
        if (out) out.textContent = el.value + '%';
      });
      el.addEventListener('change', function () { CVKAudio.click(); });
    });
  })();
  window.addEventListener('keydown', function (e) {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (state !== 'start') { CVKAudio.click(); setPaused(!paused); }
      return;
    }
    if (paused) return;
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      if (state === 'start') startGame();
      else if (state === 'fridgeClosed') openFridge();
      else if (state === 'fridgeOpen') catchFridgePotato();
      else if (state === 'collect') { // accessibility/testing fallback
        var esc = pieces.filter(function (q) { return q.state === 'escape'; })[0];
        if (esc) catchPiece(esc);
      }
      else if (state === 'idle') pickupKnife();
      else if (state === 'aim') doCut(1);
      else if (state === 'transfer') {
        var next = nextTrayPiece();
        if (next) dropIntoPot(next);
      } else if (state === 'complete') startGame(levelIndex);
    } else if (e.code === 'KeyR') resetGame();
    else if (e.code.indexOf('Arrow') === 0) {
      e.preventDefault();
      // arrow-key aim is blade-aligned, axis matches the cut plane
      var step = 0.03;
      if (cuts === 0) {
        if (e.code === 'ArrowLeft') aimOffset -= step;
        if (e.code === 'ArrowRight') aimOffset += step;
      } else {
        if (e.code === 'ArrowUp') aimOffset -= step;
        if (e.code === 'ArrowDown') aimOffset += step;
      }
      aimOffset = clamp(aimOffset, -aimClamp(), aimClamp());
      if (state === 'aim' || state === 'grabbing')
        positionKnifeTargetForAim();
    }
  });

  /* ================= knife + right hand animation ================= */
  var _gripPos = new THREE.Vector3(), _gripTmp = new THREE.Vector3(), _wrist = new THREE.Vector3();
  function knifeTip(out) {
    knife.updateMatrixWorld();
    return knife.localToWorld(out.set(-1.1, -0.04, 0));
  }
  var currentGripX = 0.38; // handle anchor point the hand is glued to
  function syncRightHandToKnife(gripX) {
    currentGripX = gripX == null ? 0.38 : gripX;
    knife.updateMatrixWorld();
    rightHand.position.copy(knife.localToWorld(
      _gripPos.set(currentGripX, 0.03, -0.14)));
    rightHand.quaternion.copy(knife.quaternion);
  }
  function handleAnchorWorld(out) {
    knife.updateMatrixWorld();
    return knife.localToWorld((out || new THREE.Vector3())
      .set(currentGripX, 0.03, -0.14));
  }
  /* Cut 1: blade over centre line, tip up-screen; presses DOWN slowly,
     sinking through the potato over CUT_MAIN[0] seconds. */
  var CHOP1_TOP = new THREE.Vector3(0.4, 1.58, 0.24);
  var CHOP1_BOT = new THREE.Vector3(0.48, 1.0, 0.42); // sinks into the top
  /* Cut 2: blade horizontal, sweeps right->left while pressing down. */
  var CHOP2_R = new THREE.Vector3(1.02, 1.46, 0.34);
  var CHOP2_L = new THREE.Vector3(-0.42, 1.0, 0.34);
  var juiceLineAcc = 0, tearAcc = 0;
  var gripAmount = 0.3;
  /* Pose driver: named poses per interaction, blended in updatePose.
     Grab/carry curl sized by ingredient (bigger = fingers more open
     around it); knifeGrip tightens 0.82 -> 1.0 through the cut;
     only purposeful hands are visible (no idle left hand in B;
     both hands legit in C; potAdd hand only while dragging in D). */
  function updateGrip(dt) {
    var rp = 'idle', rc = null, rt = null, rs = null;
    function usePose(name, curlOverride) {
      rp = name;
      var P = HAND_POSES[name];
      rc = curlOverride == null ? P.curl : curlOverride;
      rt = P.thumb; rs = P.spread;
    }
    if (state === 'start' || state === 'fridgeClosed' ||
        state === 'fridgeOpening' || state === 'fridgeOpen')
      usePose('fridgeReach');
    else if (state === 'fridgeCatch' && fridgeCatchPiece) {
      var sz = clamp(1.15 - fridgeCatchPiece.def.shape.A * 0.55, 0.45, 0.95);
      grabCurlByIngredient[fridgeCatchPiece.def.id] = +sz.toFixed(3);
      var ft = clamp(fridgeCatchT, 0, 1);
      if (ft < 0.27) usePose('fridgeReach', 0.12);
      else if (ft < 0.40) usePose('grab', sz);
      else if (ft < 0.76) usePose('carry', sz);
      else if (ft < 0.86) usePose('release');
      else usePose('fridgeReach', 0.3);
    }
    else if (state === 'toCutting' || state === 'placing' ||
             state === 'idle') usePose('idle');
    else if (state === 'grabbing')
      usePose('knifeGrip', 0.45 + clamp(grabT, 0, 1) * 0.4);
    else if (state === 'aim' || state === 'nextIngredient')
      usePose('knifeGrip', 0.82);
    else if (state === 'chopping')
      usePose('knifeGrip', 0.82 + chopProg * 0.18); // tightens to 1.0
    else if (state === 'collectIntro') usePose('catchReady');
    else if (state === 'collect') {
      if (catchAnim) {
        var ct = clamp(catchAnim.t, 0, 1);
        if (ct < 0.30) usePose('catchReady', 0.1);
        else if (ct < 0.46) usePose('catch');
        else if (ct < 0.84) usePose('carry', 0.88);
        else if (ct < 0.93) usePose('release');
        else usePose('catchReady');
      } else usePose('catchReady');
    }
    else if (state === 'collectDone' || state === 'transition')
      usePose('release');
    else if (state === 'transfer' || state === 'complete')
      usePose(dragPiece ? 'potAdd' : 'release');
    rightHand.userData.setPose(rp, rc, rt, rs);
    gripAmount = rightHand.userData.curlTarget[1];
    if (leftHand.visible)
      leftHand.userData.setPose('bowlHold', HAND_POSES.bowlHold.curl,
        HAND_POSES.bowlHold.thumb, HAND_POSES.bowlHold.spread);
    rightHand.userData.updatePose(dt, elapsed, 0);
    leftHand.userData.updatePose(dt, elapsed, 2.4);
    updateGuideLine();
  }

  function updateKnifeAndHands(dt) {
    if (state === 'grabbing') {
      grabT += dt / 0.95;
      var t = clamp(grabT, 0, 1);
      if (t < 0.45) {
        var k = smooth(t / 0.45);
        knife.updateMatrixWorld();
        _gripPos.copy(knife.localToWorld(_gripTmp.set(0.38, 0.03, -0.14)));
        rightHand.position.lerpVectors(RIGHT_REST_POS, _gripPos, k);
        rightHand.position.y += Math.sin(k * Math.PI) * 0.16;
        rightHand.quaternion.slerpQuaternions(RIGHT_REST_QUAT, KNIFE_REST.quat, k);
      } else {
        if (!knifeHeld) {
          knifeHeld = true;
          buzz(18);
          CVKAudio.gasp(0);
          pieces.forEach(function (p) { p.squashV -= 2.6; });
          burstTearsFromEyes(pieces, 2, 0.45);
        }
        var k2 = smooth((t - 0.45) / 0.55);
        knife.position.lerpVectors(KNIFE_REST.pos, knifeTarget, k2);
        knife.position.y += Math.sin(k2 * Math.PI) * 0.35;
        knife.quaternion.slerpQuaternions(KNIFE_REST.quat, KNIFE_AIM_QUAT, k2);
        syncRightHandToKnife();
      }
      if (grabT >= 1) {
        state = 'aim';
        $('btn-cut').classList.remove('hidden');
        setInstruction(cuts === 0 ? 'Drag to aim, swipe DOWN! '
                                  : 'Aim, then swipe SIDEWAYS! ');
      }
    } else if (state === 'aim') {
      // blade EDGE tracks the guide line exactly (no x/z wobble; only
      // a gentle height bob, which cannot move the plane offset)
      _v.set(knifeTarget.x, 0.95 + Math.sin(elapsed * 2.1) * 0.03,
             knifeTarget.z);
      knife.position.x = damp(knife.position.x, _v.x, 18, dt);
      knife.position.y = damp(knife.position.y, _v.y, 18, dt);
      knife.position.z = damp(knife.position.z, _v.z, 18, dt);
      if (Math.abs(knife.position.x - _v.x) < 0.004) knife.position.x = _v.x;
      if (Math.abs(knife.position.z - _v.z) < 0.004) knife.position.z = _v.z;
      knife.quaternion.slerp(KNIFE_AIM_QUAT, 1 - Math.exp(-12 * dt));
      syncRightHandToKnife();
    } else if (state === 'chopping' && chopIndex === 0) {
      chopT += dt * chopSpeed;
      var A = 0.6, M = CUT_MAIN[0], R = 0.95; // approach / main press / recovery
      // anticipation -> contact -> separation -> settle; approach and
      // press targets are offset so the EDGE is on the locked plane
      _edgeOff.copy(EDGE_LOCAL).applyQuaternion(KNIFE_CHOP1_QUAT)
        .multiplyScalar(knife.scale.x);
      var top1 = _v.set(planeWorldX() - _edgeOff.x, CHOP1_TOP.y, CHOP1_TOP.z).clone();
      var bot1 = new THREE.Vector3(planeWorldX() - _edgeOff.x, CHOP1_BOT.y, CHOP1_BOT.z);
      if (chopT < A) { // anticipation: rise + align over the plane
        var kr = smooth(chopT / A);
        knife.position.lerpVectors(chopFrom, top1, kr);
        knife.quaternion.slerpQuaternions(chopFromQuat, KNIFE_CHOP1_QUAT, kr);
        if (!chopContact && kr > 0.55 &&
            bladeEdgeWorld(_edge).y <= curDef().restY + 0.62) beginContact();
        chopProg = 0;
      } else if (chopT < A + M) { // contact: SLOW press, edge locked
        if (!chopContact) beginContact();
        var kd = (chopT - A) / M;
        chopProg = kd;
        CVKAudio.screamIntensity(kd);
        var ke = kd * kd * (3 - 2 * kd) * 0.55 + kd * 0.45; // gradual, slight ease
        knife.position.lerpVectors(top1, bot1, clamp(ke, 0, 1));
        knife.quaternion.copy(KNIFE_CHOP1_QUAT);
        knife.position.x += planeWorldX() - bladeEdgeWorld(_edge).x;
        knife.position.z += Math.sin(elapsed * 31) * 0.004; // effort tremor (not across plane)
        curPieces().forEach(function (p) { p.squash = -0.13 * p.def.rig.cutSquash * Math.sin(Math.min(1, kd * 1.15) * Math.PI * 0.62); });
        if (cutLine) {
          var total = cutLine.geometry.index.count;
          cutLine.geometry.setDrawRange(0, Math.floor(total * kd / 3) * 3);
        }
        juiceLineAcc += dt * 34;
        while (juiceLineAcc >= 1) {
          juiceLineAcc -= 1;
          var jz = POT_CENTER.z - 0.42 + kd * 0.84; // juice at blade line
          spawnJuiceAt(planeWorldX(), curDef().restY + 0.34 - kd * 0.22, jz, 2, 0.9, curDef().juice, 'contact');
          juiceSpawnNearBlade++;
          if (Math.random() < 0.16) spawnPuddle(planeWorldX(), jz, curDef().juice, { max: 0.7 });
        }
        if (lastCutInfo) lastCutInfo.juiceNearBlade = juiceSpawnNearBlade;
        tearAcc += dt * 11;
        while (tearAcc >= 1) { tearAcc -= 1; burstTearsFromEyes(curPieces(), 1, 0.7); }
        if (kd >= 0.995 && !chopDidSplit) { chopDidSplit = true; splitVertical(); }
      } else if (chopT < A + M + R) { // separation + settle
        if (!chopDidSplit) { chopDidSplit = true; splitVertical(); }
        var kc = smooth((chopT - A - M) / R);
        knife.position.lerpVectors(bot1, KNIFE_HOVER2, kc);
        knife.position.y += Math.sin(kc * Math.PI) * 0.42;
        knife.quaternion.slerpQuaternions(KNIFE_CHOP1_QUAT, KNIFE_AIM_QUAT, kc);
      } else {
        aimOffset = 0; positionKnifeTargetForAim();
        state = 'aim';
        $('btn-cut').classList.remove('hidden');
        setInstruction('Aim, then swipe SIDEWAYS! ↔');
      }
      syncRightHandToKnife(0.38 + 0.22 * chopProg);
    } else if (state === 'chopping' && chopIndex === 1) {
      chopT += dt * chopSpeed;
      var A2 = 0.6, M2 = CUT_MAIN[1], R2 = 1.35;
      _edgeOff.copy(EDGE_LOCAL).applyQuaternion(KNIFE_CHOP2_QUAT)
        .multiplyScalar(knife.scale.x);
      var sweepZ = planeWorldZ() - _edgeOff.z;
      var r2 = new THREE.Vector3(CHOP2_R.x, CHOP2_R.y, sweepZ);
      var l2 = new THREE.Vector3(CHOP2_L.x, CHOP2_L.y, sweepZ);
      if (chopT < A2) { // anticipation
        var kr2 = smooth(chopT / A2);
        knife.position.lerpVectors(chopFrom, r2, kr2);
        knife.quaternion.slerpQuaternions(chopFromQuat, KNIFE_CHOP2_QUAT, kr2);
        if (!chopContact && kr2 > 0.55 &&
            bladeEdgeWorld(_edge).y <= curDef().restY + 0.62) beginContact();
        chopProg = 0;
      } else if (chopT < A2 + M2) { // contact: sweep, edge locked to plane
        if (!chopContact) beginContact();
        var ks = (chopT - A2) / M2;
        chopProg = ks;
        CVKAudio.screamIntensity(ks);
        var ke2 = ks * ks * (3 - 2 * ks) * 0.5 + ks * 0.5;
        knife.position.lerpVectors(r2, l2, clamp(ke2, 0, 1));
        knife.position.y += Math.sin(elapsed * 29) * 0.006;
        knife.quaternion.copy(KNIFE_CHOP2_QUAT);
        knife.position.z += planeWorldZ() - bladeEdgeWorld(_edge).z;
        curPieces().forEach(function (p) { p.squash = -0.15 * p.def.rig.cutSquash * Math.sin(Math.min(1, ks * 1.1) * Math.PI * 0.62); });
        var progR = clamp((ks - 0.02) / 0.46, 0, 1);  // right half first
        var progL = clamp((ks - 0.5) / 0.48, 0, 1);   // then left half
        if (cutLine2[1]) cutLine2[1].geometry.setDrawRange(0,
          Math.floor(cutLine2[1].geometry.index.count * progR / 3) * 3);
        if (cutLine2[0]) cutLine2[0].geometry.setDrawRange(0,
          Math.floor(cutLine2[0].geometry.index.count * progL / 3) * 3);
        juiceLineAcc += dt * 36;
        while (juiceLineAcc >= 1) {
          juiceLineAcc -= 1;
          var jx = 0.62 - ks * 1.24; // juice along blade line, both halves
          spawnJuiceAt(jx, curDef().restY + 0.3 - ks * 0.18, planeWorldZ(), 2, 0.95, curDef().juice, 'contact');
          juiceSpawnNearBlade++;
          if (Math.random() < 0.16) spawnPuddle(jx, planeWorldZ() + 0.1, curDef().juice, { max: 0.7 });
        }
        if (lastCutInfo) lastCutInfo.juiceNearBlade = juiceSpawnNearBlade;
        tearAcc += dt * 12;
        while (tearAcc >= 1) { tearAcc -= 1; burstTearsFromEyes(curPieces(), 1, 0.8); }
        if (ks >= 0.995 && !chopDidSplit) { chopDidSplit = true; splitHorizontal(); }
      } else if (chopT < A2 + M2 + R2) { // lift clear, set knife in corner
        if (!chopDidSplit) { chopDidSplit = true; splitHorizontal(); }
        // knife/hand reach the corner by 55% of recovery; the quarters
        // then settle resting 2x2 with nothing covering them
        var kc2 = smooth(clamp((chopT - A2 - M2) / (R2 * 0.55), 0, 1));
        knife.position.lerpVectors(l2, KNIFE_SETDOWN.pos, kc2);
        knife.position.y += Math.sin(kc2 * Math.PI) * 0.5;
        knife.quaternion.slerpQuaternions(KNIFE_CHOP2_QUAT, KNIFE_SETDOWN.quat, kc2);
        syncRightHandToKnife();
      } else {
        if (cutIndex < levelDef().items.length - 1) beginNextIngredient();
        else beginCollect(); // all cut -> Sequence C escaping pieces
      }
      if (state === 'chopping') syncRightHandToKnife();
    } else if (state === 'transition') {
      transitionT += dt / 1.5;
      var tt = clamp(transitionT, 0, 1);
      camBlend = smooth(tt);
      var fade = $('fade');
      if (fade) fade.style.opacity = String(Math.sin(tt * Math.PI) * 0.92);
      if (tt >= 0.5 && !transitionSwapped) { transitionSwapped = true; swapToCooking(); }
      if (transitionSwapped) { // same pieces arc held-bowl -> cooking bowl
        var dk2 = smooth(clamp((tt - 0.5) * 2, 0, 1));
        pieces.forEach(function (q) {
          if (q.state !== 'trayTravel' || !q.travelFrom) return;
          q.group.position.lerpVectors(q.travelFrom, q.slot, dk2);
          q.group.position.y += Math.sin(dk2 * Math.PI) * 0.4;
          q.group.rotation.set(
            lerp(q.travelRotFrom.x, q.slotRot.x, dk2),
            lerp(q.travelRotFrom.y, q.slotRot.y, dk2),
            lerp(q.travelRotFrom.z, q.slotRot.z, dk2));
        });
      }
      if (transitionT >= 1) {
        pieces.forEach(function (q) {
          if (q.state === 'trayTravel') {
            GameState.setEntityState(q, 'tray');
            q.group.position.copy(q.slot); q.vel.set(0, 0, 0);
          }
        });
        state = 'transfer'; addShake(0.26, 'cooking-entry');
        if (fade) fade.style.opacity = '0';
        setInstruction(METHODS[cook.method].addText + ' ');
        updateCookHud();
      }
    } else if (state === 'transfer' || state === 'complete') {
      // potAdd hand: visible ONLY while dragging a piece to the pot,
      // gripping it from above-right so the face stays visible
      if (dragPiece && state === 'transfer') {
        rightHand.visible = true; rightForearm.group.visible = true;
        rightHand.scale.setScalar(1.02);
        rightHand.position.set(dragPiece.group.position.x + 0.34,
          dragPiece.group.position.y + 0.48,
          dragPiece.group.position.z + 0.3);
        rightHand.quaternion.slerp(HAND_GRAB_QUAT, 1 - Math.exp(-10 * dt));
        poseArm(rightForearm, rightHand, RIGHT_COLLECT_ANCHOR);
      } else if (sceneMode === 'cook') {
        rightHand.visible = false; rightForearm.group.visible = false;
      }
      // collection bowl fades/slides away once empty, no empty bowl lingers
      var bowlEmpty = !nextTrayPiece();
      cookBowlOpacity = damp(cookBowlOpacity, bowlEmpty ? 0 : 1, 5.5, dt);
      if (bowlEmpty && cookBowlOpacity < 0.02) cookBowlOpacity = 0;
      cookBowl.setOpacity(cookBowlOpacity);
      if (cookBowl.visible) {
        var bs2 = damp(cookBowl.scale.x,
          bowlEmpty ? 0.9 : (totalPieces() > 8 ? 1.18 : 1), 3.2, dt);
        cookBowl.scale.set(bs2, 1, bs2);
        cookBowl.position.z = damp(cookBowl.position.z, bowlEmpty ? 2.3 : 2.04, 3.2, dt);
      }
      // knife/hand are gone with the cooking scene; highlight next piece
      var nxt = nextTrayPiece();
      if (trayRing) {
        trayRing.visible = !!nxt && state === 'transfer';
        if (nxt) {
          var nc = pieceVisualCenter(nxt);
          trayRing.position.set(nc.x, nc.y + 0.04, nc.z);
          var pulse = (totalPieces() > 8 ? 0.62 : totalPieces() > 4 ? 0.74 : 0.95) *
            (1 + Math.sin(elapsed * 5.5) * 0.1);
          trayRing.scale.set(pulse, pulse, 1);
          trayRing.material.opacity = 0.75 + Math.sin(elapsed * 5.5) * 0.25;
        }
      }
    } else if (state === 'idle') { // board idle: hand rests by the knife
      rightHand.position.set(RIGHT_REST_POS.x,
        RIGHT_REST_POS.y + Math.sin(elapsed * 1.7) * 0.015, RIGHT_REST_POS.z);
      rightHand.quaternion.copy(RIGHT_REST_QUAT);
    }
    if (knife.visible) {
      _wrist.copy(rightHand.userData.wristLocal).applyQuaternion(rightHand.quaternion)
        .add(rightHand.position);
      poseForearm(rightForearm, _wrist);
    }
  }

  /* ================= emotion + voice-driven mouth =================
     Event-driven named states per piece; parameters lerp smoothly
     (eye openness, brow height/angle, pupil size, mouth, tremble,
     tear rate, squash via tremble/breathe). Mouth follows the ACTUAL
     voice envelope only — still when silent. */
  function desiredEmotion(p) {
    if (p.sepTimer > 0) return 'separated';
    if (state === 'complete') return 'sad'; // sad/tired, NEVER smiling
    if (p.state === 'pot') return cryTimer > 0.4 ? 'crying' : 'sad';
    if (p.state === 'falling' || p.state === 'drag') return 'grabbed';
    if (p.state === 'caught') return 'grabbed';
    if (p.state === 'escape') return (p.hopT >= 0) ? 'escaping' : 'escaping';
    if (p.state === 'bowlC' || p.state === 'bowlA' || p.state === 'waitingTray') return 'crying';
    if (p.state === 'waitingBowl') return p.def.preCry ? 'crying' : 'nervous';
    if (p.state === 'placingWait') return 'scared';
    if (state === 'nextIngredient') return p.ingIdx === cutIndex ? 'scared' : 'crying';
    if (state === 'start' || state === 'fridgeClosed') return 'calm';
    if (state === 'fridgeOpening' || state === 'fridgeOpen')
      return p.hopT >= 0 ? 'escaping'
        : (p.def.preCry || cryTimer > 0 ? 'crying' : 'scared'); // onion cries pre-cut
    if (state === 'fridgeCatch') return 'grabbed';
    if (state === 'toCutting' || state === 'placing')
      return cryTimer > 0.5 ? 'crying' : 'nervous';
    if (state === 'idle') return (p.def.preCry || cryTimer > 0.5) ? 'crying' : 'calm';
    if (state === 'grabbing') return 'scared'; // knife pickup
    if (state === 'aim') {
      if (p.def.preCry || cryTimer > 0.4) return 'crying';
      if (p.def.rig.braveUntil && fearTarget < p.def.rig.braveUntil) return 'nervous'; // pepper: brave…
      return fearTarget > 0.78 ? 'trembling'                  // …then panic
        : fearTarget > 0.55 ? 'scared' : 'nervous';
    }
    if (state === 'chopping')
      return chopContact && !chopDidSplit ? 'beingCut' : 'trembling';
    if (state === 'collectIntro' || state === 'collect') return 'escaping';
    if (state === 'collectDone' || state === 'transition') return 'crying';
    if (state === 'transfer')
      return p.state === 'tray' ? (cryTimer > 0.4 ? 'crying' : 'nervous')
                                : 'crying';
    return 'nervous';
  }
  function updateEmotion(dt) {
    if (cryTimer > 0) cryTimer -= dt;
    if (gaspCooldown > 0) gaspCooldown -= dt;
    // knife-proximity fear drives nervous/scared/trembling in aim
    if (state === 'aim') {
      knifeTip(_v);
      var d = Math.hypot(_v.x - POT_CENTER.x, _v.z - POT_CENTER.z);
      fearTarget = clamp(curDef().rig.fearFloor + clamp(1.45 - d / 1.25, 0.3, 1) * curDef().rig.fearGain, 0.3, 1);
      if (cryTimer > 0) fearTarget = Math.max(fearTarget, 0.92);
      if (fearTarget > 0.86 && emo.fear < 0.72 && gaspCooldown <= 0) {
        gaspCooldown = 3.5;
        CVKAudio.gasp(1);
      }
    }
    var voiceLevel = CVKAudio.mouthLevel();
    emo.mouthOpen = damp(emo.mouthOpen, voiceLevel, 24, dt);
    var fearSum = 0;
    pieces.forEach(function (p) {
      if (p.sepTimer > 0) p.sepTimer -= dt;
      setEmotion(p, desiredEmotion(p));
      var base = EMOTIONS[p.emo.state], rig = p.def.rig;
      var rate = p.personality.blendRate;
      EMOTION_PARAMS.forEach(function (k) {
        var tv = base[k];
        if (k === 'fear') // per-ingredient fear curve (pepper late panic)
          tv = clamp(rig.fearFloor + Math.pow(base.fear, rig.fearCurve) *
            rig.fearGain * (1 - rig.fearFloor), 0, 1);
        else if (k === 'eyeOpen') tv = base.eyeOpen * rig.eyeOpenMul;
        else if (k === 'browRaise') tv = clamp(base.browRaise * (0.6 + rig.browMove * 6), 0, 1.15);
        else if (k === 'browAngle') tv = clamp(base.browAngle * rig.browTilt, 0, 1.2);
        else if (k === 'tremble') tv = clamp(base.tremble * rig.trembleAmp, 0, 1.3);
        else if (k === 'tearRate') tv = base.tearRate * rig.tearRate;
        else if (k === 'cheek') tv = base.cheek * rig.cheek;
        var r = (k === 'fear' && tv > p.emo.params[k])
          ? rate * rig.fearRise : rate * (k === 'fear' ? rig.fearFall : 1);
        p.emo.params[k] = damp(p.emo.params[k], tv, r, dt);
      });
      // squeeze also follows the voice a little (eyes shut on loud sobs)
      p.emo.params.squeeze = clamp(p.emo.params.squeeze +
        voiceLevel * 0.12 * dt * 8, 0, 0.85);
      p.emo.tearBead = clamp((p.emo.params.tearRate - 0.08) * 1.15 * p.def.rig.tearBead, 0, 1);
      // per-piece mouth: same envelope, own amplitude + lag (personality)
      p.emo.mouthOpen = damp(p.emo.mouthOpen,
        clamp(voiceLevel * p.personality.voiceAmp, 0, 1),
        p.personality.mouthLag, dt);
      fearSum += p.emo.params.fear;
    });
    emo.fear = pieces.length ? fearSum / pieces.length : 0;
    emo.worried = pieces.length ? pieces[0].emo.params.worried : 0;
    emo.cheek = pieces.length ? pieces[0].emo.params.cheek : 0.3;
    emo.tearBead = pieces.length ? pieces[0].emo.tearBead : 0;
    fearTarget = emo.fear;
    // varied sobbing between cuts (never overlaps the scream channel);
    // pitch comes from a piece personality so pieces sound different
    sobTimer -= dt;
    if (cryTimer > 0.2 && sobTimer <= 0 && !CVKAudio.voiceBusy()) {
      sobTimer = (0.75 + Math.random() * 0.65) / curDef().voice.sobRate;
      var sp2 = pieces[(Math.random() * pieces.length) | 0];
      var pitch = sp2 ? sp2.personality.whimperPitch : 1;
      if (sp2) setVoiceFor(sp2);
      if (sceneMode === 'cook') CVKAudio.complain(pitch); else CVKAudio.sob(pitch);
    }
    complainTimer -= dt; // boiling complaining sobs even between yelps
    if (sceneMode === 'cook' && potCount > 0 && state !== 'complete' &&
        complainTimer <= 0 && !CVKAudio.voiceBusy()) {
      complainTimer = 2.4 + Math.random() * 1.8;
      var cp = pieces.filter(function(q){return q.state==='pot';});
      cp = cp[(Math.random()*cp.length)|0] || pieces[0];
      if (cp) { setVoiceFor(cp); CVKAudio.complain(cp.personality.whimperPitch); }
      cryTimer = Math.max(cryTimer, 0.9);
    }
    whimperTimer -= dt;
    if (state === 'aim' && emo.fear > 0.6 && whimperTimer <= 0 &&
        !CVKAudio.voiceBusy()) {
      whimperTimer = 2.2 + Math.random() * 1.6;
      var wp = curPieces()[0] || pieces[0];
      if (wp) { setVoiceFor(wp);
        if (!mutterDone) { mutterDone = true;
          CVKAudio.mutter(wp.personality.whimperPitch); }
        else if (Math.random() < 0.5) CVKAudio.mutter(wp.personality.whimperPitch);
        else CVKAudio.whimper(wp.personality.whimperPitch); }
    }
    // pupils track the knife / pointer; in the pot they look up at you
    if (sceneMode === 'fridge' && state !== 'fridgeClosed' && state !== 'start') {
      pupilLook.x = damp(pupilLook.x, clamp(pointerNDC.x * 1.2, -1, 1), 9, dt);
      pupilLook.y = damp(pupilLook.y, clamp(pointerNDC.y, -1, 1), 9, dt);
    } else if (state === 'collect' || state === 'collectIntro' || state === 'collectDone') {
      pupilLook.x = damp(pupilLook.x, clamp(pointerNDC.x * 1.3, -1, 1), 9, dt);
      pupilLook.y = damp(pupilLook.y, clamp(-pointerNDC.y * 0.8, -1, 1), 9, dt);
    } else if (knifeHeld && sceneMode === 'cut') {
      knifeTip(_v);
      pupilLook.x = damp(pupilLook.x, clamp(_v.x / 1.0, -1, 1), 9, dt);
      pupilLook.y = damp(pupilLook.y, clamp(-(_v.z - POT_CENTER.z) / 1.1, -1, 1), 9, dt);
    } else if (state === 'transfer' || state === 'complete' || state === 'transition') {
      pupilLook.x = damp(pupilLook.x, Math.sin(elapsed * 1.3) * 0.3, 5, dt);
      pupilLook.y = damp(pupilLook.y, 0.55, 5, dt);
    } else {
      pupilLook.x = Math.sin(elapsed * 0.62) * 0.55;
      pupilLook.y = Math.cos(elapsed * 0.47) * 0.32;
    }
    /* Tear streams: rate scales with the piece's emotion tearRate and
       its personality; each eye on its own phase-offset timer. Tears
       form at the eye, roll down the cheek, fall, splash (updateTears). */
    pieces.forEach(function (p) {
      var rate = p.emo.params.tearRate * (p.personality.tearFactor / p.def.rig.tearRate) * p.def.tearMul;
      if (pieces.length > 8) rate *= 0.55; // cap emitters at 16 pieces
      if (cryTimer > 0) rate = Math.max(rate, 0.85 * p.def.tearMul);
      if (p.def.preCry) rate = Math.max(rate, 1.15 * p.def.rig.tearRate); // onion streams
      p.eyes.forEach(function (e) {
        e.tearTimer -= dt;
        if (rate > 0.22 && e.tearTimer <= 0) {
          e.tearTimer = (0.16 + Math.random() * 0.14) / rate *
            (0.8 + p.personality.tearPhase * 0.5);
          e.group.getWorldPosition(_v);
          var inPot = p.state === 'pot';
          spawnTear(_v.x + e.side * 0.1, _v.y - 0.14, _v.z + 0.07,
            e.side * (0.18 + Math.random() * 0.3), -0.5 + Math.random() * 0.3,
            0.1 + Math.random() * 0.16, (0.6 + Math.random() * 0.4) * p.def.rig.tearSize,
            inPot ? WATER_Y + 0.02 : (sceneMode === 'cook' ? 0.12 : sceneMode === 'fridge' ? 1.27 : BOARD_TOP + 0.03),
            e);
        }
      });
    });
    var dartAmt = (state==='aim'||state==='chopping') ? curDef().dart
      : (fridgePieces()[0] ? fridgePieces()[0].def.dart : 0.4);
    pupilLook.x += Math.sin(elapsed * 11.3) * 0.05 * dartAmt;
    pupilLook.y += Math.cos(elapsed * 9.1) * 0.08 * dartAmt;
    shakeAmp = emo.fear * emo.fear * 0.024 + (cryTimer > 0 ? 0.013 : 0);
  }

  /* ================= pieces physics: gravity, bounce, rest ================= */
  function updatePieces(dt) {
    pieces.forEach(function (p) {
      p.scaleFactor = damp(p.scaleFactor, p.scaleTarget, 5, dt);
      p.group.scale.setScalar(p.def.scale * p.scaleFactor);
      if (p.state === 'board' || p.state === 'tray') {
        // gravity + board/tray collision + small bounce + stable rest
        p.vel.y -= 9.8 * dt;
        p.group.position.y += p.vel.y * dt;
        if (p.group.position.y <= p.restY) {
          p.group.position.y = p.restY;
          if (p.vel.y < -1.1) { p.vel.y = -p.vel.y * 0.32; p.squashV -= 2.2; CVKAudio.plip(); }
          else p.vel.y = 0;
        }
        // slide/settle horizontally into slot, no stacking/intersecting
        p.vel.x += ((p.slot.x - p.group.position.x) * 46 - p.vel.x * 11) * dt;
        p.vel.z += ((p.slot.z - p.group.position.z) * 46 - p.vel.z * 11) * dt;
        p.group.position.x += p.vel.x * dt;
        p.group.position.z += p.vel.z * dt;
        if (Math.abs(p.group.position.x - p.slot.x) < 0.004) p.group.position.x = p.slot.x;
        if (Math.abs(p.group.position.z - p.slot.z) < 0.004) p.group.position.z = p.slot.z;
        var rd = 1 - Math.exp(-7 * dt);
        p.group.rotation.x += (p.slotRot.x - p.group.rotation.x) * rd;
        p.group.rotation.y += (p.slotRot.y - p.group.rotation.y) * rd;
        p.group.rotation.z += (p.slotRot.z - p.group.rotation.z) * rd;
      } else if (p.state === 'drag') {
        var dd = 1 - Math.exp(-16 * dt);
        p.group.position.lerp(dragTarget, dd);
        p.group.rotation.x = damp(p.group.rotation.x, BASE_TILT, 8, dt);
        p.group.rotation.z = damp(p.group.rotation.z, Math.sin(elapsed * 7 + p.seed) * 0.07, 8, dt);
        p.vel.set(0, 0, 0);
      } else if (p.state === 'falling') {
        // arc from above into the water, then splash (never above rim at rest)
        p.fallT += dt / 0.85;
        var ft = clamp(p.fallT, 0, 1);
        p.group.position.x = lerp(p.fallFrom.x, p.potTarget.x, smooth(ft));
        p.group.position.z = lerp(p.fallFrom.z, p.potTarget.z, smooth(ft));
        var arcY = lerp(p.fallFrom.y, p.potTarget.y, ft * ft)
          + Math.sin(ft * Math.PI) * 0.55;
        p.group.position.y = arcY;
        p.group.rotation.z += Math.sin(elapsed * 9 + p.seed) * 0.6 * dt;
        if (p.fallT >= 1) { p.group.position.copy(p.potTarget); landInPot(p); }
      } else if (p.state === 'pot') {
        if (p.reactT > 0) p.reactT = Math.max(0, p.reactT - dt * 0.8);
        var react = Math.sin(p.reactT * Math.PI) * 0.04;
        var mJump = 0, mSway = 1;
        if (cook.method === 'frying') // sizzle jumps + toss arc
          mJump = Math.abs(Math.sin(elapsed * 11 + p.seed * 7)) * 0.045 +
            (cook.tossT >= 0 ? Math.sin(cook.tossT * Math.PI) * 0.34 : 0);
        else if (cook.method === 'pan')
          mJump = Math.abs(Math.sin(elapsed * 7 + p.seed * 5)) * 0.025;
        else if (cook.method === 'pressure')
          mJump = Math.sin(elapsed * 29 + p.seed * 9) * 0.012 * cook.progress;
        else if (cook.method === 'oven') { mSway = 0.45; }
        else if (cook.method === 'simmering') { mSway = 0.6; }
        var swirl = cook.stirAmt * 0.07;
        p.group.position.y = p.potTarget.y
          + Math.sin(elapsed * p.def.rig.cookBobFreq * p.def.bob + p.bobPhase) * p.def.rig.cookBobAmp * mSway + react + mJump;
        p.group.position.x = p.potTarget.x + Math.sin(elapsed * 1.6 + p.bobPhase) * 0.016 * mSway
          + Math.cos(elapsed * 3.2 + p.bobPhase) * swirl;
        p.group.position.z = p.potTarget.z + Math.cos(elapsed * 1.9 + p.bobPhase) * 0.016 * mSway
          + Math.sin(elapsed * 3.2 + p.bobPhase) * swirl;
        if (cook.method === 'oven' && cook.phase === 'finishing')
          p.group.position.z += smooth(clamp(cook.finishT / 1.1, 0, 1)) * 0.85;
        p.group.rotation.x = BASE_TILT + Math.sin(elapsed * p.def.rig.cookBobFreq * 0.72 + p.bobPhase) * p.def.rig.cookSway;
        p.group.rotation.z = Math.sin(elapsed * p.def.rig.cookBobFreq * 0.8 + p.bobPhase) * p.def.rig.cookSway * 1.15
          + Math.sin(p.reactT * 14) * 0.09 * p.reactT;
        p.group.rotation.y = p.side * 0.12 + Math.sin(elapsed * 1.4 + p.bobPhase) * 0.08;
      }
      // contact shadow follows piece on board/tray; hidden in pot/drag high
      if (p.blob) {
        var onSurface = (p.state === 'board' || p.state === 'tray');
        p.blob.visible = onSurface;
        if (onSurface) {
          p.blob.position.set(p.group.position.x + p.side * 0.2,
            (sceneMode === 'cook' ? 0.105 : BOARD_TOP + 0.012), p.group.position.z + 0.04);
          var lift = clamp(p.group.position.y - p.restY, 0, 0.6);
          p.blob.material.opacity = Math.max(0.05, 0.19 - lift * 0.18);
          var bs = (p.blobScale || 0.6) * (1 + lift * 0.35);
          p.blob.scale.set(1.05 * bs, 0.78 * bs, 1);
        }
      }
      /* PHASE 5 juice: resting pieces ooze drips + grow puddles;
         picked-up/carried/dragged pieces drip as they travel. */
      if (p.juiceState.wetness > 0.05 && p.kind !== 'whole') {
        p.juiceTimer -= dt;
        var dripEvery = p.def.rig.juiceDrip / juiceQuality() *
          (0.8 + p.personality.juicePhase * 0.5);
        if (p.state === 'board' || p.state === 'waitingTray' ||
            p.state === 'tray' || p.state === 'bowlC') {
          if (p.juiceTimer <= 0) {
            p.juiceTimer = dripEvery;
            spawnJuiceDrip(p, 'resting');
            var rc = pieceVisualCenter(p);
            if (sceneMode !== 'cook' && Math.random() < 0.55)
              spawnPuddle(rc.x, rc.z + 0.14, p.def.juice, { max: 0.66, exact: true });
          }
        } else if (p.state === 'caught' || p.state === 'drag' ||
                   p.state === 'falling' || p.state === 'catching') {
          if (p.juiceTimer <= 0) {
            p.juiceTimer = dripEvery * 0.7;
            spawnJuiceDrip(p, p.state === 'caught' || p.state === 'catching'
              ? 'pickup' : 'carried');
          }
        }
      }
      // squash spring + tremble + breathe
      var sa = -p.squash * 120 - p.squashV * 9;
      p.squashV += sa * dt; p.squash += p.squashV * dt;
      p.squash = clamp(p.squash, -0.32, 0.28);
      var breathe = Math.sin(elapsed * 2.2 * p.def.rig.blend + p.personality.phase) * 0.012 *
        (1 - p.emo.params.fear);
      var sy = 1 + p.squash + breathe;
      p.inner.scale.set(1 - p.squash * 0.5, sy, 1 - p.squash * 0.5);
      // tremble: per-piece amplitude (emotion) x per-piece frequency
      var trAmp = p.emo.params.tremble * 0.026 * p.def.trembleMul * p.def.rig.trembleAmp, trF = p.personality.trembleFreq;
      p.inner.position.x = Math.sin(elapsed * trF + p.personality.phase * 7) * trAmp;
      p.inner.position.y = Math.cos(elapsed * trF * 0.92 + p.personality.phase * 5) * trAmp * 0.6;
      p.inner.rotation.z = Math.sin(elapsed * trF * 0.88 + p.personality.phase * 5) * trAmp * 1.4;
      p.eyes.forEach(function (e) { applyEye(e, dt, p); });
      p.brows.forEach(function (b) { applyBrow(b, p); });
      p.mouths.forEach(function (m) { applyMouthHalf(m, p); });
      p.cheeks.forEach(function (c) { c.material.opacity = clamp(p.emo.params.cheek * p.def.rig.cheek, 0, 0.85); });
    });
  }

  /* ================= pot / water / boiling ================= */
  function updatePot(dt) {
    if (sceneMode !== 'cook' && boiling < 0.01 && state !== 'transfer')
      return; // water vertex loop must not run during the fridge
    var allIn = actualCount('pot') >= totalPieces();
    var intensity = { boiling: 1.9, frying: 1.5, pan: 1.15, pressure: 1.7,
      simmering: 0.75, oven: 0.35 }[cook.method] || 1;
    var boilTarget = sceneMode === 'cook'
      ? (allIn ? intensity : potCount > 0 ? intensity * 0.8 : intensity * 0.5)
      : 0;
    boiling = damp(boiling, boilTarget, 1.3, dt);
    if (methodGroups.boiling && methodGroups.boiling.visible) {
      var pos = waterMesh.geometry.attributes.position;
      for (var i = 0; i < pos.count; i++) {
        var x = waterBase[i * 3], y = waterBase[i * 3 + 1];
        var edge = clamp(1 - Math.hypot(x, y) / 1.24, 0, 1);
        pos.setZ(i, (Math.sin(x * 11 + elapsed * 7.5) +
          Math.cos(y * 9 + elapsed * 6.2) +
          Math.sin((x + y) * 7 - elapsed * 9)) * 0.012 * boiling * edge);
      }
      pos.needsUpdate = true;
      waterMesh.material.color.copy(WATER_CLEAR)
        .lerp(WATER_JUICY, waterTint * 0.78);
      waterMesh.material.emissiveIntensity = 0.4 + boiling * 0.18;
      if (potGlow) potGlow.material.opacity = (0.35 + boiling * 0.3) *
        (0.85 + 0.15 * Math.sin(elapsed * 11));
    }
    // per-method surface activity (pooled; rates scale with intensity)
    var bubbleRate = cook.method === 'oven' ? 0
      : cook.method === 'pressure' && cook.lidT > 0.7 ? 0
      : boiling * (cook.method === 'simmering' ? 0.4
        : cook.method === 'pan' ? 0.55 : 1);
    updateBubbles(dt, bubbleRate);
    var steamRate = cook.method === 'pressure' && cook.lidT > 0.7 ? 0
      : boiling * (cook.method === 'oven' ? 0.5 : 1);
    updateSteam(dt, steamRate);
    foamTimer -= dt * Math.max(0.2, boiling);
    if (foamTimer <= 0 && actualCount('pot') > 0 && cook.method !== 'oven') {
      foamTimer = 0.55;
      var fp = pieces.filter(function (q) { return q.state === 'pot'; });
      fp = fp[(Math.random() * fp.length) | 0];
      if (fp) spawnJuiceFoam(fp.group.position.x, fp.group.position.z,
        fp.def.juice, 2);
    }
    // sizzle droplets while frying / pan cooking with pieces in
    if ((cook.method === 'frying' || cook.method === 'pan') &&
        actualCount('pot') > 0 && sceneMode === 'cook') {
      cook.sizzleT -= dt;
      if (cook.sizzleT <= 0) {
        cook.sizzleT = 0.09 / Math.max(0.35, juiceQuality());
        var sa2 = Math.random() * Math.PI * 2, sr2 = Math.random() * 1.0;
        spawnDrop(POT_POS.x + Math.cos(sa2) * sr2, cookSurfaceY() + 0.06,
          POT_POS.z + Math.sin(sa2) * sr2, (Math.random() - 0.5) * 0.5,
          0.7 + Math.random() * 0.8, (Math.random() - 0.5) * 0.5,
          0.18 + Math.random() * 0.2, 0xffc37a, false, cookSurfaceY());
      }
    }
    /* ---- cooking state machine ---- */
    cook.camOff.x = damp(cook.camOff.x, cook.camOffTarget.x, 2.2, dt);
    cook.camOff.y = damp(cook.camOff.y, cook.camOffTarget.y, 2.2, dt);
    cook.camOff.z = damp(cook.camOff.z, cook.camOffTarget.z, 2.2, dt);
    cook.lookOff.x = damp(cook.lookOff.x, cook.lookOffTarget.x, 2.2, dt);
    cook.lookOff.y = damp(cook.lookOff.y, cook.lookOffTarget.y, 2.2, dt);
    cook.lookOff.z = damp(cook.lookOff.z, cook.lookOffTarget.z, 2.2, dt);
    cook.stirAmt = Math.max(0, cook.stirAmt - dt * 1.4);
    if (cook.tossT >= 0) {
      cook.tossT += dt / 0.55;
      if (cook.tossT >= 1) cook.tossT = -1;
    }
    var lidTarget = (cook.phase === 'closing' || cook.phase === 'cooking')
      && (cook.method === 'pressure' || cook.method === 'oven') ? 1 : 0;
    cook.lidT = damp(cook.lidT, lidTarget, 2.6, dt);
    if (Math.abs(cook.lidT - lidTarget) < 0.02) cook.lidT = lidTarget;
    applyCookTransforms(dt);
    if (state !== 'transfer') return;
    if (cook.phase === 'action') {
      cook.autoT -= dt; // guaranteed: lid/door closes itself
      if (cook.autoT <= 0) cookAction();
    } else if (cook.phase === 'closing') {
      if (cook.lidT >= 0.98) {
        cook.phase = 'cooking';
        setInstruction(METHODS[cook.method].cookText + ' ');
        speakCooking(); updateCookHud();
      }
    } else if (cook.phase === 'cooking') {
      var dur = cook.method === 'pressure' || cook.method === 'oven' ? 9
        : cook.method === 'simmering' ? 8.5 : 7.5;
      cook.progress = clamp(cook.progress + dt / dur, 0, 1);
      applyBrowning();
      if (cook.method === 'pressure') {
        // vessel shake + whistle steam bursts from the valve
        if (methodGroups.pressure)
          methodGroups.pressure.position.x = POT_POS.x +
            Math.sin(elapsed * 31) * 0.012 * cook.progress;
        cook.whistleT -= dt;
        if (cook.whistleT <= 0) {
          cook.whistleT = 1.1 + Math.random() * 0.9;
          if (CVKAudio.whistle) CVKAudio.whistle(false);
          for (var wi2 = 0; wi2 < 5; wi2++)
            spawnSteamAt(POT_POS.x + 0.42, 1.62, POT_POS.z + 0.18, 1.5);
          addShake(0.1, 'pressure-whistle');
          if (Math.random() < 0.6) speakCooking();
        }
      }
      if (cook.lineStage === 0 && cook.progress > 0.45) {
        cook.lineStage = 1; speakCooking();
        cryTimer = Math.max(cryTimer, 1.6);
      } else if (cook.lineStage === 1 && cook.progress > 0.82) {
        cook.lineStage = 2; speakCooking();
      }
      updateCookHud();
      if (cook.progress >= 1) finishCookStage();
    } else if (cook.phase === 'stageSwap') {
      cook.swapT += dt;
      if (cook.swapT >= 1.4) {
        var nextStage = cook.stage + 1;
        setupCookMethod(nextStage);
        cook.phase = 'cooking'; cook.progress = 0;
        // same pieces, re-seated at the new vessel's surface height
        pieces.forEach(function (q) {
          if (q.state !== 'pot') return;
          var c = potCenterFor(q.potSlotIndex, totalPieces());
          q.potCenter = c.clone();
          q.potTarget = groupPosForCenter(q, c, q.scaleTarget,
            new THREE.Euler(BASE_TILT, q.side * 0.12, 0));
        });
        setInstruction(METHODS[cook.method].cookText + ' ');
        if (CVKAudio.cookLoop) CVKAudio.cookLoop(cook.method, true);
        speakCooking(); updateCookHud();
      }
    } else if (cook.phase === 'finishing') {
      cook.finishT += dt;
      if (cook.method === 'pressure' && cook.finishT < 1.2 &&
          Math.random() < 0.5)
        spawnSteamAt(POT_POS.x + 0.42, 1.62, POT_POS.z + 0.18, 1.4);
      var need = cook.method === 'pressure' || cook.method === 'oven'
        ? 1.6 : 0.9;
      if (cook.finishT >= need) completeLevel();
    }
  }

  /* ================= main loop ================= */
  var clock = new THREE.Clock();
  var timeScale = 1; // test hook only; 1 in normal play
  /* v4.1 SMOOTHNESS: fixed-timestep simulation (60Hz substeps,
     accumulator) decoupled from render rate, so hand/camera/piece
     motion is identical at 30/60/120Hz and never lurches when a frame
     dips. Long hitches are clamped instead of teleporting objects. */
  var STEP = 1 / 60, accum = 0;
  var frameStats = { frames: 0, maxDt: 0, over50: 0, handMaxJump: 0,
    handMaxSpeed: 0, samples: 0 };
  var _prevHandPos = null;
  function animate() {
    requestAnimationFrame(animate);
    var rawDt = clock.getDelta();
    var dt = Math.min(rawDt, 0.1);
    frameStats.frames++;
    if (rawDt > frameStats.maxDt && frameStats.frames > 30)
      frameStats.maxDt = rawDt;
    if (rawDt > 0.05 && frameStats.frames > 30) frameStats.over50++;
    if (!paused) {
      accum += dt * timeScale;
      var guard = 0;
      // v4.2.1: cap 3 substeps/frame in real play. At low FPS the old
      // 6 substeps burned the frame budget simulating, starving render;
      // door/catch are wall-clock driven so play still progresses.
      var maxSteps = timeScale > 1 ? 16 * timeScale : 3;
      while (accum >= STEP && guard < maxSteps) { stepGame(STEP); accum -= STEP; guard++; }
      if (guard >= maxSteps) accum = 0; // drop backlog: slow-mo beats spiral
      // hand smoothness metric (position jump per rendered frame)
      if (rightHand.visible) {
        if (_prevHandPos) {
          var jump = rightHand.position.distanceTo(_prevHandPos);
          frameStats.samples++;
          if (jump > frameStats.handMaxJump) frameStats.handMaxJump = jump;
          if (dt > 0 && jump / dt > frameStats.handMaxSpeed)
            frameStats.handMaxSpeed = jump / dt;
        }
        _prevHandPos = (_prevHandPos || new THREE.Vector3()).copy(rightHand.position);
      } else _prevHandPos = null;
    }
    updateDust(paused ? 0 : dt); updateLighting(dt);
    frames++;
    if (window.CVK_POST) window.CVK_POST.render(scene, camera); else renderer.render(scene, camera);
  }
  var stateEnteredAt = 0, lastStateSeen = '';
  function stepGame(dt) {
    elapsed += dt;
    // v4.1 FRIDGE WATCHDOG: sequence A can never soft-lock. If the door
    // opening or catch animation stalls (slow device, dropped frames),
    // force it forward so the fridge always shows and play continues.
    if (state !== lastStateSeen) { lastStateSeen = state; stateEnteredAt = elapsed; }
    if (state === 'fridgeOpening' &&
        (elapsed - stateEnteredAt > 4 ||
         (doorOpenedAtMs && performance.now() - doorOpenedAtMs > 1500))) {
      doorT = 1; doorAngle = -1.82;
      if (fridgeDoor) fridgeDoor.rotation.y = doorAngle;
    }
    if (state === 'fridgeCatch' && elapsed - stateEnteredAt > 6)
      fridgeCatchT = Math.max(fridgeCatchT, 1);
    if ((state === 'fridgeClosed' || state === 'fridgeOpen' ||
         state === 'fridgeOpening' || state === 'fridgeCatch') &&
        !fridgeGroup.visible) {
      fridgeGroup.visible = true; // fridge must always show in Sequence A
    }
    updateKnifeAndHands(dt);
    updateGrip(dt);
    updateEmotion(dt);
    updatePieces(dt);
    updateSequences(dt);
    GameState.trackContinuity(dt);
    updatePot(dt);
    updateTears(dt);
    updateDrops(dt);
    updatePuddles(dt);
    updateJuiceFoam(dt);
    updateRings(dt);
    updateConfetti(dt);
    updateCamera(dt);
  }
  /* PHASE 6 camera update: blend per-sequence rigs with eased weights,
     fridge push-in, cut close-up, collect pull-back, cooking entry,
     breathing + pointer parallax, then trauma shake on the RENDERED
     camera only. Continuity of the base camera is tracked so tests can
     prove no transition snaps. */
  function updateCamera(dt) {
    var zoomTarget = 0;
    if (state === 'chopping')
      zoomTarget = chopContact && !chopDidSplit ? 1 : 0.45;
    else if (state === 'grabbing') zoomTarget = 0.1;
    camZoom = damp(camZoom, zoomTarget, zoomTarget > camZoom ? 3.0 : 2.6, dt);
    var pushTarget = (state === 'fridgeOpen' || state === 'fridgeCatch' ||
      (state === 'fridgeOpening' && doorT > 0.5)) ? 1 : 0;
    camPush = damp(camPush, pushTarget, 2.1, dt);
    var parOn = pointerSeen && state !== 'aim' && state !== 'chopping' &&
      !dragPiece;
    camParX = damp(camParX, parOn ? pointerNDC.x * 0.045 : 0, 3, dt);
    camParY = damp(camParY, parOn ? pointerNDC.y * 0.025 : 0, 3, dt);
    // rig blend: B -> D (camBlend), then -> A (camFridge), C via pull-back
    _camPos.lerpVectors(CAM_RIGS.B.pos, CAM_RIGS.D.pos, camBlend);
    _camPos.lerp(CAM_RIGS.A.pos, camFridge);
    _camLook.lerpVectors(CAM_RIGS.B.look, CAM_RIGS.D.look, camBlend);
    _camLook.lerp(CAM_RIGS.A.look, camFridge);
    if (camBlend > 0.01 && typeof cook !== 'undefined' && cook) {
      _camPos.addScaledVector(cook.camOff, camBlend);
      _camLook.addScaledVector(cook.lookOff, camBlend);
    }
    var collectAmt = camCollect * (1 - camFridge) * (1 - camBlend);
    var zoomAmt = camZoom * (1 - camFridge) * (1 - camBlend);
    var pushAmt = camPush * camFridge;
    _camPos.x += (CAM_RIGS.C.pos.x - CAM_RIGS.B.pos.x) * collectAmt;
    _camPos.y += (CAM_RIGS.C.pos.y - CAM_RIGS.B.pos.y) * collectAmt;
    _camPos.z += (CAM_RIGS.C.pos.z - CAM_RIGS.B.pos.z) * collectAmt;
    _camLook.x += (CAM_RIGS.C.look.x - CAM_RIGS.B.look.x) * collectAmt;
    _camLook.y += (CAM_RIGS.C.look.y - CAM_RIGS.B.look.y) * collectAmt;
    _camLook.z += (CAM_RIGS.C.look.z - CAM_RIGS.B.look.z) * collectAmt;
    _camPos.x += -zoomAmt * 0.5 + camParX + Math.sin(elapsed * 0.5) * 0.03;
    _camPos.y += -zoomAmt * 1.52 - pushAmt * 0.06 + camParY +
      Math.sin(elapsed * 0.83) * 0.02;
    _camPos.z += -zoomAmt * 0.95 - pushAmt * 0.55;
    _camLook.x += zoomAmt * 0.06;
    _camLook.y += zoomAmt * 0.1 + pushAmt * 0.04;
    _camLook.z += -zoomAmt * 0.12;
    var baseFov = camera.aspect < 0.8 ? 56 : 44;
    var fovDelta = CAM_RIGS.A.fovDelta * camFridge +
      CAM_RIGS.D.fovDelta * camBlend + CAM_RIGS.C.fovDelta * collectAmt;
    var wantFov = baseFov + fovDelta - zoomAmt * 3.5;
    if (Math.abs(camera.fov - wantFov) > 0.02) {
      camera.fov = wantFov; camera.updateProjectionMatrix();
    }
    if (camera.near !== 0.1 || camera.far !== 60) {
      camera.near = 0.1; camera.far = 60; camera.updateProjectionMatrix();
    }
    // continuity of the BASE (unshaken) camera: no transition snaps
    _camDir.copy(_camLook).sub(_camPos).normalize();
    if (_prevCamPos && dt > 0) {
      var step = _camPos.distanceTo(_prevCamPos);
      var ang = Math.acos(clamp(_camDir.dot(_prevCamDir), -1, 1)) *
        180 / Math.PI;
      camTrack.samples++;
      if (step > camTrack.maxStep) camTrack.maxStep = step;
      if (step / dt > camTrack.maxSpeed) camTrack.maxSpeed = step / dt;
      if (ang > camTrack.maxAngDeg) camTrack.maxAngDeg = ang;
      if (ang / dt > camTrack.maxAngSpeed) camTrack.maxAngSpeed = ang / dt;
    }
    if (!_prevCamPos) { _prevCamPos = new THREE.Vector3();
      _prevCamDir = new THREE.Vector3(); }
    _prevCamPos.copy(_camPos); _prevCamDir.copy(_camDir);
    _baseCamPos.copy(_camPos);
    camera.position.copy(_camPos);
    camera.lookAt(_camLook);
    _baseCamQuat.copy(camera.quaternion);
    // trauma shake: rendered camera only, capped, smooth noise
    shakeTrauma = Math.max(0, shakeTrauma - dt * 1.5);
    shakeAmpNow = shakeTrauma * shakeTrauma * SHAKE_MAX * shakeMul();
    if (shakeAmpNow > shakeMaxObserved) shakeMaxObserved = shakeAmpNow;
    if (shakeAmpNow > 0.0001) {
      var sx = Math.sin(elapsed * 43.7) * shakeAmpNow;
      var sy = Math.cos(elapsed * 37.3) * shakeAmpNow * 0.8;
      camera.position.x += sx;
      camera.position.y += sy;
      camera.lookAt(_camLook.x + sx * 0.4, _camLook.y + sy * 0.4, _camLook.z);
      camera.rotation.z += Math.sin(elapsed * 31.7) * shakeAmpNow * 0.35;
    }
    camera.updateMatrixWorld(true);
  }
  /* v4.2.1 static merge + matrix freeze: the fridge scene alone was
     219 visible meshes / 282 draw calls. Static props (not door/bowls/
     knife/hands/water/glow/clock) sharing a material are merged into
     one mesh per material per scene group; the rest get baked matrices. */
  (function mergeStatic() {
    var skip = /door|bowl|knife|hand|glow|ring|water|foam|clock|guide|tray|flame|steam|bubble|mist|handle|decor|method/i;
    function mergeGeos(geos) {
      var pos = [], nor = [], uv = [], idx = [], off = 0;
      for (var i = 0; i < geos.length; i++) {
        var g = geos[i], pa = g.attributes.position,
            na = g.attributes.normal, ua = g.attributes.uv;
        if (!pa || !na || !ua) return null;
        for (var j = 0; j < pa.count; j++) {
          pos.push(pa.getX(j), pa.getY(j), pa.getZ(j));
          nor.push(na.getX(j), na.getY(j), na.getZ(j));
          uv.push(ua.getX(j), ua.getY(j));
        }
        if (g.index) for (var k = 0; k < g.index.count; k++)
          idx.push(g.index.getX(k) + off);
        else for (var k2 = 0; k2 < pa.count; k2++) idx.push(k2 + off);
        off += pa.count;
      }
      var out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      out.setIndex(idx);
      return out;
    }
    [fridgeGroup, cutGroup, cookGroup].forEach(function (g) {
      if (!g) return;
      var buckets = {}, eligible = [];
      g.traverse(function (o) {
        if (!o.isMesh || Array.isArray(o.material)) return;
        var n = o, bad = false;
        while (n && n !== g) { if (skip.test(n.name || '')) { bad = true; break; } n = n.parent; }
        if (bad || o.material.transparent) {
          o.updateWorldMatrix(true, false);
          if (!bad) { o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; }
          return;
        }
        eligible.push(o);
      });
      eligible.forEach(function (o) {
        var key = o.material.uuid + '|' + (o.castShadow ? 1 : 0) +
          '|' + (o.receiveShadow ? 1 : 0);
        (buckets[key] = buckets[key] || { mat: o.material, cast: o.castShadow,
          recv: o.receiveShadow, geos: [], meshes: [] }).meshes.push(o);
      });
      Object.keys(buckets).forEach(function (key) {
        var b = buckets[key];
        if (b.meshes.length < 2) {
          var o = b.meshes[0];
          o.updateWorldMatrix(true, false);
          o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false;
          return;
        }
        b.meshes.forEach(function (o) {
          o.updateWorldMatrix(true, false);
          var geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
          b.geos.push(geo);
          if (o.parent) o.parent.remove(o);
        });
        var merged = mergeGeos(b.geos);
        if (!merged) return;
        var m = new THREE.Mesh(merged, b.mat);
        m.castShadow = b.cast; m.receiveShadow = b.recv;
        m.name = 'merged-static';
        m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false;
        g.add(m);
      });
    });
    scene.matrixAutoUpdate = false;
  })();
  resetGame(); // initial fridge scene behind the start overlay
  animate();

  /* ================= test hooks ================= */
  function countFeatures(key) {
    return pieces.reduce(function (n, p) { return n + p[key].length; }, 0);
  }
  function toScreen(v3) {
    // tap targeting uses the UNSHAKEN base camera: shake is visual only
    return withBaseCamera(function () {
      _v.copy(v3).project(camera);
      return { x: Math.round((_v.x * 0.5 + 0.5) * window.innerWidth),
               y: Math.round((-_v.y * 0.5 + 0.5) * window.innerHeight) };
    });
  }
  window.__cvk = {
    onQualityChanged: function () { applyPerfLite(); },
    version: VERSION, scene: scene, camera: camera, renderer: renderer,
    ingredients: INGREDIENTS,
    get state() { return state; },
    get cuts() { return cuts; },
    get pieceCount() { return pieces.length; },
    get pieceKinds() {
      return pieces.map(function (p) {
        return p.kind + (p.side < 0 ? 'L' : p.side > 0 ? 'R' : '') +
          (p.vert === 'top' ? 'T' : p.vert === 'bottom' ? 'B' : '');
      }).join(',');
    },
    get eyeCount() { return countFeatures('eyes'); },
    get mouthHalfCount() { return countFeatures('mouths'); },
    get browCount() { return countFeatures('brows'); },
    get leftHandPresent() { return !!scene.getObjectByName('left-hand'); },
    get rightHandPresent() { return !!scene.getObjectByName('right-hand'); },
    get fear() { return +emo.fear.toFixed(3); },
    get mouthOpen() { return +emo.mouthOpen.toFixed(3); },
    get voiceBusy() { return CVKAudio.voiceBusy(); },
    get blinks() { return blinkTotal; },
    get tearsSpawned() { return tearsSpawned; },
    get tearsActive() { return tears.filter(function (t) { return t.active; }).length; },
    get juiceSpawned() { return juiceSpawned; },
    get juiceColor() { return '#' + ING.juice.toString(16).padStart(6, '0'); },
    get potCount() { return potCount; },
    get boiling() { return +boiling.toFixed(3); },
    get bubblesActive() { return bubbles.filter(function (b) { return b.active; }).length; },
    get steamActive() { return steam.filter(function (s) { return s.active; }).length; },
    get waterTint() { return +waterTint.toFixed(3); },
    get knifeHeld() { return knifeHeld; },
    get frames() { return frames; },
    get camZoom() { return +camZoom.toFixed(3); },
    get audioStarted() { return CVKAudio.isStarted(); },
    get soundOn() { return CVKAudio.isEnabled(); },
    get instruction() { return instructionEl.textContent; },
    get potatoScale() { return POTATO_SCALE; },
    get sceneMode() { return sceneMode; },
    get cutDurations() { return cutDurations.slice(); },
    get chopProg() { return +chopProg.toFixed(3); },
    get chopContact() { return chopContact; },
    get restY() { return REST_Y; },
    get trayY() { return TRAY_Y; },
    get pieceY() { return pieces.map(function (p) { return +p.group.position.y.toFixed(3); }); },
    get piecePos() { return pieces.map(function (p) {
      return [+p.group.position.x.toFixed(2), +p.group.position.y.toFixed(2), +p.group.position.z.toFixed(2)]; }); },
    get puddlesActive() { return puddles.filter(function (x) { return x.active; }).length; },
    get ringsActive() { return rings.filter(function (x) { return x.active; }).length; },
    get juiceActive() { return drops.filter(function (x) { return x.active && x.isJuice; }).length; },
    get camPos() { return [+camera.position.x.toFixed(2), +camera.position.y.toFixed(2), +camera.position.z.toFixed(2)]; },
    get camBlend() { return +camBlend.toFixed(3); },
    get voiceType() { return CVKAudio.voiceType(); },
    get speechLog() { return CVKAudio.speechLog ? CVKAudio.speechLog() : []; },
    get samplesLoaded() { return CVKAudio.samplesLoaded ? CVKAudio.samplesLoaded() : 0; },
    get mouthLevelNow() { return +CVKAudio.mouthLevel().toFixed(3); },
    get musicDucked() { return CVKAudio.musicDucked(); },
    get nextPiece() { var n = nextTrayPiece(); return n ? pieces.indexOf(n) : -1; },
    get sidePotInCutScene() { return !!cutGroup.getObjectByName('pot'); },
    get knifeParts() {
      return ['knife-blade','knife-edge','knife-fuller','knife-bolster','knife-handle','knife-pommel']
        .filter(function (n) { return !!knife.getObjectByName(n); }).join(',');
    },
    get fingerSegments() {
      var n = 0;
      rightHand.traverse(function (o) { if (o.name === 'finger-segment') n++; });
      return n;
    },
    get gripAmount() { return +gripAmount.toFixed(3); },
    get frameStats() { return { frames: frameStats.frames,
      maxDt: +frameStats.maxDt.toFixed(3), over50: frameStats.over50,
      handMaxJump: +frameStats.handMaxJump.toFixed(3),
      handMaxSpeed: +frameStats.handMaxSpeed.toFixed(2),
      samples: frameStats.samples }; },
    get handPose() { return rightHand.userData.poseName; },
    get handCurl() { return rightHand.userData.curl.map(function (c) {
      return +c.toFixed(2); }); },
    debugShowHand: function (pose) { // screenshot/test setup only
      rightHand.visible = true; rightForearm.group.visible = true;
      var P = HAND_POSES[pose] || HAND_POSES.fridgeReach;
      rightHand.userData.setPose(pose, P.curl, P.thumb, P.spread);
      rightHand.userData.curl = rightHand.userData.curlTarget.slice();
      rightHand.userData.thumbCurl = rightHand.userData.thumbTarget;
      rightHand.userData.spread = rightHand.userData.spreadTarget;
      return pose;
    },
    get hapticCalls() { return hapticCalls; },
    get hapticsGuarded() { return typeof buzz === 'function'; },
    get sequenceId() { return sequenceId; },
    get fridgeDoorAngle() { return +doorAngle.toFixed(3); },
    get fridgeLight() { return fridgeLight ? +fridgeLight.intensity.toFixed(3) : 0; },
    get fridgeHumOn() { return CVKAudio.humOn ? CVKAudio.humOn() : false; },
    get checklistChecked() { return checklistChecked; },
    get checklistVisible() { return !$('checklist').classList.contains('hidden'); },
    get checklistText() { return $('checklist').textContent.replace(/\s+/g, ' ').trim(); },
    get fridgeDodges() { return fridgeDodgeCount; },
    get fridgePotatoPos() { return pieces[0] ? [+pieces[0].group.position.x.toFixed(2),
      +pieces[0].group.position.y.toFixed(2), +pieces[0].group.position.z.toFixed(2)] : null; },
    get collectCount() { return collectCount; },
    get collectCounterText() { return $('collect-counter').textContent; },
    get paused() { return paused; },
    get bestStars() { return bestStars.slice(); },
    get lastComplete() { return lastComplete; },
    get hapticsOn() { return hapticsOn; },
    get touchSensitivity() { return touchSensitivity; },
    get elapsedNow() { return +elapsed.toFixed(3); },
    get collectCounterVisible() { return !$('collect-counter').classList.contains('hidden'); },
    get leftHandVisible() { return leftHand.visible; },
    get rightHandVisible() { return rightHand.visible; },
    get knifeVisible() { return knife.visible; },
    get knifeGlowVisible() { return !!(knife.userData.glow && knife.userData.glow.visible); },
    get collectBowlVisible() { return collectBowl.visible; },
    get cookBowlVisible() { return cookBowl.visible; },
    get fridgeBowlVisible() { return fridgeBowl.visible; },
    get catchAnimActive() { return !!catchAnim; },
    get catchAnimT() { return catchAnim ? +catchAnim.t.toFixed(3) : -1; },
    get catchPieceIndex() { return catchAnim ? pieces.indexOf(catchAnim.piece) : -1; },
    get goldenJuiceSpawned() { return goldenJuiceSpawned; },
    get escapeDodges() { return pieces.reduce(function (n, q) { return n + (q.dodges || 0); }, 0); },
    get escapeHopping() { return pieces.some(function (q) { return q.state === 'escape' && q.hopT >= 0; }); },
    get mistActive() { return mist.filter(function (m) { return m.active; }).length; },
    get camFridge() { return +camFridge.toFixed(3); },
    get camCollect() { return +camCollect.toFixed(3); },
    get emotion() { return pieces.length ? pieces[0].emo.state : 'calm'; },
    get emotionStates() { return pieces.map(function (p) { return p.emo.state; }); },
    get emotionHistory() { return emotionHistory.slice(); },
    get emotionNames() { return Object.keys(EMOTIONS); },
    get mouthCurves() {
      var out = [];
      pieces.forEach(function (p) { p.mouths.forEach(function (m) { out.push(+m.curve.toFixed(3)); }); });
      return out;
    },
    get maxMouthCurve() { return +maxMouthCurveEver.toFixed(3); },
    get smileMeshCount() {
      var n = 0;
      scene.traverse(function (o) { if (o.name === 'mouth-smile') n++; });
      return n;
    },
    get neutralMouthCount() {
      var n = 0;
      pieces.forEach(function (p) { p.mouths.forEach(function (m) { if (m.neutral.visible) n++; }); });
      return n;
    },
    get personalities() {
      return pieces.map(function (p) {
        var q = p.personality;
        return { blink: +q.blinkFactor.toFixed(3), tearPhase: +q.tearPhase.toFixed(3),
          tearFactor: +q.tearFactor.toFixed(3), trembleFreq: +q.trembleFreq.toFixed(1),
          whimperPitch: +q.whimperPitch.toFixed(3), browOffset: +q.browOffset.toFixed(3),
          blendRate: +q.blendRate.toFixed(2), sepDelay: +q.sepDelay.toFixed(2) };
      });
    },
    get tearsFormed() { return tearsFormed; },
    get tearsRolled() { return tearsRolled; },
    get tearsFell() { return tearsFell; },
    get tearsFalling() { return tears.filter(function (t) { return t.active && t.phase === 'fall'; }).length; },
    get tearsForming() { return tears.filter(function (t) { return t.active && t.phase === 'form'; }).length; },
    get tearsRolling() { return tears.filter(function (t) { return t.active && t.phase === 'roll'; }).length; },
    get tearSplashes() { return tearSplashes; },
    get wetSpots() { return wetSpotsSpawned; },
    get puddleArea() { return +puddleArea().toFixed(4); },
    get puddlesSpawned() { return puddlesSpawned; },
    get puddleMerges() { return puddleMerges; },
    get puddleGrowth() { return +puddleGrowthTotal.toFixed(3); },
    get camDist() { return +camera.position.distanceTo(POT_CENTER).toFixed(3); },
    get audioEvents() { return CVKAudio.eventLog ? CVKAudio.eventLog() : []; },
    get audioCategories() { return CVKAudio.categories ? CVKAudio.categories() : []; },
    get sequenceLabel() { var el = $('sequence-label'); return el ? el.textContent : ''; },
    knifePos: function () { return { x: +knife.position.x.toFixed(2), y: +knife.position.y.toFixed(2), z: +knife.position.z.toFixed(2) }; },
    pieceScreen: function (i) {
      return toScreen(pieceVisualCenter(pieces[i]));
    },
    knifeScreen: function () { return toScreen(knife.position); },
    potScreen: function () {
      return toScreen(new THREE.Vector3(POT_POS.x, POT_RIM_Y + 0.1, POT_POS.z));
    },
    pieceStates: function () { return pieces.map(function (p) { return p.state; }).join(','); },
    stateInfo: function () { return GameState.snapshot(); },
    debugInfo: function () { return {
      state: state, cuts: cuts, fear: +emo.fear.toFixed(2), elapsed: +elapsed.toFixed(1),
      pieces: pieces.map(function (p) { return [p.kind, p.side, p.vert, p.state,
        +p.group.position.x.toFixed(2), +p.group.position.y.toFixed(2),
        +p.group.position.z.toFixed(2)]; }),
      knife: [+knife.position.x.toFixed(2), +knife.position.y.toFixed(2)],
      rHand: [+rightHand.position.x.toFixed(2), +rightHand.position.y.toFixed(2)] }; },
    get level() { return levelIndex; },
    get unlockedLevel() { return unlockedLevel; },
    get backend() { return window.CVK_POST ? window.CVK_POST.backend : 'none'; },
    get qualityInfo() { return window.CVK_POST ? window.CVK_POST.qualityInfo() : null; },
    setQuality: function(m){ return window.CVK_POST ? window.CVK_POST.setQuality(m) : null; },
    get levels() { return LEVELS.map(function(l){ return {name:l.name,
      items:l.items.slice(), methods:l.methods.slice(), bonus:!!l.bonus,
      methodLabel:methodLabel(l)}; }); },
    get mainLevelCount() { return MAIN_LEVEL_COUNT; },
    get cookInfo() { return { method:cook.method, stage:cook.stage,
      phase:cook.phase, progress:+cook.progress.toFixed(3),
      actions:cook.actions, lidT:+cook.lidT.toFixed(3),
      brown:+cook.brown.toFixed(3),
      hudText:($('cook-method')||{}).textContent||'',
      meterPct:($('cook-meter-pct')||{}).textContent||'',
      actionLabel:($('btn-cook-action')||{}).textContent||'',
      actionVisible:!$('btn-cook-action').classList.contains('hidden'),
      equipmentVisible:Object.keys(methodGroups).filter(function(k){
        return methodGroups[k].visible; }),
      drawCalls:renderer.info.render.calls }; },
    get totalPieces() { return totalPieces(); },
    get cutIndex() { return cutIndex; },
    get collectedCount() { return collectedCount; },
    get currentIngredient() { return curDef().id; },
    get ingredientIds() { return pieces.map(function(q){ return q.def.id; }); },
    get fridgeCount() { return fridgePieces().length; },
    get voiceBase() { return CVKAudio.currentVoiceBase ? CVKAudio.currentVoiceBase() : 0; },
    get defs() { var o={}; Object.keys(INGREDIENTS).forEach(function(id){ var d=INGREDIENTS[id];
      o[id]={juice:d.juice, trail:d.trail, juiceName:d.juiceName,
        voiceBase:d.voice.base, dodge:d.dodge,
        escape:d.escape, tearMul:d.tearMul, preCry:d.preCry, dart:d.dart,
        face: JSON.parse(JSON.stringify(d.face)),
        rig: JSON.parse(JSON.stringify(d.rig))}; }); return o; },
    get rigProfiles() { return JSON.parse(JSON.stringify(RIG_PROFILES)); },
    get juiceInfo() {
      var active = puddles.filter(function (x) { return x.active; });
      return { events: JSON.parse(JSON.stringify(juiceEvents)),
        byColor: JSON.parse(JSON.stringify(juiceByColor)),
        spawned: juiceSpawned, activeDrops: drops.filter(function (x) {
          return x.active && x.isJuice; }).length,
        puddles: active.length,
        puddleColors: active.map(function (x) {
          return '#' + x.colorHex.toString(16).padStart(6, '0'); }),
        puddleOpacity: active.map(function (x) {
          return +x.mesh.material.opacity.toFixed(3); }),
        puddleArea: +puddleArea().toFixed(4),
        maxOpacity: +juiceMaxOpacity.toFixed(3),
        foamActive: juiceFoam.filter(function (x) { return x.active; }).length,
        quality: juiceQuality(),
        colors: Object.keys(INGREDIENTS).reduce(function (o, id) {
          o[id] = '#' + INGREDIENTS[id].juice.toString(16).padStart(6, '0');
          return o; }, {}) };
    },
    get audioInfo() {
      return { volumes: CVKAudio.volumes(), events: CVKAudio.eventLog(),
        detail: CVKAudio.eventDetail(), variants: CVKAudio.variantCounts(),
        categories: CVKAudio.categories(), voiceProfile: CVKAudio.voiceProfile(),
        voiceBusy: CVKAudio.voiceBusy(), voiceType: CVKAudio.voiceType(),
        mouthLevel: +CVKAudio.mouthLevel().toFixed(3),
        musicDucked: CVKAudio.musicDucked(),
        roomTone: CVKAudio.roomToneOn(), boiling: CVKAudio.boilingOn(),
        fridgeHum: CVKAudio.humOn() };
    },
    get pieceInfo() { return pieces.map(function(q){ return {id:q.def.id, kind:q.kind,
      side:q.side, vert:q.vert, state:q.state, eyes:q.eyes.length, mouths:q.mouths.length,
      cutOffX:+(q.cutOffX||0).toFixed(4), cutOffY:+(q.cutOffY||0).toFixed(4),
      cutWorldX:+(q.cutWorldX||0).toFixed(4), cutWorldZ:+(q.cutWorldZ||0).toFixed(4),
      x:+q.group.position.x.toFixed(2), y:+q.group.position.y.toFixed(2),
      z:+q.group.position.z.toFixed(2), scale:+q.scaleFactor.toFixed(2)}; }); },
    startLevel: function(i){ return startGame(i); },
    showLevels: showLevels,
    setTimeScale: function(n){ timeScale = clamp(n == null ? 1 : n, 0, 10); return timeScale; },
    unlockAllForTest: function(){ unlockedLevel = MAIN_LEVEL_COUNT - 1; saveProgress(); renderLevelCards(); return unlockedLevel; },
    start: startGame, pickup: pickupKnife, cut: function () { return doCut(1); },
    openFridge: openFridge, catchPotato: catchFridgePotato,
    fridgeScreen: function () { return toScreen(new THREE.Vector3(FRIDGE_X, 1.53, 0.6)); },
    doorScreen: function () { return toScreen(new THREE.Vector3(FRIDGE_X + 0.7, 1.4, 0.7)); },
    potatoScreen: function () { return pieces[0] ? toScreen(pieces[0].group.position) : null; },
    catchPiece: function (i) {
      var esc = pieces.filter(function (q) { return q.state === 'escape'; });
      return catchPiece(i == null ? esc[0] : pieces[i]);
    },
    reset: resetGame,
    setKnife: function (x, z) { knifeTarget.x = x; if (z != null) knifeTarget.z = z; },
    /* Phase 4 hooks: setAim is setup only (never performs a cut);
       cutInfo/handInfo read measured state for assertions. */
    setAim: function (o) {
      aimOffset = clamp(o, -aimClamp(), aimClamp());
      if (state === 'aim' || state === 'grabbing') positionKnifeTargetForAim();
      return aimOffset;
    },
    cutInfo: function () {
      var e = bladeEdgeWorld(new THREE.Vector3());
      var phase = state !== 'chopping' ? state
        : !chopContact ? 'anticipation'
        : !chopDidSplit ? 'contact' : 'separation-settle';
      return { aimOffset: +aimOffset.toFixed(4),
        aimClamp: +aimClamp().toFixed(4), cuts: cuts, phase: phase,
        bladeOffset: +bladePlaneOffset().toFixed(4),
        bladeEdge: [+e.x.toFixed(3), +e.y.toFixed(3), +e.z.toFixed(3)],
        guideVisible: guideGroup.visible,
        guideOffset: +aimOffset.toFixed(4),
        planeOffset: +(state === 'chopping' || lastCutInfo
          ? cutOffsetLocked : aimOffset).toFixed(4),
        lastCut: lastCutInfo,
        contactFiredAt: contactFiredAt, splitFiredAt: splitFiredAt,
        juiceSpawnNearBlade: juiceSpawnNearBlade,
        pieceCutOffsets: pieces.map(function (q) {
          return [+(q.cutOffX || 0).toFixed(4), +(q.cutOffY || 0).toFixed(4)]; }),
        pieceCutWorld: pieces.map(function (q) {
          return [+(q.cutWorldX || 0).toFixed(4), +(q.cutWorldZ || 0).toFixed(4)]; }),
        fragments: pieces.map(function (q) {
          return { id: q.id, kind: q.kind, side: q.side, vert: q.vert,
            eyeSides: q.eyes.map(function (e2) { return e2.side; }),
            browSides: q.brows.map(function (b) { return b.side; }),
            mouths: q.mouths.map(function (m) {
              return { side: m.side, x: +m.group.position.x.toFixed(3),
                y: +m.group.position.y.toFixed(3) }; }),
            noses: q.noses.map(function (n) {
              return { x: +n.position.x.toFixed(3),
                y: +n.position.y.toFixed(3) }; }) };
        }) };
    },
    handInfo: function () {
      function hi(h) {
        var parts = {};
        h.traverse(function (o) { if (o.name) parts[o.name] = (parts[o.name] || 0) + 1; });
        return { pose: h.userData.poseName,
          poseHistory: h.userData.poseHistory.slice(),
          curl: h.userData.curl.map(function (c) { return +c.toFixed(3); }),
          curlTarget: h.userData.curlTarget.map(function (c) { return +c.toFixed(3); }),
          thumb: +h.userData.thumbCurl.toFixed(3),
          spread: +h.userData.spread.toFixed(3),
          visible: h.visible, parts: parts };
      }
      var anchor = handleAnchorWorld(new THREE.Vector3());
      return { right: hi(rightHand), left: hi(leftHand),
        poseNames: Object.keys(HAND_POSES),
        grabCurlByIngredient: JSON.parse(JSON.stringify(grabCurlByIngredient)),
        gripAmount: +gripAmount.toFixed(3),
        anchorDist: +rightHand.position.distanceTo(anchor).toFixed(4),
        handleAnchor: [+anchor.x.toFixed(3), +anchor.y.toFixed(3),
          +anchor.z.toFixed(3)] };
    },
    transferPiece: function (i) { if (pieces[i]) dropIntoPot(pieces[i]); },
    get cameraInfo() {
      return { rig: currentCamRig(),
        pos: [+camera.position.x.toFixed(3), +camera.position.y.toFixed(3),
              +camera.position.z.toFixed(3)],
        basePos: [+_baseCamPos.x.toFixed(3), +_baseCamPos.y.toFixed(3),
                  +_baseCamPos.z.toFixed(3)],
        fov: +camera.fov.toFixed(2), near: camera.near, far: camera.far,
        weights: { fridge: +camFridge.toFixed(3),
          collect: +camCollect.toFixed(3), blend: +camBlend.toFixed(3),
          zoom: +camZoom.toFixed(3), push: +camPush.toFixed(3) },
        rigs: Object.keys(CAM_RIGS).map(function (k) {
          var r = CAM_RIGS[k];
          return { id: k, fovDelta: r.fovDelta, near: r.near, far: r.far,
            pos: [+r.pos.x.toFixed(2), +r.pos.y.toFixed(2),
                  +r.pos.z.toFixed(2)] };
        }),
        shake: { setting: shakeSetting, mul: shakeMul(),
          trauma: +shakeTrauma.toFixed(3), amp: +shakeAmpNow.toFixed(4),
          maxAmp: SHAKE_MAX, maxObserved: +shakeMaxObserved.toFixed(4),
          events: JSON.parse(JSON.stringify(shakeEvents)),
          lastEvent: lastShakeEvent },
        continuity: { maxStep: +camTrack.maxStep.toFixed(3),
          maxSpeed: +camTrack.maxSpeed.toFixed(2),
          maxAngDeg: +camTrack.maxAngDeg.toFixed(2),
          maxAngSpeed: +camTrack.maxAngSpeed.toFixed(1),
          samples: camTrack.samples } };
    },
    setShakeSetting: function (s) { return setShakeSetting(s); },
    shakeImpulse: function (a) { addShake(a == null ? 0.5 : a, 'test');
      return shakeTrauma; },
    get chaosInfo() {
      return { stats: chaosStats ? JSON.parse(JSON.stringify(chaosStats))
          : null,
        fridge: JSON.parse(JSON.stringify(fridgeStats)),
        collectElapsed: +collectElapsed.toFixed(2),
        pieces: pieces.filter(function (p) { return p.state === 'escape'; })
          .map(function (p) {
            var c = pieceVisualCenter(p);
            return { id: p.id, type: p.def.id,
              angle: +p.escAngle.toFixed(3),
              speed: +(p.escSpeedNow || 0).toFixed(3),
              mode: p.escMode, tired: p.dodges >= p.def.rig.tireAfter,
              dodges: p.dodges,
              center: [+c.x.toFixed(3), +c.y.toFixed(3),
                       +c.z.toFixed(3)] };
          }) };
    },
    get auditInfo() {
      var counts = {};
      pieces.forEach(function (q) { counts[q.state] = (counts[q.state] || 0) + 1; });
      return {
        version: VERSION, level: levelIndex, state: state,
        sequenceId: sequenceId, sceneMode: sceneMode,
        total: totalPieces(), items: levelDef().items.slice(),
        counts: counts, pieceTotal: pieces.length,
        potCount: potCount, collectCount: collectCount,
        collectedCount: collectedCount,
        checked: Object.keys(checkedSet).filter(function (k) { return checkedSet[k]; })
          .map(Number).sort(),
        checklistChecked: checklistChecked,
        counterText: $('collect-counter').textContent,
        counterVisible: !$('collect-counter').classList.contains('hidden'),
        instruction: instructionEl.textContent,
        unlockedLevel: unlockedLevel,
        waterY: WATER_Y, potPos: [POT_POS.x, POT_POS.z],
        pieces: pieces.map(function (q) {
          var c = pieceVisualCenter(q);
          var faceY = null;
          q.eyes.concat(q.mouths).forEach(function (f) {
            var wp = new THREE.Vector3();
            f.group.getWorldPosition(wp);
            if (faceY === null || wp.y < faceY) faceY = wp.y;
          });
          var scr = toScreen(c);
          return { uid: q.uid, entityId: q.id, parentId: q.parentId, location: q.location, id: q.def.id, kind: q.kind, side: q.side,
            vert: q.vert, state: q.state, ingIdx: q.ingIdx,
            eyes: q.eyes.length, mouths: q.mouths.length,
            cutOffX: +(q.cutOffX || 0).toFixed(4),
            cutOffY: +(q.cutOffY || 0).toFixed(4),
            scale: +q.scaleFactor.toFixed(3),
            pos: [+q.group.position.x.toFixed(3), +q.group.position.y.toFixed(3),
                  +q.group.position.z.toFixed(3)],
            center: [+c.x.toFixed(3), +c.y.toFixed(3), +c.z.toFixed(3)],
            screen: scr, faceY: faceY === null ? null : +faceY.toFixed(3),
            potSlotIndex: q.potSlotIndex,
            potCenter: q.potCenter ? [+q.potCenter.x.toFixed(3),
              +q.potCenter.y.toFixed(3), +q.potCenter.z.toFixed(3)] : null,
            visible: q.group.visible };
        })
      };
    }
  };
})();
