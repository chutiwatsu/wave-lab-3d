import * as THREE from 'three';
import { createGroup, addSlider, addSegmented, addToggle } from '../ui.js';

export class FourierModule {
  constructor() {
    this.state = {
      preset: 'square', // 'square' | 'sawtooth' | 'triangle' | 'custom'
      amps: [1.0, 0, 0.33, 0, 0.2, 0],
      baseFreq: 0.6,
      showComponents: true
    };
    this.objects = [];
    this.sliders = [];
    this.samples = 240;
    this.L = 12;
  }

  getCameraPreset() {
    return { pos: [0, 3.5, 13.0], target: [0, 0, 0] };
  }

  getState() {
    return { ...this.state };
  }

  _applyPreset(preset) {
    this.state.preset = preset;
    if (preset === 'square') {
      this.state.amps = [1.0, 0, 1 / 3, 0, 1 / 5, 0];
    } else if (preset === 'sawtooth') {
      this.state.amps = [1.0, -0.5, 1 / 3, -0.25, 1 / 5, -1 / 6];
    } else if (preset === 'triangle') {
      this.state.amps = [1.0, 0, -1 / 9, 0, 1 / 25, 0];
    }
    this.sliders.forEach((sl, idx) => sl.setValue(this.state.amps[idx]));
  }

  init(root, ui, ctx) {
    this.objects = [];
    this.sliders = [];

    // Main resultant wave
    const sumGeo = new THREE.BufferGeometry();
    sumGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.samples * 3), 3));
    const sumMat = new THREE.LineBasicMaterial({ color: 0xfbbf24 });
    this.sumLine = new THREE.Line(sumGeo, sumMat);
    root.add(this.sumLine);
    this.objects.push(sumGeo, sumMat);

    // 6 harmonic component lines offset along Z
    this.compLines = [];
    const palette = [0x38bdf8, 0x818cf8, 0xc084fc, 0xf472b6, 0x34d399, 0xfb7185];
    for (let h = 0; h < 6; h++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.samples * 3), 3));
      const mat = new THREE.LineBasicMaterial({ color: palette[h], transparent: true, opacity: 0.72 });
      const line = new THREE.Line(geo, mat);
      line.position.z = -1.2 - h * 0.65;
      root.add(line);
      this.compLines.push(line);
      this.objects.push(geo, mat);
    }

    // UI
    const gPreset = createGroup('รูปแบบคลื่นฟูเรียร์ (Presets)');
    addSegmented(gPreset, {
      options: [
        { label: 'Square (สี่เหลี่ยม)', value: 'square' },
        { label: 'Sawtooth (ฟันเลื่อย)', value: 'sawtooth' },
        { label: 'Triangle (สามเหลี่ยม)', value: 'triangle' },
        { label: 'กำหนดเอง', value: 'custom' }
      ],
      value: this.state.preset,
      onChange: (v) => {
        if (v !== 'custom') this._applyPreset(v);
        else this.state.preset = 'custom';
      }
    });
    addSlider(gPreset, {
      label: 'ความถี่มูลฐาน (f₁)',
      min: 0.2,
      max: 2.0,
      step: 0.1,
      value: this.state.baseFreq,
      unit: 'Hz',
      onChange: (v) => (this.state.baseFreq = v)
    });
    addToggle(gPreset, {
      label: 'แสดงคลื่นฮาร์มอนิกย่อยในแกน Z',
      checked: this.state.showComponents,
      onChange: (v) => (this.state.showComponents = v)
    });
    ui.appendChild(gPreset);

    const gHarm = createGroup('แอมพลิจูดของฮาร์มอนิก H₁ – H₆');
    for (let h = 0; h < 6; h++) {
      const sl = addSlider(gHarm, {
        label: `ฮาร์มอนิก H${h + 1} (${h + 1}f₁)`,
        min: -1.0,
        max: 1.0,
        step: 0.05,
        value: this.state.amps[h],
        onChange: (v) => {
          this.state.amps[h] = v;
          this.state.preset = 'custom';
        }
      });
      this.sliders.push(sl);
    }
    ui.appendChild(gHarm);

    ctx.showMiniGraph(true, 'สเปกตรัมความถี่ (Frequency Spectrum)', 'H₁ ถึง H₆');
  }

  update(t, dt, ctx) {
    const s = this.state;
    const k1 = (2 * Math.PI) / 6.0;
    const w1 = 2 * Math.PI * s.baseFreq;

    ctx.audio.setHarmonics(160 + s.baseFreq * 120, s.amps);

    const sumAttr = this.sumLine.geometry.attributes.position;

    for (let i = 0; i < this.samples; i++) {
      const x = -this.L / 2 + (i / (this.samples - 1)) * this.L;
      let yTotal = 0;

      for (let h = 0; h < 6; h++) {
        const n = h + 1;
        const yh = s.amps[h] * Math.sin(n * k1 * x - n * w1 * t);
        yTotal += yh;

        const cLine = this.compLines[h];
        cLine.visible = s.showComponents && Math.abs(s.amps[h]) > 0.01;
        if (cLine.visible) {
          cLine.geometry.attributes.position.setXYZ(i, x, yh, 0);
        }
      }
      sumAttr.setXYZ(i, x, yTotal * 1.4, 0);
    }

    sumAttr.needsUpdate = true;
    this.compLines.forEach((l) => {
      if (l.visible) l.geometry.attributes.position.needsUpdate = true;
    });

    this._drawSpectrum(ctx.miniGraphCanvas, s.amps);

    const activeCount = s.amps.filter((a) => Math.abs(a) > 0.01).length;
    ctx.setHUD(
      'การวิเคราะห์และสังเคราะห์ฟูเรียร์ (Fourier Synthesis)',
      'y(x, t) = Σ Aₙ sin(nkx - nωt)',
      'คลื่นรูปทรงซับซ้อนใด ๆ สามารถสร้างได้จากการบวกกันของคลื่นไซน์หลายความถี่'
    );
    ctx.setTelemetry([
      { label: 'ความถี่มูลฐาน (f₁)', value: `${s.baseFreq.toFixed(2)} Hz` },
      { label: 'จำนวนฮาร์มอนิกที่ใช้', value: `${activeCount} ตัว` },
      { label: 'รูปแบบคลื่น', value: s.preset.toUpperCase() },
      { label: 'ความถี่สูงสุด', value: `${(6 * s.baseFreq).toFixed(2)} Hz` }
    ]);
  }

  _drawSpectrum(canvas, amps) {
    const g = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    g.clearRect(0, 0, w, h);

    const barW = 32;
    const gap = 16;
    const startX = (w - (6 * barW + 5 * gap)) / 2;
    const baseY = h - 22;
    const maxH = h - 36;

    const colors = ['#38bdf8', '#818cf8', '#c084fc', '#f472b6', '#34d399', '#fb7185'];
    for (let i = 0; i < 6; i++) {
      const mag = Math.abs(amps[i]);
      const bh = mag * maxH;
      const x = startX + i * (barW + gap);
      g.fillStyle = colors[i];
      g.fillRect(x, baseY - bh, barW, bh);

      g.fillStyle = '#94a3b8';
      g.font = '11px monospace';
      g.textAlign = 'center';
      g.fillText(`H${i + 1}`, x + barW / 2, h - 6);
    }
  }

  dispose() {
    this.objects.forEach((o) => o.dispose?.());
  }
}
