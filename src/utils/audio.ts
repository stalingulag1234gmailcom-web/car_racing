// Simple Web Audio API Synthesizer for Immersive and Realistic Racing Sounds
class RacingAudioEngine {
  private ctx: AudioContext | null = null;
  
  // Player car engine nodes
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  
  // Turbo charging whistle nodes
  private turboOsc: OscillatorNode | null = null;
  private turboGain: GainNode | null = null;
  
  // Braking squeal nodes
  private brakeSquealOsc: OscillatorNode | null = null;
  private brakeSquealGain: GainNode | null = null;
  
  // Steering friction sfx nodes
  private steerSquealOsc: OscillatorNode | null = null;
  private steerSquealGain: GainNode | null = null;
  
  // Aerodynamic wind noise nodes
  private windSource: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;

  // Background Racing Ambience group (Highway traffic atmosphere)
  private ambientNoiseSource: AudioBufferSourceNode | null = null;
  private ambientNoiseGain: GainNode | null = null;
  private ambientNoiseFilter: BiquadFilterNode | null = null;
  private ambientEngineOsc1: OscillatorNode | null = null;
  private ambientEngineOsc2: OscillatorNode | null = null;
  private ambientEngineGain: GainNode | null = null;

  private isEngineRunning: boolean = false;

  constructor() {
    // Lazy initialized on first user interaction to comply with browser autoplay security policies
  }

