/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// ==========================================
// 1. SOUND EFFECTS SYNTHESIZER (Web Audio)
// ==========================================
class SoundSynth {
  private ctx: AudioContext | null = null;
  private enabled: boolean = false;

  constructor() {
    // Load preference
    const saved = localStorage.getItem('cyber_sound_enabled');
    this.enabled = saved === 'true';
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    this.enabled = !this.enabled;
    localStorage.setItem('cyber_sound_enabled', String(this.enabled));
    if (this.enabled && !this.ctx) {
      this.initCtx();
    }
    return this.enabled;
  }

  private initCtx() {
    try {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    } catch (e) {
      console.warn("Web Audio API not supported in this browser environment.", e);
    }
  }

  private getCtx(): AudioContext | null {
    if (!this.ctx && this.enabled) {
      this.initCtx();
    }
    return this.ctx;
  }

  public playKey() {
    if (!this.enabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    // Mechanical keypress sound (fast noise/sine click)
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    // Randomize frequency slightly to sound organic
    const freq = 1200 + Math.random() * 400;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    
    // Very quick decay
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playBeep(success: boolean) {
    if (!this.enabled) return;
    const ctx = this.getCtx();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (success) {
      // High pitched double chime
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1760, now + 0.08);
      
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    } else {
      // Dull error buzzer
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(80, now + 0.15);
      
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
    }
  }
}

const synth = new SoundSynth();

// ==========================================
// 2. INTERACTIVE PARTICLES & MOUSE GLOW
// ==========================================
class ParticleNetwork {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private particles: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    radius: number;
    alpha: number;
  }> = [];
  private mouse = { x: 0, y: 0, active: false };
  private reqId: number | null = null;

  constructor(canvasId: string) {
    this.canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.resize();
    this.init();
    
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('mousemove', (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.active = true;
    });
    window.addEventListener('mouseleave', () => {
      this.mouse.active = false;
    });
  }

  private resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  private init() {
    this.particles = [];
    const count = Math.min(60, Math.floor((window.innerWidth * window.innerHeight) / 20000));
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * this.canvas.width,
        y: Math.random() * this.canvas.height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        radius: Math.random() * 2 + 1,
        alpha: Math.random() * 0.5 + 0.2
      });
    }
  }

  public start() {
    const loop = () => {
      this.draw();
      this.reqId = requestAnimationFrame(loop);
    };
    loop();
  }

  public stop() {
    if (this.reqId) cancelAnimationFrame(this.reqId);
  }

  private draw() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    
    const maxDist = 120;
    const particles = this.particles;
    
    // Update and draw particles
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;

      // Bounce bounds
      if (p.x < 0 || p.x > this.canvas.width) p.vx *= -1;
      if (p.y < 0 || p.y > this.canvas.height) p.vy *= -1;

      // Draw particle dot
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      this.ctx.fillStyle = `rgba(0, 212, 255, ${p.alpha})`;
      this.ctx.fill();

      // Check connections
      for (let j = i + 1; j < particles.length; j++) {
        const p2 = particles[j];
        const dx = p.x - p2.x;
        const dy = p.y - p2.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < maxDist) {
          const alpha = (1 - dist / maxDist) * 0.15;
          this.ctx.beginPath();
          this.ctx.moveTo(p.x, p.y);
          this.ctx.lineTo(p2.x, p2.y);
          this.ctx.strokeStyle = `rgba(0, 255, 136, ${alpha})`;
          this.ctx.lineWidth = 0.5;
          this.ctx.stroke();
        }
      }

      // Connection to mouse
      if (this.mouse.active) {
        const mdx = p.x - this.mouse.x;
        const mdy = p.y - this.mouse.y;
        const mdist = Math.sqrt(mdx * mdx + mdy * mdy);
        if (mdist < 150) {
          const malpha = (1 - mdist / 150) * 0.25;
          this.ctx.beginPath();
          this.ctx.moveTo(p.x, p.y);
          this.ctx.lineTo(this.mouse.x, this.mouse.y);
          this.ctx.strokeStyle = `rgba(0, 212, 255, ${malpha})`;
          this.ctx.lineWidth = 0.7;
          this.ctx.stroke();
        }
      }
    }
  }
}

