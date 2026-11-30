import * as THREE from 'three';
import { createGroup, addSlider, addSegmented } from '../ui.js';

export class DopplerModule {
  constructor() {
    this.state = {
      vWave: 3.0, // wave speed v
      vSource: 1.5, // source speed vs
      freq: 2.0 // source frequency f0
    };
    this.objects = [];
    this.rings = [];
    this.lastEmitTime = -10;
    this.sourceX = -6;
  }

  getCameraPreset() {
    return { pos: [0, 12.0, 7.5], target: [0, 0, 0] };
  }

  getState() {
    return { ...this.state, mach: this.state.vSource / this.state.vWave };
  }

  init(root, ui, ctx) {
    this.objects = [];
    this.rings = [];
    this.lastEmitTime = -10;
    this.sourceX = -6;
    this.root = root;

    // Source sphere
    const srcGeo = new THREE.SphereGeometry(0.28, 20, 20);
    const srcMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x92400e });
    this.sourceMesh = new THREE.Mesh(srcGeo, srcMat);
    root.add(this.sourceMesh);

    // Front & Rear observers
    const obsGeo = new THREE.BoxGeometry(0.35, 0.35, 0.35);
    const obsFrontMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x075985 });
    const obsRearMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x581c87 });
    this.obsFront = new THREE.Mesh(obsGeo, obsFrontMat);
    this.obsFront.position.set(7.5, 0, 0);
    this.obsRear = new THREE.Mesh(obsGeo, obsRearMat);
    this.obsRear.position.set(-7.5, 0, 0);
    root.add(this.obsFront, this.obsRear);

    // Mach Cone lines (2 lines)
    const machGeo = new THREE.BufferGeometry();
    machGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(4 * 3), 3));
    const machMat = new THREE.LineBasicMaterial({ color: 0xef4444 });
    this.machLines = new THREE.LineSegments(machGeo, machMat);
    root.add(this.machLines);

    // Shared circle geometry for wavefronts
    const pts = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    }
    this.circleGeo = new THREE.BufferGeometry().setFromPoints(pts);
    this.objects.push(srcGeo, srcMat, obsGeo, obsFrontMat, obsRearMat, machGeo, machMat, this.circleGeo);

    // UI
    const gCtrl = createGroup('พารามิเตอร์ดอปเพลอร์ (Doppler & Mach)');
    addSegmented(gCtrl, {
      options: [
        { label: 'แหล่งกำเนิดนิ่ง (M=0)', value: 0 },
        { label: 'Subsonic (M=0.6)', value: 0.6 },
        { label: 'Sonic Barrier (M=1.0)', value: 1.0 },
        { label: 'Supersonic (M=1.6)', value: 1.6 }
      ],
      value: 0.5,
      onChange: (mach) => {
        this.state.vSource = +(mach * this.state.vWave).toFixed(2);
        vsSlider.setValue(this.state.vSource);
      }
    });

    const vsSlider = addSlider(gCtrl, {
      label: 'อัตราเร็วแหล่งกำเนิด (v_s)',
      min: 0.0,
      max: 6.0,
      step: 0.1,
      value: this.state.vSource,
      unit: 'm/s',
      onChange: (v) => (this.state.vSource = v)
    });
    addSlider(gCtrl, {
      label: 'อัตราเร็วคลื่นในตัวกลาง (v)',
      min: 1.5,
      max: 5.0,
      step: 0.1,
      value: this.state.vWave,
      unit: 'm/s',
      onChange: (v) => (this.state.vWave = v)
    });
    addSlider(gCtrl, {
      label: 'ความถี่แหล่งกำเนิด (f₀)',
      min: 0.5,
      max: 4.0,
      step: 0.1,
      value: this.state.freq,
      unit: 'Hz',
      onChange: (v) => (this.state.freq = v)
    });
    ui.appendChild(gCtrl);
  }

  update(t, dt, ctx) {
    const s = this.state;
    if (t === 0) {
      this.rings.forEach((r) => {
        this.root.remove(r.line);
        r.mat.dispose();
      });
      this.rings = [];
      this.lastEmitTime = -10;
      this.sourceX = -6;
    }

    // Move source from -6 to +6 and wrap cleanly
    if (dt > 0) {
      this.sourceX += s.vSource * dt;
      if (this.sourceX > 6.5) {
        this.sourceX = -6.5;
        this.rings.forEach((r) => {
          this.root.remove(r.line);
          r.mat.dispose();
        });
        this.rings = [];
        this.lastEmitTime = t - 1 / s.freq;
      }
    }
    this.sourceMesh.position.set(this.sourceX, 0, 0);

    // Emit wavefronts
    const period = 1 / s.freq;
    if (dt > 0 && t - this.lastEmitTime >= period) {
      this.lastEmitTime = t;
      const mat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 });
      const line = new THREE.LineLoop(this.circleGeo, mat);
      line.position.set(this.sourceX, 0, 0);
      line.scale.setScalar(0.01);
      this.root.add(line);
      this.rings.push({ line, mat, birth: t, x0: this.sourceX });
    }

    // Expand wavefronts
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      const radius = s.vWave * (t - r.birth);
      if (radius > 16) {
        this.root.remove(r.line);
        r.mat.dispose();
        this.rings.splice(i, 1);
      } else {
        r.line.scale.setScalar(Math.max(0.01, radius));
        r.mat.opacity = Math.max(0, 1 - radius / 16);
      }
    }

    // Mach Cone when vs > v
    const mach = s.vSource / s.vWave;
    if (mach > 1.02) {
      this.machLines.visible = true;
      const sinTheta = 1 / mach;
      const tanTheta = sinTheta / Math.sqrt(1 - sinTheta * sinTheta);
      const len = 10;
      const pos = this.machLines.geometry.attributes.position;
      pos.setXYZ(0, this.sourceX, 0, 0);
      pos.setXYZ(1, this.sourceX - len, 0, len * tanTheta);
      pos.setXYZ(2, this.sourceX, 0, 0);
      pos.setXYZ(3, this.sourceX - len, 0, -len * tanTheta);
      pos.needsUpdate = true;
    } else {
      this.machLines.visible = false;
    }

    // Telemetry
    const fFront = s.vSource < s.vWave ? s.freq * (s.vWave / (s.vWave - s.vSource)) : Infinity;
    const fRear = s.freq * (s.vWave / (s.vWave + s.vSource));
    ctx.audio.setSingleWave(Math.min(5, isFinite(fFront) ? fFront : s.freq * 2));

    const machAngle = mach > 1 ? (Math.asin(1 / mach) * 180) / Math.PI : null;
    ctx.setHUD(
      'ปรากฏการณ์ดอปเพลอร์ & คลื่นกระแทก (Doppler & Mach Cone)',
      mach > 1
        ? `M = v_s / v = ${mach.toFixed(2)}  |  sin θ = 1 / M  (θ = ${machAngle.toFixed(1)}°)`
        : `f' = f₀ [ v / (v ∓ v_s) ]  |  M = ${mach.toFixed(2)}`,
      mach > 1
        ? 'แหล่งกำเนิดเร็วกว่าคลื่น (Supersonic)! หน้าคลื่นซ้อนทับกันเป็นกรวยคลื่นกระแทกสีแดง'
        : 'หน้าคลื่นด้านหน้า (สีฟ้า) บีบอัดความถี่สูงขึ้น ด้านหลัง (สีม่วง) ยืดออกความถี่ต่ำลง'
    );

    ctx.setTelemetry([
      { label: 'เลขมัค (M = v_s/v)', value: `${mach.toFixed(2)}` },
      { label: 'f ด้านหน้า (เข้าหา)', value: isFinite(fFront) ? `${fFront.toFixed(2)} Hz` : 'Shock Wave!' },
      { label: 'f ด้านหลัง (ออกห่าง)', value: `${fRear.toFixed(2)} Hz` },
      { label: 'มุมกรวยมัค (θ)', value: machAngle ? `${machAngle.toFixed(1)}°` : 'ไม่มีกรวยมัค' }
    ]);
  }

  dispose() {
    this.rings.forEach((r) => r.mat.dispose());
    this.objects.forEach((o) => o.dispose?.());
  }
}
