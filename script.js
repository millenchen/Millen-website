// ── VINYL RECORD + FIRE + BEAT REACT ──
const canvas = document.getElementById('particles');
const ctx    = canvas.getContext('2d', { alpha: true });
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let W = 0, H = 0, dpr = 1;
let angle      = 0;
let targetRPM  = 0;
let currentRPM = 0;
let isPlaying  = false;

// ── YouTube IFrame API ──
let ytPlayer = null, ytReady = false, beat = 0;

const ytScript = document.createElement('script');
ytScript.src = 'https://www.youtube.com/iframe_api';
document.head.appendChild(ytScript);

window.onYouTubeIframeAPIReady = function () {
    ytPlayer = new YT.Player('yt-player', {
        videoId: 'xolAPOWtYVE',
        width: '1', height: '1',
        playerVars: { autoplay:0, controls:0, disablekb:1, fs:0, loop:1, playlist:'xolAPOWtYVE' },
        events: {
            onReady: (e) => { ytReady = true; e.target.setVolume(72); },
            onError: (e) => console.warn('YT error:', e.data)
        }
    });
};

function ytPlay()        { if (!ytReady) { setTimeout(ytPlay,300); return; } ytPlayer.playVideo(); }
function ytPause()       { if (ytReady) ytPlayer.pauseVideo(); }
function ytSetVolume(v)  { if (ytReady) ytPlayer.setVolume(v); }
function ytGetDuration() { return ytReady ? ytPlayer.getDuration() : 0; }
function ytGetTime()     { return ytReady ? ytPlayer.getCurrentTime() : 0; }
function ytSeekTo(s)     { if (ytReady) ytPlayer.seekTo(s, true); }

// Beat sim
let beatT = 0;
function getBeat() {
    if (!isPlaying) return 0;
    beatT += 0.016;
    return Math.pow(Math.max(0, Math.sin(beatT * 12.56)), 10);
}

// ── Fire state ──
let fireIntensity = 0;

// ── Flames ──
const FLAME_COUNT = 10;
const flames = Array.from({ length: FLAME_COUNT }, (_, i) => ({
    x:       i / (FLAME_COUNT - 1),
    width:   50 + Math.random() * 60,
    height:  130 + Math.random() * 160,
    speed:   0.5 + Math.random() * 1.1,
    phase:   Math.random() * Math.PI * 2,
    phase2:  Math.random() * Math.PI * 2,
    opacity: 0.18 + Math.random() * 0.18,
}));

// ── Embers ──
const EMBER_COUNT = 20;
const embers = Array.from({ length: EMBER_COUNT }, () => ({
    x:0, y:0, size:0, vx:0, vy:0, life:0, maxLife:0, phase: Math.random()*Math.PI*2,
}));
function resetEmber(e, spread=false) {
    e.x = 0.1 + Math.random()*0.8;
    e.y = spread ? H*(0.65+Math.random()*0.35) : H;
    e.size = 0.8 + Math.random()*1.4;
    e.vy = 0.7 + Math.random()*1.6;
    e.vx = (Math.random()-0.5)*0.5;
    e.maxLife = 70 + Math.random()*90;
    e.life = spread ? Math.random()*e.maxLife : 0;
}
embers.forEach(e => resetEmber(e, true));

// ── Dust ──
const DUST = Array.from({ length: 20 }, () => ({
    angle:0, radius:0, speed:0, size:0, alpha:0, drift:0,
}));
function resetDust(d, instant=false) {
    d.radius = 0.3 + Math.random()*0.2;
    d.angle  = Math.random()*Math.PI*2;
    d.speed  = (0.0003+Math.random()*0.0004)*(Math.random()<0.5?1:-1);
    d.size   = 0.5 + Math.random()*1.0;
    d.alpha  = instant ? Math.random()*0.25 : 0;
    d.drift  = (Math.random()-0.5)*0.0001;
}
DUST.forEach(d => resetDust(d, true));

// ── Layout ──
function R()  { return Math.min(W,H)*0.33; }
function cx() { return W*0.5; }
function cy() { return H*0.5; }

