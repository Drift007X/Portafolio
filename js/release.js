// Página de app: trae la última versión publicada en GitHub (link, versión, peso, fecha y notas).
// Si GitHub no responde, quedan los datos fijos del HTML y el botón va a /releases/latest.
(function () {
  var box = document.querySelector('[data-release]');
  if (!box || !window.fetch) return;
  var repo = box.getAttribute('data-release');
  var $$ = function (s) { return document.querySelectorAll(s); };
  fetch('https://api.github.com/repos/' + repo + '/releases/latest', { headers: { Accept: 'application/vnd.github+json' } })
    .then(function (r) { if (!r.ok) throw r.status; return r.json(); })
    .then(function (d) {
      var exe = (d.assets || []).filter(function (a) { return /\.exe$/i.test(a.name); })[0];
      if (exe) {
        $$('[data-rel-dl]').forEach(function (a) { a.href = exe.browser_download_url; a.setAttribute('download', ''); });
        var mb = (exe.size / 1048576).toFixed(1).replace('.', ',');
        $$('[data-rel-peso]').forEach(function (e) { e.textContent = mb + ' MB · .exe · Windows 10/11'; });
      }
      if (d.tag_name) $$('[data-rel-ver]').forEach(function (e) { e.textContent = d.tag_name; });
      if (d.published_at) {
        var f = new Date(d.published_at).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' });
        $$('[data-rel-fecha]').forEach(function (e) { e.textContent = ' · ' + f; });
      }
      // Novedades: solo los primeros cambios; el resto queda en el botón "Ver todos los cambios"
      var notas = document.querySelector('[data-rel-notas]');
      if (notas && d.body) {
        var items = d.body.split(/\r?\n/).map(function (l) { return l.trim(); })
          .filter(function (l) { return /^[-*]\s+/.test(l); })
          .map(function (l) { return l.replace(/^[-*]\s+/, '').replace(/\*\*/g, ''); });
        if (items.length) {
          notas.textContent = '';
          var ul = document.createElement('ul');
          items.slice(0, 3).forEach(function (x) { var li = document.createElement('li'); li.textContent = x; ul.appendChild(li); });
          notas.appendChild(ul);
          var resto = items.length - 3;
          var mas = document.querySelector('[data-rel-mas]');
          if (mas && resto > 0) mas.textContent = '+' + resto + ' cambios más';
        }
      }
      if (d.html_url) $$('[data-rel-todo]').forEach(function (a) { a.href = d.html_url; });
    })
    .catch(function () {});
})();
