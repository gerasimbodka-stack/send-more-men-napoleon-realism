// Napoleonic Realism Overhaul v3.0 — 5 Bespoke Historical 1812/1815 Battlefields & Genuine Overhead Previews

function renderMapOverheadJpeg(kind) {
  try {
    const W = 320, H = 180;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    if (!ctx) return '';

    const drawGrid = (alpha = 0.08) => {
      ctx.strokeStyle = `rgba(210,190,145,${alpha})`;
      ctx.lineWidth = 1;
      for (let x = 40; x < W; x += 40) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (let y = 36; y < H; y += 36) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }
    };

    const drawContourHill = (cx, cy, rx, ry, col1, col2) => {
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(rx, ry));
      g.addColorStop(0, col1);
      g.addColorStop(0.65, col2);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,48,30,0.35)';
      ctx.lineWidth = 1;
      for (let k = 0.35; k <= 0.85; k += 0.25) {
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx * k, ry * k, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    };

    const drawWoods = (cx, cy, count, radius, col = '#2f4526') => {
      for (let i = 0; i < count; i++) {
        const a = i * 2.39996;
        const r = Math.sqrt((i + 0.5) / count) * radius;
        const tx = cx + Math.cos(a) * r;
        const ty = cy + Math.sin(a) * r * 0.72;
        const tr = 2.6 + (i % 3) * 1.1;
        ctx.fillStyle = i % 3 === 0 ? '#3a522e' : col;
        ctx.beginPath();
        ctx.arc(tx, ty, tr, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawRedoubt = (pts, stroke = '#a8844c', fill = 'rgba(92,74,48,0.68)') => {
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      pts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };

    if (kind === 'borodino_1812') {
      // Autumn Russian steppe & Kurgan Hill (Raevsky Great Redoubt + Bagration Flèches + Kolocha Stream)
      ctx.fillStyle = '#4e5434';
      ctx.fillRect(0, 0, W, H);
      drawContourHill(198, 76, 56, 40, 'rgba(138,124,84,0.85)', 'rgba(96,92,56,0.45)');
      drawContourHill(182, 134, 48, 32, 'rgba(128,114,76,0.72)', 'rgba(88,84,52,0.35)');
      // Kolocha / Semyonovka stream
      ctx.strokeStyle = '#365468';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(132, 0);
      ctx.bezierCurveTo(118, 52, 138, 118, 124, 180);
      ctx.stroke();
      // New Smolensk highway
      ctx.strokeStyle = '#7c6a4a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 94);
      ctx.bezierCurveTo(96, 86, 200, 96, 320, 88);
      ctx.stroke();
      // Raevsky Great Redoubt (central bastion)
      drawRedoubt([[190, 62], [212, 66], [214, 86], [190, 90], [182, 76]]);
      // Bagration Flèches (3 V-shaped redans)
      drawRedoubt([[172, 120], [188, 114], [188, 126]]);
      drawRedoubt([[176, 138], [192, 132], [192, 144]]);
      drawRedoubt([[170, 156], [186, 150], [186, 162]]);
      // Utitsa birch woods & western copses
      drawWoods(242, 152, 26, 34, '#3e5430');
      drawWoods(56, 38, 22, 28, '#364a28');
      drawWoods(280, 32, 18, 24, '#3a4e2c');
      // Semyonovka village huts
      ctx.fillStyle = '#8b6f4e';
      for (const [hx, hy] of [[158, 96], [166, 102], [154, 106], [168, 90]]) {
        ctx.fillRect(hx, hy, 5, 4);
      }
      drawGrid(0.07);
    } else if (kind === 'austerlitz_1805') {
      // Pratzen Heights plateau, Santon Hill, & frozen Satchan Ponds in mist
      ctx.fillStyle = '#5a5f46';
      ctx.fillRect(0, 0, W, H);
      // Pratzen Heights ridge
      drawContourHill(182, 92, 68, 66, 'rgba(148,140,114,0.88)', 'rgba(104,100,76,0.45)');
      // Santon Hill north
      drawContourHill(106, 30, 34, 22, 'rgba(136,128,102,0.8)', 'rgba(92,88,68,0.35)');
      // Goldbach stream
      ctx.strokeStyle = '#4d6d7d';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(96, 0);
      ctx.bezierCurveTo(106, 55, 88, 120, 108, 180);
      ctx.stroke();
      // Frozen Satchan ponds (pale ice blue)
      ctx.fillStyle = '#8eaab8';
      ctx.beginPath(); ctx.ellipse(235, 148, 36, 18, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(158, 156, 26, 14, -0.1, 0, Math.PI * 2); ctx.fill();
      // Santon battery & Pratzen redoubt
      drawRedoubt([[96, 22], [116, 22], [116, 38], [96, 38]]);
      drawRedoubt([[172, 74], [192, 74], [192, 108], [172, 108]]);
      drawWoods(48, 125, 22, 30, '#3a4b30');
      drawWoods(268, 46, 22, 28, '#38482d');
      drawGrid(0.08);
    } else if (kind === 'smolensk_1812') {
      // Burning brick fortress ramparts, bastion walls, ruined suburbs & Dnieper river
      ctx.fillStyle = '#49423a';
      ctx.fillRect(0, 0, W, H);
      // Dnieper river on east side
      ctx.fillStyle = '#2d4454';
      ctx.fillRect(272, 0, 48, H);
      // Old stone/brick fortress rampart running N-S with bastions
      ctx.strokeStyle = '#b4583c';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(192, 6);
      ctx.lineTo(192, 42);
      ctx.lineTo(176, 56);
      ctx.lineTo(192, 70);
      ctx.lineTo(192, 82);
      ctx.moveTo(192, 98);
      ctx.lineTo(192, 114);
      ctx.lineTo(176, 128);
      ctx.lineTo(192, 142);
      ctx.lineTo(192, 174);
      ctx.stroke();
      // Highway through breached gate
      ctx.strokeStyle = '#6f6252';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, 90); ctx.lineTo(272, 90); ctx.stroke();
      // Ruined town blocks + embers
      for (const [bx, by, bw, bh] of [[116, 46, 16, 12], [134, 66, 18, 14], [122, 108, 18, 14], [148, 124, 14, 12], [216, 54, 18, 14], [220, 112, 20, 14]]) {
        ctx.fillStyle = '#6e645a';
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = '#9a8c7e';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, by, bw, bh);
      }
      drawWoods(48, 44, 18, 26, '#363b2b');
      drawWoods(56, 144, 16, 22, '#363b2b');
      drawGrid(0.07);
    } else if (kind === 'moscow_1812') {
      // Old Smolensk Highway, wheatfields, izba village, birch ambush woods & field breastworks
      ctx.fillStyle = '#535834';
      ctx.fillRect(0, 0, W, H);
      drawContourHill(210, 88, 52, 42, 'rgba(130,118,80,0.75)', 'rgba(92,90,56,0.3)');
      // Golden wheatfields
      ctx.fillStyle = '#9d8a46';
      ctx.fillRect(88, 34, 62, 40);
      ctx.fillRect(96, 114, 58, 38);
      // Old Smolensk Highway
      ctx.strokeStyle = '#7e6949';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, 92);
      ctx.bezierCurveTo(110, 84, 210, 98, 320, 88);
      ctx.stroke();
      // Russian earthwork breastwork blocking highway
      drawRedoubt([[196, 56], [206, 56], [206, 122], [196, 122]]);
      // Dense birch ambush woods
      drawWoods(68, 26, 24, 28, '#4a6034');
      drawWoods(74, 154, 24, 28, '#4a6034');
      drawWoods(258, 36, 20, 24, '#3e542c');
      drawWoods(264, 146, 20, 24, '#3e542c');
      // Timber izba hamlet
      ctx.fillStyle = '#8b6844';
      for (const [hx, hy] of [[170, 74], [178, 82], [172, 102], [182, 110]]) {
        ctx.fillRect(hx, hy, 7, 5);
      }
      drawGrid(0.07);
    } else {
      // Waterloo 1815: Mont-Saint-Jean ridge, Hougoumont/La Haye Sainte walled farm, sunken lane, mud
      ctx.fillStyle = '#474e34';
      ctx.fillRect(0, 0, W, H);
      drawContourHill(206, 90, 56, 72, 'rgba(122,116,80,0.85)', 'rgba(84,84,54,0.35)');
      // Muddy track
      ctx.strokeStyle = '#5c4d3a';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(0, 92); ctx.lineTo(320, 88); ctx.stroke();
      // Sunken lane hedge line along the ridge
      ctx.strokeStyle = '#385028';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(192, 16); ctx.lineTo(196, 164); ctx.stroke();
      // Walled farmstead (La Haye Sainte / Hougoumont)
      drawRedoubt([[124, 68], [156, 68], [156, 104], [124, 104]], '#b8b0a0', 'rgba(110,98,84,0.75)');
      ctx.fillStyle = '#a84e38';
      ctx.fillRect(130, 74, 12, 9);
      ctx.fillRect(142, 88, 10, 10);
      drawWoods(88, 146, 22, 28, '#344824');
      drawWoods(268, 36, 18, 24, '#344824');
      drawGrid(0.08);
    }

    // Vignette & parchment map frame border
    const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.7);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(10,8,6,0.45)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(202,168,94,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, W - 4, H - 4);

    const dataUrl = c.toDataURL('image/jpeg', 0.88);
    const idx = dataUrl.indexOf('base64,');
    return idx >= 0 ? dataUrl.slice(idx + 7) : '';
  } catch (_) {
    return '';
  }
}