// ==========================================
// 3. SECURE CONFETTI SYSTEM
// ==========================================
class ConfettiSystem {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private particles: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    color: string;
    size: number;
    rotation: number;
    rotationSpeed: number;
    life: number;
  }> = [];
  private active: boolean = false;

  constructor(canvasId: string) {
    this.canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  private resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  public burst() {
    this.canvas.style.display = 'block';
    this.active = true;
    const colors = ['#00D4FF', '#00FF88', '#4ADE80', '#FFFFFF', '#10B981'];
    
    // Spawn particles from both corners
    for (let i = 0; i < 80; i++) {
      // Left corner
      this.particles.push({
        x: 0,
        y: this.canvas.height * 0.8,
        vx: Math.random() * 8 + 4,
        vy: -Math.random() * 12 - 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: Math.random() * 6 + 4,
        rotation: Math.random() * Math.PI,
        rotationSpeed: (Math.random() - 0.5) * 0.2,
        life: 1.0
      });
      // Right corner
      this.particles.push({
        x: this.canvas.width,
        y: this.canvas.height * 0.8,
        vx: -Math.random() * 8 - 4,
        vy: -Math.random() * 12 - 5,
        color: colors[Math.floor(Math.random() * colors.length)],
        size: Math.random() * 6 + 4,
        rotation: Math.random() * Math.PI,
        rotationSpeed: (Math.random() - 0.5) * 0.2,
        life: 1.0
      });
    }

    const run = () => {
      if (!this.active) return;
      this.update();
      this.draw();
      if (this.particles.length > 0) {
        requestAnimationFrame(run);
      } else {
        this.active = false;
        this.canvas.style.display = 'none';
      }
    };
    run();
  }

  private update() {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.25; // gravity
      p.vx *= 0.98; // resistance
      p.rotation += p.rotationSpeed;
      p.life -= 0.012;

      if (p.life <= 0 || p.y > this.canvas.height) {
        this.particles.splice(i, 1);
      }
    }
  }

  private draw() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (const p of this.particles) {
      this.ctx.save();
      this.ctx.translate(p.x, p.y);
      this.ctx.rotate(p.rotation);
      this.ctx.fillStyle = p.color;
      this.ctx.globalAlpha = p.life;
      this.ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      this.ctx.restore();
    }
  }
}

// ==========================================
// 4. DICTIONARY & COMMON WORDS PRE-CHECK
// ==========================================
const COMMON_BAD_WORDS = [
  "password", "123456", "123456789", "picture1", "password123", "admin", 
  "qwerty", "letmein1", "asdfgh", "hunter2", "welcome", "ninja", "security",
  "iloveyou", "monkey", "sunshine", "princess", "charlie", "trustnoone",
  "cyber", "shield", "cockpit"
];

// ==========================================
// 5. TOAST NOTIFICATION UTILITY
// ==========================================
function showToast(message: string, type: 'success' | 'info' | 'warning' = 'success') {
  const container = document.getElementById('toast-container')!;
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let iconSvg = '';
  if (type === 'success') {
    iconSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
  } else if (type === 'warning') {
    iconSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`;
  } else {
    iconSvg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`;
  }

  toast.innerHTML = `
    <div class="toast-icon">${iconSvg}</div>
    <div class="toast-message">${message}</div>
  `;

  container.appendChild(toast);

  // Play sound
  synth.playBeep(type === 'success');

  // Slide out and remove
  setTimeout(() => {
    toast.classList.add('fade-out');
    toast.addEventListener('animationend', () => {
      toast.remove();
    });
  }, 2500);
}

// ==========================================
// 6. PASSWORD AUDIT HISTORY LOGGER
// ==========================================
interface HistoryEntry {
  masked: string;
  score: number;
  strength: string;
  timestamp: string;
}

class HistoryLogger {
  private historyList: HistoryEntry[] = [];
  private onUpdateCallbacks: Array<(list: HistoryEntry[]) => void> = [];

  constructor() {
    this.load();
  }

  private load() {
    const raw = localStorage.getItem('cyber_password_history');
    if (raw) {
      try {
        this.historyList = JSON.parse(raw);
      } catch (e) {
        this.historyList = [];
      }
    }
  }

  private save() {
    localStorage.setItem('cyber_password_history', JSON.stringify(this.historyList));
    this.onUpdateCallbacks.forEach(cb => cb(this.historyList));
  }

  public add(password: string, score: number, strength: string) {
    if (!password) return;
    
    // Mask the password to protect privacy in UI logs (e.g., Ke*****d!)
    let masked = "";
    if (password.length <= 4) {
      masked = "••••";
    } else {
      masked = password.substring(0, 2) + "••••" + password.substring(password.length - 2);
    }

    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    
    // Avoid exact duplicate consecutive records
    if (this.historyList.length > 0 && this.historyList[0].masked === masked && this.historyList[0].score === score) {
      return;
    }

    this.historyList.unshift({ masked, score, strength, timestamp });
    
    // Cap at 5 elements
    if (this.historyList.length > 5) {
      this.historyList.pop();
    }
    
    this.save();
  }

  public getList(): HistoryEntry[] {
    return this.historyList;
  }

  public onUpdate(cb: (list: HistoryEntry[]) => void) {
    this.onUpdateCallbacks.push(cb);
    cb(this.historyList);
  }
}

const historyLogger = new HistoryLogger();

// ==========================================
// 7. MAIN CONTROLLER & CRACK MATH
// ==========================================
class PasswordDashboard {
  private input: HTMLInputElement;
  private toggleVisibilityBtn: HTMLButtonElement;
  private copyAnalyzerBtn: HTMLButtonElement;
  private clearAnalyzerBtn: HTMLButtonElement;
  private eyeOpenIcon: SVGElement;
  private eyeClosedIcon: SVGElement;

  // Gauge & Progress
  private gaugeFill: SVGCircleElement;
  private gaugeScore: HTMLElement;
  private strengthProgressFill: HTMLElement;
  private strengthVal: HTMLElement;