// ── Offscreen vinyl (pre-rendered, never redrawn unless size changes) ──
let vinylCache = null, vinylCacheR = 0;

function buildVinylCache(radius) {
    const size = Math.ceil(radius*2 + 8);
    vinylCache = document.createElement('canvas');
    vinylCache.width = vinylCache.height = size;
    const c = vinylCache.getContext('2d');
    const cx = size/2, cy = size/2;

    // Base disc
    const bg = c.createRadialGradient(cx-radius*0.3, cy-radius*0.3, radius*0.1, cx, cy, radius);
    bg.addColorStop(0, '#484848');
    bg.addColorStop(0.5, '#181818');
    bg.addColorStop(1, '#282828');
    c.beginPath(); c.arc(cx, cy, radius, 0, Math.PI*2);
    c.fillStyle = bg; c.fill();

    // Grooves — single image draw, no loop at runtime
    for (let i = 0; i < 36; i++) {
        const t  = i/36;
        const r  = radius*0.26 + (radius*0.66)*t;
        const lum = 24 + t*10;
        c.beginPath(); c.arc(cx, cy, r, 0, Math.PI*2);
        c.strokeStyle = `hsl(0,0%,${lum}%)`; c.lineWidth = 0.65; c.stroke();
    }

    // Rim
    c.beginPath(); c.arc(cx, cy, radius, 0, Math.PI*2);
    c.strokeStyle = 'rgba(255,255,255,0.06)'; c.lineWidth = 2; c.stroke();

    // Label bg
    const lr = radius*0.24;
    const lg = c.createRadialGradient(cx-lr*0.3, cy-lr*0.4, lr*0.05, cx, cy, lr);
    lg.addColorStop(0, '#3a1a1a'); lg.addColorStop(0.5, '#1e0a0a'); lg.addColorStop(1, '#0d0505');
    c.beginPath(); c.arc(cx, cy, lr, 0, Math.PI*2);
    c.fillStyle = lg; c.fill();
    c.strokeStyle = 'rgba(180,30,30,0.5)'; c.lineWidth = 1.5; c.stroke();

    // Label text
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `bold ${lr*0.18}px Impact,sans-serif`;
    c.fillStyle = 'rgba(220,180,120,0.9)';
    c.fillText('MILLEN', cx, cy - lr*0.42);
    c.strokeStyle = 'rgba(180,30,30,0.5)'; c.lineWidth = 0.8;
    c.beginPath(); c.moveTo(cx-lr*0.55, cy-lr*0.28); c.lineTo(cx+lr*0.55, cy-lr*0.28); c.stroke();
    c.font = `${lr*0.13}px Inter,sans-serif`; c.fillStyle = 'rgba(200,160,100,0.7)';
    c.fillText('SIDE A', cx, cy - lr*0.13);
    c.font = `${lr*0.11}px Inter,sans-serif`; c.fillStyle = 'rgba(160,120,80,0.6)';
    c.fillText('33\u2153 RPM', cx, cy + lr*0.06);

    // Spindle
    c.beginPath(); c.arc(cx, cy, radius*0.024, 0, Math.PI*2);
    c.fillStyle = '#040404'; c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.1)'; c.lineWidth = 0.8; c.stroke();

    vinylCacheR = radius;
}

function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio||1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width  = Math.round(W*dpr);
    canvas.height = Math.round(H*dpr);
    canvas.style.width  = W+'px';
    canvas.style.height = H+'px';
    ctx.setTransform(dpr,0,0,dpr,0,0);
    vinylCache = null; // rebuild on next frame
    embers.forEach(e => resetEmber(e, true));
}

// ── UI ──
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
    </div>`;
document.querySelector('.hero').appendChild(volWrap);

function fmt(s) {
    if (!s||isNaN(s)) return '0:00';
    return `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
}
const seekSlider  = document.getElementById('seek-slider');
const timeCurrent = document.getElementById('time-current');
const timeTotal   = document.getElementById('time-total');
let isSeeking = false;

setInterval(() => {
    if (!isPlaying||isSeeking) return;
    const dur=ytGetDuration(), cur=ytGetTime();
    if (dur>0) { seekSlider.value=(cur/dur)*100; timeCurrent.textContent=fmt(cur); timeTotal.textContent=fmt(dur); }
}, 500);

