/* Monta a página de roteiros a partir de content.js */
(function () {
  "use strict";
  var SG = window.SG;

  function esc(t) {
    return String(t).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function formatar(t) { return esc(t).replace(/'([^']+)'/g, "<em>$1</em>"); }

  var indice = document.getElementById("indice");
  var lista = document.getElementById("lista");

  SG.integrantes.forEach(function (p, i) {
    var a = document.createElement("a");
    a.href = "#" + p.id;
    a.innerHTML = "<b>" + (i + 1) + "</b> " + esc(p.nome) + "<span>" + esc(p.parte) + "</span>";
    indice.appendChild(a);

    var falas = SG.slides.filter(function (s) { return s.quem === p.id; });
    var html = "";
    html += "<header class='r-cab'>";
    html += "<p class='r-num'>" + (i + 1) + "</p>";
    html += "<div><h2>" + esc(p.nome) + "</h2>";
    html += "<p class='r-meta'><span>" + esc(p.parte) + "</span><span>Slides " + p.slides.join(" e ") + "</span><span>Tempo: " + esc(p.tempo) + "</span></p></div>";
    html += "</header>";
    falas.forEach(function (s) {
      html += "<div class='r-slide'><p class='r-slide-tit'>Slide " + s.n + " · " + esc(s.titulo) + "</p>";
      html += s.fala.map(function (par) { return "<p>" + formatar(par) + "</p>"; }).join("");
      if (s.pronuncia && s.pronuncia.length) {
        html += "<div class='r-pron'><p class='r-pron-tit'>Pronúncia · slide " + s.n + "</p><dl>";
        html += s.pronuncia.map(function (x) { return "<dt>" + SG.botaoOuvir(x[0], x[1]) + esc(x[0]) + "</dt><dd>" + esc(x[1]) + "</dd>"; }).join("");
        html += "</dl></div>";
      }
      html += "</div>";
    });

    var sec = document.createElement("section");
    sec.className = "roteiro";
    sec.id = p.id;
    sec.innerHTML = html;
    lista.appendChild(sec);
  });

  var refs = document.getElementById("refs");
  SG.referencias.forEach(function (r) {
    var li = document.createElement("li");
    li.textContent = r;
    refs.appendChild(li);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") location.href = "index.html";
  });
})();