  // Requirements
  private reqLength: HTMLElement;
  private reqUpper: HTMLElement;
  private reqLower: HTMLElement;
  private reqNumber: HTMLElement;
  private reqSpecial: HTMLElement;

  // Feedback Box
  private feedbackBox: HTMLElement;
  private feedbackList: HTMLElement;

  // Statistics
  private statCrackTime: HTMLElement;
  private statEntropy: HTMLElement;
  private statLength: HTMLElement;
  private statComplexity: HTMLElement;
  private statLevel: HTMLElement;

  // Generator
  private lengthSlider: HTMLInputElement;
  private sliderVal: HTMLElement;
  private genUpper: HTMLInputElement;
  private genLower: HTMLInputElement;
  private genNumbers: HTMLInputElement;
  private genSymbols: HTMLInputElement;
  private genExcludeSimilar: HTMLInputElement;
  private genExcludeAmbiguous: HTMLInputElement;
  private generateBtn: HTMLButtonElement;

  // Sound Toggle & Theme Status
  private soundToggleBtn: HTMLButtonElement;
  private soundOnIcon: SVGElement;
  private soundOffIcon: SVGElement;
  private soundStatusText: HTMLElement;

  // History List & Verdict text
  private historyListWrapper: HTMLElement;
  private logicalVerdict: HTMLElement;

  // Fact Ticker
  private factContent: HTMLElement;
  private nextFactBtn: HTMLButtonElement;

  // Trackers
  private lastStrengthCategory: string = "";
  private confetti: ConfettiSystem;

  private cyberFacts: string[] = [
    "A typical computer hacker cluster can test 100 billion standard passwords per second. Only true entropy stalls their attacks.",
    "Using spaces in your password (creating a 'passphrase') dramatically increases length and entropy, making it highly secure.",
    "Special characters should not just be tacked onto the end (e.g., Password123!). Randomizing their placement boosts entropy much more.",
    "Security experts warn that security questions (e.g., Mother's Maiden Name) are easily guessed. Protect accounts with hardware keys instead.",
    "Credential Stuffing accounts for up to 60% of daily web traffic logins on major platforms as hackers test leaked credential lists.",
    "Avoid using family names, pets, birth dates, or favorite sports teams. Hackers run specialized scraping scripts on social media to build target dictionaries."
  ];
  private currentFactIndex: number = 0;

  constructor() {
    this.confetti = new ConfettiSystem('confetti-canvas');
    this.bindDOM();
    this.addEventListeners();
    this.initSoundUI();
    this.renderHistoryList();
    this.renderFact();
    this.startTitleTyping();
  }

  private bindDOM() {
    this.input = document.getElementById('password-input') as HTMLInputElement;
    this.toggleVisibilityBtn = document.getElementById('toggle-visibility-btn') as HTMLButtonElement;
    this.copyAnalyzerBtn = document.getElementById('copy-analyzer-btn') as HTMLButtonElement;
    this.clearAnalyzerBtn = document.getElementById('clear-analyzer-btn') as HTMLButtonElement;
    this.eyeOpenIcon = document.getElementById('eye-open-icon') as any;
    this.eyeClosedIcon = document.getElementById('eye-closed-icon') as any;

    this.gaugeFill = document.getElementById('gauge-fill') as any;
    this.gaugeScore = document.getElementById('gauge-score')!;
    this.strengthProgressFill = document.getElementById('strength-progress-fill')!;
    this.strengthVal = document.getElementById('strength-val')!;

    this.reqLength = document.getElementById('req-length')!;
    this.reqUpper = document.getElementById('req-upper')!;
    this.reqLower = document.getElementById('req-lower')!;
    this.reqNumber = document.getElementById('req-number')!;
    this.reqSpecial = document.getElementById('req-special')!;

    this.feedbackBox = document.getElementById('feedback-box')!;
    this.feedbackList = document.getElementById('feedback-list')!;

    this.statCrackTime = document.getElementById('stat-crack-time')!;
    this.statEntropy = document.getElementById('stat-entropy')!;
    this.statLength = document.getElementById('stat-length')!;
    this.statComplexity = document.getElementById('stat-complexity')!;
    this.statLevel = document.getElementById('stat-level')!;

    this.lengthSlider = document.getElementById('length-slider') as HTMLInputElement;
    this.sliderVal = document.getElementById('slider-val')!;
    this.genUpper = document.getElementById('gen-upper') as HTMLInputElement;
    this.genLower = document.getElementById('gen-lower') as HTMLInputElement;
    this.genNumbers = document.getElementById('gen-numbers') as HTMLInputElement;
    this.genSymbols = document.getElementById('gen-symbols') as HTMLInputElement;
    this.genExcludeSimilar = document.getElementById('gen-exclude-similar') as HTMLInputElement;
    this.genExcludeAmbiguous = document.getElementById('gen-exclude-ambiguous') as HTMLInputElement;
    this.generateBtn = document.getElementById('generate-btn') as HTMLButtonElement;

    this.soundToggleBtn = document.getElementById('sound-toggle-btn') as HTMLButtonElement;
    this.soundOnIcon = document.getElementById('sound-on-icon') as any;
    this.soundOffIcon = document.getElementById('sound-off-icon') as any;
    this.soundStatusText = document.getElementById('sound-status-text')!;

    this.historyListWrapper = document.getElementById('history-list-wrapper')!;
    this.logicalVerdict = document.getElementById('logical-verdict')!;

    this.factContent = document.getElementById('fact-content')!;
    this.nextFactBtn = document.getElementById('next-fact-btn') as HTMLButtonElement;
  }

