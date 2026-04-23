/* ══════════════════════════════════════════════════
   NEUROSCAN — SHARED UTILITIES
   Auth · Toast · Storage · Voice · PDF · Charts
══════════════════════════════════════════════════ */

// ── JWT-style Auth ────────────────────────────────
const Auth = (() => {
  const KEY_TOKEN = 'ns_token';
  const KEY_USER  = 'ns_user';

  // Demo users (in a real app this would be server-side)
  const DEMO_USERS = [
    { id: 'u1', name: 'Dr. Sarah Chen',    email: 'user@neuroscan.ai',   password: 'user123',  role: 'user',  avatar: 'SC' },
    { id: 'u2', name: 'Admin NeuraScan',   email: 'admin@neuroscan.ai',  password: 'admin123', role: 'admin', avatar: 'AN' },
    { id: 'u3', name: 'vtu23713',          email: 'vtu232713@veltech.edu.in', password: 'vtu123', role: 'user', avatar: 'VT' },
  ];

  // Minimal JWT-like token (base64 encoded payload)
  function makeToken(user) {
    const payload = { id: user.id, role: user.role, exp: Date.now() + 24 * 60 * 60 * 1000 };
    return btoa(JSON.stringify(payload));
  }
  function parseToken(token) {
    try { return JSON.parse(atob(token)); } catch { return null; }
  }

  return {
    login(email, password) {
      const user = DEMO_USERS.find(u => u.email === email && u.password === password);
      if (!user) return { ok: false, error: 'Invalid credentials' };
      const token = makeToken(user);
      localStorage.setItem(KEY_TOKEN, token);
      localStorage.setItem(KEY_USER, JSON.stringify({ id:user.id, name:user.name, email:user.email, role:user.role, avatar:user.avatar }));
      return { ok: true, user, token };
    },
    logout() {
      localStorage.removeItem(KEY_TOKEN);
      localStorage.removeItem(KEY_USER);
      window.location.href = 'login.html';
    },
    getUser() {
      try { return JSON.parse(localStorage.getItem(KEY_USER)); } catch { return null; }
    },
    getToken() { return localStorage.getItem(KEY_TOKEN); },
    isValid() {
      const token = this.getToken();
      if (!token) return false;
      const payload = parseToken(token);
      return payload && payload.exp > Date.now();
    },
    requireAuth(requiredRole = null) {
      if (!this.isValid()) { window.location.href = 'login.html'; return null; }
      const user = this.getUser();
      if (requiredRole && user.role !== requiredRole) { window.location.href = 'dashboard.html'; return null; }
      return user;
    },
    requireGuest() {
      if (this.isValid()) {
        const u = this.getUser();
        window.location.href = u.role === 'admin' ? 'admin.html' : 'dashboard.html';
      }
    }
  };
})();

// ── Local Scan History ────────────────────────────
const History = (() => {
  const KEY = 'ns_history';

  function getAll() {
    try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
  }
  function save(entry) {
    const hist = getAll();
    hist.unshift({ ...entry, id: 'scan_' + Date.now(), timestamp: new Date().toISOString() });
    if (hist.length > 50) hist.splice(50);
    localStorage.setItem(KEY, JSON.stringify(hist));
    return hist[0];
  }
  function getStats() {
    const all = getAll();
    const tumorCount   = all.filter(s => s.hasTumor).length;
    const noTumorCount = all.length - tumorCount;
    const avgConf = all.length ? (all.reduce((a,b) => a + (b.confidence||0), 0) / all.length * 100).toFixed(1) : 0;
    const classes = {};
    all.forEach(s => { classes[s.diagClass] = (classes[s.diagClass]||0) + 1; });
    return { total: all.length, tumorCount, noTumorCount, avgConf, classes };
  }
  return { getAll, save, getStats };
})();