  private init() {
    if (this.ctx) return;
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass) {
      this.ctx = new AudioContextClass();
    }
  }

  public startEngine() {
    this.init();
    if (!this.ctx || this.isEngineRunning) return;

    try {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }

      const ctx = this.ctx;
      
      // 1. MAIN ENGINE GROWLER (Sawtooth + Low Octave subharmonic for throaty supercar rumble)
      const osc = ctx.createOscillator();
      const subOsc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      // Sawtooth gives a nice realistic aggressive engine mechanical buzz
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(45, ctx.currentTime);

      // Deep cylinders subharmonic
      subOsc.type = 'sawtooth';
      subOsc.frequency.setValueAtTime(22.5, ctx.currentTime);

      // Low pass filter to make it sound rumblier and less piercing at baseline
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(320, ctx.currentTime);

      gain.gain.setValueAtTime(0.0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.18, ctx.currentTime + 0.1);

      osc.connect(filter);
      subOsc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      subOsc.start();

      this.engineOsc = osc;
      this.engineSubOsc = subOsc;
      this.engineGain = gain;
      this.filterNode = filter;

      // 2. HIGH-SPEED AERODYNAMIC WIND
      try {
        const bufferSize = ctx.sampleRate * 2; // 2 seconds loop
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        const windSource = ctx.createBufferSource();
        windSource.buffer = buffer;
        windSource.loop = true;

        const windFilter = ctx.createBiquadFilter();
        windFilter.type = 'bandpass';
        windFilter.frequency.setValueAtTime(350, ctx.currentTime);
        windFilter.Q.setValueAtTime(3.0, ctx.currentTime);

        const windGainNode = ctx.createGain();
        windGainNode.gain.setValueAtTime(0.02, ctx.currentTime); // low baseline rushing air

        windSource.connect(windFilter);
        windFilter.connect(windGainNode);
        windGainNode.connect(ctx.destination);

        windSource.start();

        this.windSource = windSource;
        this.windFilter = windFilter;
        this.windGain = windGainNode;
      } catch (windErr) {
        console.warn("Wind audio channel crashed initializing", windErr);
      }

      // 3. TURBO CHARGING WHISTLE SFX NODE
      try {
        const turbo = ctx.createOscillator();
        const turboGain = ctx.createGain();

        turbo.type = 'sine';
        turbo.frequency.setValueAtTime(1400, ctx.currentTime);
        turboGain.gain.setValueAtTime(0.0, ctx.currentTime); // silent initially

        turbo.connect(turboGain);
        turboGain.connect(ctx.destination);
        turbo.start();

        this.turboOsc = turbo;
        this.turboGain = turboGain;
      } catch (turboErr) {
        console.warn("Turbo charger synth channel failed to initialize", turboErr);
      }

      // 4. BRAKE FRICTION SQUEAL NODE
      try {
        const brake = ctx.createOscillator();
        const brakeGain = ctx.createGain();

        brake.type = 'triangle';
        brake.frequency.setValueAtTime(3500, ctx.currentTime);
        brakeGain.gain.setValueAtTime(0.0, ctx.currentTime); // silent initially

        brake.connect(brakeGain);
        brakeGain.connect(ctx.destination);
        brake.start();

        this.brakeSquealOsc = brake;
        this.brakeSquealGain = brakeGain;
      } catch (brakeErr) {
        console.warn("Brake squealer failed to load", brakeErr);
      }

      // 5. STEERING TYRE SKID FRICTION NODE
      try {
        const steer = ctx.createOscillator();
        const steerGain = ctx.createGain();

        steer.type = 'triangle';
        steer.frequency.setValueAtTime(1200, ctx.currentTime);
        steerGain.gain.setValueAtTime(0.0, ctx.currentTime);

        steer.connect(steerGain);
        steerGain.connect(ctx.destination);
        steer.start();

        this.steerSquealOsc = steer;
        this.steerSquealGain = steerGain;
      } catch (steerErr) {
        console.warn("Steering squealer failed to load", steerErr);
      }

      // 6. CONTINUOUS HIGHWAY ENVIRONMENT AMBIENCE (Background rushing air + low hums)
      try {
        // Continuous baseline rolling tires/wind noise buffer
        const bufferSize = ctx.sampleRate * 4; // 4s seamless loops
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        const ambNoise = ctx.createBufferSource();
        ambNoise.buffer = buffer;
        ambNoise.loop = true;

        const ambFilter = ctx.createBiquadFilter();
        ambFilter.type = 'bandpass';
        ambFilter.frequency.setValueAtTime(140, ctx.currentTime); // soft highway environment low rumbles
        ambFilter.Q.setValueAtTime(1.0, ctx.currentTime);

        const ambGainNode = ctx.createGain();
        ambGainNode.gain.setValueAtTime(0.05, ctx.currentTime); // highly balanced background level

        ambNoise.connect(ambFilter);
        ambFilter.connect(ambGainNode);
        ambGainNode.connect(ctx.destination);

        ambNoise.start();

        this.ambientNoiseSource = ambNoise;
        this.ambientNoiseFilter = ambFilter;
        this.ambientNoiseGain = ambGainNode;
      } catch (ambErr) {
        console.warn("Highway ambiance noise failed to start", ambErr);
      }

      // 7. DISTANT HIGHWAY TRAFFIC & ENVIRONMENT ENGINES (Distant sweeps)
      try {
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const ambGain = ctx.createGain();
        const ambLPFilter = ctx.createBiquadFilter();

        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(90, ctx.currentTime);
        
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(130, ctx.currentTime);

        ambLPFilter.type = 'lowpass';
        ambLPFilter.frequency.setValueAtTime(110, ctx.currentTime); // distant ambient mud vibration

        ambGain.gain.setValueAtTime(0.015, ctx.currentTime);

        osc1.connect(ambLPFilter);
        osc2.connect(ambLPFilter);
        ambLPFilter.connect(ambGain);
        ambGain.connect(ctx.destination);

        osc1.start();
        osc2.start();

        this.ambientEngineOsc1 = osc1;
        this.ambientEngineOsc2 = osc2;
        this.ambientEngineGain = ambGain;
      } catch (ambEngErr) {
        console.warn("Distant engine traffic ambient failed to initialize", ambEngErr);
      }

      this.isEngineRunning = true;
    } catch (e) {
      console.warn("Audio Context failed to start", e);
    }
  }

  public updateEnginePitch(speedRatio: number, isAccelerating: boolean, isBraking: boolean = false, isTurning: boolean = false) {
    if (!this.ctx || !this.isEngineRunning) return;
    
    const now = this.ctx.currentTime;
    
    // Simulate engine gear pitch shifting
    // Map speed ratio (0 to 1) to realistic RPM pitch shifts (e.g., 6 gears for 800 KM/H)
    const gearCount = 6;
    const gearRange = 1 / gearCount;
    const currentGear = Math.min(Math.floor(speedRatio / gearRange), gearCount - 1);
    const gearSpeedRatio = (speedRatio % gearRange) / gearRange;
    
    // Engine base pitch climbs within each gear, then drops slightly when shifting up
    const baseFreq = 35 + (currentGear * 15);
    const targetFreq = baseFreq + (gearSpeedRatio * 95) + (isAccelerating ? 25 : 0);
    
    if (this.engineOsc) {
      this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
    }

    if (this.engineSubOsc) {
      const targetSubFreq = targetFreq * 0.5; // sub-octave cylinder tone
      this.engineSubOsc.frequency.setTargetAtTime(targetSubFreq, now, 0.08);
    }

    if (this.filterNode) {
      // Filter opens up as engine speeds up, creating a louder, brighter growl
      const targetFilterFreq = 220 + (speedRatio * 750) + (isAccelerating ? 250 : 0);
      this.filterNode.frequency.setTargetAtTime(targetFilterFreq, now, 0.05);
    }

    if (this.engineGain) {
      // Modulate the engine intensity at high speed so it roars and growls stronger
      const targetVolume = 0.16 + (speedRatio * 0.18) + (isAccelerating ? 0.08 : 0);
      this.engineGain.gain.setTargetAtTime(targetVolume, now, 0.06);
    }

    // 1. Dynamic Wind Howling
    if (this.windGain && this.windFilter) {
      let targetWindGain = 0.0;
      if (speedRatio > 0.1) {
        // Starts blowing from ~80 KM/H and increases exponentially at high speed up to peak intensity at 800 KM/H
        const intensity = (speedRatio - 0.1) / 0.9;
        targetWindGain = Math.min(0.28, Math.pow(intensity, 2.0) * 0.22 + (isAccelerating ? 0.05 : 0.01));
      }
      this.windGain.gain.setTargetAtTime(targetWindGain, now, 0.1);

      // Resonant whistling frequency is proportional to real driving speed
      const targetWindFreq = 220 + (speedRatio * 1350);
      this.windFilter.frequency.setTargetAtTime(targetWindFreq, now, 0.08);

      // Heightened Q makes a sharper, realistic rushing air whistling roar at extreme speeds
      const targetQ = 1.0 + (speedRatio * 4.0);
      this.windFilter.Q.setTargetAtTime(targetQ, now, 0.1);
    }

    // 2. Acceleration / Turbo Whistle feedback
    if (this.turboGain && this.turboOsc) {
      let targetTurboGain = 0.0;
      if (isAccelerating && speedRatio > 0.15) {
        const intensity = Math.min(1.0, (speedRatio - 0.15) / 0.85);
        targetTurboGain = Math.min(0.12, Math.pow(intensity, 1.6) * 0.08);
      }
      this.turboGain.gain.setTargetAtTime(targetTurboGain, now, 0.15);

      const targetTurboFreq = 1500 + (speedRatio * 2200) + (isAccelerating ? 600 : 0);
      this.turboOsc.frequency.setTargetAtTime(targetTurboFreq, now, 0.1);
    }

    // 3. Deceleration / Brake Friction squeal feedback
    if (this.brakeSquealGain && this.brakeSquealOsc) {
      let targetBrakeGain = 0.0;
      if (isBraking && speedRatio > 0.03) {
        // Soft friction squeal proportional to velocity
        targetBrakeGain = Math.min(0.06, speedRatio * 0.055);
      }
      this.brakeSquealGain.gain.setTargetAtTime(targetBrakeGain, now, 0.08);

      const targetBrakeFreq = 3200 + (speedRatio * 1300) + (Math.sin(now * 33) * 60); // frequency flutter
      this.brakeSquealOsc.frequency.setValueAtTime(targetBrakeFreq, now);
    }

    // 4. Subtle Steering Tire Skid Friction
    if (this.steerSquealGain && this.steerSquealOsc) {
      let targetSteerGain = 0.0;
      if (isTurning && speedRatio > 0.08) {
        // Subtle turning tyre squeal
        targetSteerGain = Math.min(0.045, speedRatio * 0.04);
      }
      this.steerSquealGain.gain.setTargetAtTime(targetSteerGain, now, 0.1);

      const targetSteerFreq = 900 + (speedRatio * 350) + (Math.cos(now * 40) * 50);
      this.steerSquealOsc.frequency.setValueAtTime(targetSteerFreq, now);
    }

    // 5. Drift atmosphere (Distant engines swept slightly to sound active)
    if (this.ambientEngineOsc1 && this.ambientEngineOsc2) {
      const freq1 = 90 + Math.sin(now * 0.6) * 4;
      const freq2 = 130 + Math.cos(now * 0.4) * 6;
      this.ambientEngineOsc1.frequency.setValueAtTime(freq1, now);
      this.ambientEngineOsc2.frequency.setValueAtTime(freq2, now);
    }
  }

  public stopEngine() {
    if (this.ctx) {
      const now = this.ctx.currentTime;
      if (this.engineGain) this.engineGain.gain.setTargetAtTime(0, now, 0.15);
      if (this.windGain) this.windGain.gain.setTargetAtTime(0, now, 0.15);
      if (this.turboGain) this.turboGain.gain.setTargetAtTime(0, now, 0.1);
      if (this.brakeSquealGain) this.brakeSquealGain.gain.setTargetAtTime(0, now, 0.1);
      if (this.steerSquealGain) this.steerSquealGain.gain.setTargetAtTime(0, now, 0.1);
      if (this.ambientNoiseGain) this.ambientNoiseGain.gain.setTargetAtTime(0, now, 0.15);
      if (this.ambientEngineGain) this.ambientEngineGain.gain.setTargetAtTime(0, now, 0.15);

      setTimeout(() => {
        try {
          this.engineOsc?.stop();
          this.engineSubOsc?.stop();
          this.engineOsc = null;
          this.engineSubOsc = null;
          this.engineGain = null;
          this.filterNode = null;

          this.windSource?.stop();
          this.windSource = null;
          this.windFilter = null;
          this.windGain = null;

          this.turboOsc?.stop();
          this.turboOsc = null;
          this.turboGain = null;

          this.brakeSquealOsc?.stop();
          this.brakeSquealOsc = null;
          this.brakeSquealGain = null;

          this.steerSquealOsc?.stop();
          this.steerSquealOsc = null;
          this.steerSquealGain = null;

          this.ambientNoiseSource?.stop();
          this.ambientNoiseSource = null;
          this.ambientNoiseFilter = null;
          this.ambientNoiseGain = null;

          this.ambientEngineOsc1?.stop();
          this.ambientEngineOsc2?.stop();
          this.ambientEngineOsc1 = null;
          this.ambientEngineOsc2 = null;
          this.ambientEngineGain = null;

          this.isEngineRunning = false;
        } catch (e) {}
      }, 200);
    }
  }

  public playScreech() {
    this.init();
    if (!this.ctx) return;
    
    try {
      const ctx = this.ctx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(850, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(600, ctx.currentTime + 0.15);
      
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.15);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.16);
    } catch (e) {}
  }

  public playCrash(intensity: 'minor' | 'heavy' | 'fatal' = 'minor') {
    this.init();
    if (!this.ctx) return;
    
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      
      let duration = 0.2;
      let targetGain = 0.25;
      let filterFreqStart = 350;
      let filterFreqEnd = 70;
      
      if (intensity === 'heavy') {
        duration = 0.45;
        targetGain = 0.45;
        filterFreqStart = 280;
        filterFreqEnd = 40;
      } else if (intensity === 'fatal') {
        duration = 0.95;
        targetGain = 0.75;
        filterFreqStart = 220;
        filterFreqEnd = 30;
      }

      // Generate brown-filtered noise resonance buffer
      const bufferSize = ctx.sampleRate * duration;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        // Low filtering crumble
        data[i] = (lastOut + (0.02 * white)) / 1.02;
        lastOut = data[i];
        data[i] *= 4.5 * (intensity === 'fatal' ? 1.4 : 1.0); // crunch factor modifier
      }
      
      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = buffer;
      
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterFreqStart, now);
      filter.frequency.exponentialRampToValueAtTime(filterFreqEnd, now + duration * 0.9);
      
      const mainGain = ctx.createGain();
      mainGain.gain.setValueAtTime(targetGain, now);
      mainGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      
      noiseSource.connect(filter);
      filter.connect(mainGain);
      mainGain.connect(ctx.destination);
      noiseSource.start(now);

      // Deep metal compression resonance boom
      const ringOsc = ctx.createOscillator();
      const ringGain = ctx.createGain();
      ringOsc.type = 'triangle';
      ringOsc.frequency.setValueAtTime(110, now);
      ringOsc.frequency.exponentialRampToValueAtTime(30, now + duration * 0.5);

      ringGain.gain.setValueAtTime(targetGain * 0.4, now);
      ringGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.6);

      ringOsc.connect(ringGain);
      ringGain.connect(ctx.destination);
      ringOsc.start(now);
      ringOsc.stop(now + duration);

      // Glass shatter particles/screech on heavy or fatal crashes
      if (intensity === 'heavy' || intensity === 'fatal') {
        const shardOsc = ctx.createOscillator();
        const shardGain = ctx.createGain();
        shardOsc.type = 'sawtooth';
        shardOsc.frequency.setValueAtTime(1800, now);
        shardOsc.frequency.linearRampToValueAtTime(2800, now + 0.1);
        shardOsc.frequency.exponentialRampToValueAtTime(100, now + duration * 0.85);

        const shardFilter = ctx.createBiquadFilter();
        shardFilter.type = 'highpass';
        shardFilter.frequency.setValueAtTime(2000, now);

        shardGain.gain.setValueAtTime(0.0, now);
        shardGain.gain.linearRampToValueAtTime(targetGain * 0.25, now + 0.05);
        shardGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.9);

        shardOsc.connect(shardFilter);
        shardFilter.connect(shardGain);
        shardGain.connect(ctx.destination);

        shardOsc.start(now);
        shardOsc.stop(now + duration);
      }
    } catch (e) {
      console.warn("Crash sfx engine crashed executing", e);
    }
  }

  public playCountdownBeep(highPitch: boolean = false) {
    this.init();
    if (!this.ctx) return;

    try {
      const ctx = this.ctx;
      if (ctx.state === 'suspended') ctx.resume();

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(highPitch ? 1150 : 650, now);

      gain.gain.setValueAtTime(0.18, now);
      gain.gain.linearRampToValueAtTime(0.01, now + (highPitch ? 0.45 : 0.2));

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + (highPitch ? 0.46 : 0.21));

      // Layer a start-up green light synth roar for final GO!
      if (highPitch) {
        const subOsc = ctx.createOscillator();
        const subGain = ctx.createGain();
        subOsc.type = 'triangle';
        subOsc.frequency.setValueAtTime(120, now);
        subOsc.frequency.exponentialRampToValueAtTime(320, now + 0.45);

        subGain.gain.setValueAtTime(0.15, now);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

        subOsc.connect(subGain);
        subGain.connect(ctx.destination);

        subOsc.start(now);
        subOsc.stop(now + 0.46);
      }
    } catch (e) {}
  }

  public playOvertakeSfx() {
    this.init();
    if (!this.ctx) return;

    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      
      // Dynamic white noise wind-shear passing WHOOSH!
      const bufferSize = ctx.sampleRate * 0.6; // 0.6 seconds duration
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      
      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = buffer;

      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.setValueAtTime(300, now);
      noiseFilter.frequency.exponentialRampToValueAtTime(1600, now + 0.18);
      noiseFilter.frequency.exponentialRampToValueAtTime(140, now + 0.6);
      noiseFilter.Q.setValueAtTime(6.0, now);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.005, now);
      noiseGain.gain.linearRampToValueAtTime(0.42, now + 0.18); // peak crossing close point
      noiseGain.gain.exponentialRampToValueAtTime(0.005, now + 0.6);

      // Layered passing car high frequency engine buzz ("VROOOOM!")
      const engineOsc = ctx.createOscillator();
      const engineFilter = ctx.createBiquadFilter();
      const engineGain = ctx.createGain();

      engineOsc.type = 'sawtooth';
      // Doppler frequency glide for another car's engine
      engineOsc.frequency.setValueAtTime(260, now);
      engineOsc.frequency.linearRampToValueAtTime(450, now + 0.18);
      engineOsc.frequency.exponentialRampToValueAtTime(100, now + 0.6);

      engineFilter.type = 'lowpass';
      engineFilter.frequency.setValueAtTime(500, now);

      engineGain.gain.setValueAtTime(0.0, now);
      engineGain.gain.linearRampToValueAtTime(0.24, now + 0.18);
      engineGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

      noiseSource.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(ctx.destination);

      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination);

      noiseSource.start(now);
      noiseSource.stop(now + 0.61);

      engineOsc.start(now);
      engineOsc.stop(now + 0.61);
    } catch (e) {}
  }

  public playLapChime() {
    this.init();
    if (!this.ctx) return;

    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      
      // Joyous major chord arpeggio with high pass sparkling reflection
      const notes = [587.33, 739.99, 880.00, 1174.66]; // D5, F#5, A5, D6 (Exciting D major)
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const delay = idx * 0.09;
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + delay);
        
        gain.gain.setValueAtTime(0.12, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.45);
        
        // Add a glittering high-freq echo for sparkly quality
        const echoOsc = ctx.createOscillator();
        const echoGain = ctx.createGain();
        echoOsc.type = 'sine';
        echoOsc.frequency.setValueAtTime(freq * 2, now + delay + 0.05);
        echoGain.gain.setValueAtTime(0.03, now + delay + 0.05);
        echoGain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.3);

        osc.connect(gain);
        gain.connect(ctx.destination);
        
        echoOsc.connect(echoGain);
        echoGain.connect(ctx.destination);

        osc.start(now + delay);
        osc.stop(now + delay + 0.5);

        echoOsc.start(now + delay + 0.05);
        echoOsc.stop(now + delay + 0.45);
      });
    } catch (e) {}
  }

  public playGameOverSound() {
    this.init();
    if (!this.ctx) return;

    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      
      // Tragic descending dark minor synth pads
      const notes = [311.13, 261.63, 220.00, 146.83]; // Eb4, C4, A3, D3
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const subOsc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        const delay = idx * 0.25;
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + delay);
        
        subOsc.type = 'triangle';
        subOsc.frequency.setValueAtTime(freq * 0.5, now + delay);

        filter.type = 'lowpass';
        // Filter decays quickly for a muffled, losing power texture
        filter.frequency.setValueAtTime(380, now + delay);
        filter.frequency.exponentialRampToValueAtTime(80, now + delay + 0.75);

        gain.gain.setValueAtTime(0.15, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.85);
        
        osc.connect(filter);
        subOsc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        
        osc.start(now + delay);
        osc.stop(now + delay + 0.9);

        subOsc.start(now + delay);
        subOsc.stop(now + delay + 0.9);
      });
    } catch (e) {}
  }

  public playVictorySound() {
    this.init();
    if (!this.ctx) return;

    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // Rich grand triumph major theme melody
      const melody = [
        { freq: 523.25, duration: 0.15 }, // C5
        { freq: 659.25, duration: 0.15 }, // E5
        { freq: 783.99, duration: 0.15 }, // G5
        { freq: 1046.50, duration: 0.25 }, // C6
        { freq: 880.00, duration: 0.15 },  // A5
        { freq: 1046.50, duration: 0.15 }, // C6
        { freq: 1318.51, duration: 0.50 }  // E6 (Triumphant hold)
      ];

      let accumulator = 0;
      melody.forEach((note) => {
        const osc = ctx.createOscillator();
        const synthOsc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(note.freq, now + accumulator);

        synthOsc.type = 'triangle';
        synthOsc.frequency.setValueAtTime(note.freq * 0.5, now + accumulator); // deep sub melody support

        gain.gain.setValueAtTime(0.15, now + accumulator);
        gain.gain.exponentialRampToValueAtTime(0.001, now + accumulator + note.duration);

        osc.connect(gain);
        synthOsc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + accumulator);
        osc.stop(now + accumulator + note.duration + 0.05);

        synthOsc.start(now + accumulator);
        synthOsc.stop(now + accumulator + note.duration + 0.05);

        accumulator += note.duration - 0.02; // slight legato crossover
      });
    } catch (e) {}
  }

  public playClickSound() {
    this.init();
    if (!this.ctx) return;

    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      // Sharp mechanical click sound
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2200, now);
      osc.frequency.exponentialRampToValueAtTime(1000, now + 0.04);

      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1200, now);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.05);
    } catch (e) {}
  }

  public playPickupSound(type: 'petrol' | 'first_aid' | 'mechanic') {
    this.init();
    if (!this.ctx) return;
    try {
      const ctx = this.ctx;
      const now = ctx.currentTime;
      
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      
      if (type === 'petrol') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(1400, now + 0.15);
        
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(300, now);
        osc2.frequency.exponentialRampToValueAtTime(800, now + 0.15);
        
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      } else if (type === 'first_aid') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now); // C5
        osc.frequency.setValueAtTime(659.25, now + 0.08); // E5
        
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(329.63, now); // E4
        osc2.frequency.setValueAtTime(523.25, now + 0.08); // C5
        
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      } else {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now); // A4
        osc.frequency.setValueAtTime(880, now + 0.05); // A5
        osc.frequency.exponentialRampToValueAtTime(1200, now + 0.25);
        
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(220, now); // A3
        osc2.frequency.setValueAtTime(440, now + 0.05); // A4
        osc2.frequency.exponentialRampToValueAtTime(600, now + 0.25);
        
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      }
      
      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start(now);
      osc2.start(now);
      
      const duration = type === 'mechanic' ? 0.35 : 0.25;
      osc.stop(now + duration);
      osc2.stop(now + duration);
    } catch (e) {}
  }

  // PROCEDURAL DYNAMIC BACKGROUND MUSIC SCRIPT CHANNELS
  private bgmSequencerId: any = null;
  private currentBgmStep: number = 0;
  private isBgmRunning: boolean = false;

  public startBgm(levelId: number) {
    this.init();
    if (!this.ctx) return;
    this.stopBgm(); // clean previous

    const ctx = this.ctx;
    this.isBgmRunning = true;
    this.currentBgmStep = 0;

    let bassMelody: number[] = [];
    let highMelody: number[] = [];
    let tempoMs = 150;

    if (levelId === 1) {
      // Warm upbeat retro synthwave (Level 1)
      bassMelody = [146.83, 146.83, 195.99, 195.99, 220.00, 220.00, 246.94, 220.00]; // D, G, A, B
      highMelody = [293.66, 369.99, 440.00, 587.33, 440.00, 369.99, 587.33, 440.00];
      tempoMs = 175;
    } else if (levelId === 2) {
      // Fast dark industrial cyber-beat (Level 2)
      bassMelody = [130.81, 130.81, 155.56, 155.56, 174.61, 174.61, 207.65, 196.00]; // C, Eb, F, Ab
      highMelody = [523.25, 622.25, 698.46, 830.61, 783.99, 698.46, 622.25, 523.25];
      tempoMs = 145;
    } else {
      // High-octane extreme desert sandstorm techno-metal (Level 3)
      bassMelody = [92.50, 92.50, 110.00, 110.00, 123.47, 123.47, 82.41, 92.50]; // F#, A, B, E low rumbles
      highMelody = [370.00, 440.00, 493.88, 370.00, 440.00, 554.37, 659.25, 493.88];
      tempoMs = 125;
    }

    const tick = () => {
      if (!this.ctx || !this.isBgmRunning) return;
      const now = this.ctx.currentTime;
      const step = this.currentBgmStep % bassMelody.length;

      try {
        // Bass line
        const bassOsc = ctx.createOscillator();
        const bassGain = ctx.createGain();
        bassOsc.type = levelId === 2 ? 'sawtooth' : 'triangle';
        bassOsc.frequency.setValueAtTime(bassMelody[step], now);

        bassGain.gain.setValueAtTime(levelId === 3 ? 0.08 : 0.05, now);
        bassGain.gain.exponentialRampToValueAtTime(0.001, now + (tempoMs / 1000) * 0.95);

        bassOsc.connect(bassGain);
        bassGain.connect(ctx.destination);
        bassOsc.start(now);
        bassOsc.stop(now + (tempoMs / 1000));

        // Pluck Lead sweeps
        if (step % 2 === 0 && Math.random() < 0.6) {
          const pluckOsc = ctx.createOscillator();
          const pluckGain = ctx.createGain();
          pluckOsc.type = 'sine';
          pluckOsc.frequency.setValueAtTime(highMelody[step], now);

          pluckGain.gain.setValueAtTime(0.02, now);
          pluckGain.gain.exponentialRampToValueAtTime(0.001, now + (tempoMs / 1000) * 0.5);

          pluckOsc.connect(pluckGain);
          pluckGain.connect(ctx.destination);
          pluckOsc.start(now);
          pluckOsc.stop(now + (tempoMs / 1000) * 0.5);
        }

        // Noise High-Hats
        if (step % 2 === 1) {
          const hatOsc = ctx.createOscillator();
          const hatGain = ctx.createGain();
          hatOsc.type = 'triangle';
          hatOsc.frequency.setValueAtTime(9000, now);

          hatGain.gain.setValueAtTime(0.005, now);
          hatGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

          hatOsc.connect(hatGain);
          hatGain.connect(ctx.destination);
          hatOsc.start(now);
          hatOsc.stop(now + 0.05);
        }
      } catch (err) {}

      this.currentBgmStep++;
      this.bgmSequencerId = setTimeout(tick, tempoMs);
    };

    tick();
  }

  public stopBgm() {
    this.isBgmRunning = false;
    if (this.bgmSequencerId) {
      clearTimeout(this.bgmSequencerId);
      this.bgmSequencerId = null;
    }
  }
}

export const gameAudio = new RacingAudioEngine();