  private initSoundUI() {
    const isSound = synth.isEnabled();
    if (isSound) {
      this.soundToggleBtn.classList.add('active');
      this.soundOnIcon.style.display = 'block';
      this.soundOffIcon.style.display = 'none';
      this.soundStatusText.innerText = 'SOUND_ON';
    } else {
      this.soundToggleBtn.classList.remove('active');
      this.soundOnIcon.style.display = 'none';
      this.soundOffIcon.style.display = 'block';
      this.soundStatusText.innerText = 'SOUND_OFF';
    }
  }

  private addEventListeners() {
    // Input Event
    this.input.addEventListener('input', (e) => {
      synth.playKey();
      this.analyzePassword();
    });

    // Toggle Visibility
    this.toggleVisibilityBtn.addEventListener('click', () => {
      synth.playKey();
      if (this.input.type === 'password') {
        this.input.type = 'text';
        this.eyeOpenIcon.style.display = 'none';
        this.eyeClosedIcon.style.display = 'block';
      } else {
        this.input.type = 'password';
        this.eyeOpenIcon.style.display = 'block';
        this.eyeClosedIcon.style.display = 'none';
      }
    });

    // Copy Password
    this.copyAnalyzerBtn.addEventListener('click', () => {
      const val = this.input.value;
      if (!val) {
        showToast("Cannot copy empty credential.", "warning");
        return;
      }
      navigator.clipboard.writeText(val).then(() => {
        showToast("Credential copied to terminal buffer.");
      }).catch(() => {
        showToast("Clipboard write permission blocked.", "warning");
      });
    });

    // Clear Password
    this.clearAnalyzerBtn.addEventListener('click', () => {
      this.input.value = '';
      this.analyzePassword();
      showToast("Analyzer terminal cleared.", "info");
    });

    // Sound Toggle
    this.soundToggleBtn.addEventListener('click', () => {
      const active = synth.toggle();
      this.initSoundUI();
      if (active) {
        showToast("Audio synthesizer enabled.", "success");
      } else {
        showToast("Audio muted.", "info");
      }
    });

    // Slider Event
    this.lengthSlider.addEventListener('input', () => {
      this.sliderVal.innerText = `${this.lengthSlider.value} characters`;
      synth.playKey();
    });

    // Generate Button Event
    this.generateBtn.addEventListener('click', (e) => {
      this.createRipple(e);
      this.generatePassword();
    });

    // Fact Button Event
    this.nextFactBtn.addEventListener('click', () => {
      this.renderFact();
      synth.playKey();
    });

    // Setup history updates
    historyLogger.onUpdate(() => this.renderHistoryList());
  }

  // Visual button ripple effect
  private createRipple(event: MouseEvent) {
    const btn = event.currentTarget as HTMLElement;
    const circle = document.createElement("span");
    const diameter = Math.max(btn.clientWidth, btn.clientHeight);
    const radius = diameter / 2;

    const rect = btn.getBoundingClientRect();
    circle.style.width = circle.style.height = `${diameter}px`;
    circle.style.left = `${event.clientX - rect.left - radius}px`;
    circle.style.top = `${event.clientY - rect.top - radius}px`;
    circle.classList.add("ripple");

    const prevRipple = btn.querySelector(".ripple");
    if (prevRipple) {
      prevRipple.remove();
    }

    btn.appendChild(circle);
  }

  // Title Typing effect
  private startTitleTyping() {
    const heading = document.getElementById('typing-heading')!;
    const titleText = "Password Strength Analyzer";
    let index = 0;

    const type = () => {
      if (index < titleText.length) {
        heading.textContent += titleText.charAt(index);
        index++;
        setTimeout(type, 80);
      }
    };
    type();
  }

  private renderFact() {
    this.currentFactIndex = (this.currentFactIndex + 1) % this.cyberFacts.length;
    this.factContent.innerText = this.cyberFacts[this.currentFactIndex];
  }

