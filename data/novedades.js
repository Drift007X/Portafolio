// ─────────────────────────────────────────────────────────────
//  NOVEDADES: qué proyectos tienen registro de cambios
//  El changelog en sí NO se escribe acá: viene de
//  D:\PROYECTOS_CONNECT\<proyecto>\changelog.json (inglés) y
//  changelog.es.json (español), que genera el proyecto de mods.
//  Antes de publicar se copian a data/changelogs/<proyecto>/.
//  Formato: D:\PROYECTOS_CONNECT\<proyecto>\FORMATO.md (schema 2).
//
//  - "trabajo" + "categoria": el trabajo de data/site.js donde
//    aparece el botón «Novedades» del visor.
//  - "logo" / "banner": si faltan, se usan los del trabajo.
//  - "aviso": cartel opcional al final de cada versión.
//  Link directo: novedades.html?p=scythes-vanilla&v=1.6.1
// ─────────────────────────────────────────────────────────────
window.NOVEDADES = {
  "scythes-vanilla": {
    "titulo": "Scythes Vanilla",
    "trabajo": "Scythes Vanilla",
    "categoria": "Mods",
    "autor": "Drift007_",
    "logo": "",
    "banner": "",
    "changelog": {
      "en": "data/changelogs/scythes-vanilla/changelog.json",
      "es": "data/changelogs/scythes-vanilla/changelog.es.json"
    },
    "aviso": {
      "es": ["Hacé una copia de tu mundo", "Antes de actualizar el mod, guardá una copia de tus mundos por las dudas."],
      "en": ["Back up your world", "Before updating the mod, save a copy of your worlds just in case."]
    }
  }
};

// Carga el changelog de un proyecto en el idioma pedido (si falta, el otro). Guarda lo ya cargado.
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
    var p = window.NOVEDADES[key];
    if (!p || !p.changelog || !window.fetch) return Promise.reject(new Error('sin changelog'));
    var otro = lang === 'en' ? 'es' : 'en';
    var a = p.changelog[lang] || p.changelog[otro], b = p.changelog[otro];
    return bajar(a).catch(function (e) { if (b && b !== a) return bajar(b); throw e; });
  };
})();
