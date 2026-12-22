// ─────────────────────────────────────────────────────────────
//  Página de novedades (/novedades/<proyecto>/<versión>)
//  Dibuja una versión del changelog al estilo de las notas de
//  versión de Minecraft. Los datos vienen de los JSON que genera
//  el proyecto de mods (schema 2, ver data/novedades.js):
//  versiones → secciones → viñetas y subtemas, con negritas
//  (label) y sub-viñetas (children). Sirve para cualquier mod o
//  texturepack que tenga su changelog.
// ─────────────────────────────────────────────────────────────
(function () {
  var root = document.querySelector('[data-nov]');
  if (!root) return;
  var N = window.NOVEDADES || {};
  var S = window.SITE || {};

  var TXT = {
    es: {
      autor: 'Escrito por', fecha: 'Publicado', versiones: 'Versiones', actual: 'Última',
      descargar: 'Descargar', descargarOtra: 'Descargar esta versión',
      anterior: 'Anterior', siguiente: 'Siguiente', ultima: 'Es la última', primera: 'Es la primera',
      notas: 'Notas de versión', vacio: 'Elegí un proyecto', vacioTxt: 'Estos son los proyectos con registro de cambios.',
      noEsta: 'No encontramos esa versión', noEstaTxt: 'Te mostramos la última.',
      error: 'No pudimos cargar las novedades', errorTxt: 'Revisá tu conexión y recargá la página.', reintentar: 'Reintentar',
      menos: 'Ver menos', mas: 'Ver todas', cargando: 'Cargando novedades…',
      copiar: 'Copiar link', copiado: '¡Link copiado!', galeria: 'Capturas', cerrar: 'Cerrar', video: 'Video de la versión',
      anteriorFoto: 'Foto anterior', siguienteFoto: 'Foto siguiente'
    },
    en: {
      autor: 'Written by', fecha: 'Published', versiones: 'Versions', actual: 'Latest',
      descargar: 'Download', descargarOtra: 'Download this version',
      anterior: 'Previous', siguiente: 'Next', ultima: 'This is the latest', primera: 'This is the first',
      notas: 'Release notes', vacio: 'Pick a project', vacioTxt: 'These are the projects with a changelog.',
      noEsta: 'We couldn’t find that version', noEstaTxt: 'Here’s the latest one.',
      error: 'We couldn’t load the changelog', errorTxt: 'Check your connection and reload the page.', reintentar: 'Try again',
      menos: 'Show less', mas: 'Show all', cargando: 'Loading changelog…',
      copiar: 'Copy link', copiado: 'Link copied!', galeria: 'Screenshots', cerrar: 'Close', video: 'Version video',
      anteriorFoto: 'Previous photo', siguienteFoto: 'Next photo'
    }
  };
  // Íconos por id de sección (fijos en los dos idiomas)
  var ICON = {
    'new-features': '<path d="M12 5v14M5 12h14"/>',
    'changes': '<path d="M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4"/>',
    'technical-changes': '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
    'fixed-bugs': '<path d="M4 12l5 5L20 6"/>'
  };
  var MAX_LADO = 8;
  var abierto = false;
  var pedido = 0;

  function lang() { return (window.I18N && window.I18N.get() === 'en') ? 'en' : 'es'; }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function svg(paths) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + paths + '</svg>'; }
  function fechaLinda(f, l) {
    if (!f) return '';
    var d = new Date(f + 'T12:00:00');
    if (isNaN(d)) return f;
    return d.toLocaleDateString(l === 'en' ? 'en-US' : 'es-AR', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function trabajoDe(p) {
    return (S.portafolio || []).filter(function (t) { return t.titulo === p.trabajo && (!p.categoria || t.categoria === p.categoria); })[0] || {};
  }
  // En la web la dirección es /novedades/<proyecto>/<versión>; abriendo los archivos en la PC, ?p= y &v=
  var LOCAL = location.protocol === 'file:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  function href(key, v) {
    var k = encodeURIComponent(key), w = v ? encodeURIComponent(v) : '';
    return LOCAL ? 'novedades?p=' + k + (w ? '&v=' + w : '') : '/novedades/' + k + (w ? '/' + w : '');
  }
  // Los links viejos (?p= y &v=) y los que terminan en / pasan a la dirección corta
  function limpiarUrl() {
    if (LOCAL) return;
    var u = leerUrl();
    if (!N[u.p]) {
      if (/^\/novedades\/(index\.html)?$/.test(location.pathname)) history.replaceState(null, '', '/novedades' + location.search + location.hash);
      return;
    }
    if (!document.querySelector('base')) {
      // Sin esto, assets/… y los links del menú se buscarían dentro de /novedades/
      var b = document.createElement('base'); b.href = '/';
      document.head.insertBefore(b, document.head.firstChild);
    }
    var nueva = href(u.p, u.v);
    if (location.pathname + location.search !== nueva) history.replaceState(null, '', nueva + location.hash);
  }
  function leerUrl() {
    var m = /^\/novedades\/([^\/]+)(?:\/([^\/]+))?\/?$/.exec(location.pathname);
    if (m && m[1] !== 'index.html') {
      try { return { p: decodeURIComponent(m[1]), v: decodeURIComponent(m[2] || '').replace(/^index\.html$/, '').replace(/^v/, '') }; } catch (e) {}
    }
    var q = new URLSearchParams(location.search);
    return { p: q.get('p') || '', v: (q.get('v') || '').replace(/^v/, '') };
  }
  function alerta(tipo, titulo, detalle) {
    var w = el('div', 'nv-alert' + (tipo ? ' nv-alert--' + tipo : ''));
    w.innerHTML = '<span class="nv-alert-ic">' + svg(tipo === 'info' ? '<path d="M12 8v1M12 11v6"/>' : '<path d="M12 7v7M12 17v1"/>') + '</span>';
    var t = el('div'); t.appendChild(el('div', 'dsp nv-alert-t', titulo)); if (detalle) t.appendChild(el('div', 'nv-alert-d', detalle));
    w.appendChild(t);
    return w;
  }

  // Viñetas: "Nombre: texto" con el nombre en negrita, y sub-viñetas anidadas
  function lista(items) {
    var ul = el('ul', 'nv-list');
    (items || []).forEach(function (it) {
      var li = el('li');
      if (it.label) { li.appendChild(el('strong', 'nv-label', it.label + ':')); li.appendChild(document.createTextNode(' ')); }
      li.appendChild(document.createTextNode(it.text || ''));
      if (it.children && it.children.length) li.appendChild(lista(it.children));
      ul.appendChild(li);
    });
    return ul;
  }

  function listaProyectos(T) {
    root.innerHTML = '';
    var head = el('div', 'nv-empty');
    head.appendChild(el('span', 'mono', T.notas));
    head.appendChild(el('h1', 'dsp page-title', T.vacio));
    head.appendChild(el('p', 'lb-desc', T.vacioTxt));
    root.appendChild(head);
    var grid = el('div', 'nv-projs');
    Object.keys(N).forEach(function (k) {
      var p = N[k], tw = trabajoDe(p), a = el('a', 'nv-proj');
      a.href = href(k);
      var logo = p.logo || tw.logo;
      if (logo) { var i = el('img'); i.src = logo; i.alt = ''; i.width = 56; i.height = 56; a.appendChild(i); }
      var t = el('span', 'nv-proj-t');
      t.appendChild(el('span', 'dsp', p.titulo));
      a.appendChild(t);
      grid.appendChild(a);
    });
    root.appendChild(grid);
    document.title = T.notas + ' · ' + (S.nombre || 'Drift007_');
  }

  function cargando(T) {
    root.innerHTML = '';
    var sk = el('div', 'nv-skel');
    sk.setAttribute('aria-busy', 'true');
    sk.setAttribute('aria-label', T.cargando);
    sk.appendChild(el('span', 'nv-skel-ban'));
    sk.appendChild(el('span', 'nv-skel-t'));
    sk.appendChild(el('span', 'nv-skel-l'));
    sk.appendChild(el('span', 'nv-skel-l nv-skel-l--c'));
    root.appendChild(sk);
  }

  function ytId(u) {
    var m = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/.exec(u || '');
    return m ? m[1] : null;
  }

  // Visor de fotos de la galería
  var visor = null;
  function abrirFoto(fotos, i, T, l) {
    if (!visor) {
      visor = el('dialog', 'nv-lb');
      visor.innerHTML = '<figure class="nv-lb-fig"><img alt=""><figcaption class="nv-lb-cap"></figcaption></figure>' +
        '<button type="button" class="lb-btn nv-lb-prev">' + svg('<path d="M19 12H5M11 6l-6 6 6 6"/>') + '</button>' +
        '<button type="button" class="lb-btn nv-lb-next">' + svg('<path d="M5 12h14M13 6l6 6-6 6"/>') + '</button>' +
        '<button type="button" class="lb-close nv-lb-close">' + svg('<path d="M6 6l12 12M18 6L6 18"/>') + '</button>';
      document.body.appendChild(visor);
      visor.addEventListener('click', function (e) { if (e.target === visor) visor.close(); });
      visor.querySelector('.nv-lb-close').addEventListener('click', function () { visor.close(); });
      visor.querySelector('.nv-lb-prev').addEventListener('click', function () { visor._mover(-1); });
      visor.querySelector('.nv-lb-next').addEventListener('click', function () { visor._mover(1); });
      visor.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') visor._mover(-1);
        if (e.key === 'ArrowRight') visor._mover(1);
      });
    }
    visor.querySelector('.nv-lb-close').setAttribute('aria-label', T.cerrar);
    visor.querySelector('.nv-lb-prev').setAttribute('aria-label', T.anteriorFoto);
    visor.querySelector('.nv-lb-next').setAttribute('aria-label', T.siguienteFoto);
    var idx = i;
    function mostrar() {
      var f = fotos[idx], cap = (l === 'en' && f.en) || f.es || '';
      visor.querySelector('img').src = f.src;
      visor.querySelector('img').alt = cap;
      var fc = visor.querySelector('figcaption'); fc.textContent = cap; fc.hidden = !cap;
      visor.querySelector('.nv-lb-prev').hidden = visor.querySelector('.nv-lb-next').hidden = fotos.length < 2;
    }
    visor._mover = function (dd) { idx = (idx + dd + fotos.length) % fotos.length; mostrar(); };
    mostrar();
    if (visor.showModal) visor.showModal(); else visor.setAttribute('open', '');
  }

  function dibujar(key, d, l, T) {
    var p = N[key], ext = p.versiones || {}, u = leerUrl();
    // Las versiones ocultas desde Portafolio Manager no se muestran
    var vs = ((d && d.versions) || []).filter(function (x) { return !(ext[x.version] || {}).oculta; });
    if (!vs.length) throw new Error('vacío');
    var idx = 0, falta = false;
    if (u.v) {
      idx = vs.map(function (x) { return x.version; }).indexOf(u.v);
      if (idx < 0) { idx = 0; falta = true; }
    }
    var v = vs[idx], tw = trabajoDe(p), last = idx === 0, e = ext[v.version] || {};
    var titulo = p.titulo || (d.mod && d.mod.name) || '';
    root.innerHTML = '';

    // Banner + etiqueta
    var ban = e.banner || p.banner || tw.imagen;
    var top = el('div', 'nv-top e1');
    if (ban) {
      var fig = el('figure', 'nv-banner');
      var bi = el('img'); bi.src = ban; bi.alt = ''; bi.decoding = 'async';
      bi.onerror = function () { fig.remove(); };
      fig.appendChild(bi); top.appendChild(fig);
    }
    var tag = el('div', 'nv-tag'); tag.appendChild(el('span', 'mono', T.notas)); top.appendChild(tag);
    root.appendChild(top);

    var grid = el('div', 'nv-grid');

    // Lateral: logo, autor, fecha, versiones
    var side = el('aside', 'nv-side e2');
    var logo = p.logo || tw.logo;
    if (logo) { var li = el('img', 'nv-logo'); li.src = logo; li.alt = l === 'en' ? titulo + ' logo' : 'Logo de ' + titulo; li.width = 96; li.height = 96; side.appendChild(li); }
    function dato(label, val) {
      var x = el('div', 'nv-dato'); x.appendChild(el('span', 'mono', label)); x.appendChild(el('span', 'nv-dato-v', val)); side.appendChild(x);
    }
    if (p.autor) dato(T.autor, p.autor);
    if (v.date || e.fecha) dato(T.fecha, fechaLinda(v.date || e.fecha, l));
    var nav = el('nav', 'nv-vers');
    nav.setAttribute('aria-label', T.versiones);
    nav.appendChild(el('span', 'mono nv-vers-t', T.versiones));
    var mostrar = abierto || vs.length <= MAX_LADO ? vs.length : MAX_LADO;
    if (!abierto && idx >= mostrar) mostrar = idx + 1;
    vs.slice(0, mostrar).forEach(function (x, i) {
      var a = el('a', 'nv-ver' + (i === idx ? ' nv-ver--on' : ''));
      a.href = href(key, x.version);
      a.dataset.v = x.version;
      if (i === idx) a.setAttribute('aria-current', 'page');
      a.appendChild(el('span', 'mono', 'v' + x.version));
      a.appendChild(el('span', 'mono nv-ver-s', i === 0 ? T.actual : ((x.release && x.release.name) || '')));
      nav.appendChild(a);
    });
    if (vs.length > MAX_LADO) {
      var mb = el('button', 'nv-more dsp', abierto ? T.menos : T.mas + ' · ' + vs.length);
      mb.type = 'button';
      mb.addEventListener('click', function () { abierto = !abierto; mostrarPagina(); });
      nav.appendChild(mb);
    }
    side.appendChild(nav);
    grid.appendChild(side);

    // Artículo
    var art = el('article', 'nv-art e3');
    art.id = v.id;
    if (falta) art.appendChild(alerta('info', T.noEsta, T.noEstaTxt));
    var head = el('div', 'nv-head');
    if (v.release && v.release.name) head.appendChild(el('span', 'nv-rel nv-rel--' + (v.release.type || 'release'), v.release.name));
    if (last) head.appendChild(el('span', 'nv-rel nv-rel--latest', T.actual));
    art.appendChild(head);
    var dest = e.destacado && ((l === 'en' && e.destacado.en) || e.destacado.es);
    if (dest) art.appendChild(el('p', 'nv-dest', dest));
    var h1 = el('div', 'nv-h1row');
    h1.appendChild(el('h1', 'dsp nv-title', titulo + ' ' + v.version));
    var cp = el('button', 'nv-copy mono'); cp.type = 'button';
    cp.innerHTML = svg('<path d="M8 8h12v12H8zM4 16V4h12"/>');
    cp.appendChild(el('span', null, T.copiar));
    cp.addEventListener('click', function () {
      var url = location.href.split('#')[0];
      var ok = function () { cp.querySelector('span').textContent = T.copiado; setTimeout(function () { cp.querySelector('span').textContent = T.copiar; }, 1800); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(ok, function () {}); else ok();
    });
    h1.appendChild(cp);
    art.appendChild(h1);
    if (v.platforms && v.platforms.length) {
      var pl = el('div', 'lb-tags nv-plats');
      v.platforms.forEach(function (x) {
        pl.appendChild(el('span', 'pfm-tag pfm-tag--l', (x.name || x.loader) + ((x.minecraft && x.minecraft.length) ? ' ' + x.minecraft.join(' / ') : '')));
      });
      art.appendChild(pl);
    } else if (v.platforms_text) {
      art.appendChild(el('p', 'nv-sub', v.platforms_text));
    }
    if (v.summary) art.appendChild(el('p', 'nv-intro', v.summary));
    (v.notes || []).forEach(function (n) { art.appendChild(el('p', 'nv-note', n)); });

    // Video y capturas que se cargan desde Portafolio Manager
    var yt = ytId(e.video);
    if (yt) {
      var vb = el('div', 'nv-video');
      var fr = el('iframe');
      fr.src = 'https://www.youtube-nocookie.com/embed/' + yt;
      fr.title = T.video + ' ' + v.version;
      fr.loading = 'lazy';
      fr.allow = 'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen';
      fr.setAttribute('allowfullscreen', '');
      fr.referrerPolicy = 'strict-origin-when-cross-origin';
      vb.appendChild(fr); art.appendChild(vb);
    }
    var fotos = (e.galeria || []).filter(function (f) { return f && f.src; });
    if (fotos.length) {
      var gl = el('div', 'nv-gal');
      gl.setAttribute('aria-label', T.galeria);
      gl.setAttribute('role', 'list');
      fotos.forEach(function (f, i) {
        var cap = (l === 'en' && f.en) || f.es || '';
        var bt = el('button', 'nv-gal-i'); bt.type = 'button'; bt.setAttribute('role', 'listitem');
        bt.setAttribute('aria-label', cap || (T.galeria + ' ' + (i + 1)));
        var im = el('img'); im.src = f.src; im.alt = ''; im.loading = 'lazy'; im.decoding = 'async';
        bt.appendChild(im);
        bt.addEventListener('click', function () { abrirFoto(fotos, i, T, l); });
        gl.appendChild(bt);
      });
      art.appendChild(gl);
    }

    (v.sections || []).forEach(function (s) {
      if (!(s.items && s.items.length) && !(s.groups && s.groups.length)) return;
      var sec = el('section', 'nv-sec nv-sec--' + s.id);
      sec.id = v.id + '-' + s.id;
      var h2 = el('h2', 'dsp nv-h2');
      h2.innerHTML = '<span class="nv-h2-ic">' + svg(ICON[s.id] || ICON.changes) + '</span>';
      h2.appendChild(document.createTextNode(s.title));
      sec.appendChild(h2);
      if (s.items && s.items.length) sec.appendChild(lista(s.items));
      (s.groups || []).forEach(function (g) {
        var gb = el('div', 'nv-group');
        gb.id = v.id + '-' + g.id;
        gb.appendChild(el('h3', 'dsp nv-h3', g.title));
        gb.appendChild(lista(g.items));
        sec.appendChild(gb);
      });
      art.appendChild(sec);
    });

    var dls = (e.descargas || []).filter(function (x) { return x && x.url; });
    if (dls.length || tw.modrinth || tw.curseforge) {
      var ds = el('section', 'nv-sec');
      ds.appendChild(el('h2', 'dsp nv-h2 nv-h2--plain', last ? T.descargar : T.descargarOtra));
      var acts = el('div', 'lb-actions');
      var plat = function (url, name, icon, cls) {
        var a = el('a', 'btn plat-btn ' + cls); a.href = url; a.target = '_blank'; a.rel = 'noopener';
        a.innerHTML = '<span><img src="assets/icons/' + icon + '.svg" alt=""> ' + name + '</span>';
        acts.appendChild(a);
      };
      var mrs = dls.filter(function (x) { return x.plat === 'modrinth'; }), cfs = dls.filter(function (x) { return x.plat === 'curseforge'; });
      // Descarga directa de esta versión (si se buscó en la app); si no, la página del mod o su lista de archivos
      if (mrs.length) mrs.forEach(function (x) { plat(x.url, mrs.length > 1 ? 'Modrinth · ' + x.nombre : 'Modrinth', 'modrinth', 'plat-btn--mr'); });
      else if (tw.modrinth) plat(last ? tw.modrinth : tw.modrinth.replace(/\/$/, '') + '/versions', 'Modrinth', 'modrinth', 'plat-btn--mr');
      if (cfs.length) cfs.forEach(function (x) { plat(x.url, 'CurseForge', 'curseforge', 'plat-btn--cf'); });
      else if (tw.curseforge) plat(last ? tw.curseforge : tw.curseforge.replace(/\/$/, '') + '/files', 'CurseForge', 'curseforge', 'plat-btn--cf');
      ds.appendChild(acts);
      art.appendChild(ds);
    }

    var av = p.aviso && p.aviso.activo !== false && (p.aviso[l] || p.aviso.es);
    if (av && av.length) art.appendChild(alerta('', av[0], av[1]));

    // Anterior (más vieja) / Siguiente (más nueva)
    var pn = el('nav', 'nv-pn');
    pn.setAttribute('aria-label', T.versiones);
    var paso = function (x, label, dir) {
      var a = el(x ? 'a' : 'span', 'nv-step nv-step--' + dir + (x ? '' : ' nv-step--off'));
      if (x) { a.href = href(key, x.version); a.dataset.v = x.version; }
      var inner = el('span', 'nv-step-in');
      inner.appendChild(el('span', 'mono', (dir === 'prev' ? '← ' : '') + label + (dir === 'next' ? ' →' : '')));
      inner.appendChild(el('span', 'dsp', x ? 'v' + x.version : (dir === 'prev' ? T.primera : T.ultima)));
      a.appendChild(inner);
      pn.appendChild(a);
    };
    paso(vs[idx + 1], T.anterior, 'prev');
    paso(vs[idx - 1], T.siguiente, 'next');
    art.appendChild(pn);

    grid.appendChild(art);
    root.appendChild(grid);
    document.title = titulo + ' ' + v.version + ' · ' + T.notas;
    var crumb = document.querySelector('[data-nov-crumb]');
    if (crumb) crumb.textContent = titulo;

    // Ancla a una sección o subtema (#1-5-7-changes-advancements)
    if (location.hash) {
      var dest = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (dest) requestAnimationFrame(function () { dest.scrollIntoView(); });
    }
  }

  function mostrarPagina() {
    var l = lang(), T = TXT[l], u = leerUrl();
    var keys = Object.keys(N);
    var key = N[u.p] ? u.p : (keys.length === 1 ? keys[0] : '');
    if (!key) return listaProyectos(T);
    var mio = ++pedido;
    if (!root.querySelector('.nv-grid')) cargando(T);
    window.cargarChangelog(key, l).then(function (d) {
      if (mio !== pedido) return;
      dibujar(key, d, l, T);
    }).catch(function () {
      if (mio !== pedido) return;
      root.innerHTML = '';
      var w = alerta('error', T.error, T.errorTxt);
      var b = el('button', 'btn nv-retry'); b.type = 'button';
      b.appendChild(el('span', null, T.reintentar));
      b.addEventListener('click', mostrarPagina);
      w.querySelector('div').appendChild(b);
      root.appendChild(w);
    });
  }

  // Con <base>, los links #… saldrían de la página: se resuelven acá
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.skip');
    var dest = a && document.getElementById(a.getAttribute('href').split('#')[1]);
    if (!dest) return;
    e.preventDefault();
    dest.tabIndex = -1; dest.focus(); dest.scrollIntoView();
  });

  // Cambiar de versión sin recargar
  root.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-v]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    history.pushState(null, '', a.getAttribute('href'));
    mostrarPagina();
    var top = root.getBoundingClientRect().top + window.scrollY - 90;
    if (window.scrollY > top) window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  });
  window.addEventListener('popstate', function () { limpiarUrl(); mostrarPagina(); });
  // Al tocar ES / EN se carga el changelog de ese idioma
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-lang]')) setTimeout(mostrarPagina, 0);
  });

  limpiarUrl();
  mostrarPagina();
})();