  // ==========================================
  // PASSWORD ANALYSIS LOGIC
  // ==========================================
  private analyzePassword() {
    const val = this.input.value;
    
    // 1. Length & Diversity Checks for checklist
    const passesLength = val.length >= 8;
    const passesUpper = /[A-Z]/.test(val);
    const passesLower = /[a-z]/.test(val);
    const passesNumber = /[0-9]/.test(val);
    const passesSpecial = /[^A-Za-z0-9]/.test(val);

    this.updateChecklistItem(this.reqLength, passesLength);
    this.updateChecklistItem(this.reqUpper, passesUpper);
    this.updateChecklistItem(this.reqLower, passesLower);
    this.updateChecklistItem(this.reqNumber, passesNumber);
    this.updateChecklistItem(this.reqSpecial, passesSpecial);

    if (val.length === 0) {
      this.resetMetrics();
      return;
    }

    // 2. Compute Score (0 to 100)
    let score = 0;
    
    // Length Contribution
    if (val.length < 6) {
      score += val.length * 3;
    } else if (val.length < 8) {
      score += 20 + (val.length - 6) * 5;
    } else if (val.length < 12) {
      score += 45 + (val.length - 8) * 6; // up to 69
    } else if (val.length < 16) {
      score += 70 + (val.length - 12) * 5; // up to 90
    } else {
      score += 90 + Math.min(10, (val.length - 16) * 2); // up to 100
    }

    // Diversity Contributions
    let categoriesCount = 0;
    if (passesUpper) categoriesCount++;
    if (passesLower) categoriesCount++;
    if (passesNumber) categoriesCount++;
    if (passesSpecial) categoriesCount++;

    score += categoriesCount * 4;

    // Variety Multiplier / Additions
    if (categoriesCount >= 3 && val.length >= 8) {
      score += 10;
    }
    if (categoriesCount === 4 && val.length >= 12) {
      score += 10;
    }

    // Deductions & Penalties
    // Penalty 1: All numbers or all alphabets
    const isAllLetters = /^[A-Za-z]+$/.test(val);
    const isAllNumbers = /^[0-9]+$/.test(val);
    if (isAllLetters || isAllNumbers) {
      score -= 20;
    }

    // Penalty 2: Repeated sequence check (e.g. "aaaa", "1111")
    const repeats = val.match(/(.)\1{2,}/g);
    if (repeats) {
      score -= repeats.length * 15;
    }

    // Penalty 3: Sequential characters check (e.g. "123", "abc")
    let sequences = 0;
    for (let i = 0; i < val.length - 2; i++) {
      const code1 = val.charCodeAt(i);
      const code2 = val.charCodeAt(i + 1);
      const code3 = val.charCodeAt(i + 2);
      if (code2 === code1 + 1 && code3 === code2 + 1) {
        sequences++;
      }
    }
    if (sequences > 0) {
      score -= Math.min(30, sequences * 10);
    }

    // Penalty 4: Check Common Bad Words / Dictionary patterns
    let hasDictMatch = false;
    const lowerVal = val.toLowerCase();
    for (const badWord of COMMON_BAD_WORDS) {
      if (lowerVal.includes(badWord)) {
        score -= 25;
        hasDictMatch = true;
      }
    }

    // Floor and cap the score
    score = Math.max(5, Math.min(100, score));

    // 3. Define Strength Categories & Colors
    let strength = "Weak";
    let color = "var(--danger)";
    let badgeClass = "weak";

    if (score > 80) {
      strength = "Very Strong";
      color = "var(--secondary)"; // Neon green
      badgeClass = "very-strong";
    } else if (score > 60) {
      strength = "Strong";
      color = "var(--accent)"; // Emerald green
      badgeClass = "strong";
    } else if (score > 40) {
      strength = "Medium";
      color = "var(--warning)"; // Yellow
      badgeClass = "medium";
    } else if (score > 20) {
      strength = "Fair";
      color = "#F97316"; // Orange
      badgeClass = "fair";
    }

    // 4. Update Gauge UI
    this.gaugeScore.innerText = `${Math.floor(score)}%`;
    this.gaugeScore.style.color = color;
    
    // dashoffset = 226 - (226 * score / 100)
    const dashoffset = 226 - (226 * (score / 100));
    this.gaugeFill.style.strokeDashoffset = String(dashoffset);
    this.gaugeFill.style.stroke = color;

    // Linear progress bar update
    this.strengthProgressFill.style.width = `${score}%`;
    this.strengthProgressFill.style.backgroundColor = color;

    // Update Text label
    this.strengthVal.innerText = strength;
    this.strengthVal.style.color = color;

    // Trigger celebration when reaching 'Very Strong'
    if (strength === "Very Strong" && this.lastStrengthCategory !== "Very Strong") {
      this.confetti.burst();
      showToast("SECURITY PROTOCOL COMPLIANT! Excellent entropy achieved.", "success");
    }
    this.lastStrengthCategory = strength;

    // 5. Update Statistics Panel
    this.updateStatistics(val, score, strength, categoriesCount);

    // 6. Generate Warnings / Feedback List
    this.generateFeedback(val, passesLength, passesUpper, passesLower, passesNumber, passesSpecial, hasDictMatch, repeats !== null, sequences > 0);

    // Save history periodically
    historyLogger.add(val, Math.floor(score), strength);
  }

  private updateChecklistItem(item: HTMLElement, valid: boolean) {
    const crossIcon = item.querySelector('.icon-cross') as HTMLElement;
    const checkIcon = item.querySelector('.icon-check') as HTMLElement;
    
    if (valid) {
      item.classList.add('valid');
      crossIcon.style.display = 'none';
      checkIcon.style.display = 'block';
    } else {
      item.classList.remove('valid');
      crossIcon.style.display = 'block';
      checkIcon.style.display = 'none';
    }
  }

