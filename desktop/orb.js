"use strict";
// Render in the same design units as orb-layered.html: shell radius = 149.
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const tau = Math.PI * 2;
function disk(x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    ctx.fillStyle = fill;
    ctx.fill();
}
function field(x, y, r, stops) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (const [s, c] of stops)
        g.addColorStop(s, c);
    disk(x, y, r, g);
}
const preview = new URLSearchParams(location.search).get('character');
let character = 'fairy';
function select(value) {
    if (value !== 'fairy' && value !== 'youkai')
        return;
    character = value;
    canvas.setAttribute('aria-label', `${value} 悬浮眼球，按住拖动`);
    if (!preview)
        localStorage.setItem('character', value);
    draw(reduced.matches ? 0 : performance.now());
}
// Eyelids mask only the eyeball. The shell and its rotating markings stay round.
const blinkLength = 330;
let blinkStart = -Infinity, nextBlink = performance.now() + 1600;
function eyelidClosure(now) {
    if (!reduced.matches && now >= nextBlink) {
        blinkStart = now;
        nextBlink = now + 3400 + Math.random() * 2000;
    }
    const age = now - blinkStart;
    if (age < 0 || age >= blinkLength)
        return 0;
    const x = age < 105 ? age / 105 : age < 140 ? 1 : 1 - (age - 140) / (blinkLength - 140);
    return x * x * (3 - 2 * x);
}
function beginEye(c) {
    ctx.save();
    if (c <= 0)
        return;
    // Two quadratic lid edges converge on the same gently bowed seam.
    const top = 30 * c - 310 * (1 - c), bottom = 30 * c + 310 * (1 - c);
    ctx.beginPath();
    ctx.moveTo(-142, 0);
    ctx.quadraticCurveTo(0, top, 142, 0);
    ctx.quadraticCurveTo(0, bottom, -142, 0);
    ctx.closePath();
    ctx.clip();
}
function endEye(c) {
    ctx.restore();
    if (c < .85)
        return;
    ctx.save();
    ctx.globalAlpha = (c - .85) / .15;
    ctx.strokeStyle = character === 'fairy' ? '#5785af' : '#c07192';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-85, 9.6);
    ctx.quadraticCurveTo(0, 20.4, 85, 9.6);
    ctx.stroke();
    ctx.restore();
}
// Gaze lives inside the stationary sclera and lid clip. The glint inherits
// this transform plus its original iris pulse; the shell has neither.
const gaze = { x: 0, y: 0, tx: 0, ty: 0, time: performance.now() };
function beginIris(sclera, iris) {
    const now = performance.now(), mix = 1 - Math.exp(-Math.max(0, now - gaze.time) / 78);
    gaze.time = now;
    gaze.x += (gaze.tx - gaze.x) * mix;
    gaze.y += (gaze.ty - gaze.y) * mix;
    const travel = Math.max(0, Math.min(24, sclera - iris - 4));
    if (!reduced.matches)
        ctx.translate(travel * gaze.x, travel * .8 * gaze.y);
}
function drawYoukai(phase, pulse, closure) {
    field(0, 0, 211, [[0, '#6d1538'], [.65, '#9f2553'], [.73, 'rgba(243,77,126,.44)'], [1, 'rgba(122,9,63,0)']]);
    field(0, 0, 149, [[0, '#951e49'], [.73, '#af3156'], [.975, '#863049'], [1, '#fcb2c5']]);
    // Nine concave petals: the outline meets itself after a ninth-turn per cycle.
    ctx.save();
    ctx.rotate(-Math.PI / 2 + phase / 9);
    ctx.beginPath();
    ctx.moveTo(132, 0);
    for (let i = 0; i < 9; i++) {
        const a = tau * (i + .5) / 9, b = tau * (i + 1) / 9;
        ctx.quadraticCurveTo(78 * Math.cos(a), 78 * Math.sin(a), 132 * Math.cos(b), 132 * Math.sin(b));
    }
    ctx.closePath();
    ctx.fillStyle = '#601631';
    ctx.fill();
    ctx.restore();
    beginEye(closure);
    const sclera = 99 + 3 * pulse(0), mid = 1 + .05 * pulse(.42);
    field(0, 0, sclera + 7, [[0, '#fbeff3'], [.93, '#ffdae6'], [1, 'rgba(250,154,187,0)']]);
    disk(0, 0, sclera, '#f8e9ef');
    const iris = 69 + 3 * pulse(.22);
    beginIris(sclera, iris);
    field(0, 0, iris, [[0, '#c77a9f'], [.96, '#d996ae'], [1, '#efbacc']]);
    field(0, 0, 50 * mid, [[0, '#9d3265'], [.94, '#ae4177'], [1, '#f7cfdc']]);
    field(0, 0, 34 + 2 * pulse(.79), [[0, '#430f2d'], [.55, '#4a1030'], [1, '#641a40']]);
    // Intersecting circular arcs form the crescent without erasing the iris beneath it.
    ctx.save();
    ctx.scale(mid, mid);
    ctx.translate(32, 36);
    field(0, 0, 28, [[0, 'rgba(255,220,235,.54)'], [.62, 'rgba(255,199,222,.28)'], [1, 'rgba(240,144,180,0)']]);
    ctx.rotate(-.65);
    const r = 20, shift = 11, angle = Math.acos(shift / (2 * r));
    ctx.beginPath();
    ctx.arc(0, 0, r, -angle, angle, true);
    ctx.arc(shift, 0, r, Math.PI - angle, Math.PI + angle);
    ctx.closePath();
    ctx.fillStyle = '#fff4f8';
    ctx.fill();
    ctx.restore();
    endEye(closure);
}
function draw(ms) {
    const w = Math.round(innerWidth * devicePixelRatio), h = Math.round(innerHeight * devicePixelRatio);
    if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
    }
    const scale = Math.min(w, h) / (3 * 149), phase = (ms % 4200) / 4200 * tau;
    const pulse = (lag) => .76 * Math.cos(phase * 3 - lag) + .24 * Math.cos(phase * 4 - lag);
    ctx.resetTransform();
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(scale, 0, 0, scale, w / 2, h / 2);
    const closure = eyelidClosure(performance.now());
    if (character === 'youkai') {
        drawYoukai(phase, pulse, closure);
        return;
    }
    for (let j = 0; j < 40; j++) {
        const a = j * tau / 40, r = 140 + 4 * Math.sin(4 * a + phase), spread = 65 + 8 * Math.cos(7 * a - phase);
        field(r * Math.cos(a), r * Math.sin(a), spread, [[0, 'rgba(38,124,211,.45)'], [.45, 'rgba(14,80,160,.25)'], [1, 'rgba(0,25,81,0)']]);
    }
    field(0, 0, 149, [[0, '#12365c'], [.73, '#0a3067'], [.94, '#103e76'], [.979, '#144578'], [.985, '#5289b8'], [1, '#3475b2']]);
    ctx.save();
    ctx.rotate(.05 + phase / 4);
    ctx.fillStyle = '#092c5f';
    ctx.fillRect(-94, -94, 188, 188);
    disk(0, 0, 106, '#092c5f');
    ctx.restore();
    beginEye(closure);
    const white = 94 + 4 * pulse(0), iris = 67 + 3.3 * pulse(.22), mid = 1 + .054 * pulse(.42), pupil = 39 + 2.2 * pulse(.79);
    field(0, 0, white + 12, [[0, '#c3dfef'], [.86, '#b0d8ff'], [.93, 'rgba(74,144,208,.45)'], [1, 'rgba(30,94,162,0)']]);
    field(0, 0, white, [[0, '#eee1df'], [.96, '#eadbdf'], [1, '#d5e2ed']]);
    beginIris(white, iris);
    field(0, 0, iris, [[0, '#91b4dc'], [.93, '#9bbde2'], [1, '#c3d4e4']]);
    field(0, 0, 50 * mid, [[0, '#346fad'], [.94, '#3279b6'], [1, '#b4d4ee']]);
    field(0, 0, pupil, [[0, '#104580'], [.89, '#0b3c71'], [1, '#194f86']]);
    ctx.save();
    ctx.scale(mid, mid);
    field(22, 35, 35, [[0, '#fff0e9'], [.52, '#ece5e7'], [.66, 'rgba(153,206,247,.82)'], [1, 'rgba(65,146,224,0)']]);
    field(22, 35, 20.5, [[0, '#f5e6e1'], [.91, '#f2e3df'], [1, '#dce2e9']]);
    ctx.restore();
    endEye(closure);
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let timer = 0;
function schedule() { clearInterval(timer); draw(0); if (!document.hidden && !reduced.matches)
    timer = window.setInterval(() => draw(performance.now()), 1000 / 30); }
