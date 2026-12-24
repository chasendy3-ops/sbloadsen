import * as THREE from 'three';

export const isTouch =
  window.matchMedia('(pointer: coarse)').matches || location.search.includes('touch=1');

// Tombol layar meniru keyboard, jadi logika game lama tetap dipakai
function send(type, code, key, extra = {}) {
  document.body.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true, ...extra }));
}

const CSS = `
body.touch{touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;height:100dvh}
body.touch .inventory,body.touch .inventory2{display:none}
body.touch #key-image-container{left:8px;top:8px;bottom:auto}
body.touch .note{bottom:auto;top:56px;white-space:nowrap}
.m{position:fixed;touch-action:none;z-index:2000;color:#d7ecec;font:bold 14px 'Courier New',monospace}
.mbtn{width:62px;height:62px;border-radius:50%;border:2px solid #91acad;background:rgba(10,20,22,.55);display:flex;align-items:center;justify-content:center;text-align:center}
.mbtn:active,.mbtn.on{background:rgba(145,172,173,.6)}
#look{inset:0;z-index:900}
#stick{left:calc(20px + env(safe-area-inset-left));bottom:calc(20px + env(safe-area-inset-bottom));width:130px;height:130px;border-radius:50%;border:2px solid #91acad;background:rgba(10,20,22,.4)}
#knob{position:absolute;left:37px;top:37px;width:56px;height:56px;border-radius:50%;background:rgba(183,210,211,.75)}
#acts{right:calc(16px + env(safe-area-inset-right));bottom:calc(16px + env(safe-area-inset-bottom));display:grid;grid-template-columns:repeat(2,62px);gap:12px}
#fs{right:calc(10px + env(safe-area-inset-right));top:8px;width:44px;height:44px}
#pad{left:50%;bottom:8px;transform:translateX(-50%);display:none;grid-template-columns:repeat(3,56px);gap:6px}
#pad .mbtn{width:56px;height:44px;border-radius:8px;background:rgba(0,0,0,.85)}
#again{left:50%;top:70%;transform:translateX(-50%);padding:14px 28px;border:2px solid #f55;background:#200;border-radius:8px;display:none}
#rotate{left:50%;top:104px;transform:translateX(-50%);pointer-events:none;white-space:nowrap;display:none}
@media (orientation:portrait){#rotate{display:block}}
`;

function el(id, cls, parent = document.body, text = '') {
  const d = document.createElement('div');
  d.id = id;
  d.className = cls;
  d.textContent = text;
  parent.appendChild(d);
  return d;
}

export function setupMobile({ camera, controls, interactions, audio }) {
  if (!isTouch) return { update() {}, gameOver() {} };

  document.body.classList.add('touch');
  document.head.appendChild(document.createElement('style')).textContent = CSS;
  const note = document.getElementById('key-collect-note');
  if (note) note.textContent = 'Tekan "Ambil" untuk mengambil kartu';
  const doorNote = document.getElementById('door-open-note');
  if (doorNote) doorNote.textContent = 'Cari perangkat, lalu tekan "Akses"';

  // --- Geser layar untuk melihat sekeliling ---
  const look = el('look', 'm');
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  let lookId = null, lx = 0, ly = 0;
  look.addEventListener('pointerdown', (e) => {
    if (lookId !== null) return;
    lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
    look.setPointerCapture(lookId);
  });
  look.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookId) return;
    euler.setFromQuaternion(camera.quaternion);
    euler.y -= (e.clientX - lx) * 0.005;
    euler.x = THREE.MathUtils.clamp(euler.x - (e.clientY - ly) * 0.005, -1.4, 1.4);
    euler.z = 0;
    camera.quaternion.setFromEuler(euler);
    lx = e.clientX; ly = e.clientY;
  });
  const endLook = (e) => { if (e.pointerId === lookId) lookId = null; };
  look.addEventListener('pointerup', endLook);
  look.addEventListener('pointercancel', endLook);

  // --- Joystick analog ---
  const stick = el('stick', 'm');
  const knob = el('knob', '', stick);
  let stickId = null;
  const move = (e) => {
    if (e.pointerId !== stickId) return;
    const r = stick.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / 50;
    let y = (e.clientY - r.top - r.height / 2) / 50;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    knob.style.transform = `translate(${x * 40}px,${y * 40}px)`;
    const dead = len < 0.15;
    controls.analog.x = dead ? 0 : x;
    controls.analog.y = dead ? 0 : y;
  };
  const release = () => {
    stickId = null;
    knob.style.transform = '';
    controls.analog.x = controls.analog.y = 0;
  };
  stick.addEventListener('pointerdown', (e) => {
    if (stickId !== null) return;
    stickId = e.pointerId;
    stick.setPointerCapture(stickId);
    move(e);
  });
  stick.addEventListener('pointermove', move);
  stick.addEventListener('pointerup', (e) => { if (e.pointerId === stickId) release(); });
  stick.addEventListener('pointercancel', release);
  window.addEventListener('blur', release);

  // --- Tombol aksi ---
  const acts = el('acts', 'm');
  const button = (parent, label, code, key) => {
    const b = el('', 'm mbtn', parent, label);
    b.style.position = 'static';
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      send('keydown', code, key);
      send('keyup', code, key);
    });
  };
  button(acts, 'Ambil', 'KeyC', 'c');
  button(acts, 'Akses', 'KeyE', 'e');
  button(acts, 'Senter', 'KeyF', 'f');
  button(acts, 'Lompat', 'Space', ' ');

  // --- Papan angka untuk kata sandi pintu ---
  const pad = el('pad', 'm');
  ['1', '2', '3', '4', '5', '6', '7', '8', '9'].forEach((n) => button(pad, n, 'Digit' + n, n));
  button(pad, 'Hapus', 'Backspace', 'Backspace');
  button(pad, '0', 'Digit0', '0');
  button(pad, 'OK', 'Enter', 'Enter');
  el('', '', pad);
  button(pad, 'Tutup', 'KeyQ', 'q');

  // --- Layar penuh + kunci lanskap ---
  el('fs', 'm mbtn', document.body, '⛶').addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) return await document.exitFullscreen();
      await document.documentElement.requestFullscreen();
      await screen.orientation.lock('landscape');
    } catch { /* tidak semua browser mendukung */ }
  });

  el('rotate', 'm', document.body, 'Putar HP ke posisi mendatar');
  const again = el('again', 'm', document.body, 'Main lagi');
  again.addEventListener('pointerdown', () => location.reload());

  // Buka kunci audio pada sentuhan pertama
  document.addEventListener('pointerdown', () => audio.listener.context.resume(), { once: true });

  return {
    update() {
      const typing = interactions.isInteracting;
      pad.style.display = typing ? 'grid' : 'none';
      stick.style.visibility = acts.style.visibility = typing ? 'hidden' : 'visible';
      if (typing) release();
    },
    gameOver() {
      // Muncul setelah tulisan GAME OVER
      setTimeout(() => { again.style.display = 'block'; }, 2200);
    }
  };
}