  private resetMetrics() {
    this.gaugeScore.innerText = `0%`;
    this.gaugeScore.style.color = "var(--text-muted)";
    this.gaugeFill.style.strokeDashoffset = "226";
    this.gaugeFill.style.stroke = "var(--danger)";

    this.strengthProgressFill.style.width = "0%";
    this.strengthProgressFill.style.backgroundColor = "var(--danger)";

    this.strengthVal.innerText = "EMPTY";
    this.strengthVal.style.color = "var(--danger)";

    this.statCrackTime.innerText = "Instantly";
    this.statEntropy.innerText = "0 bits";
    this.statLength.innerText = "0";
    this.statComplexity.innerText = "Low";
    this.statLevel.innerText = "Lv. 0";

    this.feedbackBox.classList.remove('active');
    this.feedbackList.innerHTML = '';
    this.lastStrengthCategory = "";

    this.logicalVerdict.innerText = "Awaiting credentials. Enter a password or click the GENERATE_KEY button to start security auditing.";
  }

  // Dynamic calculations for stats
  private updateStatistics(password: string, score: number, strength: string, categoryCount: number) {
    const len = password.length;
    this.statLength.innerText = String(len);

    // Entropy calculation
    let pool = 0;
    if (/[a-z]/.test(password)) pool += 26;
    if (/[A-Z]/.test(password)) pool += 26;
    if (/[0-9]/.test(password)) pool += 10;
    // Standard special symbols
    if (/[^A-Za-z0-9]/.test(password)) pool += 32;

    const entropy = pool > 0 ? Math.log2(pool) * len : 0;
    this.statEntropy.innerText = `${entropy.toFixed(1)} bits`;

    // Crack time computation (100 Billion attempts/sec)
    let crackTimeStr = "Instantly";
    if (entropy > 0) {
      // 0.5 * 2^entropy / 100,000,000,000
      const attempts = Math.pow(2, entropy);
      const seconds = (0.5 * attempts) / 100000000000;

      if (seconds < 1) {
        crackTimeStr = "Instantly";
      } else if (seconds < 60) {
        crackTimeStr = "Few Seconds";
      } else if (seconds < 3600) {
        crackTimeStr = "Few Minutes";
      } else if (seconds < 86400) {
        crackTimeStr = "Few Hours";
      } else if (seconds < 2592000) {
        crackTimeStr = "Several Days";
      } else if (seconds < 31536000) {
        crackTimeStr = "Months";
      } else if (seconds < 315360000) {
        crackTimeStr = "Years";
      } else if (seconds < 315360000000) {
        crackTimeStr = "Millions of Years";
      } else {
        crackTimeStr = "Trillions of Years";
      }
    }
    this.statCrackTime.innerText = crackTimeStr;

    // Complexity rating
    let rating = "Very Low";
    if (entropy > 80 && categoryCount >= 4) {
      rating = "Ultra-High";
    } else if (entropy > 60 && categoryCount >= 3) {
      rating = "High";
    } else if (entropy > 40) {
      rating = "Medium";
    } else if (entropy > 20) {
      rating = "Low";
    }
    this.statComplexity.innerText = rating;

    // Defense level
    let defense = "Lv. 0";
    if (strength === "Very Strong") defense = "Lv. 5";
    else if (strength === "Strong") defense = "Lv. 4";
    else if (strength === "Medium") defense = "Lv. 3";
    else if (strength === "Fair") defense = "Lv. 2";
    else if (len > 0) defense = "Lv. 1";
    this.statLevel.innerText = defense;

    // Render logical text verdict
    this.renderLogicalVerdict(len, rating, defense, crackTimeStr);
  }

  private renderLogicalVerdict(len: number, rating: string, defense: string, crackTime: string) {
    let msg = "";
    if (defense === "Lv. 5") {
      msg = `CRITICAL ASSURANCE: This credential exhibits superb entropy values (${rating} complexity). With an estimated crack duration of ${crackTime}, it provides military-grade resilience against offline dictionary attack vectors.`;
    } else if (defense === "Lv. 4" || defense === "Lv. 3") {
      msg = `STANDARD ENCRYPT: Satisfactory defense matrix. The credential satisfies basic security thresholds. Best suited for secondary profiles. Consider adding symbols or words to block dictionary cluster systems.`;
    } else {
      msg = `VULNERABILITY DETECTED: This candidate uses simple patterns (${len} char length) and can be breached ${crackTime === 'Instantly' ? 'instantly' : 'in ' + crackTime.toLowerCase()} by consumer-grade GPUs. Highly recommended to click GENERATE_KEY for a secure credential.`;
    }
    this.logicalVerdict.innerText = msg;
  }

