// Etkileşimli harita. Dış servis kullanmaz; WebGL yoksa düz harita görseli kalır, bilgi düğmeleri yine çalışır.
{
  const kutu = document.querySelector('.harita');
  const bilgi = kutu.querySelector('.bilgikutu');
  const yerler = [...kutu.querySelectorAll('.etiket[data-uv]')].map(e => {
    const [u, v] = e.dataset.uv.split(' ').map(Number);
    return { e, u, v };
  });
  const sakin = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let odak = () => {};

  const sec = y => {
    yerler.forEach(o => o.e.setAttribute('aria-pressed', o === y));
    bilgi.hidden = !y;
    if (y) {
      bilgi.querySelector('b').textContent = y.e.textContent;
      bilgi.querySelector('p').textContent = y.e.dataset.bilgi;
    }
    odak(y);
  };
  yerler.forEach(y => y.e.addEventListener('click', () => sec(y.e.getAttribute('aria-pressed') === 'true' ? null : y)));
  bilgi.querySelector('button').addEventListener('click', () => sec(null));

  // Ölçüler kilometre. Dağ okunsun diye yükseklik iki katına yakın gösterilir.
  const EN = 17.53, BOY = 14.76, TEPE = 1.3, ABART = 1.9, TABAN = -.55;
  const ARAZI = yerler.find(y => y.e.classList.contains('arazi'));

  const resim = src => new Promise((tamam, hata) => {
    const r = new Image(); r.onload = () => tamam(r); r.onerror = hata; r.src = src;
  });

  const kur = async () => {
    const tuval = document.createElement('canvas');
    const gl = tuval.getContext('webgl2', { antialias: true, alpha: true });
    if (!gl) return;
    const [doku, yuk] = await Promise.all([resim('foto/harita-doku.webp'), resim('foto/harita-yukseklik.png')]);

    // Yükseklik ızgarası
    const nx = yuk.width, ny = yuk.height;
    const ara = document.createElement('canvas'); ara.width = nx; ara.height = ny;
    const c2 = ara.getContext('2d', { willReadFrequently: true }); c2.drawImage(yuk, 0, 0);
    const ham = c2.getImageData(0, 0, nx, ny).data;
    const h = (i, j) => ham[(j * nx + i) * 4] / 255 * TEPE * ABART;
    const yer3 = (u, v, ek = 0) => [(u - .5) * EN, h(Math.round(u * (nx - 1)), Math.round(v * (ny - 1))) + ek, (v - .5) * BOY];

    // Köşeler: x, y, z, u, v, kenar (0 yüzey, 1 yan duvar)
    const k = [], s = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const u = i / (nx - 1), v = j / (ny - 1);
      k.push((u - .5) * EN, h(i, j), (v - .5) * BOY, u, v, 0);
      if (i && j) { const a = j * nx + i; s.push(a - nx - 1, a - 1, a - nx, a - nx, a - 1, a); }
    }
    const duvar = (n, f) => {
      for (let t = 0; t < n; t++) {
        const [i, j] = f(t), u = i / (nx - 1), v = j / (ny - 1), a = k.length / 6;
        k.push((u - .5) * EN, h(i, j), (v - .5) * BOY, u, v, 1, (u - .5) * EN, TABAN, (v - .5) * BOY, u, v, 1);
        if (t) s.push(a - 2, a - 1, a, a, a - 1, a + 1);
      }
    };
    duvar(nx, t => [t, 0]); duvar(nx, t => [t, ny - 1]); duvar(ny, t => [0, t]); duvar(ny, t => [nx - 1, t]);

    const parca = (tur, kod) => {
      const p = gl.createShader(tur); gl.shaderSource(p, '#version 300 es\nprecision highp float;' + kod); gl.compileShader(p); return p;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, parca(gl.VERTEX_SHADER,
      'layout(location=0) in vec3 p;layout(location=1) in vec3 q;uniform mat4 m;out vec3 w;void main(){w=q;gl_Position=m*vec4(p,1.);}'));
    gl.attachShader(prog, parca(gl.FRAGMENT_SHADER, `
      in vec3 w;out vec4 c;uniform sampler2D d;uniform vec2 a;uniform float vurgu;
      void main(){
        if(w.z>.5){c=vec4(.86,.80,.60,1.);return;}
        vec3 r=texture(d,w.xy).rgb;
        float u=length((w.xy-a)*vec2(${EN},${BOY})),f=fwidth(u);
        float ic=1.-smoothstep(1.25-f,1.25+f,u);
        float halka=1.-smoothstep(.045,.045+f*1.5,abs(u-1.25));
        r=mix(r,vec3(.99,.88,.56),ic*(.52+.2*vurgu));
        r=mix(r,vec3(1.,.98,.94),halka);
        c=vec4(r,1.);
      }`));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(k), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(s), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, doku);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const kabuk = gl.getExtension('EXT_texture_filter_anisotropic');
    if (kabuk) gl.texParameterf(gl.TEXTURE_2D, kabuk.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.enable(gl.DEPTH_TEST);
    const U = n => gl.getUniformLocation(prog, n);
    const um = U('m'), uv = U('vurgu');
    gl.uniform2f(U('a'), ARAZI.u, ARAZI.v);

    // Kamera: yön (0 kuzeyden bakış), eğim, uzaklık çarpanı ve bakılan nokta
    const ev = () => ({ yon: -.24, egim: .58, uzak: 1, x: 0, y: .3, z: 0 });
    const kus = { yon: -.24, egim: 1.35, uzak: 1.12, x: 0, y: .3, z: 0 };
    let kam = sakin ? ev() : { ...kus }, hedef = ev();
    const FOV = .5;
    let M, genis = 0, yuksek = 0, kare = 0;

    const matris = () => {
      const oran = genis / yuksek, f = 1 / Math.tan(FOV / 2);
      const d = kam.uzak * (oran < 1.2 ? 19.5 / (2 * Math.tan(FOV / 2) * oran) : 32.5);
      const ce = Math.cos(kam.egim), se = Math.sin(kam.egim), cy = Math.cos(kam.yon), sy = Math.sin(kam.yon);
      // Göz kuzeyde (−z), güneye bakar
      const b = [sy * ce, se, -cy * ce];
      const sg = [-cy, 0, -sy];
      const yk = [b[1] * sg[2] - b[2] * sg[1], b[2] * sg[0] - b[0] * sg[2], b[0] * sg[1] - b[1] * sg[0]];
      const g = [kam.x + b[0] * d, kam.y + b[1] * d, kam.z + b[2] * d];
      const ic = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
      const n = 1, uz = 160, A = (uz + n) / (n - uz), B = 2 * uz * n / (n - uz);
      const V = [sg, yk, b].map(r => [r[0], r[1], r[2], -ic(r, g)]);
      const kay = oran < 1.2 ? .02 : -.1; // başlığa yer açmak için aşağı kaydırılır
      const P = [V[0].map(t => t * f / oran), V[1].map((t, i) => t * f - kay * V[2][i]), V[2].map((t, i) => t * A + (i === 3 ? B : 0)), V[2].map(t => -t)];
      return new Float32Array([0, 1, 2, 3].flatMap(i => P.map(r => r[i])));
    };
    const ekran = p => {
      const t = [0, 1, 3].map(r => M[r] * p[0] + M[4 + r] * p[1] + M[8 + r] * p[2] + M[12 + r]);
      return [(t[0] / t[2] + 1) / 2 * genis, (1 - t[1] / t[2]) / 2 * yuksek];
    };

    const ciz = () => {
      M = matris();
      gl.viewport(0, 0, tuval.width, tuval.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(um, false, M);
      gl.uniform1f(uv, ARAZI.e.getAttribute('aria-pressed') === 'true' ? 1 : 0);
      gl.drawElements(gl.TRIANGLES, s.length, gl.UNSIGNED_INT, 0);
      yerler.forEach(y => { const [a, b] = ekran(y.p); y.e.style.left = a.toFixed(1) + 'px'; y.e.style.top = b.toFixed(1) + 'px'; });
      pusula.style.rotate = (Math.PI - kam.yon) + 'rad';
    };
    const adim = () => {
      kare = 0;
      let fark = 0;
      for (const a in hedef) { const f = hedef[a] - kam[a]; kam[a] += sakin ? f : f * .11; fark = Math.max(fark, Math.abs(f)); }
      ciz();
      if (fark > .002 && !sakin) iste();
    };
    const iste = () => { kare ||= requestAnimationFrame(adim); };
    const sinir = (n, a, b) => Math.min(b, Math.max(a, n));
    const boyut = () => {
      genis = kutu.clientWidth; yuksek = kutu.clientHeight;
      const o = Math.min(2, devicePixelRatio || 1);
      tuval.width = Math.round(genis * o); tuval.height = Math.round(yuksek * o);
      iste();
    };

    // Düğmeler
    const pusula = kutu.querySelector('.pusula svg');
    const yakin = c => { hedef.uzak = sinir(hedef.uzak * c, .38, 1.25); iste(); };
    kutu.querySelector('[data-h="+"]').addEventListener('click', () => yakin(.75));
    kutu.querySelector('[data-h="-"]').addEventListener('click', () => yakin(1 / .75));
    kutu.querySelector('.pusula').addEventListener('click', () => { sec(null); hedef = ev(); kam.yon %= Math.PI * 2; iste(); });
    odak = y => {
      if (y) { const [x, yy, z] = y.p; hedef = { ...hedef, x: x * .8, y: Math.min(yy, 1.6) + .5, z: z * .8, uzak: Math.min(hedef.uzak, .76) }; }
      else hedef = { ...ev(), yon: hedef.yon, egim: hedef.egim };
      iste();
    };

    // Sürükleme. Parmakla yatay sürükleme döndürür, dikey hareket sayfayı kaydırmaya devam eder.
    let tut = null;
    tuval.addEventListener('pointerdown', e => { if (e.button) return; tut = [e.clientX, e.clientY]; tuval.setPointerCapture(e.pointerId); });
    tuval.addEventListener('pointermove', e => {
      if (!tut) return;
      hedef.yon += (e.clientX - tut[0]) * .006;
      if (e.pointerType === 'mouse') hedef.egim = sinir(hedef.egim + (e.clientY - tut[1]) * .005, .3, 1.45);
      tut = [e.clientX, e.clientY]; kutu.classList.add('denendi'); iste();
    });
    ['pointerup', 'pointercancel'].forEach(o => tuval.addEventListener(o, () => { tut = null; }));
    tuval.addEventListener('keydown', e => {
      const t = { ArrowLeft: ['yon', -.2], ArrowRight: ['yon', .2], ArrowUp: ['egim', .12], ArrowDown: ['egim', -.12] }[e.key];
      if (e.key === '+' || e.key === '-') yakin(e.key === '+' ? .75 : 1 / .75);
      else if (!t) return;
      else { hedef[t[0]] += t[1]; hedef.egim = sinir(hedef.egim, .3, 1.45); iste(); }
      e.preventDefault();
    });
    tuval.addEventListener('webglcontextlost', e => { e.preventDefault(); kutu.classList.remove('acik'); yerler.forEach(y => y.e.removeAttribute('style')); });

    yerler.forEach(y => { y.p = yer3(y.u, y.v); });
    tuval.tabIndex = 0;
    tuval.setAttribute('role', 'img');
    tuval.setAttribute('aria-label', kutu.querySelector('img').alt + '. Ok tuşlarıyla döner, artı ve eksiyle yakınlaşır.');
    kutu.querySelector('picture').after(tuval);
    kutu.classList.add('acik');
    boyut(); ciz();
    new ResizeObserver(boyut).observe(kutu);
  };

  // Harita ekrana yaklaşınca yüklenir
  new IntersectionObserver((g, o) => {
    if (!g.some(e => e.isIntersecting)) return;
    o.disconnect(); kur().catch(() => {});
  }, { rootMargin: '0px 0px -25% 0px' }).observe(kutu);
}