// ── Toast Notifications ───────────────────────────
const Toast = (() => {
  function ensure() {
    let c = document.getElementById('toast-container');
    if (!c) { c = document.createElement('div'); c.id = 'toast-container'; document.body.appendChild(c); }
    return c;
  }
  function show(msg, type = 'info', duration = 4000) {
    const icons = {
      success: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>`,
      error:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
      info:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
      warning: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/></svg>`,
    };
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.innerHTML = icons[type] + `<span>${msg}</span>`;
    ensure().appendChild(t);
    setTimeout(() => t.remove(), duration + 300);
  }
  return { show, success: m => show(m,'success'), error: m => show(m,'error'), info: m => show(m,'info'), warn: m => show(m,'warning') };
})();

// ── Voice Explanation (Web Speech API) ───────────
const Voice = (() => {
  let utterance = null;
  let speaking  = false;

  function speak(text, onStart, onEnd) {
    if (!('speechSynthesis' in window)) { Toast.warn('Voice not supported in this browser'); return; }
    stop();
    utterance = new SpeechSynthesisUtterance(text);
    utterance.rate  = 0.95;
    utterance.pitch = 1.0;
    utterance.lang  = 'en-US';
    const voices = speechSynthesis.getVoices();
    const preferred = voices.find(v => v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('Karen'));
    if (preferred) utterance.voice = preferred;
    utterance.onstart = () => { speaking = true; onStart && onStart(); };
    utterance.onend   = () => { speaking = false; onEnd   && onEnd();   };
    utterance.onerror = () => { speaking = false; onEnd   && onEnd();   };
    speechSynthesis.speak(utterance);
  }

  function stop() {
    if (speechSynthesis.speaking) speechSynthesis.cancel();
    speaking = false;
  }

  function buildResultText(result) {
    const conf = Math.round(result.confidence * 100);
    if (!result.hasTumor) {
      return `Analysis complete. The MRI scan shows no signs of a brain tumor. The model is ${conf} percent confident in this result. No abnormal regions were detected. However, please consult a qualified radiologist for final diagnosis.`;
    }
    const loc = result.location || 'the analyzed region';
    return `Analysis complete. The model has detected a ${result.diagClass} with ${conf} percent confidence. An abnormal region was identified in ${loc}. The classification breakdown shows the highest probability for ${result.diagClass}. This result should be reviewed by a certified neuroradiologist for clinical confirmation. Early detection is key — please schedule a follow-up immediately.`;
  }

  return { speak, stop, buildResultText, isSpeaking: () => speaking };
})();

// ── Grad-CAM Heatmap (simulated on canvas) ────────
const Heatmap = (() => {
  function draw(canvas, img, seedX, seedY, intensity = 0.75) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Draw base image
    ctx.drawImage(img, 0, 0, W, H);

    // Create heatmap overlay
    const offscreen = document.createElement('canvas');
    offscreen.width = W; offscreen.height = H;
    const oc = offscreen.getContext('2d');

    // Multiple gaussian blobs to simulate activation map
    const blobs = [
      { x: seedX * W,       y: seedY * H,        r: W * 0.18, a: intensity },
      { x: seedX * W + 20,  y: seedY * H - 15,   r: W * 0.10, a: intensity * 0.6 },
      { x: seedX * W - 15,  y: seedY * H + 20,   r: W * 0.08, a: intensity * 0.4 },
    ];

    blobs.forEach(b => {
      const grd = oc.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      grd.addColorStop(0,   `rgba(255,  50,  50, ${b.a})`);
      grd.addColorStop(0.3, `rgba(255, 165,   0, ${b.a * 0.7})`);
      grd.addColorStop(0.6, `rgba(255, 255,   0, ${b.a * 0.3})`);
      grd.addColorStop(1,   `rgba(  0,   0, 255, 0)`);
      oc.fillStyle = grd;
      oc.fillRect(0, 0, W, H);
    });

    // Composite
    ctx.globalAlpha = 0.6;
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(offscreen, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    // Border
    ctx.strokeStyle = 'rgba(248,113,113,0.7)';
    ctx.lineWidth = 2;
    const bx = blobs[0].x, by = blobs[0].y, br = blobs[0].r;
    ctx.beginPath();
    ctx.arc(bx, by, br * 0.6, 0, Math.PI * 2);
    ctx.stroke();

    // Label
    ctx.fillStyle = 'rgba(248,113,113,0.9)';
    ctx.font = 'bold 11px DM Mono, monospace';
    ctx.fillText('▲ ANOMALY', bx - 38, by - br * 0.62 - 6);
  }

  return { draw };
})();