seekSlider.addEventListener('mousedown',  ()=>{ isSeeking=true; });
seekSlider.addEventListener('touchstart', ()=>{ isSeeking=true; },{passive:true});
seekSlider.addEventListener('input', ()=>{ const d=ytGetDuration(); if(d>0) timeCurrent.textContent=fmt(d*seekSlider.value/100); });
seekSlider.addEventListener('change', ()=>{ const d=ytGetDuration(); if(d>0) ytSeekTo(d*seekSlider.value/100); isSeeking=false; });
seekSlider.addEventListener('mouseup',  ()=>{ isSeeking=false; });
seekSlider.addEventListener('touchend', ()=>{ isSeeking=false; });
document.getElementById('vol-slider').addEventListener('input', e=>ytSetVolume(+e.target.value));

document.getElementById('vinyl-btn').addEventListener('click', ()=>{
    isPlaying = !isPlaying;
    targetRPM = isPlaying ? 33 : 0;
    if (isPlaying) ytPlay(); else ytPause();
});

// ════════════════════════════════
// ── DRAW FUNCTIONS ──
// ════════════════════════════════

function drawFireLick(f, t, sw, sh, alpha) {
    const bx = f.x*W, fw = f.width*sw;
    const fh = Math.min(f.height*sh*fireIntensity, H*0.5);
    if (fh<2) return;
    const by = H+4;
    const sway = Math.sin(t*1.8*f.speed+f.phase)*fw*0.16 + Math.sin(t*0.9*f.speed+f.phase2)*fw*0.08;
    const flk  = Math.sin(t*3.0*f.speed+f.phase)*0.07 + Math.sin(t*5.2*f.speed+f.phase2)*0.03;
    const h    = fh*(0.84+flk);
    const tx   = bx+sway, ty = by-h, my = by-h*0.52;

    ctx.beginPath();
    ctx.moveTo(bx-fw*0.5, by);
    ctx.bezierCurveTo(bx-fw*0.44, by-h*0.18, tx-fw*0.2, my, tx, ty);
    ctx.bezierCurveTo(tx+fw*0.2,  my, bx+fw*0.44, by-h*0.22, bx+fw*0.5, by);
    ctx.closePath();

    const g = ctx.createLinearGradient(0, ty, 0, by);
    g.addColorStop(0,    `rgba(190,15,0,0)`);
    g.addColorStop(0.2,  `rgba(215,25,8,${alpha*0.42})`);
    g.addColorStop(0.55, `rgba(255,75,8,${alpha})`);
    g.addColorStop(0.8,  `rgba(255,135,18,${alpha*0.9})`);
    g.addColorStop(1,    `rgba(255,200,70,${alpha*0.5})`);
    ctx.fillStyle = g; ctx.fill();
}

function drawFireCore(f, t) {
    if (fireIntensity<0.05) return;
    const bx = f.x*W, fw = f.width*0.22;
    const fh = Math.min(f.height*0.48*fireIntensity, H*0.25);
    if (fh<2) return;
    const by = H+4;
    const sway = Math.sin(t*2.0*f.speed+f.phase2)*fw*0.28;
    const flk  = Math.sin(t*3.2*f.speed+f.phase)*0.055;
    const ty   = by-fh*(0.9+flk), tx = bx+sway;

    ctx.beginPath();
    ctx.moveTo(bx-fw*0.5, by);
    ctx.bezierCurveTo(bx-fw*0.5, by-fh*0.3, tx-fw*0.18, by-fh*0.62, tx, ty);
    ctx.bezierCurveTo(tx+fw*0.18, by-fh*0.62, bx+fw*0.5, by-fh*0.3, bx+fw*0.5, by);
    ctx.closePath();

    const g = ctx.createLinearGradient(0, ty, 0, by);
    g.addColorStop(0,    `rgba(255,210,110,0)`);
    g.addColorStop(0.4,  `rgba(255,190,70,${f.opacity*fireIntensity*0.55})`);
    g.addColorStop(0.75, `rgba(255,150,35,${f.opacity*fireIntensity*0.88})`);
    g.addColorStop(1,    `rgba(255,220,120,${f.opacity*fireIntensity*0.68})`);
    ctx.fillStyle = g; ctx.fill();
}

