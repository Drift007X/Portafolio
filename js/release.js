// Página de app: trae la última versión publicada en GitHub (link, versión, peso y fecha).
// Si GitHub no responde, quedan los datos fijos del HTML y el botón va a /releases/latest.
(function () {
  var box = document.querySelector('[data-release]');
  if (!box || !window.fetch) return;
  var repo = box.getAttribute('data-release');
  var $$ = function (s) { return document.querySelectorAll(s); };
  // Linux: un botón por formato, solo si la última versión trae esos archivos.
  function linux(assets) {
    var pie = box.querySelector('.app-foot');
    if (!pie) return;
    var fila = document.createElement('div');
    fila.className = 'app-foot e3';
    [['AppImage', /\.AppImage$/i], ['.deb', /\.deb$/i], ['.rpm', /\.rpm$/i]].forEach(function (f) {
      var hay = assets.filter(function (a) { return f[1].test(a.name) && !/aarch64|arm64|armhf|armv7/i.test(a.name); })[0];
      if (!hay) return;
      var a = document.createElement('a');
      a.className = 'btn';
      a.href = hay.browser_download_url;
      a.setAttribute('download', '');
      a.setAttribute('aria-label', 'Linux ' + f[0]);
      a.title = (hay.size / 1048576).toFixed(1).replace('.', ',') + ' MB';
      a.innerHTML = '<span>' + f[0] + '</span>';
      fila.appendChild(a);
    });
    if (!fila.children.length) return;
    var t = document.createElement('span');
    t.className = 'mono';
    t.textContent = 'Linux';
    fila.insertBefore(t, fila.firstChild);
    pie.parentNode.insertBefore(fila, pie.nextSibling);
    var pasos = box.querySelector('.apps-info');
    if (!pasos || !fila.querySelector('[href$=".AppImage" i]')) return;
    var nota = document.createElement('p');
    nota.style.cssText = 'margin:0;padding:0 24px 24px;color:var(--ink-200)';
    nota.innerHTML = '<strong style="color:var(--ink-100)">Linux:</strong> <span>si bajás el AppImage, dale permiso de ejecución y abrilo.</span>';
    pasos.appendChild(nota);
  }
  fetch('https://api.github.com/repos/' + repo + '/releases/latest', { headers: { Accept: 'application/vnd.github+json' } })
    .then(function (r) { if (!r.ok) throw r.status; return r.json(); })
    .then(function (d) {
      var exe = (d.assets || []).filter(function (a) { return /\.exe$/i.test(a.name); })[0];
      if (exe) {
        $$('[data-rel-dl]').forEach(function (a) { a.href = exe.browser_download_url; a.setAttribute('download', ''); });
        var mb = (exe.size / 1048576).toFixed(1).replace('.', ',');
        $$('[data-rel-peso]').forEach(function (e) { e.textContent = mb + ' MB · .exe · Windows 10/11'; });
      }
      linux(d.assets || []);
      if (d.tag_name) $$('[data-rel-ver]').forEach(function (e) { e.textContent = d.tag_name; });
      if (d.published_at) {
        var f = new Date(d.published_at).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' });
        $$('[data-rel-fecha]').forEach(function (e) { e.textContent = ' · ' + f; });
      }
    })
    .catch(function () {});
})();
