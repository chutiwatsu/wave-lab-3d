import * as THREE from 'three';
import { createGroup, addSlider, addSegmented, addToggle } from '../ui.js';

export class SuperpositionModule {
  constructor() {
    this.state = {
      mode: 'standing', // 'superposition' | 'standing' | 'beats'
      A1: 1.0,
      A2: 1.0,
      lambda: 4.0,
      f1: 1.0,
      f2: 1.2,
      harmonicN: 3,
      endType: 'fixed', // 'fixed' | 'free'
      showComponents: true
    };
    this.objects = [];
    this.L = 12; // total string length [-6, 6]
    this.samples = 220;
  }

  getCameraPreset() {
    return { pos: [0, 2.5, 12.5], target: [0, 0, 0] };
  }

  getState() {
    return { ...this.state };
  }

  _createLine(color, opacity = 1) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.samples * 3), 3));
    const mat = new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity });
    this.objects.push(geo, mat);
    return new THREE.Line(geo, mat);
  }

  init(root, ui, ctx) {
    this.objects = [];

    this.line1 = this._createLine(0x38bdf8, 0.7);
    this.line2 = this._createLine(0xa855f7, 0.7);
    this.lineSum = this._createLine(0xfbbf24, 1.0);
    this.envTop = this._createLine(0x10b981, 0.55);
    this.envBot = this._createLine(0x10b981, 0.55);

    root.add(this.line1, this.line2, this.lineSum, this.envTop, this.envBot);

    // Node & Antinode markers for standing waves
    const nodeGeo = new THREE.SphereGeometry(0.14, 14, 14);
    const nodeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d });
    const antiMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x064e3b });
    this.nodeMarkers = new THREE.InstancedMesh(nodeGeo, nodeMat, 16);
    this.antiMarkers = new THREE.InstancedMesh(nodeGeo, antiMat, 16);
    root.add(this.nodeMarkers, this.antiMarkers);
    this.objects.push(nodeGeo, nodeMat, antiMat);

    // UI
    const gMode = createGroup('โหมดการซ้อนทับ');
    addSegmented(gMode, {
      options: [
        { label: 'คลื่นนิ่ง (Standing)', value: 'standing' },
        { label: 'รวมคลื่น 2 ขบวน', value: 'superposition' },
        { label: 'บีตส์ (Beats)', value: 'beats' }
      ],
      value: this.state.mode,
      columns: 3,
      onChange: (v) => {
        this.state.mode = v;
        gStand.classList.toggle('hidden', v !== 'standing');
        gSup.classList.toggle('hidden', v !== 'superposition');
        gBeats.classList.toggle('hidden', v !== 'beats');
      }
    });
    addToggle(gMode, {
      label: 'แสดงคลื่นย่อย y₁ และ y₂',
      checked: this.state.showComponents,
      onChange: (v) => (this.state.showComponents = v)
    });
    ui.appendChild(gMode);

    // Standing wave controls
    const gStand = createGroup('พารามิเตอร์คลื่นนิ่ง');
    addSlider(gStand, {
      label: 'ฮาร์มอนิกที่ (n)',
      min: 1,
      max: 6,
      step: 1,
      value: this.state.harmonicN,
      onChange: (v) => (this.state.harmonicN = v)
    });
    addSlider(gStand, {
      label: 'แอมพลิจูดย่อย (A)',
      min: 0.3,
      max: 1.5,
      step: 0.1,
      value: this.state.A1,
      unit: 'm',
      onChange: (v) => {
        this.state.A1 = v;
        this.state.A2 = v;
      }
    });
    addSegmented(gStand, {
      options: [
        { label: 'ปลายตรึง 2 ข้าง (Fixed)', value: 'fixed' },
        { label: 'ปลายอิสระ 1 ข้าง (Open/Closed)', value: 'free' }
      ],
      value: this.state.endType,
      onChange: (v) => (this.state.endType = v)
    });
    ui.appendChild(gStand);

    // General superposition controls
    const gSup = createGroup('คลื่น 2 ขบวนสวนทาง / ตามกัน');
    gSup.classList.add('hidden');
    addSlider(gSup, {
      label: 'แอมพลิจูด y₁ (A₁)',
      min: 0.2,
      max: 1.8,
      step: 0.1,
      value: this.state.A1,
      unit: 'm',
      onChange: (v) => (this.state.A1 = v)
    });
    addSlider(gSup, {
      label: 'แอมพลิจูด y₂ (A₂)',
      min: 0.2,
      max: 1.8,
      step: 0.1,
      value: this.state.A2,
      unit: 'm',
      onChange: (v) => (this.state.A2 = v)
    });
    addSlider(gSup, {
      label: 'ความยาวคลื่น (λ)',
      min: 2.0,
      max: 8.0,
      step: 0.2,
      value: this.state.lambda,
      unit: 'm',
      onChange: (v) => (this.state.lambda = v)
    });
    ui.appendChild(gSup);

    // Beats controls
    const gBeats = createGroup('ปรากฏการณ์บีตส์ (Beats)');
    gBeats.classList.add('hidden');
    addSlider(gBeats, {
      label: 'ความถี่คลื่น 1 (f₁)',
      min: 1.0,
      max: 6.0,
      step: 0.1,
      value: this.state.f1,
      unit: 'Hz',
      onChange: (v) => (this.state.f1 = v)
    });
    addSlider(gBeats, {
      label: 'ความถี่คลื่น 2 (f₂)',
      min: 1.0,
      max: 6.0,
      step: 0.1,
      value: this.state.f2,
      unit: 'Hz',
      onChange: (v) => (this.state.f2 = v)
    });
    ui.appendChild(gBeats);
  }

  update(t, dt, ctx) {
    const s = this.state;
    const p1 = this.line1.geometry.attributes.position;
    const p2 = this.line2.geometry.attributes.position;
    const pSum = this.lineSum.geometry.attributes.position;
    const pTop = this.envTop.geometry.attributes.position;
    const pBot = this.envBot.geometry.attributes.position;

    this.line1.visible = s.showComponents;
    this.line2.visible = s.showComponents;
    this.envTop.visible = s.mode !== 'superposition';
    this.envBot.visible = s.mode !== 'superposition';
    this.nodeMarkers.visible = s.mode === 'standing';
    this.antiMarkers.visible = s.mode === 'standing';

    const dummy = new THREE.Object3D();

    if (s.mode === 'standing') {
      const n = s.harmonicN;
      const lambda = s.endType === 'fixed' ? (2 * this.L) / n : (4 * this.L) / (2 * n - 1);
      const k = (2 * Math.PI) / lambda;
      const f = (n * 0.6);
      const omega = 2 * Math.PI * f;

      ctx.audio.setSingleWave(f);

      for (let i = 0; i < this.samples; i++) {
        const u = i / (this.samples - 1);
        const xLocal = u * this.L;
        const x = -this.L / 2 + xLocal;
        const y1 = s.A1 * Math.sin(k * xLocal - omega * t);
        const y2 = s.A1 * Math.sin(k * xLocal + omega * t);
        const ySum = y1 + y2;
        const env = 2 * s.A1 * Math.abs(Math.sin(k * xLocal));

        p1.setXYZ(i, x, y1, -0.5);
        p2.setXYZ(i, x, y2, 0.5);
        pSum.setXYZ(i, x, ySum, 0);
        pTop.setXYZ(i, x, env, 0);
        pBot.setXYZ(i, x, -env, 0);
      }

      // Update Node & Antinode markers
      let nCount = 0;
      let aCount = 0;
      const maxSteps = Math.ceil((2 * this.L) / lambda) + 2;
      for (let m = 0; m <= maxSteps; m++) {
        const xNode = (m * lambda) / 2;
        if (xNode <= this.L + 0.01 && nCount < 16) {
          dummy.position.set(-this.L / 2 + xNode, 0, 0);
          dummy.updateMatrix();
          this.nodeMarkers.setMatrixAt(nCount++, dummy.matrix);
        }
        const xAnti = ((m + 0.5) * lambda) / 2;
        if (xAnti <= this.L + 0.01 && aCount < 16) {
          dummy.position.set(-this.L / 2 + xAnti, 2 * s.A1 * Math.cos(omega * t), 0);
          dummy.updateMatrix();
          this.antiMarkers.setMatrixAt(aCount++, dummy.matrix);
        }
      }
      this.nodeMarkers.count = nCount;
      this.antiMarkers.count = aCount;
      this.nodeMarkers.instanceMatrix.needsUpdate = true;
      this.antiMarkers.instanceMatrix.needsUpdate = true;

      ctx.setHUD(
        'คลื่นนิ่ง (Standing Wave)',
        `y(x, t) = 2A sin(kx) cos(ωt) ,  n = ${n}`,
        'จุดสีแดง = บัพ (Node: ไม่สั่น), จุดสีเขียว = ปฏิบัพ (Antinode: สั่นแรงสุด)'
      );
      ctx.setTelemetry([
        { label: 'ฮาร์มอนิก (n)', value: `n = ${n}` },
        { label: 'ความยาวคลื่น (λ)', value: `${lambda.toFixed(2)} m` },
        { label: 'จำนวนบัพ (Nodes)', value: `${nCount}` },
        { label: 'จำนวนปฏิบัพ', value: `${aCount}` }
      ]);
    } else if (s.mode === 'beats') {
      const v = 5.0;
      const k1 = (2 * Math.PI * s.f1) / v;
      const k2 = (2 * Math.PI * s.f2) / v;
      const w1 = 2 * Math.PI * s.f1;
      const w2 = 2 * Math.PI * s.f2;

      ctx.audio.setBeats(s.f1, s.f2);

      for (let i = 0; i < this.samples; i++) {
        const u = i / (this.samples - 1);
        const x = -this.L / 2 + u * this.L;
        const y1 = 0.9 * Math.sin(k1 * x - w1 * t);
        const y2 = 0.9 * Math.sin(k2 * x - w2 * t);
        const env = 1.8 * Math.abs(Math.cos(((k1 - k2) * x - (w1 - w2) * t) / 2));
        p1.setXYZ(i, x, y1, -0.5);
        p2.setXYZ(i, x, y2, 0.5);
        pSum.setXYZ(i, x, y1 + y2, 0);
        pTop.setXYZ(i, x, env, 0);
        pBot.setXYZ(i, x, -env, 0);
      }

      const fBeat = Math.abs(s.f1 - s.f2);
      const fAvg = (s.f1 + s.f2) / 2;
      ctx.setHUD(
        'ปรากฏการณ์บีตส์ (Acoustic Beats)',
        `f_beat = |f₁ - f₂| = |${s.f1.toFixed(1)} - ${s.f2.toFixed(1)}| = ${fBeat.toFixed(1)} Hz`,
        'เปิดเสียงด้านบนเพื่อฟังเสียงดัง–ค่อยสลับกันเป็นจังหวะความถี่บีตส์จริง'
      );
      ctx.setTelemetry([
        { label: 'ความถี่บีตส์ (f_beat)', value: `${fBeat.toFixed(2)} Hz` },
        { label: 'ความถี่เฉลี่ย', value: `${fAvg.toFixed(2)} Hz` },
        { label: 'คาบบีตส์ (T_beat)', value: fBeat > 0.01 ? `${(1 / fBeat).toFixed(2)} s` : '∞' },
        { label: 'แอมพลิจูดสูงสุด', value: `1.80 m` }
      ]);
    } else {
      // General 2-wave superposition
      const k = (2 * Math.PI) / s.lambda;
      const omega = 2 * Math.PI * 1.0;
      ctx.audio.setSingleWave(1.0);

      for (let i = 0; i < this.samples; i++) {
        const u = i / (this.samples - 1);
        const x = -this.L / 2 + u * this.L;
        const y1 = s.A1 * Math.sin(k * x - omega * t);
        const y2 = s.A2 * Math.sin(k * x + omega * t);
        p1.setXYZ(i, x, y1, -0.5);
        p2.setXYZ(i, x, y2, 0.5);
        pSum.setXYZ(i, x, y1 + y2, 0);
      }

      ctx.setHUD(
        'หลักการซ้อนทับของคลื่น (Superposition)',
        'y_total(x, t) = y₁(x, t) + y₂(x, t)',
        'เส้นสีทองคือผลรวมเชิงพีชคณิตของการกระจัดจากคลื่น 2 ขบวนที่เคลื่อนที่สวนทางกัน'
      );
      ctx.setTelemetry([
        { label: 'แอมพลิจูดเสริมสุด', value: `${(s.A1 + s.A2).toFixed(2)} m` },
        { label: 'แอมพลิจูดหักล้างสุด', value: `${Math.abs(s.A1 - s.A2).toFixed(2)} m` },
        { label: 'ความยาวคลื่น (λ)', value: `${s.lambda.toFixed(2)} m` },
        { label: 'โหมด', value: 'สวนทางกัน' }
      ]);
    }

    p1.needsUpdate = true;
    p2.needsUpdate = true;
    pSum.needsUpdate = true;
    pTop.needsUpdate = true;
    pBot.needsUpdate = true;
  }

  dispose() {
    this.objects.forEach((o) => o.dispose?.());
  }
}