function drawEmbers(time) {
    if (fireIntensity<0.05) return;
    embers.forEach(e => {
        e.life++;
        if (e.life>e.maxLife) { resetEmber(e); return; }
        e.y -= e.vy*fireIntensity; e.x += e.vx; e.vy *= 0.999;
        const p  = e.life/e.maxLife;
        const fi = Math.min(p*8,1), fo = p>0.7?1-(p-0.7)/0.3:1;
        const a  = fi*fo*fireIntensity;
        ctx.beginPath();
        ctx.arc(e.x*W, e.y, e.size, 0, Math.PI*2);
        ctx.fillStyle = `rgba(255,160,30,${a})`;
        ctx.fill();
    });
}

function drawBaseGlow(time) {
    if (fireIntensity<0.02) return;
    const p = (0.26+Math.sin(time*0.0013)*0.04)*fireIntensity;
    const gh = H*0.18;
    const g = ctx.createLinearGradient(0, H-gh, 0, H);
    g.addColorStop(0, `rgba(190,35,0,0)`);
    g.addColorStop(1, `rgba(255,90,8,${p*0.7})`);
    ctx.fillStyle = g; ctx.fillRect(0, H-gh, W, gh);
}

function drawVinyl(x, y, radius) {
    if (!vinylCache || Math.abs(vinylCacheR-radius)>1) buildVinylCache(radius);
    const s = vinylCache.width;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle);
    ctx.drawImage(vinylCache, -s/2, -s/2);
    ctx.restore();

    // Glare — cheap, 1 gradient rect
    const ga = angle*0.3;
    const g  = ctx.createLinearGradient(
        x+Math.cos(ga)*radius*0.5,       y+Math.sin(ga)*radius*0.5,
        x+Math.cos(ga+Math.PI)*radius*0.5, y+Math.sin(ga+Math.PI)*radius*0.5
    );
    g.addColorStop(0,   'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.045)');
    g.addColorStop(1,   'rgba(255,255,255,0)');
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI*2); ctx.clip();
    ctx.fillStyle = g; ctx.fillRect(x-radius, y-radius, radius*2, radius*2);
    ctx.restore();
}

function drawArm(x, y, radius) {
    const px = x+radius*1.08, py = y-radius*0.88;
    const aa = isPlaying ? -0.52 : -0.22;
    const al = radius*1.1;
    const nx = px+Math.cos(Math.PI+aa)*al, ny = py+Math.sin(Math.PI+aa)*al;

    ctx.save();
    ctx.shadowColor='rgba(0,0,0,0.4)'; ctx.shadowBlur=6; ctx.shadowOffsetY=2;
    ctx.beginPath(); ctx.moveTo(px,py); ctx.lineTo(nx,ny);
    ctx.strokeStyle='#888'; ctx.lineWidth=3; ctx.lineCap='round'; ctx.stroke();
    ctx.restore();

    ctx.beginPath(); ctx.arc(px,py,6,0,Math.PI*2); ctx.fillStyle='#555'; ctx.fill();
    ctx.beginPath(); ctx.arc(px,py,3,0,Math.PI*2); ctx.fillStyle='#222'; ctx.fill();

    ctx.save(); ctx.translate(nx,ny); ctx.rotate(aa);
    ctx.fillStyle='#444'; ctx.fillRect(-6,-3,12,6);
    ctx.fillStyle='#d32f3f'; ctx.fillRect(-6,-3,4,6);
    ctx.restore();
}

function drawDust(x, y, radius) {
    DUST.forEach(d => {
        d.angle  += d.speed+(isPlaying?currentRPM/33*0.00008:0);
        d.radius += d.drift; if(d.radius>0.52||d.radius<0.28) d.drift*=-1;
        d.alpha   = Math.min(d.alpha+0.002, 0.22);
        const px  = x+Math.cos(d.angle)*d.radius*radius;
        const py  = y+Math.sin(d.angle)*d.radius*radius;
        ctx.beginPath(); ctx.arc(px,py,d.size,0,Math.PI*2);
        ctx.fillStyle=`rgba(200,180,140,${d.alpha})`; ctx.fill();
    });
}

