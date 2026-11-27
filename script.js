// ── VINYL RECORD + FIRE + BEAT REACT ──
const canvas = document.getElementById('particles');
const ctx    = canvas.getContext('2d');
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let W = 0, H = 0, dpr = 1;
let angle      = 0;
let targetRPM  = 0;
let currentRPM = 0;
let isPlaying  = false;

// ── YouTube IFrame API ──
let ytPlayer = null;
let ytReady  = false;
let beat     = 0;

const ytScript = document.createElement('script');
ytScript.src = 'https://www.youtube.com/iframe_api';
document.head.appendChild(ytScript);

window.onYouTubeIframeAPIReady = function () {
    ytPlayer = new YT.Player('yt-player', {
        videoId: 'xolAPOWtYVE',
        width: '1', height: '1',
        playerVars: { autoplay:0, controls:0, disablekb:1, fs:0, loop:1, playlist:'xolAPOWtYVE' },
        events: {
            onReady: (e) => {
                ytReady = true;
                e.target.setVolume(72);
            },
            onError: (e) => console.warn('YT error:', e.data)
        }
    });
};

function ytPlay() {
    if (!ytReady) { setTimeout(ytPlay, 300); return; }
    ytPlayer.playVideo();
}
function ytPause()       { if (ytReady) ytPlayer.pauseVideo(); }
function ytSetVolume(v)  { if (ytReady) ytPlayer.setVolume(v); }
function ytGetDuration() { return ytReady ? ytPlayer.getDuration() : 0; }
function ytGetTime()     { return ytReady ? ytPlayer.getCurrentTime() : 0; }
function ytSeekTo(sec)   { if (ytReady) ytPlayer.seekTo(sec, true); }

// Beat simulation (sin-based, no analyser needed)
let beatSimTime = 0;
function getBeatEnergy() {
    if (!isPlaying) return 0;
    beatSimTime += 0.016;
    const kick = Math.pow(Math.max(0, Math.sin(beatSimTime * 6.28 * 2.0)), 8);
    const sub  = Math.pow(Math.max(0, Math.sin(beatSimTime * 6.28 * 1.0 + 0.3)), 4) * 0.4;
    return Math.min(kick + sub, 1);
}

// ── Fire state ──
let fireIntensity = 0;

// ── Flames — lightweight, no noise ──
const FLAME_COUNT = 12;
const flames = Array.from({ length: FLAME_COUNT }, (_, i) => ({
    x:       i / (FLAME_COUNT - 1) + (Math.random() - 0.5) * 0.04,
    width:   40 + Math.random() * 60,
    height:  120 + Math.random() * 170,
    speed:   0.5 + Math.random() * 1.2,
    phase:   Math.random() * Math.PI * 2,
    phase2:  Math.random() * Math.PI * 2,
    opacity: 0.18 + Math.random() * 0.2,
}));

// ── Embers ──
const EMBER_COUNT = 25;
const embers = Array.from({ length: EMBER_COUNT }, () => ({
    x:0, y:0, size:0, vx:0, vy:0, life:0, maxLife:0, phase: Math.random()*Math.PI*2,
}));
function resetEmber(e, spread=false) {
    e.x       = 0.05 + Math.random() * 0.9;
    e.y       = spread ? H*(0.6+Math.random()*0.4) : H;
    e.size    = 0.5 + Math.random() * 1.6;
    e.vy      = 0.6 + Math.random() * 1.8;
    e.vx      = (Math.random()-0.5) * 0.6;
    e.maxLife = 80 + Math.random() * 100;
    e.life    = spread ? Math.random()*e.maxLife : 0;
}
embers.forEach(e => resetEmber(e, true));

// ── Dust ──
const DUST = Array.from({ length: 28 }, () => ({
    angle:0, radius:0, speed:0, size:0, alpha:0, drift:0,
}));
function resetDust(d, instant=false) {
    d.radius = 0.28 + Math.random()*0.24;
    d.angle  = Math.random()*Math.PI*2;
    d.speed  = (0.0002+Math.random()*0.0005) * (Math.random()<0.5?1:-1);
    d.size   = 0.4 + Math.random()*1.2;
    d.alpha  = instant ? Math.random()*0.3 : 0;
    d.drift  = (Math.random()-0.5)*0.00012;
}
DUST.forEach(d => resetDust(d, true));

