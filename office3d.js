// مكتب 3D خفيف بـ three.js: أرضية + مساحات أقسام + شخصيات + لوحة مهام على الحيطة
import * as THREE from 'three';
import { DEPTS, memberDept, stats, todayISO } from './store.js';

const ZONES = [
  { id: 'ops',        x: -8.5, z: -6,   w: 9,   d: 6.5 },
  { id: 'production', x: 1.5,  z: -6.5, w: 9,   d: 6 },
  { id: 'sales',      x: 10.5, z: -5.5, w: 8,   d: 7 },
  { id: 'meeting',    x: 1.5,  z: 3.2,  w: 8,   d: 5.5 },
  { id: 'reception',  x: -9,   z: 5.5,  w: 10,  d: 7 },
  { id: 'support',    x: 10.5, z: 5.5,  w: 8,   d: 6 }
];

function zoneOf(id) { return ZONES.find(z => z.id === id) || ZONES[0]; }

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function makeSprite(canvas, scaleX, scaleY) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(scaleX, scaleY, 1);
  return sp;
}

function nameLabel(text) {
  const c = makeCanvas(560, 128);
  const ctx = c.getContext('2d');
  ctx.direction = 'rtl';
  ctx.fillStyle = 'rgba(10,18,28,0.86)';
  const r = 22, w = 560, h = 128;
  ctx.beginPath();
  ctx.moveTo(r, 0); ctx.lineTo(w - r, 0); ctx.quadraticCurveTo(w, 0, w, r);
  ctx.lineTo(w, h - r); ctx.quadraticCurveTo(w, h, w - r, h);
  ctx.lineTo(r, h); ctx.quadraticCurveTo(0, h, 0, h - r);
  ctx.lineTo(0, r); ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(201,162,39,0.55)'; ctx.lineWidth = 4; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F3E6C4';
  ctx.font = 'bold 46px "Cairo", "Segoe UI", Tahoma, sans-serif';
  let label = text;
  if (label.length > 22) label = label.slice(0, 21) + '…';
  ctx.fillText(label, 280, 82);
  return makeSprite(c, 2.2, 0.5);
}

function zoneLabel(text, color) {
  const c = makeCanvas(512, 128);
  const ctx = c.getContext('2d');
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8,15,24,0.75)';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = color; ctx.lineWidth = 6; ctx.strokeRect(3, 3, 506, 122);
  ctx.fillStyle = '#F5EEDD';
  ctx.font = 'bold 54px "Cairo", "Segoe UI", Tahoma, sans-serif';
  ctx.fillText(text, 256, 86);
  return makeSprite(c, 2.3, 0.58);
}

export class Office {
  constructor(canvas, handlers = {}) {
    this.canvas = canvas;
    this.handlers = handlers;
    this.pickables = [];
    this.characterGroups = [];
    this.state = null;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    this.renderer.setClearColor(0x0a1420, 1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x0a1420, 46, 78);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
    this.view = { target: new THREE.Vector3(0, 0.4, 0), radius: 33, theta: 0.62, phi: 0.86 };
    this.tween = null;
    this.userAdjusted = false;

    this.buildRoom();
    this.bindPointer();

    this.clock = new THREE.Clock();
    this.running = true;
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  // ---------- room ----------
  buildRoom() {
    const s = this.scene;

    s.add(new THREE.HemisphereLight(0xbcd6ff, 0x16212e, 1.05));

    const dir = new THREE.DirectionalLight(0xffe9c4, 1.6);
    dir.position.set(14, 22, 12);
    dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.left = -20; dir.shadow.camera.right = 20;
    dir.shadow.camera.top = 20; dir.shadow.camera.bottom = -20;
    dir.shadow.camera.near = 1; dir.shadow.camera.far = 70;
    s.add(dir);

    const warm1 = new THREE.PointLight(0xffcf8a, 0.45, 26, 2); warm1.position.set(-6, 4.2, 2); s.add(warm1);
    const warm2 = new THREE.PointLight(0x9fd0ff, 0.35, 26, 2); warm2.position.set(8, 4.2, -2); s.add(warm2);

    // floor with grid texture
    const fc = makeCanvas(256, 256);
    const fctx = fc.getContext('2d');
    fctx.fillStyle = '#22323f'; fctx.fillRect(0, 0, 256, 256);
    fctx.strokeStyle = 'rgba(255,255,255,0.09)'; fctx.lineWidth = 2;
    fctx.strokeRect(0, 0, 256, 256);
    const ftex = new THREE.CanvasTexture(fc);
    ftex.wrapS = ftex.wrapT = THREE.RepeatWrapping;
    ftex.repeat.set(15, 11);
    ftex.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 22),
      new THREE.MeshStandardMaterial({ map: ftex, roughness: 0.95, metalness: 0.05 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    s.add(floor);

    // walls
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x24384d, roughness: 0.9 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(30, 5, 0.4), wallMat);
    back.position.set(0, 2.5, -11);
    back.receiveShadow = true;
    s.add(back);
    const left = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5, 22), wallMat);
    left.position.set(-15, 2.5, 0);
    left.receiveShadow = true;
    s.add(left);

