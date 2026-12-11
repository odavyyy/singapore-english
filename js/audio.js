/* Botões "ouvir" da pronúncia de apoio (áudios gerados no Voice Studio, voz Claude) */
(function () {
  "use strict";
  function slug(t) {
    return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
      .replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }
  window.SG.audioDe = function (termo) { return "audio/" + slug(termo) + ".mp3"; };
  window.SG.botaoOuvir = function (termo) {
    return "<button type='button' class='ouvir' data-audio='" + window.SG.audioDe(termo) +
      "' aria-label='Ouvir: " + termo.replace(/'/g, "&#39;") + "' title='Ouvir a pronúncia'>" +
      "<svg viewBox='0 0 16 16' aria-hidden='true'><path d='M4 2.5v11l9-5.5z'/></svg></button>";
  };

  var player = new Audio(), atual = null;
  function parar() {
    player.pause();
    if (atual) atual.classList.remove("tocando");
    atual = null;
  }
  player.addEventListener("ended", parar);
  player.addEventListener("error", function () {
    if (atual) atual.classList.add("sem-audio");
    parar();
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button.ouvir");
    if (!b) return;
    e.preventDefault();
    if (atual === b) { parar(); return; }
    parar();
    atual = b;
    b.classList.add("tocando");
    player.src = b.getAttribute("data-audio");
    player.currentTime = 0;
    player.play().catch(function () { parar(); });
  });
})();