// ── Layout ──
function recordRadius() { return Math.min(W,H)*0.33; }
function cx() { return W*0.5; }
function cy() { return H*0.5; }

function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio||1, 2);
    W   = window.innerWidth;
    H   = window.innerHeight;
    canvas.width  = Math.round(W*dpr);
    canvas.height = Math.round(H*dpr);
    canvas.style.width  = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr,0,0,dpr,0,0);
    offscreen = null; // force vinyl cache rebuild
    embers.forEach(e => resetEmber(e, true));
}

// ── Volume + Seekbar UI ──
const volWrap = document.createElement('div');
volWrap.id = 'vol-wrap';
volWrap.innerHTML = `
    <div id="seek-wrap">
        <span id="time-current">0:00</span>
        <input id="seek-slider" type="range" min="0" max="100" value="0" step="0.1">
        <span id="time-total">0:00</span>
    </div>
    <div id="vol-row">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>
            <path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>
            <path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>
        </svg>
        <input id="vol-slider" type="range" min="0" max="100" value="72" step="1">
    </div>
`;
document.querySelector('.hero').appendChild(volWrap);

function formatTime(sec) {
    if (!sec || isNaN(sec)) return '0:00';
    const m = Math.floor(sec/60), s = Math.floor(sec%60);
    return `${m}:${s.toString().padStart(2,'0')}`;
}

const seekSlider  = document.getElementById('seek-slider');
const timeCurrent = document.getElementById('time-current');
const timeTotal   = document.getElementById('time-total');
let isSeeking = false;

setInterval(() => {
    if (!isPlaying || isSeeking) return;
    const dur = ytGetDuration(), cur = ytGetTime();
    if (dur > 0) {
        seekSlider.value = (cur/dur)*100;
        timeCurrent.textContent = formatTime(cur);
        timeTotal.textContent   = formatTime(dur);
    }
}, 500);

seekSlider.addEventListener('mousedown',  () => { isSeeking = true; });
seekSlider.addEventListener('touchstart', () => { isSeeking = true; }, {passive:true});
seekSlider.addEventListener('input', () => {
    const dur = ytGetDuration();
    if (dur > 0) timeCurrent.textContent = formatTime(dur * seekSlider.value/100);
});
seekSlider.addEventListener('change', () => {
    const dur = ytGetDuration();
    if (dur > 0) ytSeekTo(dur * seekSlider.value/100);
    isSeeking = false;
});
seekSlider.addEventListener('mouseup',  () => { isSeeking = false; });
seekSlider.addEventListener('touchend', () => { isSeeking = false; });
document.getElementById('vol-slider').addEventListener('input', e => {
    ytSetVolume(parseInt(e.target.value));
});

// ── Play/pause ──
document.getElementById('vinyl-btn').addEventListener('click', togglePlay);

function togglePlay() {
    isPlaying = !isPlaying;
    targetRPM = isPlaying ? 33 : 0;
    if (isPlaying) ytPlay(); else ytPause();
}

