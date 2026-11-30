/**
 * Interactive Challenge / Quiz Manager for WaveLab 3D
 * Students adjust simulation parameters to solve physics/math wave missions.
 */
export class QuizManager {
  constructor({ switchModule, getModuleState }) {
    this.switchModule = switchModule;
    this.getModuleState = getModuleState;

    this.banner = document.getElementById('quizBanner');
    this.tagEl = document.getElementById('quizTag');
    this.promptEl = document.getElementById('quizPrompt');
    this.feedbackEl = document.getElementById('quizFeedback');
    this.btnCheck = document.getElementById('btnCheckQuiz');
    this.btnNext = document.getElementById('btnNextQuiz');
    this.btnClose = document.getElementById('btnCloseQuiz');

    this.idx = 0;

    this.questions = [
      {
        module: 'mechanical1d',
        prompt: 'ภารกิจที่ 1: ในโหมด "กำหนด f และ λ เอง" จงปรับคลื่นให้มีอัตราเร็ว v = 6.0 m/s และความยาวคลื่น λ = 3.0 m',
        check: (st) => st.mode === 'direct' && Math.abs(st.lambda - 3.0) < 0.05 && Math.abs(st.v - 6.0) < 0.15,
        hint: 'ใช้สูตร v = f λ → ถ้า λ = 3.0 m ต้องปรับความถี่ f = 2.0 Hz'
      },
      {
        module: 'mechanical1d',
        prompt: 'ภารกิจที่ 2: สลับเป็นโหมด "คลื่นในเส้นเชือก" แล้วปรับแรงตึงเชือก T และมวลต่อความยาว μ ให้ได้อัตราเร็ว v = 10.0 m/s',
        check: (st) => st.mode === 'string' && Math.abs(st.v - 10.0) < 0.35,
        hint: 'ใช้สูตร v = √(T / μ) เช่น T = 40 N และ μ = 0.40 kg/m'
      },
      {
        module: 'superposition',
        prompt: 'ภารกิจที่ 3: ในโหมด "บีตส์ (Beats)" จงปรับ f₁ และ f₂ ให้เกิดความถี่บีตส์ f_beat = 2.0 Hz',
        check: (st) => st.mode === 'beats' && Math.abs(Math.abs(st.f1 - st.f2) - 2.0) < 0.15,
        hint: 'ใช้สูตร f_beat = |f₁ - f₂| เช่น f₁ = 2.0 Hz และ f₂ = 4.0 Hz'
      },
      {
        module: 'ripple3d',
        prompt: 'ภารกิจที่ 4: ในโหมด "เลี้ยวเบนช่องเดี่ยว" จงปรับความกว้างช่องเปิด (a) และ λ ให้อัตราส่วน a / λ = 1.0 (±0.1)',
        check: (st) => st.phenomenon === 'diffraction' && Math.abs(st.slitWidth / st.lambda - 1.0) <= 0.11,
        hint: 'ปรับให้ค่า a เท่ากับค่า λ เช่น a = 1.6 m และ λ = 1.6 m'
      },
      {
        module: 'doppler',
        prompt: 'ภารกิจที่ 5: จงปรับอัตราเร็วแหล่งกำเนิด (v_s) และอัตราเร็วคลื่น (v) ให้เกิดคลื่นกระแทก (Mach Cone) ที่มีเลขมัค M = 2.0 (มุมกรวย 30°)',
        check: (st) => Math.abs(st.mach - 2.0) < 0.1,
        hint: 'เลขมัค M = v_s / v เช่น v_s = 4.0 m/s และ v = 2.0 m/s'
      }
    ];

    this.btnClose.addEventListener('click', () => this.close());
    this.btnCheck.addEventListener('click', () => this.check());
    this.btnNext.addEventListener('click', () => this.next());
  }

  open() {
    this.idx = 0;
    this.banner.classList.remove('hidden');
    this._loadQuestion();
  }

  close() {
    this.banner.classList.add('hidden');
  }

  _loadQuestion() {
    const q = this.questions[this.idx];
    this.switchModule(q.module);
    this.tagEl.textContent = `ภารกิจที่ ${this.idx + 1}/${this.questions.length}`;
    this.promptEl.textContent = q.prompt;
    this.feedbackEl.textContent = '';
    this.feedbackEl.className = 'quiz-feedback';
    this.btnNext.classList.add('hidden');
  }

  check() {
    const q = this.questions[this.idx];
    const { key, state } = this.getModuleState();
    if (key !== q.module) {
      this.switchModule(q.module);
    }
    if (q.check(state)) {
      this.feedbackEl.textContent = '✅ ถูกต้อง! เยี่ยมมาก';
      this.feedbackEl.className = 'quiz-feedback ok';
      if (this.idx < this.questions.length - 1) {
        this.btnNext.classList.remove('hidden');
      } else {
        this.feedbackEl.textContent = '🎉 ยินดีด้วย! คุณผ่านครบทุกภารกิจแล้ว';
      }
    } else {
      this.feedbackEl.textContent = `❌ ยังไม่ตรง — คำใบ้: ${q.hint}`;
      this.feedbackEl.className = 'quiz-feedback err';
    }
  }

  next() {
    if (this.idx < this.questions.length - 1) {
      this.idx++;
      this._loadQuestion();
    }
  }
}
