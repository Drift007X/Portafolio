// Carga el changelog de un proyecto de data/novedades.js en el idioma pedido
// (si falta, el otro). Lo usan el botón «Novedades» y la página de novedades.
window.cargarChangelog = (function () {
  var cache = {};
  function bajar(url) {
    if (!cache[url]) {
      cache[url] = fetch(url, { cache: 'no-cache' }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      });
      cache[url].catch(function () { delete cache[url]; });
    }
    return cache[url];
  }
  return function (key, lang) {
    var p = (window.NOVEDADES || {})[key];
    if (!p || !p.changelog || !window.fetch) return Promise.reject(new Error('sin changelog'));
    var otro = lang === 'en' ? 'es' : 'en';
    var a = p.changelog[lang] || p.changelog[otro], b = p.changelog[otro];
    return bajar(a).catch(function (e) { if (b && b !== a) return bajar(b); throw e; });
  };
})();

// Llena la página con los datos de data/site.js
(function () {
  var S = window.SITE;
  if (!S) return;

  // Direcciones sin .html: en la web se limpian; abriendo los archivos en la PC se les agrega
  var LOCAL = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (!LOCAL && /\.html$/.test(location.pathname)) {
    history.replaceState(null, '', location.pathname.replace(/(index)?\.html$/, '') + location.search + location.hash);
  }
  if (LOCAL) document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]'), h = a && a.getAttribute('href');
    if (!h) return;
    if (h === './') a.setAttribute('href', 'index.html');
    else if (/^[a-z0-9-]+([?#]|$)/.test(h)) a.setAttribute('href', h.replace(/^[a-z0-9-]+/, '$&.html'));
  }, true);

  function all(sel) { return document.querySelectorAll(sel); }
  function setText(sel, txt) { all(sel).forEach(function (el) { el.textContent = txt; }); }

  // Nombre y título (la parte final va en azul)
  setText('[data-nombre]', S.nombre);
  var h1 = document.querySelector('[data-titulo]');
  if (h1) {
    var acc = S.nombreAcento || '';
    var base = acc && S.nombre.endsWith(acc) ? S.nombre.slice(0, -acc.length) : S.nombre;
    h1.textContent = base;
    if (acc && base !== S.nombre) {
      var sp = document.createElement('span');
      sp.textContent = acc;
      h1.appendChild(sp);
    }
  }

  setText('[data-etiqueta]', S.etiqueta);
  setText('[data-bio]', S.bio);
  setText('[data-bio-suave]', S.bioSuave);
  setText('[data-actualizado]', S.actualizado);
  if (S.trayectoria) setText('[data-trayectoria]', S.trayectoria);
  all('[data-foto]').forEach(function (img) { img.src = S.foto; });
  all('[data-enlinea]').forEach(function (el) { el.hidden = !S.enLinea; });
  document.title = S.nombre;

  // Redes
  var redes = document.querySelector('[data-redes]');
  if (redes) {
    S.redes.forEach(function (r) {
      if (!r.url) return;
      var a = document.createElement('a');
      a.className = 'soc';
      a.href = r.url || '#';
      a.setAttribute('aria-label', r.nombre);
      if (r.url) { a.target = '_blank'; a.rel = 'noopener'; }
      var img = document.createElement('img');
      img.src = 'assets/icons/' + r.icono + '.svg';
      img.alt = '';
      a.appendChild(img);
      redes.appendChild(a);
    });
  }

  // Habilidades
  var sk = document.querySelector('[data-habilidades]');
  if (sk && S.habilidades) {
    S.habilidades.forEach(function (h) {
      var li = document.createElement('li');
      var t = document.createElement('span');
      t.textContent = h;
      li.appendChild(t);
      sk.appendChild(li);
    });
  }

  // Proyectos
  var work = document.querySelector('[data-proyectos]');
  if (work && S.proyectos) {
    S.proyectos.forEach(function (p, i) {
      var card = document.createElement(p.url ? 'a' : 'article');
      card.className = 'wcard';
      if (p.url) { card.href = p.url; card.target = '_blank'; card.rel = 'noopener'; }

      var logo = document.createElement('div');
      logo.className = 'wlogo';
      var tile = document.createElement('div');
      tile.className = 'wtile';
      if (p.logo) {
        var img = document.createElement('img');
        img.src = p.logo;
        img.alt = 'Logo de ' + p.nombre;
        tile.appendChild(img);
        tile.classList.add('wtile--img');
      } else {
        tile.style.background = p.color || '#2C2E35';
        var ini = document.createElement('span');
        ini.className = 'dsp';
        ini.textContent = p.iniciales || p.nombre.slice(0, 2);
        tile.appendChild(ini);
      }
      logo.appendChild(tile);
      var num = document.createElement('span');
      num.className = 'mono wnum';
      num.textContent = String(i + 1).padStart(2, '0');
      logo.appendChild(num);
      card.appendChild(logo);

      var body = document.createElement('div');
      body.className = 'wbody';
      var h = document.createElement('h3');
      h.className = 'dsp';
      h.textContent = p.nombre;
      body.appendChild(h);
      if (p.rol) {
        var r = document.createElement('span');
        r.className = 'wrol';
        r.textContent = p.rol;
        body.appendChild(r);
      }
      if (p.detalle) {
        var d = document.createElement('p');
        d.textContent = p.detalle;
        body.appendChild(d);
      }
      var foot = document.createElement('div');
      foot.className = 'wfoot';
      var m = document.createElement('span');
      m.className = 'mono';
      m.textContent = p.meta || '';
      foot.appendChild(m);
      if (p.url) {
        foot.insertAdjacentHTML('beforeend', '<svg class="ic warr" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>');
      }
      body.appendChild(foot);
      card.appendChild(body);
      work.appendChild(card);
    });
  }

  // Experiencia (portada): estudios, servidores y gente con la que trabajé
  var xpBox = document.querySelector('[data-experiencia]');
  if (xpBox && S.experiencia && S.experiencia.length) {
    document.querySelector('[data-xp-section]').hidden = false;
    S.experiencia.forEach(function (x) {
      var card = document.createElement(x.url ? 'a' : 'article');
      card.className = 'xp-card';
      if (x.url) { card.href = x.url; card.target = '_blank'; card.rel = 'noopener'; }
      card.innerHTML =
        '<span class="xp-logo"></span>' +
        '<span class="xp-body">' +
          '<span class="mono xp-tipo"></span>' +
          '<span class="dsp xp-name"></span>' +
          '<span class="xp-rol"></span>' +
          '<span class="xp-det"></span>' +
          '<span class="mono xp-per"></span>' +
        '</span>' +
        (x.url ? '<svg class="ic xp-arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>' : '');
      var lg = card.querySelector('.xp-logo');
      if (x.logo) {
        var im = document.createElement('img'); im.alt = 'Logo de ' + x.nombre; im.src = x.logo; im.width = 72; im.height = 72; im.loading = 'lazy';
        lg.appendChild(im);
      } else {
        lg.classList.add('xp-logo--ini'); lg.textContent = (x.nombre || '?').slice(0, 2);
      }
      var set = function (sel, txt) { var el = card.querySelector(sel); if (txt) el.textContent = txt; else el.remove(); };
      set('.xp-tipo', x.tipo); set('.xp-name', x.nombre); set('.xp-rol', x.rol); set('.xp-det', x.detalle); set('.xp-per', x.periodo);
      xpBox.appendChild(card);
    });
  }

  // Apps: tarjetas chicas, con filtro por tipo y buscador (aparece cuando ya hay varias)
  var appsBox = document.querySelector('[data-apps]');
  if (appsBox && S.apps) {
    var BUSCAR_DESDE = 7;
    var plano = function (t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); };
    var dirTipo = function (t) { return plano(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
    var bar = document.querySelector('[data-apps-bar]');
    var vacio = document.querySelector('[data-apps-vacio]');
    var tipoOn = '', busca = '', tipos = [];

    var fichas = S.apps.map(function (a) {
      var listo = !!a.descarga;
      var card = document.createElement(a.pagina || listo ? 'a' : 'article');
      card.className = 'app';
      if (a.pagina) card.href = a.pagina.replace(/\.html$/, '');
      else if (listo) { card.href = a.descarga; card.target = '_blank'; card.rel = 'noopener'; }
      card.innerHTML =
        '<span class="app-media"></span>' +
        '<span class="app-body">' +
          '<span class="mono app-meta"><span class="app-est"></span><span class="app-tipo"></span></span>' +
          '<h2 class="dsp app-name"></h2>' +
          '<span class="app-det"></span>' +
          '<span class="mono app-sys"></span>' +
        '</span>' +
        (card.href ? '<svg class="ic app-arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>' : '');
      var media = card.querySelector('.app-media');
      if (a.logo) {
        var img = document.createElement('img');
        img.src = a.logo; img.alt = ''; img.width = 88; img.height = 88; img.loading = 'lazy';
        media.appendChild(img);
      } else { media.classList.add('dsp', 'notranslate'); media.textContent = (a.nombre || '?').slice(0, 2); }
      var est = card.querySelector('.app-est');
      est.textContent = a.estado || (listo ? 'Disponible' : 'Próximamente');
      est.classList.add(listo ? 'app-est--ok' : 'app-est--soon');
      var set = function (sel, txt) { var el = card.querySelector(sel); if (txt) el.textContent = txt; else el.remove(); };
      set('.app-tipo', a.tipo); set('.app-name', a.nombre); set('.app-det', a.detalle); set('.app-sys', a.sistema);
      appsBox.appendChild(card);
      var t = dirTipo(a.tipo);
      if (t) {
        var ya = tipos.filter(function (x) { return x.dir === t; })[0];
        if (ya) ya.n++; else tipos.push({ dir: t, nombre: a.tipo, n: 1 });
      }
      return { el: card, tipo: t, texto: plano([a.nombre, a.tipo, a.detalle, a.sistema].concat(a.funciones || []).join(' ')) };
    });

    var filtrar = function () {
      var n = 0;
      fichas.forEach(function (f) {
        var si = (!tipoOn || f.tipo === tipoOn) && busca.split(/\s+/).every(function (p) { return f.texto.indexOf(p) >= 0; });
        f.el.hidden = !si;
        if (si) n++;
      });
      vacio.hidden = n > 0;
      bar.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.tipo === tipoOn)); });
    };
    var tipoDeHash = function () {
      var h = (location.hash || '').slice(1);
      return tipos.some(function (t) { return t.dir === h; }) ? h : '';
    };

    if (tipos.length > 1) {
      var chips = document.createElement('div');
      chips.className = 'apps-tipos';
      chips.setAttribute('role', 'group');
      chips.setAttribute('aria-label', 'Filtrar por tipo');
      [{ dir: '', nombre: 'Todas', n: fichas.length }].concat(tipos).forEach(function (t) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'pf-ychip'; b.dataset.tipo = t.dir;
        b.innerHTML = '<span><span></span> <span class="apps-cant"></span></span>';
        b.firstChild.firstChild.textContent = t.nombre;
        b.querySelector('.apps-cant').textContent = t.n;
        b.addEventListener('click', function () {
          tipoOn = t.dir;
          // El filtro queda en la dirección (/apps#streaming): se comparte y vuelve con Atrás
          history.replaceState(null, '', location.pathname + location.search + (tipoOn ? '#' + tipoOn : ''));
          filtrar();
        });
        chips.appendChild(b);
      });
      bar.appendChild(chips);
      tipoOn = tipoDeHash();
      window.addEventListener('hashchange', function () { tipoOn = tipoDeHash(); filtrar(); });
    }
    if (fichas.length >= BUSCAR_DESDE) {
      var inp = document.createElement('input');
      inp.type = 'search'; inp.className = 'apps-buscar'; inp.placeholder = 'Buscar app';
      inp.setAttribute('aria-label', 'Buscar app');
      inp.addEventListener('input', function () { busca = plano(inp.value); filtrar(); });
      bar.appendChild(inp);
    }
    bar.hidden = !bar.children.length;
    filtrar();
  }

  // Discord: copiar usuario
  var dc = document.querySelector('[data-discord]');
  if (dc) {
    if (!S.discordUsuario) { dc.hidden = true; }
    else {
      setText('[data-discord-user]', S.discordUsuario);
      var hint = dc.querySelector('.copy-hint');
      dc.addEventListener('click', function () {
        var done = function () { hint.textContent = '¡Copiado!'; setTimeout(function () { hint.textContent = 'Copiar'; }, 1800); };
        if (navigator.clipboard) navigator.clipboard.writeText(S.discordUsuario).then(done, done);
        else done();
      });
    }
  }

  // Portafolio
  var pfGrid = document.querySelector('[data-pf-grid]');
  if (pfGrid && S.portafolio) {
    var ICONS = {
      Mods: '<path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M3 7l9 5 9-5M12 12v10"/>',
      Skins: '<path d="M8 2h8v7H8zM5 10h14v6H5zM8 16h3v6H8zM13 16h3v6h-3z"/>',
      Renders: '<path d="M3 6h4l2-3h6l2 3h4v14H3z"/><path d="M8 13a4 4 0 1 0 8 0a4 4 0 1 0-8 0"/>',
      Modelos: '<path d="M12 2L3 20h18z"/><path d="M12 2v18M7.5 11h9"/>',
      RP: '<path d="M3 3h11v11H3z"/><path d="M10 10h11v11H10z"/>',
      Capas: '<path d="M6 3h12v15l-6 3-6-3z"/><path d="M6 8h12"/>'
    };
    var cats = (S.categorias || []).map(function (c) { return typeof c === 'string' ? { nombre: c, desc: '' } : c; });
    var items = S.portafolio;
    var actual = 'Todo';
    // Cada categoría tiene su dirección: /skins, /mods… (skins.html y las demás traen acá con #skins)
    var slug = function (t) { return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); };
    var PAGINAS = ['index', 'apps', 'contacto', 'novedades', 'portafolio', 'proyectos'].concat((S.apps || []).map(function (a) { return String(a.pagina || '').replace(/\.html$/, ''); }));
    var dirCat = function (c) {
      if (c === 'Todo') return LOCAL ? location.pathname : 'portafolio';
      var s = slug(c);
      return LOCAL || !s || PAGINAS.indexOf(s) >= 0 ? (LOCAL ? '' : 'portafolio') + '#' + encodeURIComponent(s || c) : s;
    };
    var catDeHash = function () {
      var h = (location.hash || '').slice(1), r = '';
      try { h = decodeURIComponent(h); } catch (e) {}
      cats.forEach(function (c) { if (h && (slug(c.nombre) === slug(h) && slug(h) || c.nombre === h)) r = c.nombre; });
      return r;
    };
    actual = catDeHash() || actual;
    // Pegar portafolio#Skins con la página ya abierta no la recarga: se cambia de categoría acá
    window.addEventListener('hashchange', function () { var c = catDeHash(); if (c) setCat(c); });
    if (actual !== 'Todo') history.replaceState(null, '', dirCat(actual));

    var q = function (sel) { return document.querySelector(sel); };
    q('[data-pf-total]').textContent = items.length;
    q('[data-pf-cats]').textContent = cats.length;

    // Tarjetas de categoría
    var catList = q('[data-pf-cats-list]');
    cats.forEach(function (c, i) {
      var n = items.filter(function (t) { return t.categoria === c.nombre; }).length;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'pfc';
      b.setAttribute('role', 'tab');
      b.dataset.cat = c.nombre;
      b.innerHTML =
        '<span class="pfc-top"><span class="mono pfc-idx"></span><svg class="ic pfc-ic" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[c.nombre] || ICONS.Mods) + '</svg></span>' +
        '<span class="dsp pfc-name"></span><span class="pfc-desc"></span>' +
        '<span class="pfc-foot"><span class="mono pfc-n"></span><span class="pfc-bar" aria-hidden="true"></span></span>';
      b.querySelector('.pfc-idx').textContent = String(i + 1).padStart(2, '0');
      b.querySelector('.pfc-name').textContent = c.nombre;
      b.querySelector('.pfc-desc').textContent = c.desc || '';
      b.querySelector('.pfc-n').textContent = n === 0 ? 'Próximamente' : n + (n === 1 ? ' trabajo' : ' trabajos');
      b.addEventListener('click', function () { setCat(actual === c.nombre ? 'Todo' : c.nombre); });
      catList.appendChild(b);
    });
    q('[data-pf-reset]').addEventListener('click', function () { setCat('Todo'); });

    // ── Visor 3D de skins (js/skin3d.js, hecho a mano, sin librerías) ──
    //  · Usa WebGL solo si la PC tiene aceleración de verdad; si no, Canvas 2D.
    //  · Las vistas previas son imágenes fijas hechas con Canvas 2D (no usan
    //    la placa) y se generan recién cuando la tarjeta se acerca a la pantalla.
    //  · El visor grande anima a 30 cuadros como máximo y se pausa cuando
    //    sale de la vista o la pestaña queda atrás.
    function skinSrc(p) { return (window.SKIN_DATA && window.SKIN_DATA[p]) || p; }
    function skinList(t) {
      var v = (t.variantes || []).filter(function (x) { return x && x.skin; });
      return v.length ? [{ nombre: t.varianteBase || 'Original', skin: t.skin, rareza: t.rareza }].concat(v.map(function (x) {
        return { nombre: x.nombre, skin: x.skin, rareza: x.rareza || t.rareza };
      })) : null;
    }

    // Vistas previas: de a una, dejando respirar a la página entre medio
    var snapCache = {}, snapQueue = [], snapBusy = false;
    function snapshot(path, cape) {
      var key = path + (cape ? '|' + cape : '');
      if (snapCache[key]) return snapCache[key];
      snapCache[key] = new Promise(function (res) { snapQueue.push({ path: path, cape: cape, res: res }); runSnaps(); });
      return snapCache[key];
    }
    function runSnaps() {
      if (snapBusy || !snapQueue.length) return;
      snapBusy = true;
      var job = snapQueue.shift();
      Skin3D.snapshot({ skin: skinSrc(job.path), cape: job.cape ? skinSrc(job.cape) : null, view: job.cape ? 'back' : 'portrait' }).then(function (url) {
        job.res(url);
        snapBusy = false;
        if (snapQueue.length) setTimeout(runSnaps, 0);
      });
    }
    // La vista previa se arma recién cuando la tarjeta está por aparecer
    var cardIO = window.IntersectionObserver ? new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        cardIO.unobserve(e.target);
        if (e.target._s3d) { e.target._s3d(); e.target._s3d = null; }
      });
    }, { rootMargin: '400px' }) : null;
    function whenNear(el, fn) { if (cardIO) { el._s3d = fn; cardIO.observe(el); } else fn(); }

    // Visor grande
    function makeBig(canvas, src, cape) {
      var v = Skin3D.create(canvas, { skin: src, cape: cape, capeMode: 'cape', back: !!cape });
      return { v: v, dispose: function () { v.dispose(); } };
    }

    var hasSkins = items.some(function (t) { return (t.categoria === 'Skins' && t.skin) || (t.categoria === 'Capas' && t.capa); });
    // Skin con la que se muestran las capas (se elige en Portafolio Manager)
    var CAPE_SKIN = S.capaSkin || ((items.filter(function (t) { return t.categoria === 'Skins' && t.skin; })[0] || {}).skin) || '';
    // Cada capa puede tener su propia skin; si no tiene (o esa skin ya no está), usa la predeterminada
    var SKIN_SET = {};
    items.forEach(function (t) { if (t.categoria === 'Skins' && t.skin) { SKIN_SET[t.skin] = 1; (t.variantes || []).forEach(function (v) { if (v.skin) SKIN_SET[v.skin] = 1; }); } });
    function capeSkinOf(t) { return t.skin && SKIN_SET[t.skin] ? t.skin : CAPE_SKIN; }
    var has3d = !!window.Skin3D;

    // ── Tarjeta de skin / capa (variante A) ──
    //  Imagen cuadrada con rareza arriba a la izquierda y año arriba a la derecha,
    //  franja oscura con el nombre y el tipo de brazos, y fila de variantes.
    //  Rarezas: campo "rareza" del trabajo (común, rara, épica, legendaria, mítica).
    // Las rarezas se crean y editan en Portafolio Manager (site.js → rarezas: [{ id, nombre, color }])
    function rarKey(v) { return String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); }
    var RAREZAS = {};
    ((S.rarezas && S.rarezas.length) ? S.rarezas : [
      { id: 'comun', nombre: 'Común', color: '#8E929C' }, { id: 'rara', nombre: 'Rara', color: '#4FC3F7' }, { id: 'epica', nombre: 'Épica', color: '#A97BFF' },
      { id: 'legendaria', nombre: 'Legendaria', color: '#FFC94D' }, { id: 'mitica', nombre: 'Mítica', color: '#FF5C7A' }
    ]).forEach(function (r) { if (r && r.id) RAREZAS[rarKey(r.id)] = [r.nombre || r.id, /^#[0-9a-f]{3,8}$/i.test(r.color || '') ? r.color : '#8E929C']; });
    function rarezaDe(t) { return RAREZAS[rarKey(t && t.rareza)] || null; }
    function buildCardA(card, t, isCape) {
      card.classList.add('pfi--a', 'pfi--3d', 'is-loading');
      if (isCape) card.classList.add('pfi--cape');
      card.innerHTML =
        '<span class="pfa-img"><img alt="" loading="lazy"></span>' +
        (t.anio ? '<span class="mono pfi-year"></span>' : '') +
        '<span class="pfa-strip"><span class="dsp pfi-title pfa-title"></span><span class="mono pfa-chip" hidden></span></span>';
      var r = rarezaDe(t);
      if (r) {
        card.style.setProperty('--rareza', r[1]);
        card.classList.add('pfi--rara');
        card.insertAdjacentHTML('afterbegin', '<span class="pfa-tag"><i aria-hidden="true"></i><span class="mono"></span></span>');
        card.querySelector('.pfa-tag .mono').textContent = r[0];
      }
      // Las skins siempre llevan la fila (así todas las tarjetas de una fila miden lo mismo)
      var list = isCape ? null : (skinList(t) || [{ skin: t.skin }]);
      if (list) {
        var row = document.createElement('span');
        row.className = 'pfa-vars';
        row.innerHTML = '<span class="mono"></span><span class="pfa-faces"></span>';
        row.firstChild.textContent = list.length > 1 ? 'Variantes' : 'Versión única';
        list.forEach(function (v, i) {
          var cv = document.createElement('canvas');
          cv.width = cv.height = 8; cv.setAttribute('aria-hidden', 'true');
          if (i === 0) cv.className = 'on';
          var rv = rarezaDe(v); if (rv) cv.style.setProperty('--r', rv[1]);
          faceIcon(skinSrc(v.skin), cv);
          row.lastChild.appendChild(cv);
        });
        card.appendChild(row);
      }
      var img = card.querySelector('img'), chip = card.querySelector('.pfa-chip');
      if (isCape) { chip.textContent = 'Capa'; chip.hidden = false; }
      else if (has3d) Skin3D.model(skinSrc(t.skin)).then(function (m) { if (m) { chip.textContent = m === 'slim' ? 'Slim' : 'Classic'; chip.hidden = false; } });
      whenNear(card, function () {
        var sk = isCape ? capeSkinOf(t) : t.skin;
        (has3d && sk ? snapshot(sk, isCape ? t.capa : null) : Promise.resolve(null)).then(function (url) {
          if (url) img.src = url;
          else { img.src = t.imagen || (isCape ? t.capa : t.skin); card.classList.add('pfi--flat'); }
          card.classList.remove('is-loading');
        });
      });
    }

    var visibles = [], yearSel = 'all';
    function render() {
      catList.querySelectorAll('.pfc').forEach(function (b) {
        var on = b.dataset.cat === actual;
        b.setAttribute('aria-selected', String(on));
        b.classList.toggle('pfc--on', on);
      });
      var enCat = items.filter(function (t) { return actual === 'Todo' || t.categoria === actual; });
      // Años disponibles en esta categoría (de más nuevo a más viejo)
      var years = [];
      enCat.forEach(function (t) { var y = t.anio ? String(t.anio) : 'Sin fecha'; if (years.indexOf(y) < 0) years.push(y); });
      years.sort(function (a, b) { return a === 'Sin fecha' ? 1 : b === 'Sin fecha' ? -1 : b - a; });
      if (yearSel !== 'all' && years.indexOf(yearSel) < 0) yearSel = 'all';
      var yBox = q('[data-pf-years]');
      yBox.innerHTML = '';
      yBox.hidden = years.length < 2;
      ['all'].concat(years).forEach(function (y) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'pf-ychip';
        b.setAttribute('aria-pressed', String(y === yearSel));
        b.innerHTML = '<span></span>';
        b.firstChild.textContent = y === 'all' ? 'Todos los años' : y;
        b.addEventListener('click', function () { yearSel = y; render(); });
        yBox.appendChild(b);
      });
      var yOf = function (t) { return t.anio ? String(t.anio) : 'Sin fecha'; };
      visibles = enCat.filter(function (t) { return yearSel === 'all' || yOf(t) === yearSel; });
      visibles.sort(function (a, b) { return years.indexOf(yOf(a)) - years.indexOf(yOf(b)); });
      q('[data-pf-showing]').textContent = actual + (yearSel !== 'all' ? ' · ' + yearSel : '');
      q('[data-pf-count]').textContent = visibles.length + (visibles.length === 1 ? ' trabajo' : ' trabajos');
      q('[data-pf-reset]').hidden = actual === 'Todo';
      if (cardIO) cardIO.disconnect();
      pfGrid.innerHTML = '';
      var groups = {}, curGrid = null;
      visibles.forEach(function (t, i) {
        var y = yOf(t);
        if (!groups[y]) {
          var n = visibles.filter(function (x) { return yOf(x) === y; }).length;
          var sec = document.createElement('section');
          sec.className = 'pf-group';
          sec.innerHTML = '<div class="pf-year"><span class="dsp pf-year-n"></span><span class="pf-year-line" aria-hidden="true"></span><span class="mono pf-year-c"></span></div><div class="pf-grid"></div>';
          sec.querySelector('.pf-year-n').textContent = y;
          sec.querySelector('.pf-year-c').textContent = n + (n === 1 ? ' trabajo' : ' trabajos');
          pfGrid.appendChild(sec);
          groups[y] = sec.querySelector('.pf-grid');
          // Skins y Capas: tarjetas de alto natural (imagen cuadrada + ficha)
          if (actual === 'Skins' || actual === 'Capas') groups[y].classList.add('pf-grid--a');
        }
        curGrid = groups[y];
        var card = document.createElement('button');
        card.type = 'button';
        card.className = 'pfi' + (t.destacado ? ' pfi--big' : '') + (t.categoria === 'Skins' ? ' pfi--skin' : '');
        card.style.animationDelay = (i * 50) + 'ms';
        card.setAttribute('aria-label', 'Abrir ' + t.titulo);
        card.innerHTML = '<span class="pfi-img"><img alt="" loading="lazy"></span>' +
          (t.anio ? '<span class="mono pfi-year"></span>' : '') +
          '<span class="pfi-over"><span class="mono pfi-cat"></span><span class="dsp pfi-title"></span>' +
          '<span class="pfi-go"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6"/></svg></span></span>';
        var isMod = (t.categoria === 'Mods' || t.categoria === 'RP') && (t.modrinth || t.curseforge || t.logo);
        var isSkin = t.categoria === 'Skins' && t.skin;
        if (isMod) {
          card.classList.add('pfi--mod');
          var mb = card.querySelector('.pfi-img');
          if (t.imagen) mb.querySelector('img').src = t.imagen; else mb.innerHTML = '';
          var over = card.querySelector('.pfi-over');
          over.innerHTML = '<span class="pfm-head"><img class="pfm-logo" alt=""><span class="pfm-tt"><span class="mono pfi-cat"></span><span class="dsp pfi-title"></span></span></span>' +
            '<span class="pfm-desc"></span><span class="pfm-tags"></span>' +
            '<span class="pfm-plat"></span>';
          over.querySelector('.pfm-logo').src = t.logo || t.imagen || '';
          over.querySelector('.pfm-desc').textContent = t.descripcion || '';
          var tags = over.querySelector('.pfm-tags');
          if (t.estado) { var es = document.createElement('span'); es.className = 'pfm-tag pfm-tag--warn'; es.textContent = t.estado; tags.appendChild(es); }
          (t.loaders || []).forEach(function (l) { var x = document.createElement('span'); x.className = 'pfm-tag pfm-tag--l'; x.textContent = l; tags.appendChild(x); });
          var vs = t.versiones || [];
          if (vs.length) { var x = document.createElement('span'); x.className = 'pfm-tag'; x.textContent = vs.length > 2 ? vs[vs.length - 1] + ' – ' + vs[0] : vs.join(' · '); tags.appendChild(x); }
          var plat = over.querySelector('.pfm-plat');
          if (t.modrinth) plat.insertAdjacentHTML('beforeend', '<img src="assets/icons/modrinth.svg" alt="Modrinth">');
          if (t.curseforge) plat.insertAdjacentHTML('beforeend', '<img src="assets/icons/curseforge.svg" alt="CurseForge">');
        } else if (isSkin || (t.categoria === 'Capas' && t.capa)) {
          buildCardA(card, t, !isSkin);
        } else {
          card.querySelector('img').src = t.imagen || t.skin;
        }
        var catEl = card.querySelector('.pfi-cat'); if (catEl) catEl.textContent = t.categoria;
        card.querySelector('.pfi-title').textContent = t.titulo;
        if (t.anio) card.querySelector('.pfi-year').textContent = t.anio;
        card.addEventListener('click', function () { openLb(i); });
        curGrid.appendChild(card);
      });
      var empty = q('[data-pf-empty]');
      empty.hidden = visibles.length > 0;
      q('[data-pf-empty-title]').textContent = actual === 'Todo' ? 'Próximamente' : actual + ': próximamente';
    }
    function setCat(c) {
      actual = c;
      yearSel = 'all';
      history.replaceState(null, '', dirCat(c));
      render();
    }

    // Visor
    var lb = q('[data-lb]'), lbIdx = 0, lbViewer = null;
    var lbCanvas = q('[data-lb-canvas]'), lbUi = q('[data-lb-skin-ui]'), lbImg = q('[data-lb-img]');
    function disposeLb() { if (lbViewer) { lbViewer.dispose(); lbViewer = null; } }

    // Variantes de una skin (la principal + las que tenga en "variantes")
    var lbVars = q('[data-lb-vars]'), lbDl = null;
    function faceIcon(src, cv) {
      var im = new Image();
      im.onload = function () {
        var x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 8, 8);
        x.drawImage(im, 8, 8, 8, 8, 0, 0, 8, 8); x.drawImage(im, 40, 8, 8, 8, 0, 0, 8, 8);
      };
      im.src = src;
    }
    function renderVars(t) {
      var list = t.categoria === 'Skins' ? skinList(t) : null;
      lbVars.innerHTML = ''; lbVars.hidden = !list;
      if (!list) return;
      list.forEach(function (v, i) {
        var b = document.createElement('button');
        var name = v.nombre || ('Variante ' + i), rv = rarezaDe(v);
        b.type = 'button'; b.className = 'lb-var'; b.setAttribute('aria-pressed', String(i === 0));
        b.setAttribute('aria-label', name + (rv ? ' · ' + rv[0] : '')); b.title = b.getAttribute('aria-label');
        if (rv) b.style.setProperty('--r', rv[1]);
        b.innerHTML = '<canvas width="8" height="8" aria-hidden="true"></canvas><span></span>';
        b.querySelector('span').textContent = name;
        faceIcon(skinSrc(v.skin), b.querySelector('canvas'));
        b.addEventListener('click', function () { pickVar(list, i); });
        lbVars.appendChild(b);
      });
      var lbl = document.createElement('span'); lbl.className = 'mono lb-vars-lbl'; lbl.textContent = 'Var.';
      lbVars.appendChild(lbl);
    }
    // Rareza en el visor: etiqueta del panel y tono del fondo de la skin
    var lbInner = q('.lb-inner'), lbRar = q('[data-lb-rar]'), lbModel = null;
    function setLbRareza(r) {
      lbRar.hidden = !r;
      lbInner.classList.toggle('lb-inner--rara', !!r);
      if (r) { lbInner.style.setProperty('--rareza', r[1]); lbRar.querySelector('.mono').textContent = r[0]; }
      else lbInner.style.removeProperty('--rareza');
    }
    function setLbModel(src) {
      if (!lbModel || !window.Skin3D) return;
      var el = lbModel;
      Skin3D.model(src).then(function (m) { if (el !== lbModel) return; el.textContent = m === 'slim' ? 'Slim' : m === 'classic' ? 'Classic' : '—'; });
    }
    function pickVar(list, i) {
      var v = list[i];
      lbVars.querySelectorAll('.lb-var').forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === i)); });
      setLbRareza(rarezaDe(v));
      setLbModel(skinSrc(v.skin));
      if (lbViewer) lbViewer.v.loadSkin(skinSrc(v.skin));
      else lbImg.src = skinSrc(v.skin);
      if (lbDl) lbDl.href = v.skin;
    }
    function setAnim(name) {
      if (!lbViewer) return;
      lbViewer.v.setPose(name);
      lbUi.querySelectorAll('[data-anim]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.anim === name)); });
    }
    lbUi.querySelectorAll('[data-anim]').forEach(function (b) { b.addEventListener('click', function () { setAnim(b.dataset.anim); }); });
    // Gestos de una sola vez (saltar, saludar)
    function clearGestures() { lbUi.querySelectorAll('[data-gesture]').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); }
    lbUi.querySelectorAll('[data-gesture]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (!lbViewer) return;
        clearGestures(); b.setAttribute('aria-pressed', 'true');
        lbViewer.v.onGestureEnd = clearGestures;
        lbViewer.v.gesture(b.dataset.gesture);
      });
    });
    // Capas: verla como capa o como élitros
    var lbCape = q('[data-lb-cape]');
    lbCape.querySelectorAll('[data-cape-mode]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = visibles[lbIdx];
        if (!lbViewer || !t || !t.capa) return;
        var mode = b.dataset.capeMode;
        lbCape.querySelectorAll('[data-cape-mode]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        lbViewer.v.setCapeMode(mode === 'elytra' ? 'elytra' : 'cape');
      });
    });
    lbUi.querySelector('[data-reset]').addEventListener('click', function () { if (lbViewer) lbViewer.v.resetView(); });
    var spinBtn = lbUi.querySelector('[data-spin]');
    spinBtn.addEventListener('click', function () {
      if (!lbViewer) return;
      lbViewer.v.setSpin(!lbViewer.v.isSpinning());
      spinBtn.setAttribute('aria-pressed', String(lbViewer.v.isSpinning()));
    });
    var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    function fechaLinda(t) {
      var f = t.fecha || '';
      var m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(f);
      if (m) return (m[3] ? parseInt(m[3], 10) + ' de ' : '') + MESES[parseInt(m[2], 10) - 1] + ' de ' + m[1];
      return f || (t.anio ? String(t.anio) : '');
    }
    var RED_ICON = [
      [/youtube\.com|youtu\.be/, 'youtube'], [/(^|\.)x\.com|twitter\.com/, 'x'], [/discord\.(gg|com)/, 'discord'],
      [/modrinth\.com/, 'modrinth'], [/curseforge\.com/, 'curseforge'], [/planetminecraft\.com/, 'planetminecraft']
    ];
    function redIcon(url) {
      var host = ''; try { host = new URL(url).hostname; } catch (e) {}
      for (var i = 0; i < RED_ICON.length; i++) if (RED_ICON[i][0].test(host)) return 'assets/icons/' + RED_ICON[i][1] + '.svg';
      return null;
    }
    function skinInfo(t, meta) {
      function row(label, node) {
        var r = document.createElement('div'); r.className = 'lb-info-row';
        var l = document.createElement('span'); l.className = 'mono'; l.textContent = label;
        r.appendChild(l); r.appendChild(node); meta.appendChild(r);
      }
      if (t.persona) { var n = document.createElement('span'); n.className = 'lb-info-val'; n.textContent = t.persona; row(t.categoria === 'Capas' ? 'Para' : 'Persona', n); }
      var fl = fechaLinda(t);
      if (fl) { var d = document.createElement('span'); d.className = 'lb-info-val'; d.textContent = fl; row('Creación', d); }
      if (t.categoria === 'Skins' && t.skin) {
        var mv = document.createElement('span'); mv.className = 'mono lb-info-mono'; mv.textContent = '…';
        row('Modelo', mv); lbModel = mv; setLbModel(skinSrc(t.skin));
      }
      var redes = (t.redesPersona || []).filter(function (r) { return r && r.url; });
      if (redes.length) {
        var w = document.createElement('div'); w.className = 'lb-socials';
        redes.forEach(function (r) {
          var a = document.createElement('a'); a.className = 'lb-soc'; a.href = r.url; a.target = '_blank'; a.rel = 'noopener';
          var ic = redIcon(r.url);
          a.innerHTML = (ic ? '<img alt="">' : '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14l4-4M8 12l-2 2a3 3 0 0 0 4 4l2-2M16 12l2-2a3 3 0 0 0-4-4l-2 2"/></svg>') + '<span></span>';
          if (ic) a.querySelector('img').src = ic;
          a.querySelector('span').textContent = r.nombre || (function () { try { return new URL(r.url).hostname.replace('www.', ''); } catch (e) { return r.url; } })();
          w.appendChild(a);
        });
        row('Redes', w);
      }
    }
    function novedadesDe(t) {
      var N = window.NOVEDADES || {};
      for (var k in N) {
        var p = N[k];
        if (p && p.trabajo === t.titulo && (!p.categoria || p.categoria === t.categoria) && p.changelog) return k;
      }
      return null;
    }
    function fillLb() {
      var t = visibles[lbIdx];
      if (!t) return;
      disposeLb();
      lbDl = null;
      renderVars(t);
      var isCape = t.categoria === 'Capas' && !!t.capa;
      var sk = ((t.categoria === 'Skins' && t.skin) || (isCape && capeSkinOf(t))) && has3d;
      lbModel = null;
      lbInner.classList.toggle('lb-inner--skin', t.categoria === 'Skins' || isCape);
      setLbRareza((t.categoria === 'Skins' || isCape) ? rarezaDe(t) : null);
      lbImg.hidden = sk; lbCanvas.hidden = !sk; lbUi.hidden = !sk;
      lbCape.hidden = !(sk && isCape);
      lbCape.querySelectorAll('[data-cape-mode]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.capeMode === 'cape')); });
      if (sk) {
        var media = lbCanvas.parentNode;
        media.classList.add('lb-media--3d');
        requestAnimationFrame(function () {
          lbViewer = isCape ? makeBig(lbCanvas, skinSrc(capeSkinOf(t)), skinSrc(t.capa)) : makeBig(lbCanvas, skinSrc(t.skin));
          // si el visor tuvo que cambiar de lienzo (por ejemplo, de WebGL a Canvas 2D)
          lbCanvas = lbViewer.v.canvas;
          lbViewer.v.onCanvasChange = function (c) { lbCanvas = c; };
          lbUi.querySelectorAll('[data-anim]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.anim === 'idle')); });
          clearGestures();
          spinBtn.setAttribute('aria-pressed', 'false');
          // al agarrarlo para girarlo, se apaga el giro automático
          lbViewer.v.onGrab = function () {
            if (!lbViewer || !lbViewer.v.isSpinning()) return;
            lbViewer.v.setSpin(false);
            spinBtn.setAttribute('aria-pressed', 'false');
          };
        });
      } else {
        lbCanvas.parentNode.classList.remove('lb-media--3d');
      }
      q('[data-lb-img]').src = isCape ? (t.imagen || t.capa) : (t.imagen || t.skin || '');
      q('[data-lb-img]').alt = t.titulo;
      q('[data-lb-img]').classList.toggle('pixel', t.categoria === 'Skins' || isCape);
      // Mods y RP: el panel muestra solo la información, sin foto
      var infoOnly = t.categoria === 'Mods' || t.categoria === 'RP';
      q('[data-lb-img]').parentNode.hidden = infoOnly;
      q('.lb-inner').classList.toggle('lb-inner--info', infoOnly);
      q('[data-lb-cat]').textContent = t.categoria + (t.anio ? ' · ' + t.anio : '');
      q('[data-lb-title]').textContent = t.titulo;
      var d = q('[data-lb-desc]'); d.textContent = t.descripcion || ''; d.hidden = !t.descripcion;
      var lgo = q('[data-lb-logo]');
      lgo.hidden = !t.logo; if (t.logo) lgo.src = t.logo;
      var meta = q('[data-lb-meta]'); meta.innerHTML = '';
      function metaRow(label, list, cls) {
        if (!list || !list.length) return;
        var row = document.createElement('div'); row.className = 'lb-row';
        var lb2 = document.createElement('span'); lb2.className = 'mono'; lb2.textContent = label; row.appendChild(lb2);
        var wrap = document.createElement('div'); wrap.className = 'lb-tags';
        var MAX = 10, extra = [];
        list.forEach(function (v, i) {
          var x = document.createElement('span'); x.className = 'pfm-tag ' + (cls || ''); x.textContent = v;
          if (i >= MAX) { x.hidden = true; extra.push(x); }
          wrap.appendChild(x);
        });
        if (extra.length) {
          var more = document.createElement('button'); more.type = 'button'; more.className = 'pfm-tag pfm-more';
          more.textContent = '+' + extra.length + ' más';
          more.addEventListener('click', function () { extra.forEach(function (x) { x.hidden = false; }); more.remove(); });
          wrap.appendChild(more);
        }
        row.appendChild(wrap); meta.appendChild(row);
      }
      if (t.categoria === 'Skins' || isCape) skinInfo(t, meta);
      if (t.estado) metaRow('Estado', [t.estado], 'pfm-tag--warn');
      metaRow('Loaders', t.loaders, 'pfm-tag--l');
      metaRow('Versiones', t.versiones);
      meta.hidden = !meta.children.length;
      var acts = q('[data-lb-actions]'); acts.innerHTML = '';
      function platBtn(href, name, icon, cls) {
        var a = document.createElement('a'); a.className = 'btn plat-btn ' + cls; a.href = href; a.target = '_blank'; a.rel = 'noopener';
        a.innerHTML = '<span><img src="assets/icons/' + icon + '.svg" alt=""> ' + name + '</span>';
        acts.appendChild(a);
      }
      if (t.modrinth) platBtn(t.modrinth, 'Modrinth', 'modrinth', 'plat-btn--mr');
      if (t.curseforge) platBtn(t.curseforge, 'CurseForge', 'curseforge', 'plat-btn--cf');
      // Novedades: si el trabajo tiene registro de cambios en data/novedades.js
      var nov = novedadesDe(t);
      if (nov) {
        var an = document.createElement('a'); an.className = 'btn plat-btn plat-btn--nov';
        an.href = (LOCAL ? 'novedades?p=' : 'novedades/') + encodeURIComponent(nov);
        an.innerHTML = '<span><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16v16H4zM8 9h8M8 13h8M8 17h5"/></svg>Novedades <b class="nov-ver notranslate" hidden></b></span>';
        acts.appendChild(an);
        // La última versión sale del changelog (si no carga, el botón queda sin número)
        if (window.cargarChangelog) {
          var lang = (window.I18N && window.I18N.get() === 'en') ? 'en' : 'es';
          window.cargarChangelog(nov, lang).then(function (d) {
            var b = an.querySelector('.nov-ver');
            // La última versión que se muestra (las ocultas desde la app no cuentan)
            var ext = ((window.NOVEDADES || {})[nov] || {}).versiones || {};
            var vis = (d && d.versions || []).filter(function (x) { return !(ext[x.version] || {}).oculta; })[0];
            if (vis && b) { b.textContent = 'v' + vis.version; b.hidden = false; }
          }).catch(function () {});
        }
      }
      acts.classList.toggle('lb-actions--3', acts.children.length > 2);
      if (t.descarga) {
        var wide = t.categoria === 'Skins' || isCape;
        var a1 = document.createElement('a'); a1.className = 'btn btn--main' + (wide ? ' btn--wide' : ''); a1.href = t.descarga; a1.target = '_blank'; a1.rel = 'noopener'; a1.setAttribute('download', '');
        a1.innerHTML = wide
          ? '<span><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M6 9l6 6 6-6M4 21h16"/></svg>' + (isCape ? 'Descargar capa' : 'Descargar skin') + '</span>'
          : '<span>Descargar</span>';
        acts.appendChild(a1);
        if (t.categoria === 'Skins') lbDl = a1;
      }
      if (t.url) {
        var a2 = document.createElement('a'); a2.className = 'btn'; a2.href = t.url; a2.target = '_blank'; a2.rel = 'noopener';
        a2.innerHTML = '<span>Ver más</span>'; acts.appendChild(a2);
      }
      q('[data-lb-pos]').textContent = String(lbIdx + 1).padStart(2, '0') + ' / ' + String(visibles.length).padStart(2, '0');
      var many = visibles.length > 1;
      q('[data-lb-prev]').hidden = !many; q('[data-lb-next]').hidden = !many;
    }
    function openLb(i) { lbIdx = i; fillLb(); if (lb.showModal) lb.showModal(); else lb.setAttribute('open', ''); }
    function move(d) { lbIdx = (lbIdx + d + visibles.length) % visibles.length; fillLb(); }
    q('[data-lb-close]').addEventListener('click', function () { lb.close(); });
    lb.addEventListener('close', disposeLb);
    q('[data-lb-prev]').addEventListener('click', function () { move(-1); });
    q('[data-lb-next]').addEventListener('click', function () { move(1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) lb.close(); });
    lb.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') move(-1);
      if (e.key === 'ArrowRight') move(1);
    });

    render();
  }

  // Skins
  var sg = document.querySelector('[data-skins]');
  if (sg) {
    var skins = S.skins || [];
    var sv = document.querySelector('[data-skins-vacio]');
    if (!skins.length) { sg.hidden = true; if (sv) sv.hidden = false; }
    skins.forEach(function (k) {
      var it = document.createElement('article');
      it.className = 'gitem';
      var box = document.createElement('div');
      box.className = 'gimg gimg--skin';
      var img = document.createElement('img');
      img.src = k.imagen; img.alt = 'Skin ' + k.nombre; img.loading = 'lazy';
      box.appendChild(img);
      it.appendChild(box);
      var cap = document.createElement('div');
      cap.className = 'gcap';
      var n = document.createElement('span'); n.className = 'dsp'; n.textContent = k.nombre;
      cap.appendChild(n);
      if (k.descarga) {
        var a = document.createElement('a');
        a.className = 'mono dl'; a.href = k.descarga; a.target = '_blank'; a.rel = 'noopener';
        a.textContent = 'Descargar ↓';
        cap.appendChild(a);
      }
      it.appendChild(cap);
      sg.appendChild(it);
    });
  }

  // Contacto: redes en mosaico
  var rl = document.querySelector('[data-redes-lista]');
  if (rl) {
    S.redes.forEach(function (r) {
      if (!r.url) return;
      var a = document.createElement('a');
      a.className = 'soc-tile'; a.href = r.url; a.target = '_blank'; a.rel = 'noopener';
      a.innerHTML = '<span class="soc-ic"><img alt=""></span><span class="soc-name"></span><svg class="ic soc-arr" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>';
      a.querySelector('img').src = 'assets/icons/' + r.icono + '.svg';
      a.querySelector('.soc-name').textContent = r.nombre;
      a.title = r.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
      rl.appendChild(a);
    });
  }

  // Contacto: estado de comisiones
  var com = document.querySelector('[data-com]');
  if (com && S.comisiones) {
    var C = S.comisiones;
    var EST = {
      abiertas: { label: 'Abiertas', title: 'Comisiones abiertas', cls: 'is-open', cta: 'Pedir comisión' },
      espera: { label: 'Lista de espera', title: 'Lista de espera', cls: 'is-wait', cta: 'Anotarme en la lista' },
      cerradas: { label: 'Cerradas', title: 'Comisiones cerradas', cls: 'is-closed', cta: 'Avisame cuando abran' }
    };
    var e = EST[C.estado] || EST.abiertas;
    com.classList.add(e.cls);
    document.querySelector('[data-com-label]').textContent = e.label;
    document.querySelector('[data-com-title]').textContent = e.title;
    var nt = document.querySelector('[data-com-note]');
    nt.textContent = C.nota || ''; nt.hidden = !C.nota;
    var cta = document.querySelector('[data-com-cta]');
    cta.querySelector('span').firstChild.nodeValue = e.cta + ' ';
    if (C.link) cta.href = C.link;
    var sv = document.querySelector('[data-com-servicios]');
    (C.servicios || []).forEach(function (x, i) {
      var row = document.createElement('div');
      row.className = 'com-row' + (x.disponible === false ? ' is-off' : '');
      row.innerHTML = '<span class="mono com-n"></span><span class="com-name"></span><span class="mono com-st"></span>';
      row.querySelector('.com-n').textContent = String(i + 1).padStart(2, '0');
      row.querySelector('.com-name').textContent = x.nombre;
      row.querySelector('.com-st').textContent = x.disponible === false ? 'No disponible' : (x.detalle || 'Disponible');
      sv.appendChild(row);
    });
  }

  var db = document.querySelector('[data-discord-btn]');
  if (db && S.discordUsuario) {
    var note = document.querySelector('[data-copiado]');
    db.addEventListener('click', function () {
      var ok = function () { if (note) { note.textContent = '¡Usuario copiado! Pegalo en Discord para agregarme.'; } };
      if (navigator.clipboard) navigator.clipboard.writeText(S.discordUsuario).then(ok, ok); else ok();
    });
  }

  // Barra superior: cambia al hacer scroll
  var tb = document.querySelector('[data-topbar]');
  if (tb) {
    var onScroll = function () { tb.classList.toggle('is-scrolled', window.scrollY > 8); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // Menú en celular
  var btn = document.querySelector('.menu-btn');
  var menu = document.getElementById('menu');
  if (btn && menu) {
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
      menu.classList.toggle('open', open);
    });
    menu.addEventListener('click', function (ev) {
      if (ev.target.closest('a')) {
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-label', 'Abrir menú');
        menu.classList.remove('open');
      }
    });
  }
  // Imágenes: aparecen con un fundido cuando terminan de cargar (también las que se cargan después)
  var FADE = '.pfi-img img, .gimg img, .app-logo, .wtile--img img, .pfm-logo, .xp-logo img';
  function fadeIn(img) {
    if (img.__fade) return; img.__fade = true;
    var show = function () { img.classList.add('is-in'); };
    if (img.complete && img.naturalWidth) show();
    img.addEventListener('load', show);
    img.addEventListener('error', show);
  }
  all(FADE).forEach(fadeIn);
  new MutationObserver(function (list) {
    list.forEach(function (m) {
      m.addedNodes.forEach(function (n) {
        if (n.nodeType !== 1) return;
        if (n.matches && n.matches(FADE)) fadeIn(n);
        if (n.querySelectorAll) n.querySelectorAll(FADE).forEach(fadeIn);
      });
    });
  }).observe(document.body, { childList: true, subtree: true });
})();