// ════════════════════════════════
// ── FIRE (lightweight) ──
// ════════════════════════════════
function drawFireLick(flame, time, scaleW, scaleH, alpha) {
    const baseX = flame.x * W;
    const fw    = flame.width * scaleW;
    const fh    = Math.min(flame.height * scaleH * fireIntensity, H*0.52);
    if (fh < 2) return;
    const baseY = H + 4;
    const t     = time * 0.001;
    const sway  = Math.sin(t*1.8*flame.speed + flame.phase)  * fw * 0.18;
    const sway2 = Math.sin(t*2.9*flame.speed + flame.phase2) * fw * 0.10;
    const flicker = Math.sin(t*3.1*flame.speed + flame.phase) * 0.07
                  + Math.sin(t*5.5*flame.speed + flame.phase2) * 0.03;
    const hMod = fh*(0.84+flicker);
    const tipX = baseX+sway, tipY = baseY-hMod, midY = baseY-hMod*0.52;

    ctx.beginPath();
    ctx.moveTo(baseX-fw*0.5, baseY);
    ctx.bezierCurveTo(baseX-fw*0.45+sway2, baseY-hMod*0.18, tipX-fw*0.22, midY, tipX, tipY);
    ctx.bezierCurveTo(tipX+fw*0.14, midY, baseX+fw*0.45+sway2, baseY-hMod*0.22, baseX+fw*0.5, baseY);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, tipY, 0, baseY);
    grad.addColorStop(0,    `rgba(190,15,0,0)`);
    grad.addColorStop(0.18, `rgba(215,25,8,${alpha*0.44})`);
    grad.addColorStop(0.52, `rgba(255,75,8,${alpha})`);
    grad.addColorStop(0.78, `rgba(255,135,18,${alpha*0.92})`);
    grad.addColorStop(1,    `rgba(255,205,75,${alpha*0.52})`);
    ctx.fillStyle = grad;
    ctx.fill();
}

function drawFireCore(flame, time) {
    if (fireIntensity < 0.05) return;
    const baseX = flame.x * W;
    const fw    = flame.width * 0.24;
    const fh    = Math.min(flame.height*0.5*fireIntensity, H*0.26);
    if (fh < 2) return;
    const baseY = H + 4;
    const t     = time * 0.001;
    const sway  = Math.sin(t*2.1*flame.speed + flame.phase2) * fw * 0.3;
    const flicker = Math.sin(t*3.3*flame.speed + flame.phase) * 0.06;
    const tipY  = baseY - fh*(0.9+flicker);
    const tipX  = baseX + sway;

    ctx.beginPath();
    ctx.moveTo(baseX-fw*0.5, baseY);
    ctx.bezierCurveTo(baseX-fw*0.5, baseY-fh*0.3, tipX-fw*0.2, baseY-fh*0.65, tipX, tipY);
    ctx.bezierCurveTo(tipX+fw*0.2, baseY-fh*0.65, baseX+fw*0.5, baseY-fh*0.3, baseX+fw*0.5, baseY);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, tipY, 0, baseY);
    grad.addColorStop(0,    `rgba(255,215,115,0)`);
    grad.addColorStop(0.35, `rgba(255,195,75,${flame.opacity*fireIntensity*0.6})`);
    grad.addColorStop(0.72, `rgba(255,155,38,${flame.opacity*fireIntensity*0.9})`);
    grad.addColorStop(1,    `rgba(255,225,125,${flame.opacity*fireIntensity*0.7})`);
    ctx.fillStyle = grad;
    ctx.fill();
}

