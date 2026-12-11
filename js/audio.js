/* Botões "ouvir" da pronúncia (áudios gerados por IA no Voice Studio).
 * No modo apresentador, avisa a janela do projetor qual áudio está tocando,
 * para o telão mostrar a palavra enquanto o som sai. */
(function () {
  "use strict";
  var SG = window.SG;

  function slug(t) {
    return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
      .replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }
  function attr(t) { return String(t || "").replace(/&/g, "&amp;").replace(/'/g, "&#39;").replace(/</g, "&lt;"); }
  var PLAY = "<svg viewBox='0 0 16 16' aria-hidden='true'><path d='M4 2.5v11l9-5.5z'/></svg>";

  SG.audioDe = function (termo) { return "audio/" + slug(termo) + ".mp3"; };

  // Botão redondo (página de roteiros)
  SG.botaoOuvir = function (termo, dica) {
    return "<button type='button' class='ouvir' data-audio='" + SG.audioDe(termo) +
      "' data-termo='" + attr(termo) + "' data-dica='" + attr(dica) +
      "' aria-label='Ouvir: " + attr(termo) + "' title='Ouvir a pronúncia'>" + PLAY + "</button>";
  };
  // Linha inteira clicável (modo apresentador)
  SG.itemOuvir = function (termo, dica) {
    return "<button type='button' class='ouvir ouvir-item' data-audio='" + SG.audioDe(termo) +
      "' data-termo='" + attr(termo) + "' data-dica='" + attr(dica) + "' aria-label='Ouvir: " + attr(termo) + "'>" +
      "<span class='oi-play'>" + PLAY + "</span>" +
      "<span class='oi-txt'><b>" + attr(termo) + "</b><small>" + attr(dica) + "</small></span></button>";
  };

  /* Avisa o projetor (só quando a página pede: modo apresentador) */
  var canal = null;
  try { canal = new BroadcastChannel("sg-apresentacao"); } catch (e) {}
  function avisar(msg) {
    if (!SG.transmitirAudio) return;
    if (canal) canal.postMessage(msg);
    try { localStorage.setItem("sg-audio", JSON.stringify(Object.assign({ t: Date.now() }, msg))); } catch (e) {}
  }

  var player = new Audio(), atual = null;
  function parar() {
    player.pause();
    if (atual) {
      atual.classList.remove("tocando");
      avisar({ tipo: "audio", estado: "parado" });
    }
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
    player.play().then(function () {
      avisar({ tipo: "audio", estado: "tocando", termo: b.getAttribute("data-termo"), dica: b.getAttribute("data-dica"),
        dur: isFinite(player.duration) ? player.duration : 2 });
    }).catch(function () { parar(); });
  });
})();