export function installBespokeHistoricMaps(M) {
  const maps = M.maps;
  const FH = M.FH;
  const E = window.__smmMapEnv;
  if (!maps) return;

  const hasFullEnv = !!(
    FH && E && E.JC && E.zC && E.xS && E.kS && E.US && E.DS &&
    E.qk && E.Zk && E.Qk && E.ZC && E.qC && E.QC && E.oD &&
    E.Kk && E.jk && E.XH && E.qH && E.zk && E.YD && E.Pk &&
    E.wk && E.yk && E.Sp && E.Tp && E.hp && E.WH && E.Mo && E.so && M.Jn && M.md
  );

  if (hasFullEnv) {
    const YS = M.md;
    const {
      so, GS, Mo, JC, zC, xS, Wk, qk, Zk,
      Sp, THREE, Tp, hp, Qk, qC, QC, wk, yk, ZC, oD,
      Kk, jk, XH, qH, zk, YD, Pk, fraise, Xk, AU,
      Vk, WH, YH, tL, eL, gk, WD, vk, Fk, ZH,
    } = E;
    const Za = Math.PI;
    const Qa = Math.PI * 2;
    const Ao = M.Jn;
    const eo = M.jn || Math.random;
    const Bk = t => Math.sin(t * 1.7 + 0.5);

    // 1. BORODINO 1812 — Raevsky Great Redoubt, Bagration Flèches, Semyonovka Stream, Utitsa Woods (XL)
    FH.borodino_1812 = {
      setup() {
        JC();
        const f = zC();
        const cz = xS.cz;
        const kS = E.kS;
        const US = E.US;
        const DS = E.DS;
        const kurganX = Math.max(18, Math.min(Math.round(f * 0.62), kS - 28));
        const flecheX = Math.max(8, kurganX - 16);
        const streamX = -6;
        const lz = Math.min(US - 8, 66 * DS);

        const red = { x: kurganX, z: cz - 14, r: 12 };
        const f1 = { x: flecheX, z: cz + 18 };
        const f2 = { x: flecheX - 5, z: cz + 34 };
        const f3 = { x: flecheX + 2, z: cz + 50 };

        xS.roadZ = cz - 2;
        xS.fx = {
          F: f,
          cz,
          LZ: lz,
          kurgan: red,
          fleches: [f1, f2, f3],
          streamX,
          roadZ: cz - 2,
          village: { x: flecheX + 4, z: cz + 4 },
          polyRed: [],
        };

        Wk(flecheX - 14, cz - lz, kurganX + 24, cz + lz);

        // Polygonal Raevsky Great Redoubt (6-sided bastion facing West toward Napoleon!)
        const poly = [];
        for (let i = 0; i < 6; i++) {
          const a = Za * 0.85 + (i / 6) * Qa;
          poly.push([red.x + Math.cos(a) * red.r, red.z + Math.sin(a) * red.r]);
        }
        xS.fx.polyRed = poly;
        qk(poly, nx => (nx < -0.3 ? 2.8 : nx > 0.4 ? 0.2 : 1.4), nx => nx < -0.25, true);

        // Bagration Flèches (3 V-shaped forward earthwork redans)
        for (const fl of [f1, f2, f3]) {
          const tipX = fl.x - 6.5, tipZ = fl.z;
          const topX = fl.x + 5, topZ = fl.z - 7;
          const botX = fl.x + 5, botZ = fl.z + 7;
          Zk(topX, topZ, tipX, tipZ, -0.78, -0.62, 2.2, true);
          Zk(tipX, tipZ, botX, botZ, -0.78, 0.62, 2.2, true);
        }
      },
      streamAt(z) {
        const fx = xS.fx;
        return fx.streamX + 4.5 * Math.sin(0.036 * z + 0.7) + 1.8 * Math.cos(0.085 * z);
      },
      height(x, z, base) {
        const fx = xS.fx;
        const k = fx.kurgan;
        const dk = Math.hypot((x - k.x) / 24, (z - k.z) / 30);
        let h = so(base, 1.4 + 0.4 * (base - 1.4), 0.55) + 7.5 * Math.exp(-dk * dk * 1.4);
        for (const fl of fx.fleches) {
          const df = Math.hypot((x - fl.x) / 14, (z - fl.z) / 14);
          h += 2.8 * Math.exp(-df * df * 1.7);
        }
        const ds = Math.abs(x - this.streamAt(z));
        const onRoad = Math.abs(z - fx.roadZ) < 6;
        if (ds < 5.2) {
          h = so(onRoad ? -0.15 : -0.72, Math.min(h, 0.25), Mo(2.2, 5.2, ds));
        }
        return h - Vk(x, z);
      },
      wet(x, z) {
        const fx = xS.fx;
        if (Math.abs(z - fx.roadZ) < 5.5) return false;
        return Math.abs(x - this.streamAt(z)) < 3.2;
      },
      ground(x, z, h, slope, a, o) {
        const fx = xS.fx;
        if (Vk(x, z) > 0.2) return WH(YH, a, o);
        if (Math.abs(z - fx.roadZ - 2.2 * Math.sin(0.025 * x)) < 2.6 + 0.4 * a) return WH(WD, a, o);
        if (Math.abs(x - this.streamAt(z)) < 5.0) return WH(Math.abs(x - this.streamAt(z)) < 3.0 ? tL : eL, a, o);
        if (Math.hypot(x - fx.kurgan.x, z - fx.kurgan.z) < fx.kurgan.r + 3 && a > 0.35) return WH(gk, a, o);
        if (Math.hypot(x - fx.village.x, z - fx.village.z) < 12 && a > 0.5) return WH(WD, a, o);
        return undefined;
      },
      trees(arr) {
        const fx = xS.fx;
        for (let i = arr.length - 1; i >= 0; i--) {
          const t = arr[i];
          if (t.x > fx.streamX - 18 && t.x < fx.kurgan.x + 24 && Math.abs(t.z - fx.cz) < fx.LZ - 10) {
            arr.splice(i, 1);
          }
        }
        // Utitsa Birch Forest on the southern flank
        const utZ = fx.cz + fx.LZ - 16;
        for (let i = 0; i < 40; i++) {
          const tx = fx.kurgan.x + Ao(-34, 24);
          const tz = utZ + Ao(-14, 16);
          arr.push({ x: tx, z: tz, y: YS(tx, tz), kind: eo() < 0.72 ? 'birch' : 'pine', sc: Ao(0.85, 1.3), trunk: 1 });
        }
      },
      props() {
        const fx = xS.fx;
        const k = fx.kurgan;
        const US = E.US;
        const m1 = [], m2 = [], w1 = [], w2 = [], st = [], wl = [], rb = [];
        for (let i = Sp.length - 1; i >= 0; i--) {
          const p = Sp[i];
          if (Math.hypot(p.x - k.x, p.z - k.z) < k.r + 3 || Math.abs(p.x - this.streamAt(p.z)) < 5) Sp.splice(i, 1);
        }
        // Water plane for Kolocha/Semyonovka stream
        if (THREE && Tp && Tp.material && hp) {
          const g = new THREE.PlaneGeometry(7.5, US * 2.1).rotateX(-Za / 2);
          const mesh = new THREE.Mesh(g, Tp.material);
          mesh.position.set(fx.streamX, -0.02, fx.cz);
          hp.add(mesh);
        }
        Qk(m1, m2);
        const poly = fx.polyRed;
        for (let i = 0; i < poly.length; i++) {
          const [x1, z1] = poly[i], [x2, z2] = poly[(i + 1) % poly.length];
          const len = Math.hypot(x2 - x1, z2 - z1) || 1;
          let nx = (z2 - z1) / len, nz = -(x2 - x1) / len;
          if (nx * ((x1 + x2) / 2 - k.x) + nz * ((z1 + z2) / 2 - k.z) < 0) { nx = -nx; nz = -nz; }
          if (nx < -0.25) {
            if (fraise) fraise(x1, z1, x2, z2, nx, nz, st);
            if (Xk) Xk(x1 + 4.5 * nx, z1 + 4.5 * nz, x2 + 4.5 * nx, z2 + 4.5 * nz, nx, nz, st);
          }
        }
        for (const dz of [-6, -2, 2, 6]) qC(k.x - k.r + 3.2, k.z + dz, Za);
        for (let x = k.x - k.r + 4; x < k.x + k.r - 3; x += 2.0) {
          for (let z = k.z - k.r + 4; z < k.z + k.r - 3; z += 2.0) {
            QC(x, z, Math.abs(x - k.x + k.r) + Ao(0, 0.3), Za);
          }
        }
        for (const fl of fx.fleches) {
          qC(fl.x - 1, fl.z, Za);
          for (let dz = -5; dz <= 5; dz += 2.2) QC(fl.x + 2, fl.z + dz, 1.5, Za);
        }
        // Wooden bridge rails across stream ford & Smolensk road fences
        for (let s = -1; s <= 1; s += 2) {
          Pk(fx.streamX - 5, fx.roadZ + s * 4.5, fx.streamX + 5, fx.roadZ + s * 4.5, w1, w2);
          for (let x = fx.streamX + 10; x < fx.kurgan.x - 15; x += 8.0) {
            if (eo() < 0.25) continue;
            Pk(x, fx.roadZ + s * 4.0, x + 8.0, fx.roadZ + s * 4.0, w1, w2);
            yk(x, fx.roadZ + s * 4.0, x + 8.0, fx.roadZ + s * 4.0, 1.0, 'wood');
          }
        }
        // Semyonovka timber izba huts (built directly into m1/w1/zk arrays so they render cleanly!)
        for (const [hx, hz] of [[fx.village.x - 2, fx.village.z], [fx.village.x + 7, fx.village.z - 6]]) {
          const hy = YS(hx, hz);
          w1.push([hx, hy + 1.4, hz, 5.4, 2.8, 4.2, 0]);
          rb.push([hx, hy + 3.1, hz, 6.0, 0.9, 4.8, 0]);
        }
        oD(m1, Kk); oD(m2, jk); oD(w1, XH); oD(w2, qH); oD(st, zk); oD(wl, YD); oD(rb, zk);
      },
    };

    // 2. AUSTERLITZ 1805 — Pratzen Heights Plateau, Santon Hill Battery & Frozen Satchan Ponds
    FH.austerlitz_1805 = {
      setup() {
        JC();
        const f = zC();
        const cz = xS.cz;
        const kS = E.kS;
        const US = E.US;
        const DS = E.DS;
        const pratzenX = Math.max(14, Math.min(Math.round(f * 0.58), kS - 28));
        const santonX = -10;
        const lz = Math.min(US - 8, 56 * DS);
        xS.fx = {
          F: f,
          cz,
          LZ: lz,
          pratzen: { x: pratzenX, z: cz, r: 28 },
          santon: { x: santonX, z: cz - lz + 16, r: 13 },
          pond1: { x: pratzenX + 10, z: cz + lz - 18, rx: 18, rz: 11 },
          pond2: { x: pratzenX - 22, z: cz + lz - 14, rx: 15, rz: 9 },
          goldbachX: pratzenX - 30,
        };
        Wk(santonX - 12, cz - lz, pratzenX + 22, cz + lz);
        Zk(pratzenX - 8, cz - 24, pratzenX - 8, cz + 18, -1, 0, 2.2, true);
        const s = xS.fx.santon;
        qk([[s.x - 8, s.z - 8], [s.x + 8, s.z - 8], [s.x + 8, s.z + 8], [s.x - 8, s.z + 8]], nx => (nx > 0.3 ? 2.4 : 1.0), nx => nx > 0.4, true);
      },
      height(x, z, base) {
        const fx = xS.fx;
        const dp = Math.hypot((x - fx.pratzen.x) / 30, (z - fx.pratzen.z) / 48);
        const ds = Math.hypot((x - fx.santon.x) / 16, (z - fx.santon.z) / 16);
        let h = so(base, 1.2 + 0.3 * (base - 1.2), 0.6) + 8.5 * Math.exp(-dp * dp * 1.35) + 5.8 * Math.exp(-ds * ds * 1.6);
        for (const p of [fx.pond1, fx.pond2]) {
          const dpond = Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz);
          if (dpond < 1.25) h = so(h, -0.15, Mo(1.25, 0.75, dpond));
        }
        return h - Vk(x, z);
      },
      wet: () => false, // Frozen Satchan ice ponds can be crossed under heavy fire!
      ground(x, z, h, slope, a, o) {
        const fx = xS.fx;
        if (Vk(x, z) > 0.2) return WH(YH, a, o);
        for (const p of [fx.pond1, fx.pond2]) {
          if (Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz) < 1.02) return WH(eL, a, o);
        }
        if (Math.abs(x - fx.goldbachX - 3 * Math.sin(0.05 * z)) < 2.5) return WH(tL, a, o);
        if (Math.hypot((x - fx.pratzen.x) / 28, (z - fx.pratzen.z) / 44) < 0.7 && a > 0.45) return WH(gk, a, o);
        return undefined;
      },
      trees(arr) {
        const fx = xS.fx;
        for (let i = arr.length - 1; i >= 0; i--) {
          const t = arr[i];
          if (Math.hypot((t.x - fx.pratzen.x) / 32, (t.z - fx.pratzen.z) / 46) < 1.05 ||
              Math.hypot((t.x - fx.pond1.x) / fx.pond1.rx, (t.z - fx.pond1.z) / fx.pond1.rz) < 1.15) {
            arr.splice(i, 1);
          }
        }
      },
      props() {
        const fx = xS.fx;
        const m1 = [], m2 = [], w1 = [], w2 = [], st = [], wl = [];
        if (THREE && Tp && Tp.material && hp) {
          for (const p of [fx.pond1, fx.pond2]) {
            const g = new THREE.CircleGeometry(1, 20).rotateX(-Za / 2).scale(p.rx, 1, p.rz);
            const ice = new THREE.Mesh(g, Tp.material);
            ice.position.set(p.x, -0.01, p.z);
            hp.add(ice);
          }
        }
        Qk(m1, m2);
        for (let z = fx.cz - 22; z <= fx.cz + 14; z += 11) {
          qC(fx.pratzen.x - 5, z, Za);
        }
        for (let z = fx.cz - 24; z <= fx.cz + 16; z += 1.8) {
          QC(fx.pratzen.x - 6, z, 2.0 + Ao(0, 0.2), Za);
        }
        qC(fx.santon.x + 5, fx.santon.z - 3, 0);
        qC(fx.santon.x + 5, fx.santon.z + 3, 0);
        oD(m1, Kk); oD(m2, jk); oD(w1, XH); oD(w2, qH); oD(st, zk); oD(wl, YD);
      },
    };

    // 3. SMOLENSK 1812 — Brick Kremlin Bastions, Breached Gate & Burning Suburbs
    FH.smolensk_1812 = {
      setup() {
        JC();
        const f = zC();
        const cz = xS.cz;
        const kS = E.kS;
        const US = E.US;
        const DS = E.DS;
        const wallX = Math.max(8, Math.min(Math.round(f * 0.52), kS - 32));
        const lz = Math.min(US - 8, 56 * DS);
        xS.fx = { F: f, cz, LZ: lz, wallX, roadZ: cz, gateW: 9 };
        Wk(wallX - 18, cz - lz, wallX + 26, cz + lz);
        Zk(wallX + 6, cz - 26, wallX + 6, cz - 6, -1, 0, 2.2, false);
        Zk(wallX + 6, cz + 6, wallX + 6, cz + 26, -1, 0, 2.2, false);
      },
      height(x, z, base) {
        const fx = xS.fx;
        let h = so(base, 1.3 + 0.25 * (base - 1.3), 0.75);
        if (x > fx.wallX - 4 && x < fx.wallX + 24) h += 1.1;
        return h - Vk(x, z);
      },
      ground(x, z, h, slope, a, o) {
        const fx = xS.fx;
        if (Vk(x, z) > 0.2) return WH(YH, a, o);
        if (Math.abs(z - fx.roadZ) < 3.2) return WH(WD, a, o);
        if (Math.abs(x - fx.wallX) < 16 && a > 0.35) return WH(YH, a, o);
        return undefined;
      },
      trees(arr) {
        const fx = xS.fx;
        for (let i = arr.length - 1; i >= 0; i--) {
          if (Math.abs(arr[i].x - fx.wallX) < 28) arr.splice(i, 1);
        }
      },
      props() {
        const fx = xS.fx;
        const m1 = [], m2 = [], w1 = [], w2 = [], st = [], wl = [];
        for (let i = Sp.length - 1; i >= 0; i--) {
          if (Math.abs(Sp[i].x - fx.wallX) < 22) Sp.splice(i, 1);
        }
        Qk(m1, m2);
        // Stone/brick Kremlin fortress wall with breached center gate
        const wx = fx.wallX;
        const zTop = fx.cz - fx.LZ + 4;
        const zBot = fx.cz + fx.LZ - 4;
        wk(wx, zTop, wx, fx.roadZ - fx.gateW / 2, 2.2, wl);
        yk(wx, zTop, wx, fx.roadZ - fx.gateW / 2, 2.2, 'stone');
        wk(wx, fx.roadZ + fx.gateW / 2, wx, zBot, 2.2, wl);
        yk(wx, fx.roadZ + fx.gateW / 2, wx, zBot, 2.2, 'stone');
        for (let z = zTop + 2; z < fx.roadZ - fx.gateW / 2 - 1; z += 1.4) ZC(wx + 1.1, z, Za, 1.5);
        for (let z = fx.roadZ + fx.gateW / 2 + 1; z < zBot - 1; z += 1.4) ZC(wx + 1.1, z, Za, 1.5);
        const rb = [];
        for (const [bx, bz] of [[wx - 22, fx.cz - 22], [wx - 18, fx.cz + 18], [wx + 18, fx.cz - 18], [wx + 20, fx.cz + 16]]) {
          const by = YS(bx, bz);
          wl.push([bx, by + 2.1, bz, 6.8, 4.2, 6.2, 0]);
          rb.push([bx, by + 4.5, bz, 7.4, 0.9, 6.8, 0]);
        }
        qC(wx + 8, fx.cz - 14, Za);
        qC(wx + 8, fx.cz + 14, Za);
        oD(m1, Kk); oD(m2, jk); oD(w1, XH); oD(w2, qH); oD(st, zk); oD(wl, YD); oD(rb, zk);
      },
    };

    // 4. MOSCOW APPROACHES 1812 — Old Smolensk Highway, Izba Hamlet, Birch Ambush Woods
    FH.moscow_1812 = {
      setup() {
        JC();
        const f = zC();
        const cz = xS.cz;
        const kS = E.kS;
        const US = E.US;
        const DS = E.DS;
        const defX = Math.max(12, Math.min(Math.round(f * 0.58), kS - 28));
        const lz = Math.min(US - 8, 56 * DS);
        xS.fx = {
          F: f,
          cz,
          LZ: lz,
          defX,
          roadZ: cz,
          hamlet: { x: defX - 18, z: cz + 14 },
          wheat1: { x: -12, z: cz - 24 },
          wheat2: { x: -8, z: cz + 26 },
        };
        Wk(defX - 10, cz - 30, defX + 14, cz + 30);
        Zk(defX, cz - 28, defX, cz - 5, -1, 0, 2.0, true);
        Zk(defX, cz + 5, defX, cz + 28, -1, 0, 2.0, true);
      },
      height(x, z, base) {
        const fx = xS.fx;
        const dr = Math.hypot((x - fx.defX) / 22, (z - fx.cz) / 42);
        return so(base, 1.3 + 0.35 * (base - 1.3), 0.65) + 4.2 * Math.exp(-dr * dr * 1.4) - Vk(x, z);
      },
      ground(x, z, h, slope, a, o) {
        const fx = xS.fx;
        if (Vk(x, z) > 0.2) return WH(YH, a, o);
        if (Math.abs(z - fx.roadZ - 2.2 * Math.sin(0.03 * x)) < 2.8) return WH(WD, a, o);
        for (const w of [fx.wheat1, fx.wheat2]) {
          if (Math.abs(x - w.x) < 16 && Math.abs(z - w.z) < 11) return WH(vk, a, o);
        }
        return undefined;
      },
      trees(arr) {
        const fx = xS.fx;
        for (let i = arr.length - 1; i >= 0; i--) {
          const t = arr[i];
          if (Math.abs(t.z - fx.roadZ) < 10 || Math.abs(t.x - fx.defX) < 18) arr.splice(i, 1);
        }
        // Birch ambush groves on both flanks for 1812 Partisans
        for (const zSide of [fx.cz - fx.LZ + 14, fx.cz + fx.LZ - 14]) {
          for (let i = 0; i < 26; i++) {
            const tx = Ao(-42, 42);
            const tz = zSide + Ao(-10, 10);
            arr.push({ x: tx, z: tz, y: YS(tx, tz), kind: eo() < 0.78 ? 'birch' : 'oak', sc: Ao(0.85, 1.25), trunk: 1 });
          }
        }
      },
      props() {
        const fx = xS.fx;
        const m1 = [], m2 = [], w1 = [], w2 = [], st = [], wl = [];
        Qk(m1, m2);
        for (let s = -1; s <= 1; s += 2) {
          for (let x = -56; x < fx.defX - 6; x += 8) {
            if (eo() < 0.22) continue;
            const z1 = fx.roadZ + 2.2 * Math.sin(0.03 * x) + s * 3.8;
            const z2 = fx.roadZ + 2.2 * Math.sin(0.03 * (x + 8)) + s * 3.8;
            Pk(x, z1, x + 8, z2, w1, w2);
            yk(x, z1, x + 8, z2, 1.05, 'wood');
          }
        }
        const rb = [];
        for (const [hx, hz] of [[fx.hamlet.x, fx.hamlet.z], [fx.hamlet.x + 8, fx.hamlet.z - 6]]) {
          const hy = YS(hx, hz);
          w1.push([hx, hy + 1.5, hz, 5.8, 3.0, 4.6, 0]);
          rb.push([hx, hy + 3.3, hz, 6.4, 0.9, 5.2, 0]);
        }
        qC(fx.defX + 2, fx.cz - 12, Za);
        qC(fx.defX + 2, fx.cz + 12, Za);
        oD(m1, Kk); oD(m2, jk); oD(w1, XH); oD(w2, qH); oD(st, zk); oD(wl, YD); oD(rb, zk);
      },
    };

    // 5. WATERLOO 1815 — Mont-Saint-Jean Reverse-Slope Ridge, La Haye Sainte Farm & Sunken Lane
    FH.waterloo_1815 = {
      setup() {
        JC();
        const f = zC();
        const cz = xS.cz;
        const kS = E.kS;
        const US = E.US;
        const DS = E.DS;
        const ridgeX = Math.max(14, Math.min(Math.round(f * 0.62), kS - 28));
        const farmX = ridgeX - 24;
        const lz = Math.min(US - 8, 56 * DS);
        xS.fx = {
          F: f,
          cz,
          LZ: lz,
          ridgeX,
          farm: { x0: farmX - 10, x1: farmX + 10, z0: cz - 14, z1: cz + 12 },
          roadZ: cz - 2,
        };
        Wk(farmX - 14, cz - lz, ridgeX + 22, cz + lz);
      },
      height(x, z, base) {
        const fx = xS.fx;
        const dr = Math.hypot((x - fx.ridgeX) / 20, (z - fx.cz) / 68);
        return so(base, 1.3 + 0.3 * (base - 1.3), 0.65) + 6.4 * Math.exp(-dr * dr * 1.35) - Vk(x, z);
      },
      ground(x, z, h, slope, a, o) {
        const fx = xS.fx;
        if (Vk(x, z) > 0.2) return WH(YH, a, o);
        const fm = fx.farm;
        if (x > fm.x0 && x < fm.x1 && z > fm.z0 && z < fm.z1) return WH(WD, a, o);
        if (Math.abs(z - fx.roadZ) < 2.6) return WH(WD, a, o);
        return undefined;
      },
      trees(arr) {
        const fx = xS.fx;
        for (let i = arr.length - 1; i >= 0; i--) {
          const t = arr[i];
          if (t.x > fx.farm.x0 - 10 && t.x < fx.ridgeX + 18) arr.splice(i, 1);
        }
      },
      props() {
        const fx = xS.fx;
        const fm = fx.farm;
        const m1 = [], m2 = [], w1 = [], w2 = [], st = [], wl = [], rb = [];
        // La Haye Sainte stone walled farm courtyard
        for (const [bx, bz, bw, bh, bd] of [[fm.x0 + 6, fm.z0 + 6, 7.2, 4.4, 7.0], [fm.x1 - 5.5, fm.z1 - 4.5, 6.2, 4.0, 6.0]]) {
          const by = YS(bx, bz);
          wl.push([bx, by + bh / 2, bz, bw, bh, bd, 0]);
          rb.push([bx, by + bh + 0.45, bz, bw + 0.8, 0.9, bd + 0.8, 0]);
        }
        for (const [x1, z1, x2, z2] of [
          [fm.x0, fm.z0, fm.x1, fm.z0],
          [fm.x1, fm.z0, fm.x1, fm.z1],
          [fm.x1, fm.z1, fm.x0, fm.z1],
          [fm.x0, fm.z1, fm.x0, fm.z0 + 13],
          [fm.x0, fm.z0 + 9, fm.x0, fm.z0],
        ]) {
          wk(x1, z1, x2, z2, 1.45, wl);
          yk(x1, z1, x2, z2, 1.45, 'stone');
        }
        for (let z = fm.z0 + 2; z < fm.z1 - 2; z += 1.6) ZC(fm.x0 + 1.0, z, Za, 1.8);
        // Sunken lane timber fence along Mont-Saint-Jean ridge
        for (let z = fx.cz - fx.LZ + 6; z < fx.cz + fx.LZ - 6; z += 7.5) {
          Pk(fx.ridgeX - 4, z, fx.ridgeX - 4, z + 7.5, w1, w2);
          yk(fx.ridgeX - 4, z, fx.ridgeX - 4, z + 7.5, 1.05, 'wood');
          for (let rz = z + 0.8; rz < z + 6.8; rz += 1.3) ZC(fx.ridgeX - 2.8, rz, Za, 1.2);
        }
        for (let z = fx.cz - 26; z <= fx.cz + 26; z += 13) qC(fx.ridgeX + 1.5, z, Za);
        oD(m1, Kk); oD(m2, jk); oD(w1, XH); oD(w2, qH); oD(st, zk); oD(wl, YD); oD(rb, zk);
      },
    };
  }

  // Register map metadata, tags, & bespoke overhead JPEGs into vanilla structures
  const defs = {
    austerlitz_1805: {
      key: 'austerlitz_1805',
      name: 'AUSTERLITZ 1805 / АУСТЕРЛИЦ',
      era: 'classic',
      gen: hasFullEnv ? 'austerlitz_1805' : 'hillfort',
      size: 'h',
      def: 1,
      trees: 0.45,
      pond: 0.0,
      road: 1,
      ruin: 0,
      rocks: 8,
      tufts: 1.0,
      fog: '#c9c4b6',
      fit: e => Array.isArray(e) && e.some(a => a && (a.era === 'napoleonic' || a.era === 'gunpowder' || a.key === 'russia1812')),
      blurb: 'PRATZEN HEIGHTS & FROZEN SATCHAN PONDS, 2 DECEMBER 1805. MORNING MIST OVER THE COMMANDING RIDGE; ARTILLERY DOMINATES.',
      hist: '2 DECEMBER 1805 — NAPOLEON’S SUN OF AUSTERLITZ SHINES AS FRENCH COLUMNS STORM THE PRATZEN HEIGHTS AGAINST THE RUSSO-AUSTRIAN ARMY.',
      tags: ['musket', 'fort', 'h'],
    },
    borodino_1812: {
      key: 'borodino_1812',
      name: 'BORODINO 1812 / БОРОДИНО',
      era: 'classic',
      gen: hasFullEnv ? 'borodino_1812' : 'gettysburg',
      size: 'xl',
      def: 1,
      trees: 0.55,
      pond: 0,
      road: 1,
      ruin: 0,
      rocks: 12,
      tufts: 1.15,
      fog: '#b2aa9c',
      fit: e => Array.isArray(e) && e.some(a => a && (a.era === 'napoleonic' || a.era === 'gunpowder' || a.key === 'russia1812')),
      blurb: 'ENORMOUS XL BATTLEFIELD — RAEVSKY GREAT REDOUBT, BAGRATION FLÈCHES, SEMYONOVKA STREAM & UTITSA BIRCH WOODS.',
      hist: '7 SEPTEMBER 1812 — THE BLOODIEST SINGLE DAY OF THE NAPOLEONIC WARS. OVER 250,000 MEN AND 1,200 GUNS CLASHED AT THE GREAT REDOUBT.',
      tags: ['musket', 'fort', 'xl'],
    },
    smolensk_1812: {
      key: 'smolensk_1812',
      name: 'SMOLENSK 1812 / СМОЛЕНСК',
      era: 'classic',
      gen: hasFullEnv ? 'smolensk_1812' : 'city',
      size: 'h',
      def: 1,
      trees: 0.3,
      pond: 0,
      road: 1,
      ruin: 1,
      rocks: 6,
      tufts: 0.35,
      fog: '#8d8278',
      fit: e => Array.isArray(e) && e.some(a => a && (a.era === 'napoleonic' || a.era === 'gunpowder' || a.key === 'russia1812')),
      blurb: 'ANCIENT KREMLIN RAMPARTS & BURNING SUBURBS OF SMOLENSK, AUGUST 1812. ASH, SMOKE, AND CANISTER AT THE BREACHED GATE.',
      hist: '16–18 AUGUST 1812 — BARCLAY DE TOLLY & BAGRATION HELD THE ANCIENT WALLS OF SMOLENSK AGAINST FRENCH ASSAULTS AS THE CITY BURNED.',
      tags: ['musket', 'town', 'h'],
    },
    moscow_1812: {
      key: 'moscow_1812',
      name: 'MOSCOW APPROACHES / ПОДСТУПЫ К МОСКВЕ',
      era: 'classic',
      gen: hasFullEnv ? 'moscow_1812' : 'farmland',
      size: 'h',
      def: 1,
      trees: 0.6,
      pond: 0.1,
      road: 1,
      ruin: 0,
      rocks: 6,
      tufts: 1.25,
      fog: '#afa79a',
      fit: e => Array.isArray(e) && e.some(a => a && (a.era === 'napoleonic' || a.era === 'gunpowder' || a.key === 'russia1812')),
      blurb: 'OLD SMOLENSK HIGHWAY, WHEATFIELDS, TIMBER IZBAS, AND BIRCH AMBUSH GROVES FOR 1812 PARTISANS.',
      hist: 'AUTUMN 1812 — COSSACKS, PARTISAN BANDS, AND RUSSIAN REARGUARDS STALK THE HIGHWAY BETWEEN SMOLENSK AND MOSCOW.',
      tags: ['musket', 'open', 'h'],
    },
    waterloo_1815: {
      key: 'waterloo_1815',
      name: 'WATERLOO 1815 / ВАТЕРЛОО',
      era: 'classic',
      gen: hasFullEnv ? 'waterloo_1815' : 'farmland',
      size: 'h',
      def: 1,
      trees: 0.4,
      pond: 0,
      road: 1,
      ruin: 0,
      rocks: 8,
      tufts: 1.0,
      mud: 1,
      fog: '#9ca09e',
      fit: e => Array.isArray(e) && e.some(a => a && (a.era === 'napoleonic' || a.era === 'gunpowder' || a.key === 'russia1812')),
      blurb: 'MONT-SAINT-JEAN REVERSE-SLOPE RIDGE, WALLED FARMSTEAD & SUNKEN LANE HEDGES, 18 JUNE 1815.',
      hist: '18 JUNE 1815 — ALLIED SQUARES ON MONT-SAINT-JEAN ENDURE REPEATED FRENCH CAVALRY CHARGES UNTIL PRUSSIAN FLANKING COLUMNS ARRIVE.',
      tags: ['musket', 'fort', 'h'],
    },
  };

  for (const [k, def] of Object.entries(defs)) {
    maps[k] = {
      key: def.key,
      name: def.name,
      era: def.era,
      gen: def.gen,
      size: def.size,
      minSz: 'h',
      gap: k === 'borodino_1812' ? 90 : 75,
      def: def.def,
      trees: def.trees,
      pond: def.pond,
      road: def.road,
      ruin: def.ruin,
      rocks: def.rocks,
      tufts: def.tufts,
      mud: def.mud || 0,
      fog: def.fog,
      fit: def.fit,
      blurb: def.blurb,
    };

    if (M.aqe) {
      M.aqe[k] = def.tags;
    }
    if (M.JQe) {
      M.JQe[k] = {
        d: def.blurb,
        h: def.hist,
        suit: 'NAPOLEONIC ARMIES (1805–1815)',
      };
    }
    if (M.uRe) {
      const b64 = renderMapOverheadJpeg(k);
      if (b64) {
        M.uRe[k] = { thumb: b64, over: b64 };
      }
    }
  }
}
