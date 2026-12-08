export class AudioSystem {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.freqData = null;
    this.rawAnalyser = null;
    this.rawFreqData = null;
    this.masterGain = null;
    this.spatialFilter = null;
    this.spatialGain = null;

    this.audioEl = null;
    this.mediaSource = null;
    this.objectUrl = null;
    this.droneNodes = null;
    this.warpHumNodes = null;
    this.hasCustomTrack = false;
    this.enabled = true;
    this.reactivityGain = 1.0;
    this.trackName = 'Žádný track';
    this.onTrackEnded = null;
    this._endedNotified = false;
    this._prevSub = 0;
    this._prevBass = 0;
    this._prevEnergy = 0;
    this._kickEnv = 0;
    this.bands = {
      sub: 0,
      spitSub: 0,
      bass: 0,
      kick: 0,
      mid: 0,
      high: 0,
      energy: 0,
      punch: 0,
      transient: 0,
      kickTransient: 0,
    };
  }

  _ensureContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.78;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    this.rawAnalyser = this.ctx.createAnalyser();
    this.rawAnalyser.fftSize = 4096;
    this.rawAnalyser.smoothingTimeConstant = 0.68;
    this.rawFreqData = new Uint8Array(this.rawAnalyser.frequencyBinCount);

    this.spatialFilter = this.ctx.createBiquadFilter();
    this.spatialFilter.type = 'lowpass';
    this.spatialFilter.frequency.value = 20000;
    this.spatialFilter.Q.value = 0.8;

    this.spatialGain = this.ctx.createGain();
    this.spatialGain.gain.value = 1.0;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.55;

    this.rawAnalyser.connect(this.spatialFilter);
    this.spatialFilter.connect(this.spatialGain);
    this.spatialGain.connect(this.masterGain);
    this.masterGain.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    this.audioEl = new Audio();
    this.audioEl.crossOrigin = 'anonymous';
    this.audioEl.preload = 'auto';
    this.audioEl.onended = () => this._notifyTrackEnded();
    this.mediaSource = this.ctx.createMediaElementSource(this.audioEl);
    this.mediaSource.connect(this.rawAnalyser);
  }

  /**
   * Resumes AudioContext on user gesture (procedural dark drone disabled).
   * @param {boolean} [_allowDrone=false]
   */
  async start(_allowDrone = false) {
    this._ensureContext();
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  _startDrone() {
    // Intentionally disabled: only user tracks should play.
  }

  _stopDrone() {
    if (!this.droneNodes) return;
    try {
      this.droneNodes.osc1.stop();
      this.droneNodes.osc2.stop();
      this.droneNodes.lfo.stop();
      this.droneNodes.droneGain.disconnect();
    } catch (_) {
      // Ignore already-stopped oscillators
    }
    this.droneNodes = null;
  }

  /**
   * Starts a dark eerie sub-ambient hum exclusively for the Crash Warp Room.
   * Connects straight to destination so it never triggers fake sub-bass visuals.
   */
  async startWarpHum() {
    this._ensureContext();
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    if (this.warpHumNodes) return;

    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(52.0, now);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(53.6, now);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(135.0, now);
    filter.Q.setValueAtTime(1.4, now);

    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.18, now);

    const lfoGain = this.ctx.createGain();
    lfoGain.gain.setValueAtTime(32.0, now);

    const humGain = this.ctx.createGain();
    humGain.gain.setValueAtTime(0.001, now);
    humGain.gain.exponentialRampToValueAtTime(0.16, now + 0.4);

    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(humGain);
    humGain.connect(this.ctx.destination);

    osc1.start(now);
    osc2.start(now);
    lfo.start(now);

    this.warpHumNodes = { osc1, osc2, lfo, lfoGain, filter, humGain };
  }

  stopWarpHum() {
    if (!this.warpHumNodes) return;
    const nodes = this.warpHumNodes;
    this.warpHumNodes = null;
    try {
      nodes.osc1.stop();
      nodes.osc2.stop();
      nodes.lfo.stop();
      nodes.lfoGain.disconnect();
      nodes.filter.disconnect();
      nodes.humGain.disconnect();
    } catch (_) {
      // Ignore already-stopped hum oscillators
    }
  }

  _notifyTrackEnded() {
    if (!this.audioEl || this.audioEl.loop || this._endedNotified) return;
    this._endedNotified = true;
    if (this.onTrackEnded) {
      this.onTrackEnded(this.trackName);
    }
  }

  /**
   * Frame-level safeguard in case a browser misses the media element `ended` event.
   */
  checkTrackEnded() {
    if (!this.audioEl || this.audioEl.loop || !this.hasCustomTrack || this._endedNotified) {
      return;
    }
    const dur = this.audioEl.duration;
    if (
      this.audioEl.ended ||
      (Number.isFinite(dur) && dur > 1.0 && this.audioEl.currentTime >= dur - 0.12)
    ) {
      this._notifyTrackEnded();
    }
  }

  stopPlayback() {
    if (this.audioEl) {
      this.audioEl.pause();
    }
    this._endedNotified = true;
  }

  async _loadMediaSrc(src, displayName, isObjectUrl = false, loop = true) {
    this._ensureContext();
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    this._stopDrone();
    this.stopWarpHum();

    if (this.audioEl) {
      this.audioEl.pause();
    }
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl);
      this.objectUrl = null;
    }
    if (isObjectUrl) {
      this.objectUrl = src;
    }

    this._endedNotified = false;
    this.audioEl.loop = loop;
    this.audioEl.src = src;

    await this.audioEl.play();
    this.hasCustomTrack = true;
    this.trackName = displayName;
  }

  /**
   * Controls whether the current audio track loops automatically.
   * @param {boolean} loop
   */
  setLoop(loop) {
    if (this.audioEl) {
      this.audioEl.loop = loop;
    }
  }

  /**
   * Loads and loops a user-supplied .mp3 / .wav / .ogg file.
   * @param {File} file
   * @param {boolean} [loop=true]
   */
  async loadFile(file, loop = true) {
    const url = URL.createObjectURL(file);
    await this._loadMediaSrc(url, file.name, true, loop);
  }

  /**
   * Loads and plays an audio track served from a local URL (e.g. /music/...).
   * @param {string} url
   * @param {string} displayName
   * @param {boolean} [loop=true]
   */
  async loadUrl(url, displayName, loop = true) {
    await this._loadMediaSrc(url, displayName, false, loop);
  }

  /**
   * Returns current playback time, total duration, and remaining seconds.
   * @returns {{ currentTime: number, duration: number, remaining: number }}
   */
  getTrackProgress() {
    if (!this.audioEl || !Number.isFinite(this.audioEl.duration) || this.audioEl.duration <= 0) {
      return { currentTime: 0, duration: 0, remaining: 0 };
    }
    const currentTime = this.audioEl.currentTime || 0;
    const duration = this.audioEl.duration;
    return {
      currentTime,
      duration,
      remaining: Math.max(0, duration - currentTime),
    };
  }

  /**
   * Toggles play/pause on the loaded track and returns whether it is now playing.
   * @returns {boolean}
   */
  togglePlayPause() {
    if (!this.audioEl) return false;
    if (this.audioEl.paused) {
      this.audioEl.play();
      return true;
    }
    this.audioEl.pause();
    return false;
  }

  /**
   * Applies distance-based volume attenuation and low-pass muffling through walls.
   * @param {number} distance
   * @param {number} [innerRadius=6.5]
   * @param {number} [outerRadius=26.0]
   */
  setSpatialProximity(distance, innerRadius = 14.0, outerRadius = 38.0) {
    if (!this.ctx || !this.spatialFilter || !this.spatialGain) return;
    const rawT = 1.0 - (distance - innerRadius) / Math.max(outerRadius - innerRadius, 0.001);
    const t = Math.max(0.0, Math.min(1.0, rawT));

    const targetGain = 0.62 + t * 0.38;
    const targetFreq = 4200 + Math.pow(t, 1.6) * (20000 - 4200);
    const now = this.ctx.currentTime;
    this.spatialGain.gain.setTargetAtTime(targetGain, now, 0.06);
    this.spatialFilter.frequency.setTargetAtTime(targetFreq, now, 0.06);
  }

  _avgBins(buf, start, end) {
    const safeStart = Math.max(0, start);
    const safeEnd = Math.min(buf.length, end);
    const count = safeEnd - safeStart;
    if (count <= 0) return 0;

    let sum = 0;
    for (let i = safeStart; i < safeEnd; i++) {
      sum += buf[i];
    }
    return Math.min(1.0, (sum / (count * 255)) * this.reactivityGain);
  }

  /**
   * Returns normalized multi-band FFT energy (sub, bass, mid, high, energy, punch, transient) from 0.0 to 1.0.
   * Uses pre-spatial analysis for custom tracks so wall muffling does not starve visuals.
   * @returns {{ sub: number, bass: number, mid: number, high: number, energy: number, punch: number, transient: number }}
   */
  getAudioBands() {
    const activeAnalyser =
      this.hasCustomTrack && this.rawAnalyser ? this.rawAnalyser : this.analyser;
    const buf =
      this.hasCustomTrack && this.rawFreqData ? this.rawFreqData : this.freqData;

    if (!this.enabled || !activeAnalyser || !buf) {
      this.bands.sub = 0;
      this.bands.spitSub = 0;
      this.bands.bass = 0;
      this.bands.kick = 0;
      this.bands.mid = 0;
      this.bands.high = 0;
      this.bands.energy = 0;
      this.bands.punch = 0;
      this.bands.transient = 0;
      this.bands.kickTransient = 0;
      return this.bands;
    }

    activeAnalyser.getByteFrequencyData(buf);

    let sub = 0;
    let spitSub = 0;
    let bass = 0;
    let kick = 0;
    let mid = 0;
    let high = 0;
    if (buf.length >= 1024) {
      const sampleRate = this.ctx?.sampleRate || 48000;
      const binHz = sampleRate / (buf.length * 2);
      const subStart = Math.max(1, Math.round(20 / binHz));
      const subEnd = Math.max(subStart + 1, Math.ceil(60 / binHz) + 1);
      const spitStart = Math.max(1, Math.round(60 / binHz));
      const spitEnd = Math.max(spitStart + 1, Math.ceil(80 / binHz) + 1);
      const kickStart = Math.max(1, Math.round(45 / binHz));
      const kickEnd = Math.max(kickStart + 2, Math.ceil(150 / binHz) + 1);
      const bassEnd = Math.max(subEnd + 2, Math.ceil(200 / binHz) + 1);
      const midEnd = Math.max(bassEnd + 2, Math.ceil(2000 / binHz) + 1);
      const highEnd = Math.max(midEnd + 2, Math.ceil(8000 / binHz) + 1);

      sub = this._avgBins(buf, subStart, subEnd); // True 20 Hz - 60 Hz sub-bass
      spitSub = this._avgBins(buf, spitStart, spitEnd); // 60 Hz - 80 Hz Spitfire sub-bass
      kick = this._avgBins(buf, kickStart, kickEnd); // 45 Hz - 150 Hz kick punch
      bass = this._avgBins(buf, subStart, bassEnd);
      mid = this._avgBins(buf, bassEnd, midEnd);
      high = this._avgBins(buf, midEnd, highEnd);
    } else {
      sub = this._avgBins(buf, 0, 2);
      spitSub = this._avgBins(buf, 1, 3);
      kick = this._avgBins(buf, 1, 4);
      bass = this._avgBins(buf, 0, 4);
      mid = this._avgBins(buf, 4, 20);
      high = this._avgBins(buf, 20, 60);
    }

    const energy = Math.min(1.0, bass * 0.5 + mid * 0.35 + high * 0.15);
    const subDelta = Math.max(0, sub - this._prevSub);
    const bassDelta = Math.max(0, bass - this._prevBass);
    const energyDelta = Math.max(0, energy - this._prevEnergy);
    const kickDelta = Math.max(0, kick - this._kickEnv);
    const punch = Math.min(1.0, Math.max(bassDelta * 3.4, subDelta * 3.8));
    const transient = Math.min(1.0, (energyDelta * 4.2 + bassDelta * 2.5) * 0.75);
    const kickTransient = Math.min(1.0, kickDelta * 6.5);
    this._prevSub = this._prevSub * 0.78 + sub * 0.22;
    this._prevBass = this._prevBass * 0.8 + bass * 0.2;
    this._prevEnergy = this._prevEnergy * 0.84 + energy * 0.16;
    this._kickEnv = this._kickEnv * 0.65 + kick * 0.35;

    this.bands.sub = sub;
    this.bands.spitSub = spitSub;
    this.bands.bass = bass;
    this.bands.kick = kick;
    this.bands.mid = mid;
    this.bands.high = high;
    this.bands.energy = energy;
    this.bands.punch = punch;
    this.bands.transient = transient;
    this.bands.kickTransient = kickTransient;
    return this.bands;
  }

  /**
   * Returns normalized bass energy (0.0 - 1.0) from the lowest FFT bins.
   * @returns {number}
   */
  getBassLevel() {
    return this.getAudioBands().bass;
  }
}