function drawHint(x, y, radius) {
    if (isPlaying) return;
    const alpha = 0.5+0.12*Math.sin(performance.now()*0.002);
    const r = radius*0.1;
    ctx.save(); ctx.globalAlpha=alpha;
    ctx.beginPath(); ctx.arc(x, y+radius*0.6, r, 0, Math.PI*2);
    ctx.fillStyle='rgba(20,8,8,0.75)'; ctx.fill();
    ctx.strokeStyle='rgba(211,47,63,0.8)'; ctx.lineWidth=1.2; ctx.stroke();
    const s=r*0.4;
    ctx.beginPath();
    ctx.moveTo(x-s*0.7, y+radius*0.6-s);
    ctx.lineTo(x-s*0.7, y+radius*0.6+s);
    ctx.lineTo(x+s,     y+radius*0.6);
    ctx.closePath(); ctx.fillStyle='#d32f3f'; ctx.fill();
    ctx.restore();
}

function drawGlow(x, y, radius) {
    const i = 0.05+(currentRPM/33)*0.09;
    const g = ctx.createRadialGradient(x,y,radius*0.1,x,y,radius*1.4);
    g.addColorStop(0,   `rgba(170,18,18,${i})`);
    g.addColorStop(0.5, `rgba(110,8,8,${i*0.35})`);
    g.addColorStop(1,   'rgba(0,0,0,0)');
    ctx.fillStyle=g; ctx.fillRect(x-radius*1.4,y-radius*1.4,radius*2.8,radius*2.8);
}

// ── Portrait beat ──
const portrait = document.querySelector('.hero-art');
function applyBeat() {
    if (!portrait||!isPlaying||prefersReducedMotion) {
        if (portrait) { portrait.style.transform=''; portrait.style.filter=''; }
        return;
    }
    const sc = 1+beat*0.022;
    const tx = beat*-1.5, ty = Math.sin(performance.now()*0.0007)*beat*2;
    portrait.style.transition = beat>0.3
        ? 'transform 55ms ease-out,filter 55ms ease-out'
        : 'transform 260ms ease-out,filter 260ms ease-out';
    portrait.style.transform = `scale(${sc}) rotateX(${tx}deg) rotateY(${ty}deg)`;
    portrait.style.filter    = `saturate(${0.82+beat*0.22}) brightness(${1+beat*0.14}) contrast(1.04)`;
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
    fireIntensity += ((isPlaying?1:0)-fireIntensity)*(isPlaying?0.018:0.012);

    const raw = getBeat();
    beat += (raw-beat)*(raw>beat?0.55:0.07);

    angle += (currentRPM/60/1000)*Math.PI*2*dt;

    const x=cx(), y=cy(), radius=R();
    const t=time*0.001;

    // Fire — only draw when visible
    if (fireIntensity > 0.01) {
        flames.forEach(f => drawFireLick(f, t, 1,    1,    f.opacity*0.7));
        flames.forEach(f => drawFireLick(f, t, 0.62, 0.82, f.opacity*0.85));
        flames.forEach(f => drawFireCore(f, t));
        drawBaseGlow(time);
        drawEmbers(time);
    }

    // Vinyl
    drawGlow(x, y, radius);
    drawVinyl(x, y, radius);
    drawArm(x, y, radius);
    drawDust(x, y, radius);
    drawHint(x, y, radius);
    applyBeat();

    if (!prefersReducedMotion) requestAnimationFrame(draw);
}

// ── INIT ──
window.addEventListener('load', () => {
    resizeCanvas();
    requestAnimationFrame(draw);
});
window.addEventListener('resize', resizeCanvas);

// ── SCROLL ANIMATION ──
document.querySelectorAll('section').forEach(s =>
    new IntersectionObserver(([e]) => {
        if (e.isIntersecting) e.target.classList.add('visible');
    }, { threshold: 0.1 }).observe(s)
);
