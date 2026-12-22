// The intro film, redrawn live: the same map, night colours and real sun as the app, driven by scroll.
(() => {
  const root = document.documentElement;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const story = $('#story'), gl = $('#gl').getContext('webgl', { antialias: false }), fx = $('#fx').getContext('2d');
  if (!gl) return;
  root.classList.add('motion');
  const stop = () => root.classList.remove('motion');
  const D = Math.PI / 180, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = t => (t = clamp(t), t * t * (3 - 2 * t)), mix = (a, b, t) => a + (b - a) * t;
  const unit = (la, lo) => [Math.cos(la * D) * Math.cos(lo * D), Math.cos(la * D) * Math.sin(lo * D), Math.sin(la * D)];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  const now = new Date(), doy = (now - Date.UTC(now.getUTCFullYear(), 0, 0)) / 864e5;
  const sun = unit(-23.44 * Math.cos(2 * Math.PI * (doy + 10) / 365), -15 * (now.getUTCHours() + now.getUTCMinutes() / 60 - 12));

  const places = [
    { la: 35.68, lo: 139.69, name: 'Tokyo', country: 'Japan', tz: 'Asia/Tokyo', from: .38, to: .53 },
    { la: 19.08, lo: 72.88, name: 'Mumbai', country: 'India', tz: 'Asia/Kolkata', from: .59, to: .67 },
    { la: -22.91, lo: -43.17, name: 'Rio de Janeiro', country: 'Brazil', tz: 'America/Sao_Paulo', from: .73, to: .81 },
  ];
  const [tokyo, mumbai, rio] = places;

  const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;
  uniform vec3 G,sun,C,E,U; uniform float H,dpr; uniform sampler2D colour,land,relief;
  float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){
    vec2 px=vec2(gl_FragCoord.x,H-gl_FragCoord.y)/dpr;
    vec2 q=vec2(px.x-G.x,G.y-px.y)/G.z; float r=length(q);
    vec3 outc=vec3(.027,.027,.051);
    vec3 edge=normalize(E*q.x+U*q.y+vec3(1e-6));
    float side=dot(edge,sun), lit=smoothstep(-.3,.45,side), air=max(r-1.,0.);
    float thin=exp(-air/.012), wide=exp(-air/.075), far=exp(-air/.30);
    vec3 dusk=vec3(1.,.42,.18)*exp(-pow((side+.04)/.15,2.));
    outc+=(vec3(.42,.62,1.)*thin*.75+vec3(.16,.34,.95)*wide*.42+vec3(.10,.18,.62)*far*.16)*(.22+lit)+dusk*(thin*.62+wide*.2);
    float cover=clamp(.5+(1.-r)*G.z,0.,1.);
    if(cover>0.){
      float facing=sqrt(max(1.-r*r,0.));
      vec3 n=normalize(E*q.x+U*q.y+C*facing);
      vec2 uv=vec2(atan(n.y,n.x)*.15915494+.5,.5-asin(clamp(n.z,-1.,1.))*.31830989);
      float ground=texture2D(relief,uv).r;
      float shore=(texture2D(land,uv).r*255.-128.)/127.*6.;
      float soft=max(.6,4096.*.15915494/G.z/max(facing,.25));
      float isLand=smoothstep(-soft,soft,shore);
      vec3 natural=texture2D(colour,uv).rgb;
      float height=dot(n,sun), day=smoothstep(-.1,.22,height);
      float hill=clamp((ground-.42)/.46,0.,1.), sea=clamp((ground-.26)/.14,0.,1.);
      vec3 night=mix(mix(vec3(.018,.022,.06),vec3(.04,.055,.135),sea),mix(vec3(.07,.085,.195),vec3(.205,.235,.44),hill*hill*.9+hill*.1),isLand);
      float grey=dot(natural,vec3(.3,.59,.11));
      vec3 dayLand=max(mix(vec3(grey),natural,1.45),0.)*mix(.4,.74,hill)*vec3(1.,.95,.94);
      vec3 daySea=mix(vec3(.03,.13,.3),vec3(.075,.26,.48),sea);
      vec3 sl=mix(daySea,dayLand,isLand)*(.62+.46*clamp(height,0.,1.));
      vec3 surface=mix(night,sl,day);
      surface+=vec3(1.,.4,.18)*exp(-pow((height-.015)/.06,2.))*mix(.05,.13,isLand);
      float haze=pow(1.-facing,3.2);
      surface=mix(surface,vec3(.27,.47,.96)*(.17+.83*smoothstep(-.25,.4,height)),haze*.72);
      surface*=mix(.8,1.,smoothstep(0.,.55,facing));
      outc=mix(outc,surface,cover);
    }
    gl_FragColor=vec4(outc+(hash(px)-.5)/160.,1.);
  }`;

  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return stop();
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const loc = n => gl.getUniformLocation(prog, n);
  const u = { G: loc('G'), sun: loc('sun'), C: loc('C'), E: loc('E'), U: loc('U'), H: loc('H'), dpr: loc('dpr') };

  const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const texture = (img, unitNo, name) => {
    gl.activeTexture(gl.TEXTURE0 + unitNo); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.uniform1i(loc(name), unitNo);
  };

  const sprite = document.createElement('canvas'); sprite.width = sprite.height = 32;
  { const c = sprite.getContext('2d'), g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, '#ffe2ad'); g.addColorStop(.16, '#ffb340'); g.addColorStop(.34, 'rgba(255,166,43,.28)'); g.addColorStop(1, 'rgba(255,166,43,0)');
    c.fillStyle = g; c.fillRect(0, 0, 32, 32); }

  let W, H, dpr, keys, cities = [];
  function resize() {
    W = story.querySelector('.stage').clientWidth; H = story.querySelector('.stage').clientHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);
    for (const c of [gl.canvas, fx.canvas]) { c.width = W * dpr; c.height = H * dpr; }
    gl.viewport(0, 0, W * dpr, H * dpr); fx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const big = Math.max(W, H) * .78, whole = Math.min(W * .44, H * .29), near = whole * 1.55;
    const hero = [big, H * .7 + big], full = [whole, H * .66], close = [near, H * .37 + near], mid = [whole * .85, H * .66];
    keys = [
      [0, 40, -8, hero], [.08, 40, -8, hero], [.18, 30, 8, full], [.29, 28, 30, full],
      [.40, tokyo.la, tokyo.lo, full], [.52, tokyo.la, tokyo.lo, full], [.60, mumbai.la, mumbai.lo, close], [.66, mumbai.la, mumbai.lo, close],
      [.70, -2, 14, mid], [.74, rio.la, rio.lo, close], [.80, rio.la, rio.lo, close], [.86, 8, -30, full], [.94, 34, 0, full], [1, 34, 0, full],
    ];
  }

  function camera(p) {
    let i = 0; while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1], t = smooth((p - a[0]) / (b[0] - a[0]));
    const turn = ((b[2] - a[2] + 540) % 360) - 180;
    return { la: mix(a[1], b[1], t), lo: a[2] + turn * t, r: a[3][0] * Math.pow(b[3][0] / a[3][0], t), x: W / 2, y: mix(a[3][1], b[3][1], t) };
  }

  const fade = (p, from, to, w = .025) => smooth((p - from + w) / w) * smooth((to + w - p) / w);
  const clock = tz => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
  const panels = $$('[data-scene]').map(el => [el, ...el.dataset.scene.split(' ').map(Number)]);
  const stamps = $$('.stamp'), card = $('.city'), count = $('#count'), cityCount = $('#cities');
  for (const s of stamps) {
    const tz = s.dataset.tz;
    s.querySelector('.date').textContent = new Intl.DateTimeFormat('en-GB', { timeZone: tz, day: 'numeric', month: 'short', year: 'numeric' }).format(now);
    s.querySelector('.time').textContent = clock(tz) + ' local';
  }

  function draw(p, intro) {
    const cam = camera(p), rise = 1 - Math.pow(1 - intro, 3);
    cam.y += (1 - rise) * H * .22; cam.lo -= (1 - rise) * 24;
    const C = unit(cam.la, cam.lo), E = [-Math.sin(cam.lo * D), Math.cos(cam.lo * D), 0];
    const U = [-Math.sin(cam.la * D) * Math.cos(cam.lo * D), -Math.sin(cam.la * D) * Math.sin(cam.lo * D), Math.cos(cam.la * D)];
    gl.uniform3f(u.G, cam.x, cam.y, cam.r); gl.uniform3fv(u.sun, sun); gl.uniform3fv(u.C, C); gl.uniform3fv(u.E, E); gl.uniform3fv(u.U, U);
    gl.uniform1f(u.H, H * dpr); gl.uniform1f(u.dpr, dpr); gl.drawArrays(gl.TRIANGLES, 0, 3);

    fx.clearRect(0, 0, W, H);
    // Cities light up outwards from London as the globe pulls back.
    const reach = p < .08 ? .5 : mix(.5, Math.PI, smooth((p - .10) / .14));
    let stations = 0, lit = 0;
    const size = clamp(cam.r / 36, 5, 11);
    for (const c of cities) {
      if (c.away > reach) continue;
      stations += c.n; lit++;
      const z = dot(c.v, C); if (z < .08) continue;
      const x = cam.x + cam.r * dot(c.v, E), y = cam.y - cam.r * dot(c.v, U);
      if (x < -9 || y < -9 || x > W + 9 || y > H + 9) continue;
      const s = size * c.size;
      fx.globalAlpha = Math.min(1, z * 2.2) * .92; fx.drawImage(sprite, x - s / 2, y - s / 2, s, s);
    }
    fx.globalAlpha = 1;
    const done = p > .235;
    count.textContent = done ? '19,000+' : stations.toLocaleString('en-GB');
    cityCount.textContent = done ? '3,000+' : lit.toLocaleString('en-GB');

    const project = (v, h = 1) => [cam.x + cam.r * h * dot(v, E), cam.y - cam.r * h * dot(v, U), dot(v, C)];
    for (const [a, b, s, e] of [[tokyo, mumbai, .52, .60], [mumbai, rio, .66, .74]]) {
      const t = smooth((p - s) / (e - s)), alpha = fade(p, s, e + .015, .012);
      if (!t || !alpha) continue;
      const A = unit(a.la, a.lo), B = unit(b.la, b.lo), w = Math.acos(dot(A, B));
      fx.beginPath(); let pen = false;
      for (let k = 0; k <= 80; k++) {
        const f = t * k / 80, ka = Math.sin((1 - f) * w) / Math.sin(w), kb = Math.sin(f * w) / Math.sin(w);
        const [x, y, z] = project([ka * A[0] + kb * B[0], ka * A[1] + kb * B[1], ka * A[2] + kb * B[2]], 1 + .22 * Math.sin(Math.PI * f));
        if (z < -.1) { pen = false; continue; }
        pen ? fx.lineTo(x, y) : fx.moveTo(x, y); pen = true;
      }
      fx.globalAlpha = alpha; fx.strokeStyle = '#ffc056'; fx.lineWidth = 2.5; fx.lineCap = 'round'; fx.shadowColor = '#ffa62b'; fx.shadowBlur = 14; fx.stroke();
      fx.shadowBlur = 0; fx.globalAlpha = 1;
    }

    let shown = null;
    for (const c of places) {
      const o = fade(p, c.from, c.to);
      if (o <= 0) continue;
      const [x, y] = project(unit(c.la, c.lo));
      for (const [r, a] of [[9, 1], [18, .45], [30, .18]]) {
        fx.beginPath(); fx.arc(x, y, r + (1 - o) * 14, 0, 7); fx.strokeStyle = `rgba(255,255,255,${a * o})`; fx.lineWidth = 2; fx.stroke();
      }
      shown = [c, o];
    }
    if (shown) {
      const [c, o] = shown, h = dot(unit(c.la, c.lo), sun), time = clock(c.tz);
      const [label, tint] = h > .22 ? ['Daylight', '#8fd3ff'] : h < -.1 ? ['Night', '#98a6ff'] : [+time.slice(0, 2) < 12 ? 'Early sun' : 'Sunset', '#ffc670'];
      card.children[0].textContent = `${time} · ${label}`; card.children[0].style.color = tint;
      card.children[1].textContent = c.name; card.children[2].textContent = c.country;
      card.style.opacity = o;
    } else card.style.opacity = 0;

    for (const [el, from, to] of panels) {
      const o = from === 0 ? smooth((to + .03 - p) / .03) : fade(p, from, to, .03);
      el.style.opacity = o; el.style.filter = o < 1 ? `blur(${(1 - o) * 14}px)` : ''; el.style.transform = `translateY(${(1 - o) * 18}px)`;
      el.style.visibility = o ? 'visible' : 'hidden';
    }
    stamps.forEach((s, i) => {
      const o = fade(p, .845 + i * .018, .91, .02);
      s.style.opacity = o; s.style.transform = `rotate(${[-4, 7, -8][i]}deg) scale(${1 + (1 - o) * .7})`;
    });
  }

  const progress = () => clamp(-story.getBoundingClientRect().top / (story.offsetHeight - H));
  let at = 0, start = null, queued = false, ready = false;
  function frame(t) {
    queued = false;
    start ??= t;
    const intro = clamp((t - start) / 1800), target = progress();
    at += (target - at) * .14; if (Math.abs(target - at) < .0004) at = target;
    draw(at, intro);
    if (intro < 1 || at !== target) ask();
  }
  const ask = () => { if (ready && !queued) { queued = true; requestAnimationFrame(frame); } };

  Promise.all([image('img/colour.jpg'), image('img/land.png'), image('img/relief.jpg'), fetch('img/cities.json').then(r => r.json())])
    .then(([colour, land, relief, list]) => {
      texture(colour, 0, 'colour'); texture(land, 1, 'land'); texture(relief, 2, 'relief');
      const london = unit(51.5, -.12);
      cities = list.map(([la, lo, n]) => { const v = unit(la, lo); return { v, n, size: .65 + Math.log10(n + 1) * .6, away: Math.acos(clamp(dot(v, london), -1, 1)) }; });
      resize(); at = progress(); ready = true; root.classList.add('ready'); ask();
      addEventListener('scroll', ask, { passive: true });
      addEventListener('resize', () => { resize(); ask(); });
    }).catch(stop);
})();

// Sections below the film arrive as they are scrolled to.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
  const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { threshold: .12 });
  document.querySelectorAll('.reveal').forEach(el => { el.classList.add('wait'); seen.observe(el); });
}