function drawBaseGlow(time) {
    if (fireIntensity < 0.02) return;
    const pulse = (0.28+Math.sin(time*0.0014)*0.04)*fireIntensity;
    const gh = H*0.2;
    const grad = ctx.createLinearGradient(0, H-gh, 0, H);
    grad.addColorStop(0,   `rgba(190,35,0,0)`);
    grad.addColorStop(0.5, `rgba(215,55,0,${pulse*0.4})`);
    grad.addColorStop(1,   `rgba(255,95,8,${pulse*0.72})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, H-gh, W, gh);
}

function drawEmbers(time) {
    if (fireIntensity < 0.05) return;
    embers.forEach(e => {
        e.life += 1;
        if (e.life > e.maxLife) { resetEmber(e); return; }
        e.y -= e.vy * fireIntensity;
        e.x += e.vx + Math.sin(time*0.001+e.phase)*0.0006*W;
        e.vy *= 0.998;
        const prog    = e.life/e.maxLife;
        const fadeIn  = Math.min(prog*8, 1);
        const fadeOut = prog>0.7 ? 1-(prog-0.7)/0.3 : 1;
        const alpha   = fadeIn*fadeOut*fireIntensity;
        const pulse   = 0.6+Math.sin(time*0.012+e.phase)*0.4;
        const r       = e.size*(0.8+pulse*0.3);
        ctx.beginPath();
        ctx.arc(e.x*W, e.y, r, 0, Math.PI*2);
        ctx.fillStyle = `rgba(255,${100+Math.round(pulse*100)},28,${alpha})`;
        ctx.fill();
    });
}

// ════════════════════════════════
// ── VINYL ──
// ════════════════════════════════
// ── Offscreen vinyl cache ──
let offscreen = null, offCtx = null, cachedR = 0;

function buildOffscreenVinyl(R) {
    const size = Math.ceil(R * 2 + 4);
    offscreen = document.createElement('canvas');
    offscreen.width  = size;
    offscreen.height = size;
    offCtx = offscreen.getContext('2d');
    const cx = size / 2, cy = size / 2;

    // Base
    const edgeGrad = offCtx.createRadialGradient(cx-R*0.3, cy-R*0.3, R*0.1, cx, cy, R);
    edgeGrad.addColorStop(0,   '#4a4a4a');
    edgeGrad.addColorStop(0.4, '#1a1a1a');
    edgeGrad.addColorStop(0.7, '#111');
    edgeGrad.addColorStop(1,   '#2c2c2c');
    offCtx.beginPath();
    offCtx.arc(cx, cy, R, 0, Math.PI*2);
    offCtx.fillStyle = edgeGrad;
    offCtx.fill();

    // Grooves — drawn once
    const grooveStart = R*0.26, grooveEnd = R*0.92;
    for (let i = 0; i < 38; i++) {
        const t = i/38;
        const r = grooveStart+(grooveEnd-grooveStart)*t;
        offCtx.beginPath();
        offCtx.arc(cx, cy, r, 0, Math.PI*2);
        offCtx.strokeStyle = `hsl(0,0%,${28+t*8}%)`;
        offCtx.lineWidth = 0.7;
        offCtx.stroke();
    }

    // Rim
    offCtx.beginPath();
    offCtx.arc(cx, cy, R, 0, Math.PI*2);
    offCtx.strokeStyle = 'rgba(255,255,255,0.07)';
    offCtx.lineWidth = 2;
    offCtx.stroke();

    // Label bg
    const labelR = R*0.24;
    const labelGrad = offCtx.createRadialGradient(cx-labelR*0.3, cy-labelR*0.4, labelR*0.05, cx, cy, labelR);
    labelGrad.addColorStop(0,   '#3a1a1a');
    labelGrad.addColorStop(0.5, '#1e0a0a');
    labelGrad.addColorStop(1,   '#0d0505');
    offCtx.beginPath();
    offCtx.arc(cx, cy, labelR, 0, Math.PI*2);
    offCtx.fillStyle = labelGrad;
    offCtx.fill();
    offCtx.beginPath();
    offCtx.arc(cx, cy, labelR, 0, Math.PI*2);
    offCtx.strokeStyle = 'rgba(180,30,30,0.5)';
    offCtx.lineWidth = 1.5;
    offCtx.stroke();

    // Label text
    offCtx.textAlign = 'center';
    offCtx.textBaseline = 'middle';
    offCtx.font = `bold ${labelR*0.18}px Impact, sans-serif`;
    offCtx.fillStyle = 'rgba(220,180,120,0.9)';
    offCtx.fillText('MILLEN', cx, cy - labelR*0.42);
    offCtx.strokeStyle = 'rgba(180,30,30,0.6)';
    offCtx.lineWidth = 0.8;
    offCtx.beginPath();
    offCtx.moveTo(cx - labelR*0.55, cy - labelR*0.28);
    offCtx.lineTo(cx + labelR*0.55, cy - labelR*0.28);
    offCtx.stroke();
    offCtx.font = `${labelR*0.14}px Inter, sans-serif`;
    offCtx.fillStyle = 'rgba(200,160,100,0.7)';
    offCtx.fillText('SIDE A', cx, cy - labelR*0.14);
    offCtx.font = `${labelR*0.12}px Inter, sans-serif`;
    offCtx.fillStyle = 'rgba(160,120,80,0.6)';
    offCtx.fillText('33\u2153 RPM', cx, cy + labelR*0.05);

    // Spindle
    offCtx.beginPath();
    offCtx.arc(cx, cy, R*0.025, 0, Math.PI*2);
    offCtx.fillStyle = '#050505';
    offCtx.fill();
    offCtx.strokeStyle = 'rgba(255,255,255,0.12)';
    offCtx.lineWidth = 0.8;
    offCtx.stroke();

    cachedR = R;
}

function drawRecord(x, y, R) {
    // Rebuild cache if size changed
    if (!offscreen || Math.abs(cachedR - R) > 1) buildOffscreenVinyl(R);

    const size = offscreen.width;
    // Draw cached vinyl rotated
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(offscreen, -size/2, -size/2);
    ctx.restore();

    // Glare sweep — cheap, just one gradient rect on top
    const ga = angle*0.3;
    const glare = ctx.createLinearGradient(
        x+Math.cos(ga)*R*0.6,       y+Math.sin(ga)*R*0.6,
        x+Math.cos(ga+Math.PI)*R*0.6, y+Math.sin(ga+Math.PI)*R*0.6
    );
    glare.addColorStop(0,    'rgba(255,255,255,0)');
    glare.addColorStop(0.48, 'rgba(255,255,255,0.03)');
    glare.addColorStop(0.5,  'rgba(255,255,255,0.055)');
    glare.addColorStop(0.52, 'rgba(255,255,255,0.03)');
    glare.addColorStop(1,    'rgba(255,255,255,0)');
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, R, 0, Math.PI*2);
    ctx.clip();
    ctx.fillStyle = glare;
    ctx.fillRect(x-R, y-R, R*2, R*2);
    ctx.restore();
}

function drawArm(x, y, R) {
    const pivotX   = x+R*1.08, pivotY = y-R*0.88;
    const armAngle = isPlaying ? -0.52 : -0.22;
    const armLen   = R*1.1;
    const needleX  = pivotX+Math.cos(Math.PI+armAngle)*armLen;
    const needleY  = pivotY+Math.sin(Math.PI+armAngle)*armLen;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur  = 8;
    ctx.shadowOffsetY = 3;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(needleX, needleY);
    ctx.strokeStyle = '#888';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 7, 0, Math.PI*2);
    ctx.fillStyle = '#555';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 3.5, 0, Math.PI*2);
    ctx.fillStyle = '#222';
    ctx.fill();

    ctx.save();
    ctx.translate(needleX, needleY);
    ctx.rotate(armAngle);
    ctx.fillStyle = '#444';
    ctx.fillRect(-6,-3,12,6);
    ctx.fillStyle = '#d32f3f';
    ctx.fillRect(-6,-3,4,6);
    ctx.restore();
}

function drawDust(x, y, R) {
    DUST.forEach(d => {
        d.angle  += d.speed+(isPlaying ? currentRPM/33*0.0001 : 0);
        d.radius += d.drift;
        if (d.radius>0.54||d.radius<0.26) d.drift*=-1;
        d.alpha = Math.min(d.alpha+0.003, 0.28);
        const px = x+Math.cos(d.angle)*d.radius*R;
        const py = y+Math.sin(d.angle)*d.radius*R;
        ctx.beginPath();
        ctx.arc(px, py, d.size, 0, Math.PI*2);
        ctx.fillStyle = `rgba(200,180,140,${d.alpha})`;
        ctx.fill();
    });
}

function drawHint(x, y, R) {
    const alpha = isPlaying ? 0 : 0.55+0.12*Math.sin(performance.now()*0.002);
    if (alpha <= 0) return;
    const r = R*0.11;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(x, y+R*0.62, r, 0, Math.PI*2);
    ctx.fillStyle = 'rgba(30,10,10,0.75)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(211,47,63,0.8)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    const s = r*0.42;
    ctx.beginPath();
    ctx.moveTo(x-s*0.7, y+R*0.62-s);
    ctx.lineTo(x-s*0.7, y+R*0.62+s);
    ctx.lineTo(x+s,     y+R*0.62);
    ctx.closePath();
    ctx.fillStyle = '#d32f3f';
    ctx.fill();
    ctx.restore();
}

function drawRecordGlow(x, y, R) {
    const intensity = 0.06+(currentRPM/33)*0.1;
    const glow = ctx.createRadialGradient(x, y, R*0.1, x, y, R*1.5);
    glow.addColorStop(0,   `rgba(180,20,20,${intensity})`);
    glow.addColorStop(0.5, `rgba(120,10,10,${intensity*0.4})`);
    glow.addColorStop(1,   'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x-R*1.5, y-R*1.5, R*3, R*3);
}

// ════════════════════════════════
// ── PORTRAIT BEAT REACT ──
// ════════════════════════════════
const portrait = document.querySelector('.hero-art');
function applyPortraitBeat() {
    if (!portrait) return;
    if (!isPlaying || prefersReducedMotion) {
        portrait.style.transform = '';
        portrait.style.filter    = '';
        return;
    }
    const scale  = 1 + beat*0.025;
    const tiltX  = beat * -1.6;
    const tiltY  = Math.sin(performance.now()*0.0008)*beat*2.2;
    portrait.style.transition = beat > 0.3
        ? 'transform 60ms ease-out, filter 60ms ease-out'
        : 'transform 280ms ease-out, filter 280ms ease-out';
    portrait.style.transform = `scale(${scale}) rotateX(${tiltX}deg) rotateY(${tiltY}deg)`;
    portrait.style.filter    = `saturate(${0.82+beat*0.25}) brightness(${1+beat*0.15}) contrast(1.05)`;
}

// ════════════════════════════════
// ── MAIN LOOP ──
// ════════════════════════════════
let lastTime = 0;
function draw(time) {
    const dt = Math.min(time-lastTime, 50);
    lastTime = time;

    ctx.clearRect(0, 0, W, H);

    currentRPM    += (targetRPM-currentRPM)*0.025;
    const fireTarget = isPlaying ? 1 : 0;
    fireIntensity += (fireTarget-fireIntensity)*(isPlaying ? 0.018 : 0.012);

    const raw = getBeatEnergy();
    beat += (raw-beat)*(raw > beat ? 0.6 : 0.08);

    angle += (currentRPM/60/1000)*Math.PI*2*dt;

    const x = cx(), y = cy(), R = recordRadius();

    // Fire
    if (fireIntensity > 0.01) {
        ctx.globalCompositeOperation = 'screen';
        flames.forEach(f => drawFireLick(f, time, 1,    1,    f.opacity*0.72));
        flames.forEach(f => drawFireLick(f, time, 0.65, 0.84, f.opacity*0.88));
        flames.forEach(f => drawFireCore(f, time));
        ctx.globalCompositeOperation = 'source-over';
        drawBaseGlow(time);
        ctx.globalCompositeOperation = 'screen';
        drawEmbers(time);
        ctx.globalCompositeOperation = 'source-over';
    }

    // Vinyl
    drawRecordGlow(x, y, R);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.translate(-x, -y);
    drawRecord(x, y, R);
    ctx.restore();

    drawArm(x, y, R);
    drawDust(x, y, R);
    drawHint(x, y, R);
    applyPortraitBeat();

    if (!prefersReducedMotion) requestAnimationFrame(draw);
}

// ── INIT ──
window.addEventListener('load', () => {
    resizeCanvas();
    requestAnimationFrame(draw);
});
window.addEventListener('resize', resizeCanvas);

// ── SCROLL ANIMATION ──
const sections = document.querySelectorAll('section');
const observer = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('visible'); });
}, { threshold: 0.1 });
sections.forEach(s => observer.observe(s));
