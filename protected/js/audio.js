/* =========================================================
   SOFT ROMANTIC MUSIC PLAYER (NO AUTOPLAY, CUSTOM + BUILT-IN)
   ========================================================= */
(function (global) {
  var isPlaying = false;
  var customAudioData = null; // { dataUrl, meta: { name } }
  var htmlAudioEl = null;

  // Web Audio Music Box Lullaby State
  var audioCtx = null;
  var masterGain = null;
  var loopTimer = null;
  var stepIdx = 0;

  // Gentle romantic Christmas lullaby progression (frequencies in Hz)
  // Cmaj7 -> Am7 -> Fmaj7 -> G6
  var MELODY_SEQUENCE = [
    [523.25, 261.63], // C5 + C4
    [659.25, null],   // E5
    [783.99, null],   // G5
    [987.77, 329.63], // B5 + E4
    [783.99, null],   // G5
    [659.25, null],   // E5

    [523.25, 220.0],  // C5 + A3
    [659.25, null],   // E5
    [880.0, null],    // A5
    [783.99, 261.63], // G5 + C4
    [659.25, null],   // E5
    [523.25, null],   // C5

    [440.0, 174.61],  // A4 + F3
    [523.25, null],   // C5
    [659.25, null],   // E5
    [880.0, 261.63],  // A5 + C4
    [659.25, null],   // E5
    [523.25, null],   // C5

    [493.88, 196.0],  // B4 + G3
    [587.33, null],   // D5
    [783.99, null],   // G5
    [659.25, 293.66], // E5 + D4
    [587.33, null],   // D5
    [493.88, null]    // B4
  ];

  function playMusicBoxNote(freq, volume, duration) {
    if (!audioCtx || !masterGain || !freq) return;
    var now = audioCtx.currentTime;

    var osc = audioCtx.createOscillator();
    var subOsc = audioCtx.createOscillator();
    var noteGain = audioCtx.createGain();
    var filter = audioCtx.createBiquadFilter();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);

    // Subtle harmonic shimmer
    subOsc.type = "triangle";
    subOsc.frequency.setValueAtTime(freq * 2, now);

    var subGain = audioCtx.createGain();
    subGain.gain.setValueAtTime(0.08, now);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2200, now);

    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(volume, now + 0.03);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    subOsc.connect(subGain);
    subGain.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(masterGain);

    osc.start(now);
    subOsc.start(now);
    osc.stop(now + duration + 0.05);
    subOsc.stop(now + duration + 0.05);
  }

  function startSynth() {
    var AudioContext = global.AudioContext || global.webkitAudioContext;
    if (!AudioContext) return false;

    if (!audioCtx) {
      audioCtx = new AudioContext();
      masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(0.001, audioCtx.currentTime);

      // Gentle delay echo for dreamy warmth
      var delay = audioCtx.createDelay();
      delay.delayTime.value = 0.36;
      var feedback = audioCtx.createGain();
      feedback.gain.value = 0.28;
      var wetFilter = audioCtx.createBiquadFilter();
      wetFilter.type = "lowpass";
      wetFilter.frequency.value = 1400;

      masterGain.connect(audioCtx.destination);
      masterGain.connect(delay);
      delay.connect(wetFilter);
      wetFilter.connect(feedback);
      feedback.connect(delay);
      wetFilter.connect(audioCtx.destination);
    }

    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }

    masterGain.gain.cancelScheduledValues(audioCtx.currentTime);
    masterGain.gain.linearRampToValueAtTime(0.28, audioCtx.currentTime + 0.8);

    if (loopTimer) clearInterval(loopTimer);
    var tick = function () {
      if (!isPlaying) return;
      var pair = MELODY_SEQUENCE[stepIdx % MELODY_SEQUENCE.length];
      playMusicBoxNote(pair[0], 0.24, 1.9);
      if (pair[1]) {
        playMusicBoxNote(pair[1], 0.16, 2.8);
      }
      stepIdx += 1;
    };
    tick();
    loopTimer = setInterval(tick, 560);
    return true;
  }

  function stopSynth() {
    if (loopTimer) {
      clearInterval(loopTimer);
      loopTimer = null;
    }
    if (audioCtx && masterGain) {
      var now = audioCtx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.35);
    }
  }

  function setCustomAudio(mediaObj) {
    var wasPlaying = isPlaying;
    if (wasPlaying) stop();
    customAudioData = mediaObj || null;
    if (htmlAudioEl) {
      htmlAudioEl.pause();
      htmlAudioEl = null;
    }
    if (customAudioData && customAudioData.dataUrl) {
      htmlAudioEl = new Audio(customAudioData.dataUrl);
      htmlAudioEl.loop = true;
      htmlAudioEl.volume = 0.55;
    }
    if (wasPlaying) play();
  }

  function play() {
    if (isPlaying) return true;
    isPlaying = true;
    if (customAudioData && htmlAudioEl) {
      htmlAudioEl.play().catch(function () {
        isPlaying = false;
        updateButtons();
      });
    } else {
      startSynth();
    }
    updateButtons();
    return true;
  }

  function stop() {
    isPlaying = false;
    if (htmlAudioEl) {
      htmlAudioEl.pause();
    }
    stopSynth();
    updateButtons();
  }

  function toggle() {
    if (isPlaying) {
      stop();
    } else {
      play();
    }
    return isPlaying;
  }

  function updateButtons() {
    var btn = document.getElementById("musicToggleBtn");
    if (!btn) return;
    btn.classList.toggle("is-playing", isPlaying);
    btn.setAttribute("aria-pressed", String(isPlaying));
    var label = btn.querySelector(".music-label");
    if (label) {
      label.textContent = isPlaying ? "Playing" : "Music";
    }
  }

  function getStatusLabel() {
    if (customAudioData && customAudioData.meta && customAudioData.meta.name) {
      return "Custom Song: " + customAudioData.meta.name;
    }
    return "Built-in Romantic Music Box Lullaby";
  }

  global.LoveAudio = {
    play: play,
    stop: stop,
    toggle: toggle,
    setCustomAudio: setCustomAudio,
    isPlaying: function () {
      return isPlaying;
    },
    hasCustomAudio: function () {
      return Boolean(customAudioData && customAudioData.dataUrl);
    },
    getStatusLabel: getStatusLabel
  };
})(window);