  private generateFeedback(
    password: string,
    passesLength: boolean,
    passesUpper: boolean,
    passesLower: boolean,
    passesNumber: boolean,
    passesSpecial: boolean,
    hasDictMatch: boolean,
    hasRepeated: boolean,
    hasSequential: boolean
  ) {
    const feedback: string[] = [];

    if (!passesLength) {
      feedback.push("Increase password length. Longer credentials exponentially raise guess search bounds.");
    } else if (password.length < 12) {
      feedback.push("Length meets basic 8-char protocol, but extending to 12+ prevents modern parallel brute force.");
    }
    if (!passesUpper || !passesLower) {
      feedback.push("Mix uppercase (A-Z) and lowercase (a-z) letters to increase alphabet complexity.");
    }
    if (!passesNumber) {
      feedback.push("Include numerical digits (0-9) to widen character set calculations.");
    }
    if (!passesSpecial) {
      feedback.push("Include special characters (e.g., @, #, $, %) to prevent automated dictionary scraping.");
    }
    if (hasRepeated) {
      feedback.push("Avoid repeating adjacent characters (e.g. 'aaa'). These are easily bypassed by compress-filters.");
    }
    if (hasSequential) {
      feedback.push("Avoid sequential keys or letters (e.g. '123', 'abc'). Crack tools map sequence arrays instantly.");
    }
    if (hasDictMatch) {
      feedback.push("Avoid known keywords, words, or standard terminology. These are listed in global hacker tables.");
    }

    if (feedback.length > 0 && password.length > 0) {
      this.feedbackList.innerHTML = feedback.map(item => `<li class="feedback-item">${item}</li>`).join('');
      this.feedbackBox.classList.add('active');
    } else {
      this.feedbackBox.classList.remove('active');
      this.feedbackList.innerHTML = '';
    }
  }

