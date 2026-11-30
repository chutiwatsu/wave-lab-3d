import * as THREE from 'three';
import { createGroup, addSlider, addSegmented, addToggle } from '../ui.js';

export class Mechanical1DModule {
  constructor() {
    this.state = {
      type: 'transverse', // 'transverse' | 'longitudinal'
      mode: 'direct', // 'direct' | 'string'
      A: 1.5,
      lambda: 4.0,
      freq: 1.0,
      phase0: 0, // degrees
      dir: 1, // 1 (+x) or -1 (-x)
      tension: 40, // N
      mu: 0.4, // kg/m
      sensorX: 0.0,
      probe2X: 2.0,
      showArrows: true,
      showCurve: true
    };
    this.history = [];
    this.objects = [];
  }

  getCameraPreset() {
    return { pos: [0, 2.8, 12.5], target: [0, 0, 0] };
  }

  getState() {
    const { freq, lambda, mode, tension, mu } = this.state;
    const v = mode === 'string' ? Math.sqrt(tension / mu) : freq * lambda;
    return { ...this.state, v };
  }

  init(root, ui, ctx) {
    this.history = [];
    this.objects = [];

    const N = 65;
    this.N = N;
    this.xMin = -8;
    this.xMax = 8;

    // Instanced particles
    const sphereGeo = new THREE.SphereGeometry(0.14, 16, 16);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.3,
      metalness: 0.2
    });
    this.particles = new THREE.InstancedMesh(sphereGeo, sphereMat, N);
    root.add(this.particles);
    this.objects.push(sphereGeo, sphereMat);

    // Continuous wave line
    const lineGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(200 * 3);
    lineGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const lineMat = new THREE.LineBasicMaterial({ color: 0x7dd3fc, linewidth: 2 });
    this.waveLine = new THREE.Line(lineGeo, lineMat);
    root.add(this.waveLine);
    this.objects.push(lineGeo, lineMat);

    // Sensor particle (orange) & Phase probe 2 (green)
    const sensorGeo = new THREE.SphereGeometry(0.22, 20, 20);
    const sensorMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f });
    this.sensorMesh = new THREE.Mesh(sensorGeo, sensorMat);
    root.add(this.sensorMesh);

    const probeMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x064e3b });
    this.probe2Mesh = new THREE.Mesh(sensorGeo, probeMat);
    root.add(this.probe2Mesh);
    this.objects.push(sensorGeo, sensorMat, probeMat);

    // Velocity arrows for a subset of particles
    this.arrows = [];
    for (let i = 0; i < N; i += 4) {
      const arrow = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 1, 0xfbbf24, 0.22, 0.14);
      root.add(arrow);
      this.arrows.push({ idx: i, arrow });
    }

    // Build UI
    const gType = createGroup('รูปแบบคลื่นและตัวกลาง');
    addSegmented(gType, {
      options: [
        { label: 'คลื่นตามขวาง (Transverse)', value: 'transverse' },
        { label: 'คลื่นตามยาว (Longitudinal)', value: 'longitudinal' }
      ],
      value: this.state.type,
      onChange: (v) => (this.state.type = v)
    });
    addSegmented(gType, {
      options: [
        { label: 'กำหนด f และ λ เอง', value: 'direct' },
        { label: 'คลื่นในเส้นเชือก (T, μ)', value: 'string' }
      ],
      value: this.state.mode,
      onChange: (v) => {
        this.state.mode = v;
        stringGroup.classList.toggle('hidden', v !== 'string');
        lambdaSliderRow.classList.toggle('hidden', v === 'string');
      }
    });
    ui.appendChild(gType);

    const gParams = createGroup('พารามิเตอร์คลื่น');
    addSlider(gParams, {
      label: 'แอมพลิจูด (A)',
      min: 0.2,
      max: 2.5,
      step: 0.1,
      value: this.state.A,
      unit: 'm',
      onChange: (v) => (this.state.A = v)
    });

    const lambdaCtrl = addSlider(gParams, {
      label: 'ความยาวคลื่น (λ)',
      min: 1.5,
      max: 8.0,
      step: 0.1,
      value: this.state.lambda,
      unit: 'm',
      onChange: (v) => (this.state.lambda = v)
    });
    const lambdaSliderRow = gParams.lastElementChild;

    addSlider(gParams, {
      label: 'ความถี่ (f)',
      min: 0.2,
      max: 3.0,
      step: 0.1,
      value: this.state.freq,
      unit: 'Hz',
      onChange: (v) => (this.state.freq = v)
    });
    addSlider(gParams, {
      label: 'เฟสเริ่มต้น (φ₀)',
      min: 0,
      max: 360,
      step: 15,
      value: this.state.phase0,
      unit: '°',
      onChange: (v) => (this.state.phase0 = v)
    });
    addSegmented(gParams, {
      options: [
        { label: 'เคลื่อนที่ไปทาง +x', value: 1 },
        { label: 'เคลื่อนที่ไปทาง -x', value: -1 }
      ],
      value: this.state.dir,
      onChange: (v) => (this.state.dir = v)
    });
    ui.appendChild(gParams);

    const stringGroup = createGroup('สมบัติของเส้นเชือก v = √(T / μ)');
    stringGroup.classList.add('hidden');
    addSlider(stringGroup, {
      label: 'แรงตึงเชือก (T)',
      min: 10,
      max: 100,
      step: 2,
      value: this.state.tension,
      unit: 'N',
      onChange: (v) => (this.state.tension = v)
    });
    addSlider(stringGroup, {
      label: 'มวลต่อความยาว (μ)',
      min: 0.1,
      max: 1.0,
      step: 0.05,
      value: this.state.mu,
      unit: 'kg/m',
      onChange: (v) => (this.state.mu = v)
    });
    ui.appendChild(stringGroup);

    const gProbes = createGroup('เซนเซอร์วัดเฟส & การแสดงผล');
    addSlider(gProbes, {
      label: 'ตำแหน่งเซนเซอร์สีส้ม (x₁)',
      min: -7.0,
      max: 7.0,
      step: 0.5,
      value: this.state.sensorX,
      unit: 'm',
      onChange: (v) => {
        this.state.sensorX = v;
        this.history = [];
      }
    });
    addSlider(gProbes, {
      label: 'ตำแหน่งจุดเปรียบเทียบสีเขียว (x₂)',
      min: -7.0,
      max: 7.0,
      step: 0.5,
      value: this.state.probe2X,
      unit: 'm',
      onChange: (v) => (this.state.probe2X = v)
    });
    addToggle(gProbes, {
      label: 'แสดงเวกเตอร์ความเร็วอนุภาค',
      checked: this.state.showArrows,
      onChange: (v) => (this.state.showArrows = v)
    });
    addToggle(gProbes, {
      label: 'แสดงเส้นคลื่นต่อเนื่อง',
      checked: this.state.showCurve,
      onChange: (v) => (this.state.showCurve = v)
    });
    ui.appendChild(gProbes);

    ctx.showMiniGraph(true, 'กราฟการกระจัดเทียบเวลา y(t)', `เซนเซอร์ x₁ = ${this.state.sensorX.toFixed(1)} m`);
  }

  update(t, dt, ctx) {
    const s = this.state;
    let v, lambda;
    if (s.mode === 'string') {
      v = Math.sqrt(s.tension / s.mu);
      lambda = v / s.freq;
    } else {
      lambda = s.lambda;
      v = s.freq * lambda;
    }

    const k = (2 * Math.PI) / lambda;
    const omega = 2 * Math.PI * s.freq;
    const phi0 = (s.phase0 * Math.PI) / 180;
    const sign = s.dir === 1 ? -1 : 1;

    ctx.audio.setSingleWave(s.freq);

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < this.N; i++) {
      const x0 = this.xMin + (i / (this.N - 1)) * (this.xMax - this.xMin);
      const phase = k * x0 + sign * omega * t + phi0;
      const disp = s.A * Math.sin(phase);

      if (s.type === 'transverse') {
        dummy.position.set(x0, disp, 0);
      } else {
        // Longitudinal displacement along X
        dummy.position.set(x0 + disp * 0.45, 0, 0);
      }
      dummy.updateMatrix();
      this.particles.setMatrixAt(i, dummy.matrix);

      // Color gradient by displacement / compression
      const norm = 0.5 + 0.5 * (disp / (s.A || 1));
      color.setHSL(0.55 - norm * 0.12, 0.85, 0.48 + norm * 0.15);
      this.particles.setColorAt(i, color);
    }
    this.particles.instanceMatrix.needsUpdate = true;
    if (this.particles.instanceColor) this.particles.instanceColor.needsUpdate = true;

    // Continuous curve
    this.waveLine.visible = s.showCurve && s.type === 'transverse';
    if (this.waveLine.visible) {
      const posAttr = this.waveLine.geometry.attributes.position;
      for (let i = 0; i < 200; i++) {
        const x = this.xMin + (i / 199) * (this.xMax - this.xMin);
        const y = s.A * Math.sin(k * x + sign * omega * t + phi0);
        posAttr.setXYZ(i, x, y, 0);
      }
      posAttr.needsUpdate = true;
    }

    // Sensor & Probe 2
    const disp1 = s.A * Math.sin(k * s.sensorX + sign * omega * t + phi0);
    const disp2 = s.A * Math.sin(k * s.probe2X + sign * omega * t + phi0);
    if (s.type === 'transverse') {
      this.sensorMesh.position.set(s.sensorX, disp1, 0);
      this.probe2Mesh.position.set(s.probe2X, disp2, 0);
    } else {
      this.sensorMesh.position.set(s.sensorX + disp1 * 0.45, 0.35, 0);
      this.probe2Mesh.position.set(s.probe2X + disp2 * 0.45, -0.35, 0);
    }

    // Velocity arrows
    for (const item of this.arrows) {
      item.arrow.visible = s.showArrows;
      if (!s.showArrows) continue;
      const x0 = this.xMin + (item.idx / (this.N - 1)) * (this.xMax - this.xMin);
      const phase = k * x0 + sign * omega * t + phi0;
      const disp = s.A * Math.sin(phase);
      const vel = sign * omega * s.A * Math.cos(phase);
      const mag = Math.min(2.0, Math.abs(vel) * 0.25);
      if (mag < 0.05) {
        item.arrow.visible = false;
        continue;
      }
      if (s.type === 'transverse') {
        item.arrow.position.set(x0, disp, 0);
        item.arrow.setDirection(new THREE.Vector3(0, vel >= 0 ? 1 : -1, 0));
      } else {
        item.arrow.position.set(x0 + disp * 0.45, 0, 0);
        item.arrow.setDirection(new THREE.Vector3(vel >= 0 ? 1 : -1, 0, 0));
      }
      item.arrow.setLength(mag, 0.2, 0.12);
    }

    // Mini 2D graph y(t) at sensorX
    if (dt > 0 || this.history.length === 0) {
      this.history.push({ t, y: disp1 });
      if (this.history.length > 160) this.history.shift();
    }
    ctx.showMiniGraph(true, 'กราฟการกระจัดเทียบเวลา y(t)', `เซนเซอร์ x₁ = ${s.sensorX.toFixed(1)} m`);
    this._drawMiniGraph(ctx.miniGraphCanvas, s.A);

    // HUD & Telemetry
    const dirSignStr = s.dir === 1 ? '-' : '+';
    ctx.setHUD(
      s.type === 'transverse' ? 'คลื่นกล 1 มิติ (ตามขวาง)' : 'คลื่นกล 1 มิติ (ตามยาว)',
      `y(x, t) = ${s.A.toFixed(1)} sin(${k.toFixed(2)}x ${dirSignStr} ${omega.toFixed(2)}t + ${s.phase0}°)`,
      'อนุภาคสีส้ม (x₁) และสีเขียว (x₂) ใช้เปรียบเทียบความต่างเฟส Δφ บนตัวกลาง'
    );

    const deltaX = Math.abs(s.probe2X - s.sensorX);
    const deltaPhiDeg = ((deltaX / lambda) * 360) % 360;
    ctx.setTelemetry([
      { label: 'อัตราเร็วคลื่น (v)', value: `${v.toFixed(2)} m/s` },
      { label: 'ความยาวคลื่น (λ)', value: `${lambda.toFixed(2)} m` },
      { label: 'คาบเวลา (T)', value: `${(1 / s.freq).toFixed(2)} s` },
      { label: 'เลขคลื่น (k)', value: `${k.toFixed(2)} rad/m` },
      { label: 'v_y สูงสุด (ωA)', value: `${(omega * s.A).toFixed(2)} m/s` },
      { label: 'ความต่างเฟส (Δφ)', value: `${deltaPhiDeg.toFixed(0)}°` }
    ]);
  }

  _drawMiniGraph(canvas, A) {
    const g = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    g.clearRect(0, 0, w, h);

    // Axis
    g.strokeStyle = '#334155';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, h / 2);
    g.lineTo(w, h / 2);
    g.stroke();

    if (this.history.length < 2) return;
    g.strokeStyle = '#f59e0b';
    g.lineWidth = 2;
    g.beginPath();
    const scaleY = (h * 0.4) / Math.max(0.5, A);
    for (let i = 0; i < this.history.length; i++) {
      const px = (i / 159) * w;
      const py = h / 2 - this.history[i].y * scaleY;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.stroke();
  }

  dispose() {
    this.objects.forEach((o) => o.dispose?.());
  }
}
