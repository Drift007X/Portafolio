// ─────────────────────────────────────────────────────────────
//  Skin3D · visor 3D de skins de Minecraft hecho a mano, sin librerías.
//
//  Igual que el visor de modelos de EsparragoCAT: WebGL hecho a mano,
//  con perspectiva real (las texturas no se deforman).
//   · Con aceleración por hardware usa la placa.
//   · Sin aceleración, el navegador hace WebGL por el procesador: se
//     baja la resolución para que siga fluido.
//   · Si no hay WebGL de ninguna forma, queda Canvas 2D sin perspectiva
//     (vista plana, tampoco se deforma).
//  Las vistas previas se dibujan con un único lienzo WebGL compartido
//  que se libera al terminar.
//
//  Para no gastar: dibuja a 60 cuadros como máximo, se pausa cuando el
//  visor sale de la pantalla o la pestaña queda atrás, y respeta
//  "reducir movimiento" del sistema.
//
//  Para probar un motor a mano: portafolio.html?visor=2d  o  ?visor=webgl
// ─────────────────────────────────────────────────────────────
(function () {
  'use strict';
  var PI = Math.PI, RAD = PI / 180;
  var REDUCE = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var CAM = 90;   // distancia de la cámara (en píxeles de skin): más chico = más perspectiva
  var ZR = 80;    // rango de profundidad para WebGL

  /* ---------- imágenes ---------- */
  var imgCache = {};
  function loadImage(src) {
    if (!src) return Promise.reject(new Error('sin imagen'));
    if (imgCache[src]) return imgCache[src];
    imgCache[src] = new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { delete imgCache[src]; rej(new Error('no carga ' + src)); };
      im.src = src;
    });
    return imgCache[src];
  }

  /* ---------- matrices 3x4 (filas) ---------- */
  function mul(A, B) {
    var r = new Array(12);
    for (var i = 0; i < 3; i++) {
      var a0 = A[i * 4], a1 = A[i * 4 + 1], a2 = A[i * 4 + 2];
      r[i * 4] = a0 * B[0] + a1 * B[4] + a2 * B[8];
      r[i * 4 + 1] = a0 * B[1] + a1 * B[5] + a2 * B[9];
      r[i * 4 + 2] = a0 * B[2] + a1 * B[6] + a2 * B[10];
      r[i * 4 + 3] = a0 * B[3] + a1 * B[7] + a2 * B[11] + A[i * 4 + 3];
    }
    return r;
  }
  function T(x, y, z) { return [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]; }
  function RX(a) { var c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]; }
  function RY(a) { var c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]; }
  function RZ(a) { var c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]; }
  // Como en el juego: primero X, después Y, después Z
  function RXYZ(x, y, z) { return mul(RZ(z), mul(RY(y), RX(x))); }
  function ap(m, p) {
    var x = p[0], y = p[1], z = p[2];
    return [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
  }
  var L1 = norm([0.3, 1, 0.8]), L2 = norm([-0.3, 1, -0.8]);
  function norm(v) { var n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; }
  function smooth(x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }

  /* ---------- modelo ---------- */
  // Ejes: y hacia arriba, +z es el frente, los pies en y = 0. Medidas del juego.
  // Cada caja: tamaño, uv, centro relativo al pivote, inflado, y si va espejada o dada vuelta.
  function boxFaces(b) {
    var w = b.size[0], h = b.size[1], d = b.size[2], u = b.uv[0], v = b.uv[1], g = b.inf || 0;
    var hx = w / 2 + g, hy = h / 2 + g, hz = d / 2 + g, o = b.off;
    function P(sx, sy, sz) {
      var x = sx * hx, y = sy * hy, z = sz * hz;
      if (b.flip) { x = -x; z = -z; }
      return [o[0] + x, o[1] + y, o[2] + z];
    }
    var R = [u, v + d, d, h], L = [u + d + w, v + d, d, h];
    if (b.mirror) { var k = R; R = L; L = k; }
    var F = [
      [[u + d, v + d, w, h], P(-1, 1, 1), P(1, 1, 1), P(-1, -1, 1)],          // frente
      [[u + d + w + d, v + d, w, h], P(1, 1, -1), P(-1, 1, -1), P(1, -1, -1)], // espalda
      [R, P(-1, 1, -1), P(-1, 1, 1), P(-1, -1, -1)],                         // derecha
      [L, P(1, 1, 1), P(1, 1, -1), P(1, -1, 1)],                             // izquierda
      [[u + d, v, w, d], P(-1, 1, -1), P(1, 1, -1), P(-1, 1, 1)],            // arriba
      // abajo: en el juego la fila de arriba de la textura va contra la espalda
      [[u + d + w, v, w, d], P(-1, -1, -1), P(1, -1, -1), P(-1, -1, 1), -1]
    ];
    return F.map(function (f) {
      var a = f[1], c1 = f[2], c2 = f[3];
      if (b.mirror) { var na = c1, nb = a; c2 = [c2[0] + c1[0] - a[0], c2[1] + c1[1] - a[1], c2[2] + c1[2] - a[2]]; a = na; c1 = nb; }
      return { t: f[0], c: [a, c1, c2], tex: b.tex || 'skin', sg: (b.mirror ? -1 : 1) * (f[4] || 1) };
    });
  }

  function buildModel(slim, legacy) {
    var A = slim ? [3, 12, 4] : [4, 12, 4], ao = slim ? 0.5 : 1, ay = slim ? 21.5 : 22;
    function box(size, uv, off, inf, extra) {
      var b = { size: size, uv: uv, off: off, inf: inf || 0 };
      if (extra) for (var k in extra) b[k] = extra[k];
      return b;
    }
    function part(name, pivot, boxes, parent) {
      var faces = [];
      boxes.forEach(function (b) { faces = faces.concat(boxFaces(b)); });
      return { name: name, base: pivot, boxes: boxes, faces: faces, parent: parent || null, rx: 0, ry: 0, rz: 0, d: [0, 0, 0], world: null };
    }
    var over = function (size, uv, off) { return legacy ? [] : [box(size, uv, off, 0.25)]; };
    var body = part('body', [0, 24, 0], [box([8, 12, 4], [16, 16], [0, -6, 0])].concat(over([8, 12, 4], [16, 32], [0, -6, 0])));
    var head = part('head', [0, 24, 0], [box([8, 8, 8], [0, 0], [0, 4, 0]), box([8, 8, 8], [32, 0], [0, 4, 0], 0.5)]);
    var rArm = part('rightArm', [-5, ay, 0], [box(A, [40, 16], [-ao, -4, 0])].concat(over(A, [40, 32], [-ao, -4, 0])));
    var lArm = part('leftArm', [5, ay, 0], legacy ? [box(A, [40, 16], [ao, -4, 0], 0, { mirror: true })]
      : [box(A, [32, 48], [ao, -4, 0]), box(A, [48, 48], [ao, -4, 0], 0.25)]);
    var rLeg = part('rightLeg', [-1.9, 12, 0], [box([4, 12, 4], [0, 16], [0, -6, 0])].concat(over([4, 12, 4], [0, 32], [0, -6, 0])));
    var lLeg = part('leftLeg', [1.9, 12, 0], legacy ? [box([4, 12, 4], [0, 16], [0, -6, 0], 0, { mirror: true })]
      : [box([4, 12, 4], [16, 48], [0, -6, 0]), box([4, 12, 4], [0, 48], [0, -6, 0], 0.25)]);
    // Capa y élitros cuelgan del cuerpo (lo siguen al agacharse)
    var cape = part('cape', [0, 0, -2], [box([10, 16, 1], [0, 0], [0, -8, -0.5], 0, { tex: 'cape', flip: true })], body);
    var wl = part('elytraL', [5, 0, -2], [box([10, 20, 2], [22, 0], [-5, -10, -1], 1, { tex: 'cape' })], body);
    var wr = part('elytraR', [-5, 0, -2], [box([10, 20, 2], [22, 0], [5, -10, -1], 1, { tex: 'cape', mirror: true })], body);
    return [body, head, rArm, lArm, rLeg, lLeg, cape, wl, wr];
  }

  // ¿Brazos finos (Alex)? La columna que sobra en el brazo ancho está vacía.
  function isSlim(img) {
    if (img.height * 2 <= img.width) return false;
    try {
      var k = img.width / 64, c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      var x = c.getContext('2d'); x.drawImage(img, 0, 0);
      var d = x.getImageData(Math.floor(54 * k), Math.floor(20 * k), Math.max(1, Math.floor(2 * k)), Math.floor(12 * k)).data;
      for (var i = 3; i < d.length; i += 4) if (d[i] !== 0) return false;
      return true;
    } catch (e) { return false; }
  }

  /* ---------- escena ---------- */
  function Scene() {
    this.tex = { skin: null, cape: null };
    this.parts = null; this.P = {};
    this.capeMode = 'none';
    this.rootDy = 0; this.rootRy = 0;
  }
  // ¿La textura tiene píxeles semitransparentes? (para dibujarlos mezclados)
  function hasSemi(img) {
    try {
      var c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      var x = c.getContext('2d'); x.drawImage(img, 0, 0);
      var d = x.getImageData(0, 0, c.width, c.height).data;
      for (var i = 3; i < d.length; i += 4) if (d[i] > 0 && d[i] < 250) return true;
      return false;
    } catch (e) { return true; } // no se puede leer: mejor asumir que sí
  }
  function texInfo(img) { return { img: img, k: img.width / 64, w: img.width, h: img.height, semi: hasSemi(img) }; }
  Scene.prototype.setSkin = function (img) {
    var legacy = img.height * 2 <= img.width;
    this.tex.skin = texInfo(img);
    this.parts = buildModel(isSlim(img), legacy);
    var P = this.P = {};
    this.parts.forEach(function (p) { P[p.name] = p; });
  };
  Scene.prototype.setCape = function (img) {
    this.tex.cape = img ? texInfo(img) : null;
  };
  Scene.prototype.shows = function (p) {
    if (p.name === 'cape') return this.capeMode === 'cape' && !!this.tex.cape;
    if (p.name === 'elytraL' || p.name === 'elytraR') return this.capeMode === 'elytra' && !!this.tex.cape;
    return true;
  };

  // Pose y movimiento. st: { pose, t (s), still, hx, hy, gesture:{k, p (0..1), s} }
  Scene.prototype.animate = function (st) {
    if (!this.parts) return;
    var P = this.P, t = st.t || 0, live = st.still ? 0 : 1;
    this.parts.forEach(function (p) { p.rx = p.ry = p.rz = 0; p.d[0] = p.d[1] = p.d[2] = 0; });
    this.rootDy = 0; this.rootRy = 0;

    // Respiración de los brazos, igual que en el juego
    var sw = Math.cos(t * 1.8 * live) * 0.05 + 0.05, sx = Math.sin(t * 1.34) * 0.05 * live;
    P.rightArm.rz = -sw; P.leftArm.rz = sw;
    P.rightArm.rx = sx; P.leftArm.rx = -sx;
    var capeTilt = 6 * RAD + Math.sin(t * 1.3) * 2 * RAD * live;

    var pose = st.pose || 'idle';
    if (pose === 'walk' || pose === 'run') {
      var run = pose === 'run', a = run ? 0.9 : 0.5, w = run ? 11 : 6.5, c = Math.cos(t * w);
      P.rightArm.rx += -c * a * (run ? 1.3 : 1); P.leftArm.rx += c * a * (run ? 1.3 : 1);
      P.rightLeg.rx = c * a * 1.4; P.leftLeg.rx = -c * a * 1.4;
      if (run) { P.rightArm.rz -= 0.12; P.leftArm.rz += 0.12; P.head.rx = 0.1; }
      this.rootDy = Math.abs(Math.sin(t * w)) * (run ? 0.9 : 0.35);
      capeTilt += a * 45 * RAD + Math.sin(t * w * 2) * 3 * RAD;
    } else if (pose === 'sneak') {
      P.body.rx = 0.5; P.body.d[1] = -3.2;
      P.head.d[1] = -4.2;
      P.rightArm.d[1] = P.leftArm.d[1] = -3.2;
      P.rightArm.rx += 0.4; P.leftArm.rx += 0.4;
      P.rightLeg.d[2] = P.leftLeg.d[2] = -4;
      P.rightLeg.d[1] = P.leftLeg.d[1] = -0.2;
      capeTilt += 20 * RAD;
    }

    // La cabeza sigue al puntero
    P.head.ry += st.hy || 0; P.head.rx += st.hx || 0;

    // Gestos de una sola vez
    var g = st.gesture;
    if (g) {
      var k = g.p;
      if (g.k === 'jump') {
        var up = Math.sin(k * PI);
        this.rootDy += up * 7;
        P.rightLeg.rx += -up * 0.35; P.leftLeg.rx += up * 0.35;
        P.rightArm.rz -= up * 0.55; P.leftArm.rz += up * 0.55;
        capeTilt += up * 25 * RAD;
      } else if (g.k === 'wave') {
        var sube = smooth(k * 4) * smooth((1 - k) * 4);
        P.rightArm.rz = P.rightArm.rz * (1 - sube) - (150 * RAD + Math.sin(g.s * 14) * 18 * RAD) * sube;
        P.rightArm.rx *= (1 - sube);
      }
    }

    P.cape.rx = capeTilt;
    var ex = 15 * RAD, ez = 15 * RAD;
    if (pose === 'sneak') { ex = 25 * RAD; ez = 20 * RAD; }
    P.elytraL.rx = ex; P.elytraL.rz = ez;
    P.elytraR.rx = ex; P.elytraR.rz = -ez;
  };

  // Calcula las caras visibles en espacio de cámara.
  // cam: { yaw, pitch, ty (altura que va al centro), viewH (cuánto modelo entra de alto), zoom }
  Scene.prototype.frame = function (cam) {
    var root = mul(T(0, this.rootDy, 0), RY(this.rootRy));
    var view = mul(RX(cam.pitch), mul(RY(cam.yaw), T(0, -cam.ty, 0)));
    var out = [], self = this;
    this.parts.forEach(function (p) {
      var local = mul(T(p.base[0] + p.d[0], p.base[1] + p.d[1], p.base[2] + p.d[2]), RXYZ(p.rx, p.ry, p.rz));
      p.world = mul(p.parent ? p.parent.world : root, local);
    });
    this.parts.forEach(function (p) {
      if (!self.shows(p)) return;
      var tex = null, mv = mul(view, p.world), faces = [];
      for (var i = 0; i < p.faces.length; i++) {
        var f = p.faces[i];
        tex = self.tex[f.tex]; if (!tex) continue;
        var w0 = ap(p.world, f.c[0]), w1 = ap(p.world, f.c[1]), w2 = ap(p.world, f.c[2]);
        var v0 = ap(view, w0), v1 = ap(view, w1), v2 = ap(view, w2);
        // normal hacia adentro (por cómo están ordenadas las esquinas)
        var ax = v1[0] - v0[0], ay = v1[1] - v0[1], az = v1[2] - v0[2];
        var bx = v2[0] - v0[0], by = v2[1] - v0[1], bz = v2[2] - v0[2];
        var nx = (ay * bz - az * by) * f.sg, ny = (az * bx - ax * bz) * f.sg, nz = (ax * by - ay * bx) * f.sg;
        if (cam.ortho ? nz >= 0 : nx * -v0[0] + ny * -v0[1] + nz * (CAM - v0[2]) >= 0) continue; // de espaldas
        // luz fija respecto del modelo: arriba clarito, frente y espalda medio, costados más oscuros
        ax = w1[0] - w0[0]; ay = w1[1] - w0[1]; az = w1[2] - w0[2];
        bx = w2[0] - w0[0]; by = w2[1] - w0[1]; bz = w2[2] - w0[2];
        var n = norm([-(ay * bz - az * by) * f.sg, -(az * bx - ax * bz) * f.sg, -(ax * by - ay * bx) * f.sg]);
        var l = Math.min(1, 0.5 + 0.6 * (Math.max(0, n[0] * L1[0] + n[1] * L1[1] + n[2] * L1[2]) + Math.max(0, n[0] * L2[0] + n[1] * L2[1] + n[2] * L2[2])));
        faces.push({ t: f.t, tex: tex, P: [v0, v1, v2], l: l });
      }
      if (faces.length) out.push({ z: ap(mv, p.boxes[0].off)[2], faces: faces, name: p.name });
    });
    return out;
  };

  /* ---------- motor Canvas 2D ---------- */
  var SH = 8; // niveles de luz
  function shadeSet(tex) {
    if (tex.shades) return tex.shades;
    tex.shades = [];
    for (var i = 0; i < SH; i++) {
      var k = 0.5 + 0.5 * i / (SH - 1), c = document.createElement('canvas');
      c.width = tex.w; c.height = tex.h;
      var x = c.getContext('2d');
      x.drawImage(tex.img, 0, 0);
      if (k < 1) {
        x.globalCompositeOperation = 'source-atop';
        x.fillStyle = 'rgba(0,0,0,' + (1 - k).toFixed(3) + ')';
        x.fillRect(0, 0, c.width, c.height);
      }
      tex.shades.push(c);
    }
    return tex.shades;
  }
  function CanvasRenderer(canvas) {
    var ctx = null;
    try { ctx = canvas.getContext('2d'); } catch (e) {}
    if (!ctx) return;
    this.kind = '2d'; this.canvas = canvas; this.ctx = ctx;
  }
  CanvasRenderer.prototype.draw = function (sc, cam0) {
    var cam = {}; for (var q in cam0) cam[q] = cam0[q];
    cam.ortho = true; cam.viewH = cam.viewH * 0.9; // sin perspectiva se ve un poco más chico
    var ctx = this.ctx, W = this.canvas.width, H = this.canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!sc.parts) return;
    var list = sc.frame(cam);
    list.sort(function (a, b) { return a.z - b.z; }); // de atrás hacia adelante
    var s = H / cam.viewH * (cam.zoom || 1), cx = W / 2, cy = H * (cam.cy || 0.5);
    ctx.imageSmoothingEnabled = false;
    for (var i = 0; i < list.length; i++) {
      var faces = list[i].faces;
      for (var j = 0; j < faces.length; j++) {
        var f = faces[j], p = f.P, t = f.tex, r = f.t;
        var k0 = 1, k1 = 1, k2 = 1; // sin perspectiva: así la imagen torcida coincide exacto con la cara
        var x0 = cx + p[0][0] * s * k0, y0 = cy - p[0][1] * s * k0;
        var ux = (cx + p[1][0] * s * k1 - x0) / r[2], uy = (cy - p[1][1] * s * k1 - y0) / r[2];
        var vx = (cx + p[2][0] * s * k2 - x0) / r[3], vy = (cy - p[2][1] * s * k2 - y0) / r[3];
        // medio píxel de más en cada borde para que no se vean rendijas
        var eu = 0.5 / (Math.hypot(ux, uy) || 1), ev = 0.5 / (Math.hypot(vx, vy) || 1);
        var lv = Math.round((f.l - 0.5) / 0.5 * (SH - 1));
        ctx.setTransform(ux, uy, vx, vy, x0, y0);
        ctx.drawImage(shadeSet(t)[lv < 0 ? 0 : lv], r[0] * t.k, r[1] * t.k, r[2] * t.k, r[3] * t.k, -eu, -ev, r[2] + eu * 2, r[3] + ev * 2);
      }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  };
  CanvasRenderer.prototype.dispose = function () {};

  /* ---------- motor WebGL ---------- */
  var GL_OPTS = { alpha: true, antialias: true, premultipliedAlpha: true, depth: true };
  function GLRenderer(canvas, extra) {
    var gl = null, o = {}, k;
    for (k in GL_OPTS) o[k] = GL_OPTS[k];
    if (extra) for (k in extra) o[k] = extra[k];
    if (SOFT) o.antialias = false; // por software el suavizado cuesta mucho
    try { gl = canvas.getContext('webgl', o); } catch (e) {}
    if (!gl || gl.isContextLost()) return;
    this.kind = 'webgl'; this.canvas = canvas; this.texs = [];
    var st = canvas._s3dgl;
    if (!st || st.gl !== gl) {
      var prog = gl.createProgram();
      [[gl.VERTEX_SHADER,
        'attribute vec3 p;attribute vec2 uv;attribute float sh;uniform vec4 k;uniform vec2 o;varying vec2 v;varying float s;' +
        'void main(){float w=(k.z-p.z)/k.z;gl_Position=vec4(p.x*k.x+o.x*w,p.y*k.y+o.y*w,(-p.z/k.w)*w,w);v=uv;s=sh;}'],
       [gl.FRAGMENT_SHADER,
        // modo 0: solo lo opaco (escribe profundidad). modo 1: solo lo semitransparente, mezclado encima
        'precision mediump float;uniform sampler2D t;uniform float m;varying vec2 v;varying float s;' +
        'void main(){vec4 c=texture2D(t,v);if(m<0.5){if(c.a<0.98)discard;gl_FragColor=vec4(c.rgb*s,1.0);}' +
        'else{if(c.a<0.004||c.a>=0.98)discard;gl_FragColor=vec4(c.rgb*s*c.a,c.a);}}']].forEach(function (x) {
        var h = gl.createShader(x[0]); gl.shaderSource(h, x[1]); gl.compileShader(h); gl.attachShader(prog, h);
      });
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
      st = canvas._s3dgl = {
        gl: gl, prog: prog, buf: gl.createBuffer(),
        a: ['p', 'uv', 'sh'].map(function (n) { return gl.getAttribLocation(prog, n); }),
        k: gl.getUniformLocation(prog, 'k'), o: gl.getUniformLocation(prog, 'o'), m: gl.getUniformLocation(prog, 'm')
      };
    }
    this.st = st;
    this.gl = gl; // listo
  }
  GLRenderer.prototype.texture = function (tex) {
    var gl = this.gl;
    for (var i = 0; i < this.texs.length; i++) if (this.texs[i].img === tex.img) return this.texs[i].t;
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tex.img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.texs.push({ img: tex.img, t: t });
    // las texturas que ya no usa la escena se borran
    if (this.texs.length > 4) { var old = this.texs.shift(); gl.deleteTexture(old.t); }
    return t;
  };
  GLRenderer.prototype.draw = function (sc, cam) {
    var gl = this.gl, st = this.st, W = this.canvas.width, H = this.canvas.height;
    if (gl.isContextLost()) return;
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!sc.parts) return;
    gl.useProgram(st.prog);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
    var s = H / cam.viewH * (cam.zoom || 1), cy = H * (cam.cy || 0.5);
    gl.uniform4f(st.k, 2 * s / W, 2 * s / H, CAM, ZR);
    gl.uniform2f(st.o, 0, (H / 2 - cy) * 2 / H);
    var list = sc.frame(cam), E = 0.01, quads = [];
    list.forEach(function (part) {
      part.faces.forEach(function (f) {
        var p = f.P, r = f.t, k = f.tex.k, tw = f.tex.w, th = f.tex.h;
        var p3 = [p[1][0] + p[2][0] - p[0][0], p[1][1] + p[2][1] - p[0][1], p[1][2] + p[2][2] - p[0][2]];
        var u0 = (r[0] + E) * k / tw, v0 = (r[1] + E) * k / th, u1 = (r[0] + r[2] - E) * k / tw, v1 = (r[1] + r[3] - E) * k / th;
        var q = [[p[0], u0, v0], [p[1], u1, v0], [p3, u1, v1], [p[2], u0, v1]], v = [];
        [0, 1, 2, 0, 2, 3].forEach(function (i) { var c = q[i]; v.push(c[0][0], c[0][1], c[0][2], c[1], c[2], f.l); });
        quads.push({ tex: f.tex, v: v, z: (p[1][2] + p[2][2]) / 2 });
      });
    });
    var self = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, st.buf);
    st.a.forEach(function (a) { gl.enableVertexAttribArray(a); });
    // dibuja tandas seguidas con la misma textura
    function runs(qs) {
      var i = 0;
      while (i < qs.length) {
        var tex = qs[i].tex, v = [];
        while (i < qs.length && qs[i].tex === tex) { Array.prototype.push.apply(v, qs[i].v); i++; }
        gl.bindTexture(gl.TEXTURE_2D, self.texture(tex));
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STREAM_DRAW);
        gl.vertexAttribPointer(st.a[0], 3, gl.FLOAT, false, 24, 0);
        gl.vertexAttribPointer(st.a[1], 2, gl.FLOAT, false, 24, 12);
        gl.vertexAttribPointer(st.a[2], 1, gl.FLOAT, false, 24, 20);
        gl.drawArrays(gl.TRIANGLES, 0, v.length / 6);
      }
    }
    // 1) lo opaco, con profundidad
    gl.uniform1f(st.m, 0);
    runs(quads.slice().sort(function (a, b) { return a.tex === b.tex ? 0 : a.tex === sc.tex.skin ? -1 : 1; }));
    // 2) los píxeles semitransparentes, de atrás hacia adelante, mezclados encima
    var semi = quads.filter(function (q) { return q.tex.semi; });
    if (semi.length) {
      semi.sort(function (a, b) { return a.z - b.z; });
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.uniform1f(st.m, 1);
      runs(semi);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
  };
  GLRenderer.prototype.dispose = function () {
    var gl = this.gl;
    if (!gl.isContextLost()) this.texs.forEach(function (x) { gl.deleteTexture(x.t); });
    this.texs = [];
  };

  /* ---------- qué motor usar ---------- */
  var FORCED = (/[?&]visor=(2d|webgl)/.exec(location.search) || [])[1] || null;
  var chosen = null, SOFT = false;
  function backend() {
    if (chosen) return chosen;
    chosen = '2d';
    try {
      var c = document.createElement('canvas'), gl = c.getContext('webgl', GL_OPTS);
      if (gl) {
        chosen = 'webgl';
        var dbg = gl.getExtension('WEBGL_debug_renderer_info');
        var name = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
        // WebGL hecho por el procesador (sin aceleración): anda, pero con menos resolución
        SOFT = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
        var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      }
    } catch (e) {}
    if (FORCED) chosen = FORCED;
    return chosen;
  }

  /* ---------- tamaño del lienzo ---------- */
  function fit(canvas, maxDpr, scale) {
    var box = canvas.parentNode, r = Math.min(window.devicePixelRatio || 1, maxDpr || 1.5) * (scale || 1);
    var w = Math.max(1, box.clientWidth), h = Math.max(1, box.clientHeight);
    var W = Math.round(w * r), H = Math.round(h * r);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  }

  /* ---------- visor interactivo ---------- */
  // opts: { skin, cape, capeMode ('cape'|'elytra'), back (mostrar de espaldas), fps }
  function create(canvas, opts) {
    opts = opts || {};
    var sc = new Scene(), R = null, dead = false, ro = null, io = null;
    var FPS = opts.fps || 60;
    var cam = { yaw: opts.back ? PI - 0.5 : 0.5, pitch: 0.12, ty: 16, viewH: 48, zoom: 1, cy: 0.46 };
    if (opts.yaw != null) cam.yaw = opts.yaw;
    var st = { pose: 'idle', t: 0, hx: 0, hy: 0, gesture: null };
    var spin = false, visible = true, raf = 0, lastT = 0, lastDraw = 0, dirty = true;
    var drag = null, mx = 0.5, my = 0.5, over = false;
    var gestureDef = null;

    function makeRenderer(cv, kind) {
      if (kind === 'webgl') { var g = new GLRenderer(cv); if (g.gl) return g; }
      var c = new CanvasRenderer(cv); return c.ctx ? c : null;
    }
    R = makeRenderer(canvas, backend());
    if (!R) {
      // El lienzo ya tenía WebGL de antes: uno nuevo para Canvas 2D
      var nc = canvas.cloneNode(false); canvas.parentNode.replaceChild(nc, canvas); canvas = nc;
      R = makeRenderer(canvas, '2d');
    }
    canvas.dataset.motor = R.kind;
    canvas.title = R.kind === 'webgl' ? (SOFT ? 'Visor 3D · WebGL por procesador (sin aceleración)' : 'Visor 3D · WebGL') : 'Visor 3D · Canvas 2D (sin WebGL)';

    function animating() {
      return (!REDUCE) || st.pose !== 'idle' || spin || !!st.gesture;
    }
    function advance(dt) {
      if (!REDUCE || st.pose !== 'idle' || st.gesture) st.t += dt;
      if (spin) cam.yaw += dt * 0.8;
      if (st.gesture) {
        st.gesture.s += dt;
        st.gesture.p = Math.min(1, st.gesture.s * 1000 / gestureDef.dur);
        if (st.gesture.p >= 1) { st.gesture = null; if (api.onGestureEnd) api.onGestureEnd(); }
      }
      // la cabeza mira hacia el puntero cuando no se está arrastrando
      var ty = (over && !drag && !REDUCE) ? (mx - 0.5) * 1.1 : 0, tx = (over && !drag && !REDUCE) ? (my - 0.5) * 0.7 : 0;
      var e = Math.min(1, dt * 9);
      st.hy += (ty - st.hy) * e; st.hx += (tx - st.hx) * e;
    }
    function paint() {
      sc.animate(st);
      R.draw(sc, cam);
    }
    function tick(now) {
      raf = 0;
      if (dead) return;
      var anim = animating() && visible && !document.hidden;
      if (anim) raf = requestAnimationFrame(tick);
      // tope de cuadros, salvo que haya algo urgente (arrastrar, un botón)
      // con pantallas de más de 60 Hz se saltean cuadros para quedar en 60 parejos
      var step = 1000 / FPS;
      if (anim && !dirty && now - lastDraw < step - 1) return;
      var dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 0;
      lastT = anim ? now : 0;
      advance(dt);
      paint();
      lastDraw = (now - lastDraw < step * 2) ? Math.min(now, Math.max(lastDraw + step, now - step)) : now;
      dirty = false;
    }
    function request() { dirty = true; if (!raf && !dead) raf = requestAnimationFrame(tick); }
    function resize() { fit(canvas, SOFT ? 1 : 1.5, lowQ ? LOW_SCALE : 1); request(); }
    // Sin aceleración (WebGL por procesador o Canvas 2D), mientras se arrastra o se hace zoom
    // se dibuja a media resolución y sin tope de cuadros: lo que más cuesta es la cantidad de
    // píxeles. Al soltar vuelve a la resolución completa.
    var LOW_SCALE = 0.5, lowQ = false, lowTimer = 0;
    function cheap() { return SOFT || R.kind === '2d'; }
    function setLow(on) {
      clearTimeout(lowTimer);
      if (!cheap() || lowQ === on) return;
      lowQ = on;
      canvas.style.imageRendering = on ? 'pixelated' : '';
      resize();
    }
    function lowFor(ms) { setLow(true); lowTimer = setTimeout(function () { if (!drag) setLow(false); }, ms); }

    function down(e) {
      drag = { x: e.clientX, y: e.clientY };
      setLow(true);
      try { canvas.setPointerCapture(e.pointerId); } catch (x) {}
      if (api.onGrab) api.onGrab();
    }
    function move(e) {
      if (drag) {
        cam.yaw += (e.clientX - drag.x) * 0.01;
        cam.pitch = Math.max(-0.5, Math.min(0.9, cam.pitch + (e.clientY - drag.y) * 0.006));
        drag.x = e.clientX; drag.y = e.clientY;
        request();
      } else if (e.pointerType === 'mouse') {
        var r = canvas.getBoundingClientRect();
        mx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
        my = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
        over = true;
        if (!animating()) request();
      }
    }
    function up() { if (!drag) return; drag = null; lowFor(120); }
    function leave() { over = false; if (!animating()) request(); }
    function wheel(e) {
      e.preventDefault();
      cam.zoom = Math.max(0.6, Math.min(2.6, cam.zoom * Math.exp(-e.deltaY * 0.0015)));
      lowFor(250);
      request();
    }
    function key(e) {
      var d = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
      if (!d) return;
      e.preventDefault();
      cam.yaw += d[0]; cam.pitch = Math.max(-0.5, Math.min(0.9, cam.pitch + d[1]));
      lowFor(250);
      request();
    }
    function vis() { if (!document.hidden) { lastT = 0; request(); } }
    function lost(e) {
      // Si la placa suelta el contexto, sigue con Canvas 2D en un lienzo nuevo
      e.preventDefault();
      chosen = '2d';
      unbind();
      var nc = canvas.cloneNode(false); canvas.parentNode.replaceChild(nc, canvas); canvas = nc;
      R = makeRenderer(canvas, '2d'); canvas.dataset.motor = '2d';
      api.canvas = canvas; bind(); resize();
      if (api.onCanvasChange) api.onCanvasChange(canvas);
    }
    function bind() {
      canvas.style.touchAction = 'none';
      if (!canvas.hasAttribute('tabindex')) canvas.tabIndex = 0;
      canvas.addEventListener('pointerdown', down);
      canvas.addEventListener('pointermove', move);
      canvas.addEventListener('pointerup', up);
      canvas.addEventListener('pointercancel', up);
      canvas.addEventListener('pointerleave', leave);
      canvas.addEventListener('wheel', wheel, { passive: false });
      canvas.addEventListener('keydown', key);
      canvas.addEventListener('webglcontextlost', lost);
      if (window.ResizeObserver) { ro = new ResizeObserver(resize); ro.observe(canvas.parentNode); }
      if (window.IntersectionObserver) {
        io = new IntersectionObserver(function (es) { visible = es[es.length - 1].isIntersecting; if (visible) { lastT = 0; request(); } }, { threshold: 0.01 });
        io.observe(canvas);
      }
    }
    function unbind() {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('wheel', wheel);
      canvas.removeEventListener('keydown', key);
      canvas.removeEventListener('webglcontextlost', lost);
      if (ro) { ro.disconnect(); ro = null; }
      if (io) { io.disconnect(); io = null; }
    }
    bind();
    document.addEventListener('visibilitychange', vis);

    var GESTOS = { jump: { dur: 700 }, wave: { dur: 1700 } };
    var api = {
      canvas: canvas,
      motor: R.kind,
      onGrab: null, onGestureEnd: null, onCanvasChange: null,
      loadSkin: function (src) {
        return loadImage(src).then(function (img) { if (dead) return; sc.setSkin(img); resize(); });
      },
      loadCape: function (src, mode) {
        if (!src) { sc.setCape(null); sc.capeMode = 'none'; request(); return Promise.resolve(); }
        return loadImage(src).then(function (img) { if (dead) return; sc.setCape(img); sc.capeMode = mode || 'cape'; request(); });
      },
      setCapeMode: function (mode) { sc.capeMode = mode; request(); },
      setPose: function (name) { st.pose = name || 'idle'; lastT = 0; request(); },
      gesture: function (name) {
        gestureDef = GESTOS[name]; if (!gestureDef) return;
        st.gesture = { k: name, p: 0, s: 0 }; lastT = 0; request();
      },
      setSpin: function (on) { spin = !!on; lastT = 0; request(); },
      resetView: function () {
        cam.yaw = opts.back ? PI - 0.5 : (opts.yaw != null ? opts.yaw : 0.5);
        cam.pitch = 0.12; cam.zoom = 1; request();
      },
      isSpinning: function () { return spin; },
      render: request,
      dispose: function () {
        dead = true;
        if (raf) cancelAnimationFrame(raf);
        unbind();
        document.removeEventListener('visibilitychange', vis);
        R.dispose();
      }
    };
    var jobs = [];
    if (opts.skin) jobs.push(api.loadSkin(opts.skin));
    if (opts.cape) jobs.push(api.loadCape(opts.cape, opts.capeMode || 'cape'));
    api.ready = Promise.all(jobs);
    resize();
    return api;
  }

  /* ---------- vistas previas (imagen fija) ---------- */
  var snapGL = null, snapFree = 0;
  function freeSnap() {
    if (!snapGL) return;
    snapGL.dispose();
    var l = snapGL.gl.getExtension('WEBGL_lose_context'); if (l) l.loseContext();
    snapGL = null;
  }
  // o: { skin, cape, view: 'portrait' | 'back', size }
  function snapshot(o) {
    return Promise.all([loadImage(o.skin), o.cape ? loadImage(o.cape) : null]).then(function (r) {
      var sc = new Scene();
      sc.setSkin(r[0]);
      if (r[1]) { sc.setCape(r[1]); sc.capeMode = 'cape'; }
      sc.animate({ pose: 'idle', t: 0, still: true });
      var size = o.size || 512, c = null, R = null;
      var cam = o.view === 'back'
        ? { yaw: PI - 0.5, pitch: 0.12, ty: 16, viewH: 40, zoom: 1 }
        : { yaw: -0.5, pitch: 0.12, ty: 21, viewH: 27, zoom: 1 };
      if (backend() === 'webgl') {
        // un solo lienzo WebGL para todas las vistas previas; se suelta al terminar
        clearTimeout(snapFree);
        if (!snapGL) { var sc0 = document.createElement('canvas'); sc0.width = sc0.height = size; snapGL = new GLRenderer(sc0, { preserveDrawingBuffer: true }); if (!snapGL.gl) snapGL = null; }
        if (snapGL) { snapGL.draw(sc, cam); c = snapGL.canvas; snapFree = setTimeout(freeSnap, 1500); }
      }
      if (!c) { c = document.createElement('canvas'); c.width = c.height = size; new CanvasRenderer(c).draw(sc, cam); }
      return new Promise(function (res) {
        try {
          c.toBlob(function (b) { res(b ? URL.createObjectURL(b) : null); }, 'image/png');
        } catch (e) { res(null); } // lienzo "manchado" (imagen de otro origen)
      });
    }).catch(function () { return null; });
  }

  // 'slim' (Alex) o 'classic' (Steve), para la etiqueta de la tarjeta
  function model(src) { return loadImage(src).then(function (img) { return isSlim(img) ? 'slim' : 'classic'; }).catch(function () { return null; }); }

  window.Skin3D = { create: create, snapshot: snapshot, backend: backend, loadImage: loadImage, model: model };
})();
