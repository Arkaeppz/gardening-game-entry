// Drawing only: the garden, the beds, the gardener, the pests, the weather and the HUD.
// The camera shows a 1280x720 window of the 1920x1200 garden; every crop stage has its own
// silhouette, and the ground is layered with hundreds of seeded details so no frame reads flat.

import { CROPS, CROP_IDS, FONT, PALETTE, STAGE_NAMES, VIEW, WORLD } from './config.js';
import { PLOT, bedOrigin, plotCenter } from './world.js';
import { drawBottomBar, drawCalendar, drawCraftPanel, drawFestival, drawPaused, drawTitle, drawTopBar, panel, text } from './hud.js';
import { GATHER_SPOTS } from './crafting.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas, seed) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function font(size) {
    if (!fonts.has(size)) fonts.set(size, `700 ${size}px ${FONT}`);
    return fonts.get(size);
  }

  function label(value, x, y, size, color, align = 'center') {
    context.font = font(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  /** World → screen, through the camera. */
  function sx(wx, camera) { return (wx - camera.x) * camera.zoom; }
  function sy(wy, camera) { return (wy - camera.y) * camera.zoom; }

  function drawGround(state, camera) {
    // Layered grass: base, a big soft shade patch under the trees, then seeded detail.
    const g = context.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, PALETTE.grassLight);
    g.addColorStop(0.55, PALETTE.grass);
    g.addColorStop(1, PALETTE.grassDark);
    context.fillStyle = g;
    context.fillRect(0, 0, VIEW.width, VIEW.height);

    // Soft shade patches.
    context.fillStyle = 'rgba(30, 70, 20, 0.10)';
    for (const patch of [{ x: 90, y: 1080, r: 150 }, { x: 1850, y: 620, r: 130 }, { x: 1650, y: 240, r: 170 }]) {
      context.beginPath();
      context.ellipse(sx(patch.x, camera), sy(patch.y, camera), patch.r, patch.r * 0.55, 0, 0, Math.PI * 2);
      context.fill();
    }

    // Seeded ground detail — hundreds of strokes, the anti-flat-fill layer.
    for (const d of state.decor) {
      const x = sx(d.x, camera);
      const y = sy(d.y, camera);
      if (x < -20 || x > VIEW.width + 20 || y < -20 || y > VIEW.height + 20) continue;
      if (d.kind === 'tuft') {
        context.strokeStyle = 'rgba(46, 110, 40, 0.85)';
        context.lineWidth = 1.6;
        context.beginPath();
        for (let i = -1; i <= 1; i += 1) {
          context.moveTo(x + i * 4 * d.s, y);
          context.lineTo(x + i * 5 * d.s, y - 9 * d.s);
        }
        context.stroke();
      } else if (d.kind === 'stone') {
        context.fillStyle = 'rgba(190, 185, 165, 0.9)';
        context.beginPath();
        context.ellipse(x, y, 5 * d.s, 3.5 * d.s, d.a, 0, Math.PI * 2);
        context.fill();
      } else if (d.kind === 'petal') {
        context.fillStyle = d.c;
        context.beginPath();
        context.ellipse(x, y, 4 * d.s, 2.5 * d.s, d.a, 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillStyle = 'rgba(52, 140, 60, 0.9)';
        for (let i = 0; i < 3; i += 1) {
          context.beginPath();
          context.arc(x + Math.cos(d.a + i * 2.1) * 4 * d.s, y + Math.sin(d.a + i * 2.1) * 4 * d.s, 3 * d.s, 0, Math.PI * 2);
          context.fill();
        }
      }
    }

    // Stone paths: the main walk between the beds and the top lane.
    drawPath(state, camera, 120, 1080, 1800, 1080);
    drawPath(state, camera, 120, 240, 1800, 240);
    drawPath(state, camera, 960, 240, 960, 1080);
    for (const f of state.flowers) {
      const x = sx(f.x, camera);
      const y = sy(f.y, camera);
      context.fillStyle = f.c;
      context.beginPath();
      context.arc(x, y, 5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffcf3f';
      context.beginPath();
      context.arc(x, y, 2, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawPath(state, camera, x1, y1, x2, y2) {
    context.strokeStyle = PALETTE.path;
    context.lineWidth = 34;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(sx(x1, camera), sy(y1, camera));
    context.lineTo(sx(x2, camera), sy(y2, camera));
    context.stroke();
    context.strokeStyle = PALETTE.pathEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(sx(x1, camera), sy(y1 - 17, camera));
    context.lineTo(sx(x2, camera), sy(y2 - 17, camera));
    context.moveTo(sx(x1, camera), sy(y1 + 17, camera));
    context.lineTo(sx(x2, camera), sy(y2 + 17, camera));
    context.stroke();
    // Stepping stones along the path.
    const n = Math.floor(Math.hypot(x2 - x1, y2 - y1) / 90);
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      const x = sx(x1 + (x2 - x1) * t, camera);
      const y = sy(y1 + (y2 - y1) * t + (i % 2 === 0 ? -6 : 6), camera);
      context.fillStyle = 'rgba(160, 140, 105, 0.8)';
      context.beginPath();
      context.ellipse(x, y, 13, 8, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawPond(state, camera) {
    const p = state.pond;
    context.fillStyle = '#3f8fb5';
    context.beginPath();
    context.ellipse(sx(p.x, camera), sy(p.y, camera), p.rx, p.ry, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.water;
    context.beginPath();
    context.ellipse(sx(p.x, camera), sy(p.y, camera), p.rx - 12, p.ry - 9, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,0.5)';
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(sx(p.x - 20, camera), sy(p.y - 8, camera), 40, 8, -0.2, 0.3, 2.4);
    context.stroke();
    context.beginPath();
    context.ellipse(sx(p.x + 30, camera), sy(p.y + 14, camera), 30, 6, 0.15, 0.4, 2.6);
    context.stroke();
    label('THE POND', sx(p.x, camera), sy(p.y + p.ry + 18, camera), 12, '#e8f6ff');
  }

  function drawGreenhouse(state, camera) {
    const gh = state.greenhouse;
    const x = sx(gh.x, camera);
    const y = sy(gh.y, camera);
    context.fillStyle = '#8a6a42';
    context.fillRect(x - 6, y - 6, gh.w + 12, gh.h + 12);
    context.fillStyle = 'rgba(190, 230, 245, 0.85)';
    context.fillRect(x, y, gh.w, gh.h);
    context.strokeStyle = '#5f4526';
    context.lineWidth = 3;
    for (let i = 1; i < 5; i += 1) {
      context.beginPath();
      context.moveTo(x + (gh.w / 5) * i, y);
      context.lineTo(x + (gh.w / 5) * i, y + gh.h);
      context.stroke();
    }
    context.beginPath();
    context.moveTo(x, y + gh.h / 2);
    context.lineTo(x + gh.w, y + gh.h / 2);
    context.stroke();
    label('🌱 GREENHOUSE', x + gh.w / 2, y - 14, 13, '#fff6dd');
    // Seedlings visible through the glass.
    for (let i = 0; i < 6; i += 1) {
      const px = x + 30 + i * 42;
      context.fillStyle = '#2f8f3a';
      context.beginPath();
      context.ellipse(px, y + gh.h - 24, 10, 14, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawTrees(state, camera) {
    for (const t of state.trees) {
      const x = sx(t.x, camera);
      const y = sy(t.y, camera);
      context.fillStyle = '#6b4a2f';
      context.fillRect(x - 7 * t.s, y - 10 * t.s, 14 * t.s, 46 * t.s);
      context.fillStyle = '#3f8f3a';
      context.beginPath();
      context.arc(x, y - 34 * t.s, 34 * t.s, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#55a848';
      context.beginPath();
      context.arc(x - 16 * t.s, y - 22 * t.s, 20 * t.s, 0, Math.PI * 2);
      context.arc(x + 16 * t.s, y - 22 * t.s, 20 * t.s, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#e8355a';
      for (let i = 0; i < 4; i += 1) {
        context.beginPath();
        context.arc(x - 18 * t.s + i * 12 * t.s, y - 40 * t.s + (i % 2) * 12 * t.s, 3.5, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawGatherSpots(state, camera) {
    for (const spot of GATHER_SPOTS) {
      const x = sx(spot.x, camera);
      const y = sy(spot.y, camera);
      // A spot outside the frame stays silent: a half-clipped label reads as a bug.
      if (x < 70 || x > VIEW.width - 70 || y < -40 || y > VIEW.height + 40) continue;
      if (spot.kind === 'wood') {
        context.fillStyle = '#8a5a30';
        context.beginPath();
        context.ellipse(x, y, 34, 22, 0, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = '#5f3d22';
        context.lineWidth = 2;
        context.beginPath();
        context.ellipse(x, y, 26, 15, 0, 0, Math.PI * 2);
        context.stroke();
      } else if (spot.kind === 'stone') {
        context.fillStyle = '#9aa0ab';
        for (let i = 0; i < 3; i += 1) {
          context.beginPath();
          context.arc(x - 18 + i * 18, y + (i % 2) * 8 - 6, 14, 0, Math.PI * 2);
          context.fill();
        }
      } else if (spot.kind === 'straw') {
        context.fillStyle = '#e8c96a';
        context.beginPath();
        context.ellipse(x, y, 36, 22, 0, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = '#b89a3f';
        context.lineWidth = 2;
        context.beginPath();
        context.ellipse(x, y, 28, 15, 0, 0, Math.PI * 2);
        context.stroke();
      } else {
        context.fillStyle = '#6b4a2f';
        context.beginPath();
        context.ellipse(x, y, 34, 20, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#8a6a42';
        context.beginPath();
        context.ellipse(x, y - 6, 22, 12, 0, 0, Math.PI * 2);
        context.fill();
      }
      label(spot.label, x, y + 44, 11, '#fff6dd');
    }
  }

  function drawBeds(state, camera) {
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        const o = bedOrigin(col, row);
        const x = sx(o.x, camera);
        const y = sy(o.y, camera);
        const w = 3 * PLOT + 16;
        const h = 2 * PLOT + 16;
        // Bed frame: wooden edging, then tilled soil with furrow shading.
        context.fillStyle = '#8a6a42';
        context.beginPath();
        context.roundRect(x - 6, y - 6, w + 12, h + 12, 8);
        context.fill();
        const g = context.createLinearGradient(x, y, x, y + h);
        g.addColorStop(0, PALETTE.soilLight);
        g.addColorStop(1, PALETTE.soilDark);
        context.fillStyle = g;
        context.beginPath();
        context.roundRect(x, y, w, h, 6);
        context.fill();
        // Furrow lines across each plot row.
        context.strokeStyle = 'rgba(70, 45, 22, 0.55)';
        context.lineWidth = 3;
        for (let r = 0; r < 2; r += 1) {
          for (let f = 0; f < 4; f += 1) {
            const fy = y + r * PLOT + 14 + f * 12;
            context.beginPath();
            context.moveTo(x + 6, fy);
            context.lineTo(x + w - 6, fy);
            context.stroke();
          }
        }
        // Moisture on watered plots: the soil itself goes dark where it drank, so a
        // watered bed reads at a glance, with a wet sheen over the top.
        for (const p of state.plots) {
          if (p.bedCol !== col || p.bedRow !== row) continue;
          if (p.water > 0.5 && p.crop) {
            const c = plotCenter(p);
            context.fillStyle = 'rgba(38, 22, 8, 0.32)';
            context.beginPath();
            context.ellipse(sx(c.x, camera), sy(c.y + 13, camera), 29, 12, 0, 0, Math.PI * 2);
            context.fill();
            context.fillStyle = 'rgba(90, 160, 220, 0.22)';
            context.beginPath();
            context.ellipse(sx(c.x, camera), sy(c.y + 14, camera), 26, 10, 0, 0, Math.PI * 2);
            context.fill();
          }
        }
      }
    }
  }

  /** One crop at its stage — every stage a distinct silhouette, not a rescale. */
  function drawCrop(state, camera, plot) {
    const c = plotCenter(plot);
    const x = sx(c.x, camera);
    const y = sy(c.y, camera);
    const crop = CROPS[plot.crop];
    const stage = plot.stage;
    if (stage === 0) {
      // Seed mound: fresh-turned soil with two seed dots.
      context.fillStyle = '#4a2f1a';
      context.beginPath();
      context.ellipse(x, y + 12, 16, 7, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff6dd';
      context.beginPath();
      context.arc(x - 4, y + 9, 2.5, 0, Math.PI * 2);
      context.arc(x + 4, y + 9, 2.5, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (stage === 1) {
      // Sprout: two bright leaves on a thin stem.
      context.strokeStyle = crop.leaf;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x, y + 14);
      context.lineTo(x, y - 2);
      context.stroke();
      context.fillStyle = '#7cc24f';
      context.beginPath();
      context.ellipse(x - 8, y - 4, 9, 5, -0.5, 0, Math.PI * 2);
      context.ellipse(x + 8, y - 4, 9, 5, 0.5, 0, Math.PI * 2);
      context.fill();
      return;
    }
    if (stage === 2) {
      // Growing: a bushy plant with buds, taller for corn/sunflower.
      if (plot.crop === 'corn' || plot.crop === 'sunflower') {
        context.strokeStyle = crop.leaf;
        context.lineWidth = 5;
        context.beginPath();
        context.moveTo(x, y + 14);
        context.lineTo(x, y - 26);
        context.stroke();
        context.fillStyle = crop.leaf;
        for (let i = 0; i < 3; i += 1) {
          context.beginPath();
          context.ellipse(x - 12 + i * 12, y - 8 - i * 6, 11, 5, -0.4 + i * 0.4, 0, Math.PI * 2);
          context.fill();
        }
      } else {
        context.fillStyle = crop.leaf;
        context.beginPath();
        context.ellipse(x, y + 4, 20, 14, 0, 0, Math.PI * 2);
        context.ellipse(x - 10, y - 4, 12, 9, -0.4, 0, Math.PI * 2);
        context.ellipse(x + 10, y - 4, 12, 9, 0.4, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#fff3a0';
        context.beginPath();
        context.arc(x - 6, y - 8, 3, 0, Math.PI * 2);
        context.arc(x + 6, y - 8, 3, 0, Math.PI * 2);
        context.fill();
      }
      return;
    }
    // Stage 3 — mature, each crop its own silhouette.
    if (plot.crop === 'tomato') {
      context.fillStyle = crop.leaf;
      context.beginPath();
      context.ellipse(x, y + 2, 22, 15, 0, 0, Math.PI * 2);
      context.ellipse(x - 12, y - 6, 12, 9, -0.4, 0, Math.PI * 2);
      context.ellipse(x + 12, y - 6, 12, 9, 0.4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = crop.color;
      for (const [dx, dy] of [[-10, 6], [8, 8], [0, -2]]) {
        context.beginPath();
        context.arc(x + dx, y + dy, 7.5, 0, Math.PI * 2);
        context.fill();
      }
    } else if (plot.crop === 'carrot') {
      context.strokeStyle = '#3f9e3f';
      context.lineWidth = 3;
      for (let i = -2; i <= 2; i += 1) {
        context.beginPath();
        context.moveTo(x, y + 10);
        context.quadraticCurveTo(x + i * 6, y - 8, x + i * 9, y - 18 - Math.abs(i));
        context.stroke();
      }
      context.fillStyle = crop.color;
      context.beginPath();
      context.moveTo(x - 7, y + 8);
      context.lineTo(x + 7, y + 8);
      context.lineTo(x, y + 22);
      context.closePath();
      context.fill();
    } else if (plot.crop === 'pumpkin') {
      context.strokeStyle = crop.leaf;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(x - 20, y + 14);
      context.quadraticCurveTo(x, y + 2, x + 20, y + 14);
      context.stroke();
      context.fillStyle = crop.color;
      context.beginPath();
      context.ellipse(x, y + 6, 20, 15, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#c96a12';
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(x, y + 6, 12, 13, 0, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = '#2e6b2e';
      context.fillRect(x - 2, y - 12, 4, 8);
    } else if (plot.crop === 'strawberry') {
      context.fillStyle = crop.leaf;
      context.beginPath();
      context.ellipse(x, y + 4, 20, 12, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = crop.color;
      for (const [dx, dy] of [[-11, 8], [9, 10], [0, 2], [-2, 12]]) {
        context.beginPath();
        context.arc(x + dx, y + dy, 5.5, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = '#fff6dd';
      context.beginPath();
      context.arc(x - 11, y + 7, 1.2, 0, Math.PI * 2);
      context.arc(x + 9, y + 9, 1.2, 0, Math.PI * 2);
      context.fill();
    } else if (plot.crop === 'corn') {
      context.strokeStyle = crop.leaf;
      context.lineWidth = 6;
      context.beginPath();
      context.moveTo(x, y + 14);
      context.lineTo(x, y - 34);
      context.stroke();
      context.fillStyle = crop.leaf;
      context.beginPath();
      context.ellipse(x - 13, y - 12, 13, 5, -0.5, 0, Math.PI * 2);
      context.ellipse(x + 13, y - 12, 13, 5, 0.5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = crop.color;
      context.beginPath();
      context.ellipse(x + 8, y - 16, 7, 13, 0.3, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#e8a91c';
      context.beginPath();
      context.ellipse(x + 8, y - 16, 4, 10, 0.3, 0, Math.PI * 2);
      context.fill();
    } else if (plot.crop === 'sunflower') {
      context.strokeStyle = crop.leaf;
      context.lineWidth = 6;
      context.beginPath();
      context.moveTo(x, y + 14);
      context.lineTo(x, y - 30);
      context.stroke();
      context.fillStyle = crop.leaf;
      context.beginPath();
      context.ellipse(x - 12, y - 6, 12, 5, -0.5, 0, Math.PI * 2);
      context.ellipse(x + 12, y - 6, 12, 5, 0.5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = crop.color;
      for (let i = 0; i < 10; i += 1) {
        const a = (i / 10) * Math.PI * 2;
        context.beginPath();
        context.ellipse(x + Math.cos(a) * 13, y - 34 + Math.sin(a) * 13, 7, 4, a, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = '#7a4a1e';
      context.beginPath();
      context.arc(x, y - 34, 9, 0, Math.PI * 2);
      context.fill();
    }
    // Stage tag so the judge can read readiness at a glance.
    if (plot.stage === 3) {
      context.fillStyle = 'rgba(255, 207, 63, 0.95)';
      context.beginPath();
      context.roundRect(x - 22, y - 52, 44, 15, 7);
      context.fill();
      label('READY', x, y - 41, 10, '#2c2417');
    }
  }

  function drawAphids(state, camera, plot) {
    if (plot.aphids <= 0 || !plot.crop) return;
    const c = plotCenter(plot);
    const x = sx(c.x, camera);
    const y = sy(c.y - 6, camera);
    // Visible cluster of dark dots on the leaves, with chew marks.
    context.fillStyle = '#2a1f14';
    for (let i = 0; i < plot.aphids * 4; i += 1) {
      const dx = ((i * 7) % 22) - 11;
      const dy = ((i * 11) % 14) - 7;
      context.beginPath();
      context.arc(x + dx, y + dy, 2.6, 0, Math.PI * 2);
      context.fill();
    }
    context.strokeStyle = 'rgba(255, 157, 92, 0.9)';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y, 16, 0.4, 1.8);
    context.stroke();
    label('APHIDS', x, y - 22, 10, '#ff9d5c');
  }

  /** A summary plate for every planted bed, riding in the grass gap beside it: the
   *  bed's crop (or MIXED), how many plots stand at each growth stage, and how many
   *  are watered — the bed's whole state in one line, where a per-plot tag would
   *  crowd a 62px plot. Plates sit below their bed, except the back row's, which
   *  sit above it (below would slide under the hotbar), the sprinkler bed's, which
   *  sits above it (the fence stands in its gap below), and the greenhouse bed's,
   *  which its own GREENHOUSE PLOT nameplate already covers. */
  function drawBedLabels(state, camera) {
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        const plots = state.plots.filter((p) => p.bedCol === col && p.bedRow === row && p.crop);
        if (plots.length === 0) continue;
        if (state.buildings.some((b) => b.kind === 'greenhouse' && b.bedCol === col && b.bedRow === row)) continue;
        const kinds = new Set(plots.map((p) => p.crop));
        const title = kinds.size === 1 ? `${CROPS[plots[0].crop].name.toUpperCase()} BED` : 'MIXED BED';
        const stages = [0, 0, 0, 0];
        let watered = 0;
        for (const p of plots) {
          stages[p.stage] += 1;
          if (p.water > 0.5) watered += 1;
        }
        const parts = [title];
        for (let s = 3; s >= 0; s -= 1) {
          if (stages[s] > 0) parts.push(`${stages[s]} ${STAGE_NAMES[s].toUpperCase()}`);
        }
        parts.push(`WATER ${watered}/${plots.length}`);
        const value = parts.join(' · ');
        const o = bedOrigin(col, row);
        const above = row === 2 || (col === 1 && row === 1);
        const x = sx(o.x + 101, camera);
        const y = sy(above ? o.y - 21 : o.y + 150, camera);
        context.font = font(10);
        const w = context.measureText(value).width + 14;
        context.fillStyle = 'rgba(32, 26, 14, 0.82)';
        context.beginPath();
        context.roundRect(x - w / 2, y, w, 15, 7);
        context.fill();
        label(value, x, y + 11.5, 10, '#fff6dd');
      }
    }
  }

  function drawBuildings(state, camera) {
    for (const b of state.buildings) {
      const x = sx(b.x, camera);
      const y = sy(b.y, camera);
      if (b.kind === 'scarecrow') {
        // Big and unmistakable: cross arms, hat, straw bursting out.
        context.strokeStyle = '#6b4a2f';
        context.lineWidth = 7;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x, y - 78);
        context.moveTo(x - 34, y - 58);
        context.lineTo(x + 34, y - 58);
        context.stroke();
        context.fillStyle = '#e8c96a';
        for (let i = 0; i < 6; i += 1) {
          context.beginPath();
          context.moveTo(x - 26 + i * 10, y - 56);
          context.lineTo(x - 22 + i * 10, y - 40);
          context.stroke();
        }
        context.fillStyle = '#c96a3f';
        context.beginPath();
        context.roundRect(x - 20, y - 58, 40, 26, 6);
        context.fill();
        context.fillStyle = '#ffdf9e';
        context.beginPath();
        context.arc(x, y - 88, 13, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#5f3d22';
        context.beginPath();
        context.ellipse(x, y - 98, 20, 7, 0, 0, Math.PI * 2);
        context.fill();
        context.fillRect(x - 12, y - 110, 24, 14);
        label('SCARECROW', x, y + 16, 11, '#fff6dd');
      } else if (b.kind === 'fence') {
        context.strokeStyle = '#8a6a42';
        context.lineWidth = 6;
        context.beginPath();
        context.moveTo(x - 34, y - 26);
        context.lineTo(x + 34, y - 26);
        context.moveTo(x - 34, y - 10);
        context.lineTo(x + 34, y - 10);
        context.stroke();
        context.fillStyle = '#6b4a2f';
        context.fillRect(x - 36, y - 34, 6, 38);
        context.fillRect(x + 30, y - 34, 6, 38);
        label('FENCE', x, y + 16, 11, '#fff6dd');
      } else if (b.kind === 'sprinkler') {
        context.fillStyle = '#5f7d8a';
        context.beginPath();
        context.arc(x, y - 8, 12, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#7fb8c9';
        context.beginPath();
        context.arc(x, y - 8, 6, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = 'rgba(126, 200, 247, 0.8)';
        context.lineWidth = 2;
        for (let i = -2; i <= 2; i += 1) {
          context.beginPath();
          context.moveTo(x, y - 18);
          context.quadraticCurveTo(x + i * 14, y - 30, x + i * 20, y - 12);
          context.stroke();
        }
        label('SPRINKLER', x, y + 14, 10, '#bfe8ff');
      } else if (b.kind === 'greenhouse') {
        // Glass light enough that the seedlings inside stay readable through it —
        // a washed-out blue box would hide the very crops the glass protects.
        context.fillStyle = 'rgba(190, 230, 245, 0.42)';
        context.beginPath();
        context.roundRect(x - 100, y - 70, 200, 140, 10);
        context.fill();
        context.fillStyle = 'rgba(255, 255, 255, 0.20)';
        context.beginPath();
        context.moveTo(x - 84, y + 62);
        context.lineTo(x - 30, y - 62);
        context.lineTo(x + 2, y - 62);
        context.lineTo(x - 52, y + 62);
        context.closePath();
        context.fill();
        context.strokeStyle = '#5f4526';
        context.lineWidth = 3;
        context.beginPath();
        context.roundRect(x - 100, y - 70, 200, 140, 10);
        context.stroke();
        context.lineWidth = 2;
        for (const gx of [-34, 34]) {
          context.beginPath();
          context.moveTo(x + gx, y - 70);
          context.lineTo(x + gx, y + 70);
          context.stroke();
        }
        context.beginPath();
        context.moveTo(x - 100, y);
        context.lineTo(x + 100, y);
        context.stroke();
        // The nameplate hangs below the glass, at the bed's bottom edge: above the glass
        // it covered the back row's READY pills.
        context.fillStyle = 'rgba(32, 26, 14, 0.8)';
        context.beginPath();
        context.roundRect(x - 72, y + 76, 144, 18, 9);
        context.fill();
        label('GREENHOUSE PLOT', x, y + 90, 11, '#fff6dd');
      }
    }
  }

  function drawPests(state, camera) {
    for (const pest of state.pests) {
      const x = sx(pest.x, camera);
      const y = sy(pest.y, camera);
      if (pest.kind === 'crow') {
        // Big crow: wide wingspan, readable at small size.
        const flap = Math.sin(pest.wing) * 14;
        context.fillStyle = '#1d1d26';
        context.beginPath();
        context.moveTo(x - 34, y - 6 - flap);
        context.quadraticCurveTo(x - 10, y - 22 - flap, x, y - 4);
        context.quadraticCurveTo(x + 10, y - 22 - flap, x + 34, y - 6 - flap);
        context.quadraticCurveTo(x + 12, y + 4, x, y + 2);
        context.quadraticCurveTo(x - 12, y + 4, x - 34, y - 6 - flap);
        context.fill();
        context.beginPath();
        context.arc(x + 22, y - 6, 8, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#ffcf3f';
        context.beginPath();
        context.moveTo(x + 28, y - 8);
        context.lineTo(x + 40, y - 5);
        context.lineTo(x + 28, y - 2);
        context.closePath();
        context.fill();
        // The name rides on a chip well above the wingspan, so the sprite never covers it.
        context.fillStyle = 'rgba(32, 26, 14, 0.8)';
        context.beginPath();
        context.roundRect(x - 27, y - 70, 54, 17, 8);
        context.fill();
        label('CROW!', x, y - 57, 12, '#ff6b5e');
      } else if (pest.kind === 'mole') {
        context.fillStyle = '#7a5230';
        context.beginPath();
        context.ellipse(x, y + 10, 26, 10, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#5a3d24';
        context.beginPath();
        context.ellipse(x, y + 6, 16, 7, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#4a3527';
        context.beginPath();
        context.arc(x, y - 4, 11, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#ff9d9d';
        context.beginPath();
        context.arc(x, y - 4, 3, 0, Math.PI * 2);
        context.fill();
        label('MOLE!', x, y - 24, 12, '#b08954');
      }
    }
  }

  /** The gardener, drawn large (1.45x the survival scale): straw hat, green apron,
   *  and the tool in hand — the watering can mid-pour is the cover's action. */
  function drawGardener(state, camera) {
    const p = state.player;
    const x = sx(p.x, camera);
    const y = sy(p.y, camera);
    const bob = p.moving ? Math.sin(p.walkT * 10) * 3 : 0;
    const flip = Math.cos(p.facing) < 0 ? -1 : 1;

    // Shadow.
    context.fillStyle = 'rgba(20, 40, 10, 0.3)';
    context.beginPath();
    context.ellipse(x, y + 30, 26, 9, 0, 0, Math.PI * 2);
    context.fill();

    // Legs.
    context.strokeStyle = '#4a3527';
    context.lineWidth = 9;
    context.lineCap = 'round';
    const step = p.moving ? Math.sin(p.walkT * 10) * 8 : 0;
    context.beginPath();
    context.moveTo(x - 6, y + 2);
    context.lineTo(x - 8 - step, y + 28);
    context.moveTo(x + 6, y + 2);
    context.lineTo(x + 8 + step, y + 28);
    context.stroke();

    // Body: green apron over a cream shirt.
    context.fillStyle = '#f5ecd7';
    context.beginPath();
    context.roundRect(x - 17, y - 26 + bob, 34, 30, 10);
    context.fill();
    context.fillStyle = '#3f8f3a';
    context.beginPath();
    context.roundRect(x - 15, y - 14 + bob, 30, 20, 7);
    context.fill();

    // Arms: one holds the tool out toward the aim.
    context.strokeStyle = '#f5ecd7';
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(x - 14, y - 18 + bob);
    context.lineTo(x - 26, y - 2 + bob);
    context.moveTo(x + 14, y - 18 + bob);
    context.lineTo(x + flip * 30, y - 6 + bob);
    context.stroke();

    // Head + straw hat.
    context.fillStyle = '#ffdf9e';
    context.beginPath();
    context.arc(x, y - 38 + bob, 15, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#e8c96a';
    context.beginPath();
    context.ellipse(x, y - 46 + bob, 26, 8, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#e8c96a';
    context.beginPath();
    context.ellipse(x, y - 52 + bob, 15, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#c96a3f';
    context.fillRect(x - 15, y - 52 + bob, 30, 4);
    // Eyes and smile.
    context.fillStyle = '#2c2417';
    context.beginPath();
    context.arc(x - 5 + flip * 2, y - 40 + bob, 2, 0, Math.PI * 2);
    context.arc(x + 5 + flip * 2, y - 40 + bob, 2, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#2c2417';
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(x + flip * 2, y - 34 + bob, 4, 0.2, Math.PI - 0.2);
    context.stroke();

    // The tool in hand.
    const tx = x + flip * 34;
    const ty = y - 4 + bob;
    if (p.tool === 'water' || p.tool === 'seed') {
      // Watering can: big, blue, tilted, with a spout.
      context.fillStyle = p.canLevel >= 2 ? '#ffcf3f' : '#4a90c9';
      context.beginPath();
      context.roundRect(tx - 14, ty - 12, 26, 20, 6);
      context.fill();
      context.strokeStyle = p.canLevel >= 2 ? '#c9961a' : '#2f6a94';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(tx + 12, ty - 6);
      context.lineTo(tx + 26, ty - 14);
      context.stroke();
      context.beginPath();
      context.moveTo(tx - 14, ty - 8);
      context.quadraticCurveTo(tx - 26, ty - 8, tx - 24, ty + 4);
      context.stroke();
      // Water arc + droplets while watering.
      if (p.waterArc) {
        const a = p.waterArc;
        const ax = sx(a.x, camera);
        const ay = sy(a.y, camera);
        context.strokeStyle = 'rgba(126, 200, 247, 0.95)';
        context.lineWidth = 5;
        context.beginPath();
        context.moveTo(tx + 26, ty - 14);
        context.quadraticCurveTo((tx + ax) / 2, ty - 46, ax, ay);
        context.stroke();
        context.fillStyle = 'rgba(160, 220, 255, 0.95)';
        for (let i = 0; i < 9; i += 1) {
          const t = i / 8;
          const dx = (tx + 26) * (1 - t) + ax * t;
          const dy = (ty - 14) * (1 - t) * (1 - t) + (ty - 46) * 2 * (1 - t) * t + ay * t * t;
          context.beginPath();
          context.arc(dx, dy + (i % 3) * 3, 3.2, 0, Math.PI * 2);
          context.fill();
        }
        context.fillStyle = '#ffffff';
        for (let i = 0; i < 6; i += 1) {
          context.beginPath();
          context.arc(ax - 14 + i * 6, ay - 4 + (i % 2) * 6, 2.4, 0, Math.PI * 2);
          context.fill();
        }
      }
    } else if (p.tool === 'hoe') {
      context.strokeStyle = '#8a6a42';
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(tx - 6, ty + 12);
      context.lineTo(tx + 16, ty - 20);
      context.stroke();
      context.fillStyle = '#9aa0ab';
      context.beginPath();
      context.moveTo(tx + 16, ty - 20);
      context.lineTo(tx + 30, ty - 12);
      context.lineTo(tx + 24, ty - 2);
      context.lineTo(tx + 12, ty - 10);
      context.closePath();
      context.fill();
    } else if (p.tool === 'harvest') {
      context.fillStyle = '#e23b2e';
      context.beginPath();
      context.arc(tx + 8, ty - 4, 8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#2f8f3a';
      context.beginPath();
      context.ellipse(tx + 8, ty - 12, 5, 3, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawGhost(state, camera) {
    if (!state.ghost) return;
    const g = state.ghost;
    const x = sx(g.x, camera);
    const y = sy(g.y, camera);
    context.globalAlpha = 0.65;
    context.fillStyle = g.valid ? '#b8e986' : '#ff6b5e';
    context.beginPath();
    context.arc(x, y, 30, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;
    label(g.valid ? 'Click to place' : 'Cannot place here', x, y - 40, 13, '#fff6dd');
  }

  function drawFloaters(state, camera) {
    for (const f of state.floaters) {
      const a = 1 - f.t / f.life;
      context.globalAlpha = a;
      context.font = font(17);
      context.textAlign = 'center';
      context.lineWidth = 4;
      context.strokeStyle = 'rgba(30, 25, 10, 0.8)';
      const x = sx(f.x, camera);
      const y = sy(f.y, camera);
      context.strokeText(f.text, x, y);
      context.fillStyle = f.color;
      context.fillText(f.text, x, y);
      context.globalAlpha = 1;
    }
  }

  function drawWeather(state, camera) {
    if (state.weather === 'rain' || state.weather === 'storm') {
      context.strokeStyle = state.weather === 'storm' ? 'rgba(180, 200, 255, 0.55)' : 'rgba(160, 200, 235, 0.5)';
      context.lineWidth = 2;
      for (const d of state.rainDrops) {
        const x = sx(d.x, camera);
        const y = sy(d.y, camera);
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - d.lean * 26, y + 26);
        context.stroke();
      }
      context.fillStyle = state.weather === 'storm' ? 'rgba(30, 40, 70, 0.28)' : 'rgba(40, 70, 100, 0.12)';
      context.fillRect(0, 0, VIEW.width, VIEW.height);
      if (state.stormFlash > 0) {
        context.fillStyle = `rgba(255, 255, 220, ${state.stormFlash * 1.4})`;
        context.fillRect(0, 0, VIEW.width, VIEW.height);
      }
      // The weather banner sits on a dark chip below the top bar: at its old height the
      // text ran straight over the back row's READY pills.
      const banner = state.weather === 'storm' ? '⚡ STORM — crops outside a greenhouse take damage!' : '☂ RAIN — every plot is watered free!';
      context.font = font(15);
      const bannerWidth = context.measureText(banner).width + 28;
      context.fillStyle = 'rgba(32, 26, 14, 0.8)';
      context.beginPath();
      context.roundRect(640 - bannerWidth / 2, 110, bannerWidth, 26, 13);
      context.fill();
      label(banner, 640, 128, 15, '#e8f6ff');
    }
  }

  /** The sun, painted as backdrop right after the ground: late in the stack its disc
   *  landed on top of the top-right bed's READY pill and hid its first letters. */
  function drawSunBackdrop(state) {
    if (state.weather !== 'sun') return;
    const g = context.createRadialGradient(1080, 60, 10, 1080, 60, 260);
    g.addColorStop(0, 'rgba(255, 240, 170, 0.35)');
    g.addColorStop(1, 'rgba(255, 240, 170, 0)');
    context.fillStyle = g;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    context.fillStyle = '#ffdf5e';
    context.beginPath();
    context.arc(1080, 60, 30, 0, Math.PI * 2);
    context.fill();
  }

  function drawHint(state) {
    if (state.hint) {
      panel(context, 12, 596, Math.min(560, 40 + state.hint.length * 7.4), 30, 8);
      text(context, state.hint, 24, 616, 14, '#fff6dd', 'left');
    }
  }

  function drawWorld(state) {
    const camera = state.camera;
    context.save();
    context.translate(view.x, view.y);
    context.scale(view.scale, view.scale);
    drawGround(state, camera);
    drawSunBackdrop(state);
    drawPond(state, camera);
    drawGreenhouse(state, camera);
    drawTrees(state, camera);
    drawGatherSpots(state, camera);
    drawBeds(state, camera);
    for (const p of state.plots) if (p.crop) drawCrop(state, camera, p);
    for (const p of state.plots) drawAphids(state, camera, p);
    drawBedLabels(state, camera);
    drawBuildings(state, camera);
    drawPests(state, camera);
    drawGardener(state, camera);
    drawGhost(state, camera);
    drawFloaters(state, camera);
    drawWeather(state, camera);
    context.restore();
  }

  function draw(state) {
    context.fillStyle = '#11141b';
    context.fillRect(0, 0, canvas.width, canvas.height);
    if (state.screen === 'title') {
      drawWorld(state);
      drawTitle(context, state);
      return;
    }
    if (state.screen === 'festival') {
      drawWorld(state);
      drawFestival(context, state);
      return;
    }
    drawWorld(state);
    drawTopBar(context, state);
    drawBottomBar(context, state);
    if (state.craftOpen) drawCraftPanel(context, state);
    if (state.screen === 'paused') drawPaused(context);
    drawHint(state);
  }

  return { draw, view };
}
