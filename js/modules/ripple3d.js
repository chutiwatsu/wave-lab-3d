import * as THREE from 'three';
import { createGroup, addSlider, addSegmented } from '../ui.js';

export class Ripple3DModule {
  constructor() {
    this.state = {
      phenomenon: 'interference', // 'interference' | 'diffraction' | 'refraction' | 'reflection'
      lambda: 1.6,
      freq: 1.8,
      sourceSep: 3.6,
      phaseDiff: 0, // degrees
      slitWidth: 2.0,
      nRatio: 1.6, // v1 / v2 for refraction
      incAngle: 30 // degrees
    };
    this.objects = [];
    this.size = 14;
    this.segs = 96;
  }

  getCameraPreset() {
    return { pos: [0, 11.5, 10.5], target: [0, 0, 0] };
  }

  getState() {
    return { ...this.state };
  }

  init(root, ui, ctx) {
    this.objects = [];

    const geo = new THREE.PlaneGeometry(this.size, this.size, this.segs, this.segs);
    geo.rotateX(-Math.PI / 2);
    const count = geo.attributes.position.count;
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.25,
      metalness: 0.15,
      side: THREE.DoubleSide
    });

    this.waterMesh = new THREE.Mesh(geo, mat);
    root.add(this.waterMesh);
    this.objects.push(geo, mat);

    // Barrier / Wall visual helper
    const wallGeo = new THREE.BoxGeometry(1, 0.8, 0.25);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });
    this.wallA = new THREE.Mesh(wallGeo, wallMat);
    this.wallB = new THREE.Mesh(wallGeo, wallMat);
    this.shallowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(this.size / 2, this.size),
      new THREE.MeshBasicMaterial({ color: 0x1e3a8a, transparent: true, opacity: 0.28, side: THREE.DoubleSide })
    );
    this.shallowPlane.rotation.x = -Math.PI / 2;
    this.shallowPlane.position.set(this.size / 4, -0.35, 0);

    root.add(this.wallA, this.wallB, this.shallowPlane);
    this.objects.push(wallGeo, wallMat, this.shallowPlane.geometry, this.shallowPlane.material);

    // UI
    const gPhen = createGroup('ปรากฏการณ์ของคลื่น (3D Ripple Tank)');
    addSegmented(gPhen, {
      options: [
        { label: 'แทรกสอด 2 แหล่ง', value: 'interference' },
        { label: 'เลี้ยวเบนช่องเดี่ยว', value: 'diffraction' },
        { label: 'หักเห (น้ำลึก→ตื้น)', value: 'refraction' },
        { label: 'สะท้อน (Reflection)', value: 'reflection' }
      ],
      value: this.state.phenomenon,
      onChange: (v) => {
        this.state.phenomenon = v;
        gInterf.classList.toggle('hidden', v !== 'interference');
        gDiff.classList.toggle('hidden', v !== 'diffraction');
        gRefr.classList.toggle('hidden', v !== 'refraction');
      }
    });
    ui.appendChild(gPhen);

    const gBase = createGroup('พารามิเตอร์คลื่นผิวน้ำ');
    addSlider(gBase, {
      label: 'ความยาวคลื่น (λ)',
      min: 0.8,
      max: 3.2,
      step: 0.1,
      value: this.state.lambda,
      unit: 'm',
      onChange: (v) => (this.state.lambda = v)
    });
    addSlider(gBase, {
      label: 'ความถี่ (f)',
      min: 0.5,
      max: 3.5,
      step: 0.1,
      value: this.state.freq,
      unit: 'Hz',
      onChange: (v) => (this.state.freq = v)
    });
    ui.appendChild(gBase);

    const gInterf = createGroup('การแทรกสอด (S₁ และ S₂)');
    addSlider(gInterf, {
      label: 'ระยะห่างแหล่งกำเนิด (d)',
      min: 1.0,
      max: 8.0,
      step: 0.2,
      value: this.state.sourceSep,
      unit: 'm',
      onChange: (v) => (this.state.sourceSep = v)
    });
    addSlider(gInterf, {
      label: 'ความต่างเฟส (Δφ)',
      min: 0,
      max: 180,
      step: 30,
      value: this.state.phaseDiff,
      unit: '°',
      onChange: (v) => (this.state.phaseDiff = v)
    });
    ui.appendChild(gInterf);

    const gDiff = createGroup('การเลี้ยวเบนผ่านช่องเปิดเดี่ยว');
    gDiff.classList.add('hidden');
    addSlider(gDiff, {
      label: 'ความกว้างช่องเปิด (a)',
      min: 0.6,
      max: 5.0,
      step: 0.2,
      value: this.state.slitWidth,
      unit: 'm',
      onChange: (v) => (this.state.slitWidth = v)
    });
    ui.appendChild(gDiff);

    const gRefr = createGroup('การหักเห (Snell’s Law)');
    gRefr.classList.add('hidden');
    addSlider(gRefr, {
      label: 'อัตราส่วนอัตราเร็ว (v₁/v₂)',
      min: 1.0,
      max: 2.5,
      step: 0.1,
      value: this.state.nRatio,
      onChange: (v) => (this.state.nRatio = v)
    });
    addSlider(gRefr, {
      label: 'มุมตกกระทบ (θ₁)',
      min: 0,
      max: 60,
      step: 5,
      value: this.state.incAngle,
      unit: '°',
      onChange: (v) => (this.state.incAngle = v)
    });
    ui.appendChild(gRefr);
  }

  update(t, dt, ctx) {
    const s = this.state;
    const pos = this.waterMesh.geometry.attributes.position;
    const col = this.waterMesh.geometry.attributes.color;
    const k = (2 * Math.PI) / s.lambda;
    const w = 2 * Math.PI * s.freq;
    const phiRad = (s.phaseDiff * Math.PI) / 180;

    ctx.audio.setSingleWave(s.freq);

    // Wall & Shallow visibility
    this.wallA.visible = s.phenomenon === 'diffraction' || s.phenomenon === 'reflection';
    this.wallB.visible = s.phenomenon === 'diffraction';
    this.shallowPlane.visible = s.phenomenon === 'refraction';

    if (s.phenomenon === 'diffraction') {
      const halfGap = s.slitWidth / 2;
      const sideLen = Math.max(0.2, this.size / 2 - halfGap);
      this.wallA.scale.set(sideLen, 1, 1);
      this.wallA.position.set(-halfGap - sideLen / 2, 0.25, -1.5);
      this.wallB.scale.set(sideLen, 1, 1);
      this.wallB.position.set(halfGap + sideLen / 2, 0.25, -1.5);
    } else if (s.phenomenon === 'reflection') {
      this.wallA.scale.set(this.size, 1, 1);
      this.wallA.position.set(0, 0.25, 2.5);
    }

    const half = this.size / 2;
    const nPts = pos.count;

    // Precompute Huygens slit points for diffraction
    const slitPoints = 7;

    for (let i = 0; i < nPts; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      let y = 0;

      if (s.phenomenon === 'interference') {
        const d1 = Math.hypot(x + s.sourceSep / 2, z + 2.5) + 0.35;
        const d2 = Math.hypot(x - s.sourceSep / 2, z + 2.5) + 0.35;
        y =
          0.42 * (Math.sin(k * d1 - w * t) / Math.sqrt(d1)) +
          0.42 * (Math.sin(k * d2 - w * t + phiRad) / Math.sqrt(d2));
      } else if (s.phenomenon === 'diffraction') {
        if (z < -1.5) {
          // Incident plane wave
          y = 0.35 * Math.sin(k * z - w * t);
        } else {
          // Huygens wavelet sum across slit
          let sum = 0;
          for (let j = 0; j < slitPoints; j++) {
            const sx = -s.slitWidth / 2 + (j / (slitPoints - 1)) * s.slitWidth;
            const r = Math.hypot(x - sx, z + 1.5) + 0.4;
            sum += Math.sin(k * r - w * t) / Math.sqrt(r);
          }
          y = (0.55 / slitPoints) * sum;
        }
      } else if (s.phenomenon === 'refraction') {
        const th1 = (s.incAngle * Math.PI) / 180;
        const sinTh2 = Math.min(0.98, Math.sin(th1) / s.nRatio);
        const th2 = Math.asin(sinTh2);
        if (x < 0) {
          const proj = x * Math.cos(th1) + z * Math.sin(th1);
          y = 0.36 * Math.sin(k * proj - w * t);
        } else {
          const k2 = k * s.nRatio;
          const proj = x * Math.cos(th2) + z * Math.sin(th2);
          y = 0.34 * Math.sin(k2 * proj - w * t);
        }
      } else if (s.phenomenon === 'reflection') {
        if (z <= 2.5) {
          const inc = 0.32 * Math.sin(k * z - w * t);
          const ref = 0.32 * Math.sin(k * (5.0 - z) - w * t);
          y = inc + ref;
        } else {
          y = 0;
        }
      }

      pos.setY(i, y);

      // Color mapping: trough (deep blue) -> neutral (cyan) -> crest (bright sky/white)
      const norm = Math.max(0, Math.min(1, 0.5 + y * 1.15));
      col.setXYZ(i, 0.05 + norm * 0.45, 0.25 + norm * 0.65, 0.55 + norm * 0.45);
    }

    pos.needsUpdate = true;
    col.needsUpdate = true;
    this.waterMesh.geometry.computeVertexNormals();

    // Telemetry & HUD
    if (s.phenomenon === 'interference') {
      const maxOrder = Math.floor(s.sourceSep / s.lambda);
      ctx.setHUD(
        'ถาดคลื่น 3 มิติ: การแทรกสอด 2 แหล่งอาพันธ์',
        '|S₁P - S₂P| = nλ (ปฏิบัพ) ,  (n - ½)λ (บัพ)',
        'สังเกตแนวเส้นที่ผิวน้ำเรียบนิ่ง (แนวบัพ) และแนวที่คลื่นสูงที่สุด (แนวปฏิบัพ)'
      );
      ctx.setTelemetry([
        { label: 'ความยาวคลื่น (λ)', value: `${s.lambda.toFixed(2)} m` },
        { label: 'ระยะห่าง d', value: `${s.sourceSep.toFixed(2)} m` },
        { label: 'อัตราส่วน d/λ', value: `${(s.sourceSep / s.lambda).toFixed(2)}` },
        { label: 'แนวปฏิบัพสูงสุด (n)', value: `±${maxOrder}` }
      ]);
    } else if (s.phenomenon === 'diffraction') {
      const ratio = s.slitWidth / s.lambda;
      ctx.setHUD(
        'ถาดคลื่น 3 มิติ: การเลี้ยวเบนผ่านช่องเปิดเดี่ยว',
        'sin θ = λ / a (บัพแรกของการเลี้ยวเบน)',
        ratio <= 1.2
          ? 'ช่องเปิดแคบใกล้เคียง λ: คลื่นแผ่เป็นวงกลมชัดเจน!'
          : 'ช่องเปิดกว้างกว่า λ: คลื่นตรงกลางผ่านไปตรง ๆ และโค้งเฉพาะขอบ'
      );
      ctx.setTelemetry([
        { label: 'ความกว้างช่อง (a)', value: `${s.slitWidth.toFixed(2)} m` },
        { label: 'ความยาวคลื่น (λ)', value: `${s.lambda.toFixed(2)} m` },
        { label: 'อัตราส่วน a/λ', value: `${ratio.toFixed(2)}` },
        { label: 'การแผ่โค้ง', value: ratio <= 1.2 ? 'เด่นชัดมาก' : 'ปานกลาง' }
      ]);
    } else if (s.phenomenon === 'refraction') {
      const th1 = (s.incAngle * Math.PI) / 180;
      const th2Deg = (Math.asin(Math.min(0.98, Math.sin(th1) / s.nRatio)) * 180) / Math.PI;
      ctx.setHUD(
        'ถาดคลื่น 3 มิติ: การหักเหของคลื่น (Snell’s Law)',
        'sin θ₁ / sin θ₂ = v₁ / v₂ = λ₁ / λ₂',
        'ฝั่งขวาเป็นเขตน้ำตื้น คลื่นจะช้าลง ความยาวคลื่นสั้นลง และเบนเข้าหาเส้นแนวฉาก'
      );
      ctx.setTelemetry([
        { label: 'มุมตกกระทบ (θ₁)', value: `${s.incAngle}°` },
        { label: 'มุมหักเห (θ₂)', value: `${th2Deg.toFixed(1)}°` },
        { label: 'λ₁ (น้ำลึก)', value: `${s.lambda.toFixed(2)} m` },
        { label: 'λ₂ (น้ำตื้น)', value: `${(s.lambda / s.nRatio).toFixed(2)} m` }
      ]);
    } else {
      ctx.setHUD(
        'ถาดคลื่น 3 มิติ: การสะท้อนและคลื่นนิ่งหน้ากำแพง',
        'θ_ตกกระทบ = θ_สะท้อน',
        'คลื่นตกกระทบซ้อนทับกับคลื่นสะท้อนหน้ากำแพง เกิดเป็นแนวคลื่นนิ่ง'
      );
      ctx.setTelemetry([
        { label: 'ความยาวคลื่น (λ)', value: `${s.lambda.toFixed(2)} m` },
        { label: 'ความถี่ (f)', value: `${s.freq.toFixed(2)} Hz` },
        { label: 'อัตราเร็ว (v)', value: `${(s.lambda * s.freq).toFixed(2)} m/s` },
        { label: 'เฟสเมื่อสะท้อน', value: 'กลับเฟส 180°' }
      ]);
    }
  }

  dispose() {
    this.objects.forEach((o) => o.dispose?.());
  }
}