  // ==========================================
  // CRYPTOGRAPHIC PASSWORD GENERATOR
  // ==========================================
  private generatePassword() {
    const length = parseInt(this.lengthSlider.value);
    const useUpper = this.genUpper.checked;
    const useLower = this.genLower.checked;
    const useNumbers = this.genNumbers.checked;
    const useSymbols = this.genSymbols.checked;
    const excludeSimilar = this.genExcludeSimilar.checked;
    const excludeAmbiguous = this.genExcludeAmbiguous.checked;

    if (!useUpper && !useLower && !useNumbers && !useSymbols) {
      showToast("Must select at least one character set class.", "warning");
      return;
    }

    // Define pool collections
    let upperPool = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    let lowerPool = "abcdefghijklmnopqrstuvwxyz";
    let numberPool = "0123456789";
    let symbolPool = "!@#$%^&*()_+-=[]{}|;:,.<>?~/";

    // Filtering out lookalike characters (e.g., i, l, L, 1, o, 0, O)
    if (excludeSimilar) {
      upperPool = upperPool.replace(/[ILO]/g, "");
      lowerPool = lowerPool.replace(/[ilo]/g, "");
      numberPool = numberPool.replace(/[01]/g, "");
      symbolPool = symbolPool.replace(/[|]/g, "");
    }

    // Exclude highly ambiguous brackets/slashes ({ } [ ] ( ) / \ ' " ` ~ , ; : . < >)
    if (excludeAmbiguous) {
      symbolPool = symbolPool.replace(/[{}\[\]()\/\\'"`,;:.<>~]/g, "");
    }

    let combinedPool = "";
    const mandatoryChars: string[] = [];

    if (useUpper) {
      combinedPool += upperPool;
      mandatoryChars.push(this.getRandomCharFromString(upperPool));
    }
    if (useLower) {
      combinedPool += lowerPool;
      mandatoryChars.push(this.getRandomCharFromString(lowerPool));
    }
    if (useNumbers) {
      combinedPool += numberPool;
      mandatoryChars.push(this.getRandomCharFromString(numberPool));
    }
    if (useSymbols && symbolPool.length > 0) {
      combinedPool += symbolPool;
      mandatoryChars.push(this.getRandomCharFromString(symbolPool));
    }

    if (combinedPool.length === 0) {
      showToast("Filtered pools resulted in an empty character set.", "warning");
      return;
    }

    // Generate rest of password characters
    const generatedLength = length - mandatoryChars.length;
    const generatedChars: string[] = [];
    
    // Cryptographically secure 32-bit random indices
    const randomArray = new Uint32Array(generatedLength);
    window.crypto.getRandomValues(randomArray);

    for (let i = 0; i < generatedLength; i++) {
      const idx = randomArray[i] % combinedPool.length;
      generatedChars.push(combinedPool.charAt(idx));
    }

    // Merge and shuffle mandatory elements to prevent positional bias
    const finalBuffer = [...mandatoryChars, ...generatedChars];
    this.shuffleArraySecure(finalBuffer);

    const result = finalBuffer.join("");
    
    // Feed back into checker
    this.input.value = result;
    this.analyzePassword();
    
    showToast("Cryptographically secure credential loaded into terminal.");
  }

  private getRandomCharFromString(str: string): string {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    const idx = arr[0] % str.length;
    return str.charAt(idx);
  }

  // Fisher-Yates shuffle with cryptographic random values
  private shuffleArraySecure(array: any[]) {
    const randomVals = new Uint32Array(array.length);
    window.crypto.getRandomValues(randomVals);
    for (let i = array.length - 1; i > 0; i--) {
      const j = randomVals[i] % (i + 1);
      [array[i], array[j]] = [array[j], array[i]];
    }
  }

  // ==========================================
  // HISTORIC LIST RENDERING & STRENGTH CHART
  // ==========================================
  private renderHistoryList() {
    const list = historyLogger.getList();
    if (list.length === 0) {
      this.historyListWrapper.innerHTML = `<div class="empty-history">No audit logs. Generate or enter credentials above to seed buffer.</div>`;
      this.drawHistoryChart([]);
      return;
    }

    let html = "";
    list.forEach((entry, idx) => {
      let badgeClass = "weak";
      if (entry.strength === "Very Strong") badgeClass = "very-strong";
      else if (entry.strength === "Strong") badgeClass = "strong";
      else if (entry.strength === "Medium") badgeClass = "medium";
      else if (entry.strength === "Fair") badgeClass = "fair";

      html += `
        <div class="history-item">
          <div class="history-text">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width: 14px; height: 14px; color: var(--primary);">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
            </svg>
            <span class="masked">${entry.masked}</span>
            <span style="font-size: 0.75rem; color: var(--text-muted);">@ ${entry.timestamp}</span>
          </div>
          <div class="history-meta">
            <span class="history-badge ${badgeClass}">${entry.strength}</span>
            <span style="font-family: var(--font-mono); font-size: 0.8rem; color: var(--primary); font-weight: 700;">${entry.score}%</span>
          </div>
        </div>
      `;
    });

    this.historyListWrapper.innerHTML = html;
    this.drawHistoryChart(list);
  }

  // Draw local canvas line chart showing audit progress
  private drawHistoryChart(list: HistoryEntry[]) {
    const canvas = document.getElementById('history-canvas') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d')!;
    
    // Scale for high DPI
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const width = rect.width;
    const height = rect.height;

    ctx.clearRect(0, 0, width, height);

    // Draw horizontal guide lines (Grid)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.03)";
    ctx.lineWidth = 1;
    for (let i = 1; i <= 4; i++) {
      const y = (height / 5) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    if (list.length < 2) {
      // Draw idle message on graph if not enough points
      ctx.fillStyle = "rgba(148, 163, 184, 0.35)";
      ctx.font = "11px 'Space Grotesk', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("DATA PROTOCOL REQUIREMENT: 2+ audits to plot strength curve.", width / 2, height / 2 + 4);
      return;
    }

    // Reverse history to draw left-to-right (chronological)
    const dataPoints = [...list].reverse();
    const paddingX = 40;
    const paddingY = 20;
    const graphWidth = width - paddingX * 2;
    const graphHeight = height - paddingY * 2;

    const points: Array<{ x: number; y: number }> = [];

    dataPoints.forEach((point, idx) => {
      const x = paddingX + (graphWidth / (dataPoints.length - 1)) * idx;
      // Flip Y because 100% is top, 0% is bottom
      const y = paddingY + graphHeight - (graphHeight * (point.score / 100));
      points.push({ x, y });
    });

    // Draw area fill under the trend line (Gradient)
    const fillGlow = ctx.createLinearGradient(0, paddingY, 0, height - paddingY);
    fillGlow.addColorStop(0, "rgba(0, 212, 255, 0.15)");
    fillGlow.addColorStop(1, "rgba(0, 255, 136, 0.0)");

    ctx.beginPath();
    ctx.moveTo(points[0].x, height - paddingY);
    points.forEach((p) => {
      ctx.lineTo(p.x, p.y);
    });
    ctx.lineTo(points[points.length - 1].x, height - paddingY);
    ctx.closePath();
    ctx.fillStyle = fillGlow;
    ctx.fill();

    // Draw glowing line connecting points
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    
    ctx.strokeStyle = "var(--primary)";
    ctx.lineWidth = 3;
    ctx.shadowColor = "rgba(0, 212, 255, 0.5)";
    ctx.shadowBlur = 10;
    ctx.stroke();

    // Reset shadow
    ctx.shadowBlur = 0;

    // Draw individual nodes
    points.forEach((p, idx) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = "var(--secondary)";
      ctx.lineWidth = 2.5;
      ctx.fill();
      ctx.stroke();

      // Label with score percentage
      ctx.fillStyle = "var(--text)";
      ctx.font = "bold 9px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText(`${dataPoints[idx].score}%`, p.x, p.y - 10);
    });
  }
}

// ==========================================
// 8. ON DOM CONTENT LOADED INITIALIZATION
// ==========================================
window.addEventListener('DOMContentLoaded', () => {
  // Start particle background network animation
  const network = new ParticleNetwork('particle-canvas');
  network.start();

  // Instantiate active dashboard
  new PasswordDashboard();

  // Highlight Mouse Glow movement
  const glow = document.querySelector('.mouse-glow') as HTMLElement;
  if (glow) {
    window.addEventListener('mousemove', (e) => {
      glow.style.left = `${e.clientX}px`;
      glow.style.top = `${e.clientY}px`;
    });
  }
});
