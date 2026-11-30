import * as THREE from 'three';
import { createGroup, addSlider, addSegmented, addToggle } from '../ui.js';

export class EMWaveModule {
  constructor() {
    this.state = {
      polarization: 'linear', // 'linear' | 'circular'
      wavelengthNm: 520, // visible spectrum 380-750 nm
      E0: 1.8,
      lambdaSim: 4.5,
      freqSim: 1.0,
      showArrows: true
    };
    this.objects = [];
    this.samples = 180;
    this.L = 14;
  }

  getCameraPreset() {
    return { pos: [5.5, 4.2, 10.5], target: [0, 0, 0] };
  }

  getState() {
    return { ...this.state };
  }

  _wavelengthToColor(nm) {
    let r = 0, g = 0, b = 0;
    if (nm >= 380 && nm < 440) { r = -(nm - 440) / 60; b = 1; }
    else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
    else if (nm < 510) { g = 1; b = -(nm - 510) / 20; }
    else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
    else if (nm < 645) { r = 1; g = -(nm - 645) / 65; }
    else { r = 1; }
    return new THREE.Color(r, g, b);
  }

  init(root, ui, ctx) {
    this.objects = [];

    // E-field line (Y-plane)
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.samples * 3), 3));
    this.eMat = new THREE.LineBasicMaterial({ color: 0x38bdf8 });
    this.eLine = new THREE.Line(eGeo, this.eMat);
    root.add(this.eLine);

    // B-field line (Z-plane)
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.samples * 3), 3));
    this.bMat = new THREE.LineBasicMaterial({ color: 0xf97316 });
    this.bLine = new THREE.Line(bGeo, this.bMat);
    root.add(this.bLine);

    // Propagation axis c
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-this.L / 2, 0, 0),
      new THREE.Vector3(this.L / 2 + 1.2, 0, 0)
    ]);
    const axisMat = new THREE.LineBasicMaterial({ color: 0x64748b });
    root.add(new THREE.Line(axisGeo, axisMat));

    const cArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(this.L / 2, 0, 0), 1.5, 0xfbbf24, 0.3, 0.18);
    root.add(cArrow);

    this.objects.push(eGeo, this.eMat, bGeo, this.bMat, axisGeo, axisMat);

    // Vector arrows along wave
    this.eArrows = [];
    this.bArrows = [];
    for (let i = 0; i < 36; i++) {
      const ea = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 1, 0x38bdf8, 0.18, 0.1);
      const ba = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(), 1, 0xf97316, 0.18, 0.1);
      root.add(ea, ba);
      this.eArrows.push(ea);
      this.bArrows.push(ba);
    }

    // UI
    const gPol = createGroup('โพลาไรเซชัน & สเปกตรัมแสง');
    addSegmented(gPol, {
      options: [
        { label: 'โพลาไรส์เชิงเส้น (Linear)', value: 'linear' },
        { label: 'โพลาไรส์แบบวงกลม (Circular)', value: 'circular' }
      ],
      value: this.state.polarization,
      onChange: (v) => (this.state.polarization = v)
    });
    addSlider(gPol, {
      label: 'ความยาวคลื่นแสง (λ)',
      min: 380,
      max: 750,
      step: 5,
      value: this.state.wavelengthNm,
      unit: 'nm',
      onChange: (v) => (this.state.wavelengthNm = v)
    });
    addSlider(gPol, {
      label: 'ความแรงสนามไฟฟ้า (E₀)',
      min: 0.5,
      max: 2.5,
      step: 0.1,
      value: this.state.E0,
      onChange: (v) => (this.state.E0 = v)
    });
    addSlider(gPol, {
      label: 'ความเร็วคลื่นจำลอง',
      min: 0.2,
      max: 2.5,
      step: 0.1,
      value: this.state.freqSim,
      unit: 'Hz',
      onChange: (v) => (this.state.freqSim = v)
    });
    addToggle(gPol, {
      label: 'แสดงลูกศรเวกเตอร์สนาม E และ B',
      checked: this.state.showArrows,
      onChange: (v) => (this.state.showArrows = v)
    });
    ui.appendChild(gPol);
  }

  update(t, dt, ctx) {
    const s = this.state;
    // Map nm to visual wavelength in 3D scene
    const visLambda = 2.5 + ((s.wavelengthNm - 380) / (750 - 380)) * 4.0;
    const k = (2 * Math.PI) / visLambda;
    const w = 2 * Math.PI * s.freqSim;

    const eColor = this._wavelengthToColor(s.wavelengthNm);
    this.eMat.color.copy(eColor);

    const ePos = this.eLine.geometry.attributes.position;
    const bPos = this.bLine.geometry.attributes.position;

    for (let i = 0; i < this.samples; i++) {
      const x = -this.L / 2 + (i / (this.samples - 1)) * this.L;
      const phase = k * x - w * t;
      if (s.polarization === 'linear') {
        ePos.setXYZ(i, x, s.E0 * Math.sin(phase), 0);
        bPos.setXYZ(i, x, 0, s.E0 * Math.sin(phase));
      } else {
        ePos.setXYZ(i, x, s.E0 * Math.sin(phase), s.E0 * Math.cos(phase));
        bPos.setXYZ(i, x, -s.E0 * Math.cos(phase), s.E0 * Math.sin(phase));
      }
    }
    ePos.needsUpdate = true;
    bPos.needsUpdate = true;

    // Arrows
    for (let i = 0; i < this.eArrows.length; i++) {
      const ea = this.eArrows[i];
      const ba = this.bArrows[i];
      if (!s.showArrows) {
        ea.visible = false;
        ba.visible = false;
        continue;
      }
      const x = -this.L / 2 + (i / (this.eArrows.length - 1)) * this.L;
      const phase = k * x - w * t;

      let ey, ez, by, bz;
      if (s.polarization === 'linear') {
        ey = s.E0 * Math.sin(phase);
        ez = 0;
        by = 0;
        bz = s.E0 * Math.sin(phase);
      } else {
        ey = s.E0 * Math.sin(phase);
        ez = s.E0 * Math.cos(phase);
        by = -s.E0 * Math.cos(phase);
        bz = s.E0 * Math.sin(phase);
      }

      const eMag = Math.hypot(ey, ez);
      const bMag = Math.hypot(by, bz);
      ea.visible = eMag > 0.08;
      ba.visible = bMag > 0.08;
      if (ea.visible) {
        ea.position.set(x, 0, 0);
        ea.setDirection(new THREE.Vector3(0, ey / eMag, ez / eMag));
        ea.setLength(eMag, 0.16, 0.09);
        ea.setColor(eColor);
      }
      if (ba.visible) {
        ba.position.set(x, 0, 0);
        ba.setDirection(new THREE.Vector3(0, by / bMag, bz / bMag));
        ba.setLength(bMag, 0.16, 0.09);
      }
    }

    const c = 3e8;
    const freqTHz = (c / (s.wavelengthNm * 1e-9)) / 1e12;
    ctx.audio.setSingleWave(s.freqSim);

    ctx.setHUD(
      'คลื่นแม่เหล็กไฟฟ้า 3 มิติ (Electromagnetic Wave)',
      'E ⊥ B ⊥ c  |  c = fλ ≈ 3.00 × 10⁸ m/s',
      'สนามไฟฟ้า (สีตามสเปกตรัมแสง) และสนามแม่เหล็ก (สีส้ม) สั่นตั้งฉากกันและมีเฟสตรงกันเสมอ'
    );
    ctx.setTelemetry([
      { label: 'ความยาวคลื่น (λ)', value: `${s.wavelengthNm} nm` },
      { label: 'ความถี่ (f)', value: `${freqTHz.toFixed(1)} THz` },
      { label: 'อัตราเร็วแสง (c)', value: '3.00×10⁸ m/s' },
      { label: 'โพลาไรเซชัน', value: s.polarization === 'linear' ? 'เชิงเส้น' : 'วงกลม' }
    ]);
  }

  dispose() {
    this.objects.forEach((o) => o.dispose?.());
  }
}