    // zones
    ZONES.forEach(z => {
      const color = new THREE.Color(DEPTS[z.id].color);
      const rug = new THREE.Mesh(
        new THREE.PlaneGeometry(z.w - 0.6, z.d - 0.6),
        new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.24, roughness: 1 })
      );
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(z.x, 0.02, z.z);
      rug.userData = { dept: z.id };
      s.add(rug);
      this.pickables.push(rug);

      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(z.w - 0.6, 0.03, z.d - 0.6),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18 })
      );
      frame.position.set(z.x, 0.015, z.z);
      s.add(frame);

      const label = zoneLabel(DEPTS[z.id].name, DEPTS[z.id].color);
      label.position.set(z.x, 0.55, z.z + z.d / 2 - 0.9);
      s.add(label);
      this.zoneLabels = this.zoneLabels || [];
      this.zoneLabels.push(label);

      // desks inside the zone
      const deskCount = z.id === 'reception' ? 1 : 2;
      for (let i = 0; i < deskCount; i++) {
        const dx = z.x + (i - (deskCount - 1) / 2) * 3.4;
        this.addDesk(dx, z.z - z.d / 2 + 1.6, z.id === 'reception' ? 0.4 : 0);
      }
    });

    // meeting table
    const mt = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.16, 1.7),
      new THREE.MeshStandardMaterial({ color: 0x2c3d4f, roughness: 0.5, metalness: 0.2 })
    );
    mt.position.set(1.5, 0.82, 3.2);
    mt.castShadow = true; mt.receiveShadow = true;
    s.add(mt);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.8, 12), new THREE.MeshStandardMaterial({ color: 0x22303f }));
    leg.position.set(1.5, 0.4, 3.2);
    s.add(leg);
    for (let i = 0; i < 3; i++) {
      [-1, 1].forEach(side => {
        const chair = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.5), new THREE.MeshStandardMaterial({ color: 0x3a4d61 }));
        chair.position.set(0.5 + i * 1.0, 0.5, 3.2 + side * 1.25);
        chair.castShadow = true;
        s.add(chair);
      });
    }

    // reception desk
    const rdesk = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 1.1, 1.0),
      new THREE.MeshStandardMaterial({ color: 0x24384a, roughness: 0.6 })
    );
    rdesk.position.set(-9, 0.55, 7.6);
    rdesk.castShadow = true; rdesk.receiveShadow = true;
    s.add(rdesk);
    const rtop = new THREE.Mesh(
      new THREE.BoxGeometry(4.9, 0.12, 1.25),
      new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.35, metalness: 0.4 })
    );
    rtop.position.set(-9, 1.16, 7.6);
    s.add(rtop);

    // plants
    [[-13.8, -9.6], [13.8, -9.6], [-13.8, 9.6], [13.8, 9.6], [-2.2, 9.4]].forEach(([x, z]) => this.addPlant(x, z));

    // task board on the back wall
    this.boardCanvas = makeCanvas(1200, 680);
    this.boardTex = new THREE.CanvasTexture(this.boardCanvas);
    this.boardTex.colorSpace = THREE.SRGBColorSpace;
    this.boardTex.anisotropy = 4;
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 3.5),
      new THREE.MeshBasicMaterial({ map: this.boardTex })
    );
    board.position.set(1.5, 3.05, -10.72);
    board.userData = { board: true };
    this.board = board;
    s.add(board);
    this.pickables.push(board);

    // pendant lamps
    [[-6, -4], [6, -3], [0, 6]].forEach(([x, z]) => {
      const lamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.75, 0.3, 16, 1, true),
        new THREE.MeshStandardMaterial({ color: 0xc9a227, emissive: 0x7a5f10, side: THREE.DoubleSide, roughness: 0.5 })
      );
      lamp.position.set(x, 4.3, z);
      s.add(lamp);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 6), new THREE.MeshBasicMaterial({ color: 0x556 }));
      cord.position.set(x, 4.8, z);
      s.add(cord);
    });
  }

  addDesk(x, z, rot) {
    const g = new THREE.Group();
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.12, 1.1),
      new THREE.MeshStandardMaterial({ color: 0x33475c, roughness: 0.6 })
    );
    top.position.y = 0.76; top.castShadow = true; top.receiveShadow = true;
    g.add(top);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x22303f });
    [[-1, -0.42], [1, -0.42], [-1, 0.42], [1, 0.42]].forEach(([sx, sz]) => {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.76, 0.09), legMat);
      l.position.set(sx, 0.38, sz);
      g.add(l);
    });
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 0.06), new THREE.MeshStandardMaterial({ color: 0x0e1a24 }));
    mon.position.set(0, 1.12, -0.3); mon.castShadow = true;
    g.add(mon);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.46), new THREE.MeshBasicMaterial({ color: 0x2f6f8f }));
    scr.position.set(0, 1.12, -0.265);
    g.add(scr);
    const chair = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.55), new THREE.MeshStandardMaterial({ color: 0x40566d }));
    chair.position.set(0, 0.5, 0.85); chair.castShadow = true;
    g.add(chair);
    g.position.set(x, 0, z);
    g.rotation.y = rot || 0;
    this.scene.add(g);
  }

  addPlant(x, z) {
    const g = new THREE.Group();
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.45, 12), new THREE.MeshStandardMaterial({ color: 0x8a5a3b, roughness: 0.9 }));
    pot.position.y = 0.22; pot.castShadow = true;
    g.add(pot);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f7d4f, roughness: 0.85 });
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.3 - i * 0.05, 12, 10), leafMat);
      b.position.set(Math.sin(i * 2) * 0.12, 0.6 + i * 0.22, Math.cos(i * 2) * 0.12);
      b.castShadow = true;
      g.add(b);
    }
    g.position.set(x, 0, z);
    this.scene.add(g);
  }

  // ---------- characters ----------
  setState(state) {
    this.state = state;
    this.characterGroups.forEach(g => {
      this.scene.remove(g);
      g.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (o.material.map) o.material.map.dispose();
          o.material.dispose();
        }
      });
    });
    this.characterGroups = [];
    this.pickables = this.pickables.filter(p => !p.userData.memberId);

    const today = todayISO();
    const byDept = {};
    state.members.forEach(m => {
      const d = memberDept(m);
      (byDept[d] = byDept[d] || []).push(m);
    });

    Object.keys(byDept).forEach(dept => {
      const z = zoneOf(dept);
      const list = byDept[dept];
      list.forEach((m, i) => {
        const perRow = Math.min(2, list.length);
        const row = Math.floor(i / perRow);
        const col = i % perRow;
        const x = z.x + (col - (perRow - 1) / 2) * 2.4;
        const zz = z.z + 1.4 + row * 2.0;
        const overdue = state.tasks.some(t => t.ownerId === m.id && t.status !== 'مكتملة' && t.due && t.due < today);
        const g = this.buildCharacter(m, x, zz, overdue);
        this.characterGroups.push(g);
        this.scene.add(g);
      });
    });

    this.drawBoard(state);
  }

  buildCharacter(member, x, z, overdue) {
    const g = new THREE.Group();
    const dept = memberDept(member);
    const color = new THREE.Color(DEPTS[dept].color);
    const isOwner = member.kind === 'owner';

    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.42, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3 })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = 0.03;
    g.add(disc);

    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.29, 0.72, 6, 14),
      new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1 })
    );
    body.position.y = 0.78;
    body.castShadow = true;
    g.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 20, 16),
      new THREE.MeshStandardMaterial({ color: 0xe8c39e, roughness: 0.8 })
    );
    head.position.y = 1.52;
    head.castShadow = true;
    g.add(head);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: 0.9 })
    );
    hair.position.y = 1.55;
    g.add(hair);

    if (isOwner) {
      const crown = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.045, 8, 20),
        new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.8, roughness: 0.3 })
      );
      crown.rotation.x = Math.PI / 2;
      crown.position.y = 1.78;
      g.add(crown);
    }

    const label = nameLabel(member.name);
    label.position.y = 2.02;
    g.add(label);

    if (overdue) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 14, 12),
        new THREE.MeshBasicMaterial({ color: 0xff4d4d })
      );
      dot.position.set(0.42, 1.85, 0);
      dot.name = 'overdueDot';
      g.add(dot);
    }

    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 2.4, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.y = 1.2;
    hit.userData = { memberId: member.id };
    g.add(hit);
    this.pickables.push(hit);

    g.position.set(x, 0, z);
    g.userData = { memberId: member.id, phase: Math.random() * Math.PI * 2 };
    return g;
  }

  // ---------- task board texture ----------
  drawBoard(state) {
    const ctx = this.boardCanvas.getContext('2d');
    const W = this.boardCanvas.width, H = this.boardCanvas.height;
    ctx.direction = 'rtl';
    ctx.fillStyle = '#0d1a26';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#c9a227';
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, W - 12, H - 12);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#f3e6c4';
    ctx.font = 'bold 46px "Cairo", "Segoe UI", Tahoma, sans-serif';
    ctx.fillText('لوحة المهام — نكست ديجيتال', W - 36, 74);

    const s = stats(state);
    ctx.fillStyle = '#9fb3c8';
    ctx.font = '32px "Cairo", "Segoe UI", Tahoma, sans-serif';
    ctx.fillText(`مفتوحة ${s.open} · متأخرة ${s.overdue} · للمراجعة ${s.review} · مكتملة ${s.done}`, W - 36, 124);

    const cols = [
      { name: 'جديدة', color: '#2F80ED', st: 'جديدة' },
      { name: 'قيد التنفيذ', color: '#C9A227', st: 'قيد التنفيذ' },
      { name: 'بانتظار المراجعة', color: '#8E7CFF', st: 'بانتظار المراجعة' },
      { name: 'مكتملة', color: '#3E8E7E', st: 'مكتملة' }
    ];
    const colW = (W - 72) / 4;
    cols.forEach((c, i) => {
      const x = W - 36 - colW * (i + 1);
      const y = 160;
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(x, y, colW - 14, H - y - 40);
      ctx.fillStyle = c.color;
      ctx.fillRect(x, y, colW - 14, 6);
      const list = state.tasks.filter(t => t.status === c.st);
      ctx.fillStyle = c.color;
      ctx.font = 'bold 30px "Cairo", "Segoe UI", Tahoma, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${c.name} (${list.length})`, x + colW - 40, y + 46);
      ctx.fillStyle = '#dfe8f2';
      ctx.font = '24px "Cairo", "Segoe UI", Tahoma, sans-serif';
      list.slice(0, 6).forEach((t, j) => {
        let title = t.title;
        if (title.length > 26) title = title.slice(0, 25) + '…';
        ctx.fillText('• ' + title, x + colW - 40, y + 92 + j * 40);
      });
      if (list.length > 6) {
        ctx.fillStyle = '#9fb3c8';
        ctx.fillText(`+${list.length - 6} غيرها`, x + colW - 40, y + 92 + 6 * 40);
      }
    });
    this.boardTex.needsUpdate = true;
  }

  // ---------- camera + input ----------
  applyCamera() {
    const { target, radius, theta, phi } = this.view;
    const sinPhi = Math.sin(phi);
    this.camera.position.set(
      target.x + radius * sinPhi * Math.sin(theta),
      target.y + radius * Math.cos(phi),
      target.z + radius * sinPhi * Math.cos(theta)
    );
    this.camera.lookAt(target);
  }

  focusOn(point, radius) {
    this.tween = {
      start: performance.now(),
      dur: 700,
      from: {
        target: this.view.target.clone(),
        radius: this.view.radius,
        theta: this.view.theta,
        phi: this.view.phi
      },
      to: {
        target: point.clone(),
        radius: radius,
        theta: this.view.theta,
        phi: Math.min(1.15, Math.max(0.7, this.view.phi))
      }
    };
  }

  focusZone(deptId) {
    const z = zoneOf(deptId);
    this.focusOn(new THREE.Vector3(z.x, 0.6, z.z), Math.max(16, Math.min(26, z.w * 2.1)) * (this.camera.aspect < 1 ? 1.4 : 1));
  }

  focusMember(memberId) {
    const g = this.characterGroups.find(x => x.userData.memberId === memberId);
    if (g) this.focusOn(new THREE.Vector3(g.position.x, 1.0, g.position.z), this.camera.aspect < 1 ? 22 : 16);
  }

  resetView() {
    this.userAdjusted = false;
    this.view.target.set(0, 0.4, 0);
    this.view.theta = 0.62;
    this.view.phi = this.camera.aspect < 1 ? 0.74 : 0.86;
    this.fitView();
  }

  bindPointer() {
    const el = this.canvas;
    let dragging = false;
    let moved = 0;
    let last = null;
    const pointers = new Map();

    const onDown = (e) => {
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        dragging = true; moved = 0; last = { x: e.clientX, y: e.clientY };
      }
    };
    const onMove = (e) => {
      if (!pointers.has(e.pointerId)) return;
      const prev = pointers.get(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (pointers.size === 2) {
        const pts = [...pointers.values()];
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this._pinch) {
          this.userAdjusted = true;
          this.view.radius = Math.min(70, Math.max(9, this.view.radius * (this._pinch / d)));
        }
        this._pinch = d;
        moved += 12;
        return;
      }
      if (!dragging || !last) return;
      const dx = e.clientX - last.x;
      const dy = e.clientY - last.y;
      moved += Math.abs(dx) + Math.abs(dy);
      this.tween = null;
      this.userAdjusted = true;
      this.view.theta -= dx * 0.006;
      this.view.phi = Math.min(1.32, Math.max(0.34, this.view.phi - dy * 0.005));
      last = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e) => {
      const wasSingle = pointers.size === 1;
      pointers.delete(e.pointerId);
      if (pointers.size < 2) this._pinch = null;
      if (wasSingle && moved < 8) this.pick(e);
      dragging = false;
      last = null;
    };

    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', () => { pointers.clear(); dragging = false; this._pinch = null; });
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.tween = null;
      this.userAdjusted = true;
      this.view.radius = Math.min(70, Math.max(9, this.view.radius * (1 + e.deltaY * 0.0012)));
    }, { passive: false });
  }

  pick(e) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hits = ray.intersectObjects(this.pickables, false);
    if (!hits.length) return;
    const ud = hits[0].object.userData;
    if (ud.memberId && this.handlers.onMember) this.handlers.onMember(ud.memberId);
    else if (ud.dept && this.handlers.onDept) this.handlers.onDept(ud.dept);
    else if (ud.board && this.handlers.onBoard) this.handlers.onBoard();
  }

  // لائحة الكاميرا تلقائيًا: تختار مسافة وزاوية تظهر بيها الأوضة كلها في أي مقاس شاشة
  fitView() {
    const corners = [];
    [-15, 15].forEach(x => [-11, 11].forEach(z => [0, 2.1].forEach(y => corners.push(new THREE.Vector3(x, y, z)))));

    const project = () => {
      this.applyCamera();
      this.camera.updateMatrixWorld();
      let minX = 9, maxX = -9, minY = 9, maxY = -9;
      corners.forEach(c => {
        const p = c.clone().project(this.camera);
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
        minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      });
      return { minX, maxX, minY, maxY };
    };

    const fits = (r) => {
      const keep = this.view.radius;
      this.view.radius = r;
      const b = project();
      this.view.radius = keep;
      return Math.max(Math.abs(b.minX), Math.abs(b.maxX), Math.abs(b.minY), Math.abs(b.maxY)) <= 0.99;
    };

    for (let pass = 0; pass < 2; pass++) {
      let lo = 8, hi = 95, best = hi;
      for (let i = 0; i < 20; i++) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) { best = mid; hi = mid; } else { lo = mid; }
      }
      this.view.radius = Math.min(90, best * (this.camera.aspect < 1 ? 0.72 : 0.9));

      // توسيط الأوضة في الإطار
      const b = project();
      const cx = (b.minX + b.maxX) / 2;
      const cy = (b.minY + b.maxY) / 2;
      const halfH = this.view.radius * Math.tan((this.camera.fov * Math.PI / 180) / 2);
      const halfW = halfH * this.camera.aspect;
      const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0);
      this.view.target.addScaledVector(right, cx * halfW);
      this.view.target.y += cy * halfH;
    }
    this.applyCamera();
  }

  resize() {
    const w = this.canvas.clientWidth || 800;
    const h = this.canvas.clientHeight || 500;
    const dpr = Math.min(window.devicePixelRatio || 1, w < 640 ? 1.6 : 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    if (!this.userAdjusted && !this.tween) {
      this.view.phi = this.camera.aspect < 1 ? 0.76 : 0.82;
      this.view.target.set(0, 0.4, 0);
      this.fitView();
    }
  }

  loop() {
    if (!this.running) return;
    const t = this.clock.getElapsedTime();

    if (this.tween) {
      const k = Math.min(1, (performance.now() - this.tween.start) / this.tween.dur);
      const e = 1 - Math.pow(1 - k, 3);
      const f = this.tween.from, to = this.tween.to;
      this.view.target.lerpVectors(f.target, to.target, e);
      this.view.radius = f.radius + (to.radius - f.radius) * e;
      this.view.theta = f.theta + (to.theta - f.theta) * e;
      this.view.phi = f.phi + (to.phi - f.phi) * e;
      if (k >= 1) this.tween = null;
    }

    this.applyCamera();

    // لافتات الأقسام تظهر بس لما تكون قريب/الشاشة واسعة، عشان متتراكبش على الموبايل
    const showZoneLabels = this.camera.aspect >= 1 ? this.view.radius <= 44 : this.view.radius <= 38;
    if (this.zoneLabels) this.zoneLabels.forEach(l => { l.visible = showZoneLabels; });

    this.characterGroups.forEach((g, i) => {
      g.position.y = Math.sin(t * 1.6 + g.userData.phase) * 0.035;
      const dot = g.getObjectByName('overdueDot');
      if (dot) dot.scale.setScalar(0.85 + Math.sin(t * 4) * 0.18);
    });

    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame(this.loop);
  }

  dispose() {
    this.running = false;
    this.renderer.dispose();
  }
}