select(preview ?? localStorage.getItem('character') ?? 'fairy');
schedule();
reduced.onchange = schedule;
document.onvisibilitychange = schedule;
window.onresize = () => draw(reduced.matches ? 0 : performance.now());
if (typeof __TAURI__ !== 'undefined') {
    void __TAURI__.event.listen('orb-gaze', ({ payload }) => {
        if (!Array.isArray(payload) || payload.length !== 2 || !payload.every(Number.isFinite))
            return;
        gaze.tx = payload[0] / 100;
        gaze.ty = payload[1] / 100;
    }).catch(console.error);
}
else {
    window.addEventListener('pointermove', e => {
        const x = e.clientX - innerWidth / 2, y = e.clientY - innerHeight / 2;
        const d = Math.hypot(x, y, Math.min(innerWidth, innerHeight) * .6);
        gaze.tx = x / d;
        gaze.ty = y / d;
    });
}
let press;
canvas.onpointerdown = e => {
    if (e.button !== 0 || !e.isPrimary || Math.hypot(e.clientX - innerWidth / 2, e.clientY - innerHeight / 2) > Math.min(innerWidth, innerHeight) / 3)
        return;
    press = { id: e.pointerId, x: e.screenX, y: e.screenY };
    canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = e => {
    if (press?.id !== e.pointerId || Math.hypot(e.screenX - press.x, e.screenY - press.y) < 5)
        return;
    press = undefined;
    canvas.releasePointerCapture(e.pointerId);
    if (typeof __TAURI__ !== 'undefined')
        void __TAURI__.window.getCurrentWindow().startDragging().catch(console.error);
};
canvas.onpointerup = e => {
    if (press?.id !== e.pointerId)
        return;
    press = undefined;
    if (typeof __TAURI__ !== 'undefined')
        void __TAURI__.core.invoke('open_panel').catch(console.error);
};
canvas.onpointercancel = canvas.onlostpointercapture = () => { press = undefined; };
if (typeof __TAURI__ !== 'undefined')
    void __TAURI__.event.listen('character-change', e => select(e.payload)).catch(console.error);
let manualFrame = 0;
canvas.oncontextmenu = e => { e.preventDefault(); blinkNow(); };
if (typeof __TAURI__ !== 'undefined')
    void __TAURI__.event.listen('blink-now', () => blinkNow()).catch(console.error);
function blinkNow() {
    blinkStart = performance.now();
    nextBlink = blinkStart + 4000;
    // Reduced motion disables automatic blinking; an explicit preview still works.
    if (reduced.matches) {
        cancelAnimationFrame(manualFrame);
        const previewBlink = () => { draw(0); if (performance.now() - blinkStart < blinkLength)
            manualFrame = requestAnimationFrame(previewBlink); };
        previewBlink();
    }
}
;