// ── PDF Report Generator ──────────────────────────
const PDFReport = (() => {
  function generate(result, scanDataURL) {
    // Build an HTML report and print it
    const conf     = Math.round(result.confidence * 100);
    const dateStr  = new Date().toLocaleString();
    const tumorBadge = result.hasTumor
      ? `<span style="color:#f87171;font-weight:800;">⚠ ${result.diagClass} Detected</span>`
      : `<span style="color:#34d399;font-weight:800;">✓ No Tumor Found</span>`;

    const breakdownRows = (result.probabilities || [])
      .map((p, i) => {
        const labels = ['Glioma','Meningioma','Pituitary','No Tumor'];
        const pct = (p * 100).toFixed(1);
        return `<tr><td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;">${labels[i]}</td>
                    <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;">
                      <div style="background:#e5e7eb;border-radius:4px;height:8px;overflow:hidden;">
                        <div style="width:${pct}%;height:8px;background:#0369a1;border-radius:4px;"></div>
                      </div>
                    </td>
                    <td style="padding:8px 12px;border-bottom:1px solid #e5e7eb;font-weight:600;">${pct}%</td></tr>`;
      }).join('');

    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8">
    <title>NeuroScan Report — ${dateStr}</title>
    <style>
      body{font-family:Arial,sans-serif;margin:0;padding:0;color:#111;}
      .header{background:linear-gradient(135deg,#0f172a,#1e3a8a);color:#fff;padding:30px 40px;}
      .logo{font-size:22px;font-weight:900;letter-spacing:-0.5px;}
      .logo span{color:#06b6d4;}
      .header h1{margin:8px 0 4px;font-size:16px;font-weight:400;opacity:0.7;}
      .content{padding:32px 40px;}
      .section-title{font-size:11px;text-transform:uppercase;letter-spacing:1.5px;color:#6b7280;margin-bottom:12px;border-bottom:1px solid #e5e7eb;padding-bottom:6px;}
      .result-box{background:#f9fafb;border:2px solid ${result.hasTumor ? '#fca5a5' : '#6ee7b7'};border-radius:12px;padding:20px;margin-bottom:24px;}
      table{width:100%;border-collapse:collapse;font-size:13px;}
      th{background:#f3f4f6;padding:8px 12px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#6b7280;}
      .footer{margin-top:32px;padding:20px 40px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:11px;color:#9ca3af;}
    </style></head><body>
    <div class="header">
      <div class="logo">Neuro<span>Scan</span> AI</div>
      <h1>Brain Tumor Detection Report</h1>
      <div style="font-size:12px;opacity:0.6;margin-top:6px;">Generated: ${dateStr}</div>
    </div>
    <div class="content">
      <p class="section-title">Diagnosis Summary</p>
      <div class="result-box">
        <div style="font-size:24px;font-weight:800;margin-bottom:8px;">${tumorBadge}</div>
        <div style="font-size:13px;color:#374151;">Confidence Score: <strong>${conf}%</strong> &nbsp;|&nbsp; Scan Mode: ${result.mode || 'Standard'} &nbsp;|&nbsp; Inference Time: ${result.inferenceTime || '—'}</div>
      </div>
      <p class="section-title">Classification Breakdown</p>
      <table><thead><tr><th>Class</th><th style="width:55%">Distribution</th><th>Score</th></tr></thead>
      <tbody>${breakdownRows}</tbody></table>
      ${scanDataURL ? `<div style="margin-top:24px;"><p class="section-title">Uploaded Scan</p><img src="${scanDataURL}" style="max-width:280px;border-radius:8px;border:1px solid #e5e7eb;"/></div>` : ''}
      ${result.hasTumor ? `<div style="margin-top:24px;background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;padding:14px;font-size:13px;"><strong>⚠ Clinical Note:</strong> This AI-generated result is for research purposes only and requires confirmation by a certified neuroradiologist.</div>` : ''}
    </div>
    <div class="footer">NeuroScan AI Research Project · Model: ResNet-50 CNN · Dataset: Brain Tumor MRI (Kaggle) · This report is not a substitute for professional medical diagnosis.</div>
    </body></html>`;

    const win = window.open('', '_blank');
    win.document.write(html);
    win.document.close();
    setTimeout(() => win.print(), 600);
  }

  return { generate };
})();

// ── Chart Helpers (uses Chart.js if loaded) ───────
const Charts = (() => {
  const defaults = {
    color:     '#06b6d4',
    gridColor: 'rgba(6,182,212,0.08)',
    textColor: '#7ba3c0',
    font:      'Outfit',
  };

  function applyDefaults(Chart) {
    Chart.defaults.color                       = defaults.textColor;
    Chart.defaults.borderColor                 = defaults.gridColor;
    Chart.defaults.font.family                 = defaults.font;
    Chart.defaults.plugins.legend.display      = false;
    Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(7,21,37,0.95)';
    Chart.defaults.plugins.tooltip.borderColor = 'rgba(6,182,212,0.3)';
    Chart.defaults.plugins.tooltip.borderWidth = 1;
    Chart.defaults.plugins.tooltip.titleColor  = '#e2f0fb';
    Chart.defaults.plugins.tooltip.bodyColor   = '#7ba3c0';
    Chart.defaults.plugins.tooltip.padding     = 10;
  }

  function lineChart(canvas, labels, data, label = 'Value') {
    if (!window.Chart) return null;
    applyDefaults(window.Chart);
    return new Chart(canvas, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label, data,
          borderColor: defaults.color,
          backgroundColor: 'rgba(6,182,212,0.07)',
          pointBackgroundColor: defaults.color,
          pointRadius: 4, pointHoverRadius: 6,
          borderWidth: 2, tension: 0.4, fill: true,
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        scales: {
          x: { grid: { color: defaults.gridColor }, ticks: { font: { size: 11 } } },
          y: { grid: { color: defaults.gridColor }, ticks: { font: { size: 11 } } },
        }
      }
    });
  }

  function doughnutChart(canvas, labels, data, colors) {
    if (!window.Chart) return null;
    applyDefaults(window.Chart);
    return new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{ data, backgroundColor: colors, borderWidth: 0, hoverOffset: 6 }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        cutout: '68%',
        plugins: { legend: { display: true, position: 'bottom', labels: { padding: 14, font: { size: 11 }, color: defaults.textColor } } }
      }
    });
  }

  function barChart(canvas, labels, data) {
    if (!window.Chart) return null;
    applyDefaults(window.Chart);
    return new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: [
            'rgba(248,113,113,0.7)', 'rgba(251,191,36,0.7)',
            'rgba(129,140,248,0.7)', 'rgba(52,211,153,0.7)'
          ],
          borderRadius: 6, borderWidth: 0,
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        scales: {
          x: { grid: { display: false }, ticks: { font: { size: 11 } } },
          y: { grid: { color: defaults.gridColor }, beginAtZero: true, ticks: { font: { size: 11 } } },
        }
      }
    });
  }

  return { lineChart, doughnutChart, barChart };
})();

// ── Inference Engine (mock) ───────────────────────
const Inference = (() => {
  const CLASS_CONFIG = [
    { label: 'Glioma',     color: '#f87171', location: 'the left frontal lobe' },
    { label: 'Meningioma', color: '#fbbf24', location: 'the right temporal region' },
    { label: 'Pituitary',  color: '#818cf8', location: 'the pituitary gland region' },
    { label: 'No Tumor',   color: '#34d399', location: null },
  ];

  function normalizeClassName(value) {
    const raw = String(value || '').trim();
    const classMap = {
      glioma: 'Glioma',
      'glioma tumor': 'Glioma',
      meningioma: 'Meningioma',
      'meningioma tumor': 'Meningioma',
      pituitary: 'Pituitary',
      'pituitary tumor': 'Pituitary',
      no_tumor: 'No Tumor',
      'no tumor': 'No Tumor',
      'no tumor found': 'No Tumor'
    };
    return classMap[raw.toLowerCase()] || raw;
  }

  function normalizeProbabilities(probabilities) {
    if (Array.isArray(probabilities)) {
      return probabilities.map(value => {
        const num = Number(value);
        return Number.isFinite(num) ? (num > 1 ? num / 100 : num) : 0;
      });
    }

    if (!probabilities || typeof probabilities !== 'object') {
      return [0, 0, 0, 0];
    }

    const keyMap = [
      ['Glioma Tumor', 'Glioma', 'glioma'],
      ['Meningioma Tumor', 'Meningioma', 'meningioma'],
      ['Pituitary Tumor', 'Pituitary', 'pituitary'],
      ['No Tumor', 'No Tumor Found', 'no_tumor']
    ];

    return keyMap.map(keys => {
      const matchedKey = keys.find(key => Object.prototype.hasOwnProperty.call(probabilities, key));
      const value = matchedKey ? Number(probabilities[matchedKey]) : 0;
      return Number.isFinite(value) ? (value > 1 ? value / 100 : value) : 0;
    });
  }

  const LOADING_STEPS = [
    { label: 'Initializing model weights…',   pct: 10 },
    { label: 'Preprocessing MRI scan…',       pct: 24 },
    { label: 'Running forward pass (L1–10)…', pct: 40 },
    { label: 'Deep feature extraction…',      pct: 57 },
    { label: 'Applying attention maps…',      pct: 70 },
    { label: 'Computing Grad-CAM…',           pct: 82 },
    { label: 'Classifying anomalies…',        pct: 93 },
    { label: 'Finalizing results…',           pct: 99 },
  ];

  async function run(file, mode, onStep) {
  const t0 = Date.now();

  try {
    // 🔄 Show loading steps (UI only)
    for (let i = 0; i < LOADING_STEPS.length; i++) {
      const step = LOADING_STEPS[i];
      onStep && onStep(step.label, step.pct, i);
      await new Promise(r => setTimeout(r, 300));
    }

    // 📦 Prepare file
    const formData = new FormData();
    formData.append("file", file);

    // 🌐 CALL BACKEND API
    const response = await fetch("/predict", {
      method: "POST",
      body: formData
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Analysis request failed");
    }

    const elapsed = ((Date.now() - t0) / 1000).toFixed(2) + 's';
    const normalizedClass = normalizeClassName(data.class || data.prediction);

    // 🔥 Convert backend → frontend format
    return {
      diagClass: normalizedClass,
      hasTumor: normalizedClass !== "No Tumor",
      confidence: data.confidence,
      probabilities: normalizeProbabilities(data.probabilities),
      location: "Detected region",
      heatX: 0.5,
      heatY: 0.5,
      mode,
      inferenceTime: elapsed
    };

  } catch (error) {
    console.error(error);
    throw error;
  }
}

  function delay(ms) { return new Promise(r => setTimeout(r, ms)); }

  async function fileSeed(file) {
    return new Promise(resolve => {
      const reader = new FileReader();
      reader.onload = e => {
        const b = new Uint8Array(e.target.result.slice(0, 64));
        resolve(b.reduce((a,v) => a+v, 0));
      };
      reader.readAsArrayBuffer(file);
    });
  }

  return { run, CLASS_CONFIG };
})();

// ── Utility helpers ───────────────────────────────
function fmtBytes(b) {
  if (b < 1024) return b + ' B';
  if (b < 1048576) return (b/1024).toFixed(1)+' KB';
  return (b/1048576).toFixed(2)+' MB';
}
function fmtDate(iso) {
  return new Date(iso).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
}
function qs(sel, ctx = document) { return ctx.querySelector(sel); }
function qsa(sel, ctx = document) { return [...ctx.querySelectorAll(sel)]; }
function on(el, ev, fn) { el && el.addEventListener(ev, fn); }
