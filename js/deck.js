/* Navegação da apresentação (sem dependências) */
(function () {
  "use strict";

  var W = 1280, H = 720;
  var stage = document.getElementById("stage");
  var slides = Array.prototype.slice.call(stage.querySelectorAll(".slide"));
  var total = slides.length;
  var atual = 0;
  var dados = window.SG || { slides: [], integrantes: [] };

  // Modo espelho: cópia passiva do telão dentro da tela do operador
  // (index.html?espelho=atual mostra o slide do telão; ?espelho=proximo, o seguinte)
  var esp = (/[?&]espelho=(atual|proximo)/.exec(location.search) || [])[1] || null;
  if (esp) document.documentElement.classList.add("modo-espelho");

  var el = {
    progresso: document.getElementById("progresso"),
    contador: document.getElementById("contador"),
    quem: document.getElementById("quem"),
    controles: document.getElementById("controles"),
    grade: document.getElementById("grade"),
    gradeLista: document.getElementById("grade-lista"),
    ajuda: document.getElementById("ajuda")
  };

  // A faixa "Apresenta: ..." e o aviso de áudio ficam dentro do palco para escalar junto
  stage.appendChild(el.quem);
  var tocando = document.getElementById("tocando");
  stage.appendChild(tocando);
  var tocandoTimer = null;
  function mostrarAudio(m) {
    clearTimeout(tocandoTimer);
    if (m.estado === "tocando") {
      document.getElementById("tocando-termo").textContent = m.termo || "";
      document.getElementById("tocando-dica").textContent = m.dica || "";
      tocando.classList.add("visivel");
      // some sozinho logo depois do fim do áudio (máx. 6 s), mesmo sem o aviso de "parado"
      var ms = Math.min(6000, ((+m.dur || 2) * 1000) + 1000);
      tocandoTimer = setTimeout(esconderAudio, ms);
    } else {
      tocandoTimer = setTimeout(esconderAudio, 700);
    }
  }
  function esconderAudio() {
    clearTimeout(tocandoTimer);
    tocando.classList.remove("visivel");
  }

  function integrante(id) {
    for (var i = 0; i < dados.integrantes.length; i++) {
      if (dados.integrantes[i].id === id) return dados.integrantes[i];
    }
    return null;
  }
  function infoSlide(i) { return dados.slides[i] || {}; }

  /* ---------- Escala do palco ---------- */
  function escalar() {
    var vw = window.innerWidth, vh = window.innerHeight;
    var s = Math.min(vw / W, vh / H);
    var x = (vw - W * s) / 2, y = (vh - H * s) / 2;
    stage.style.transform = "translate(" + x + "px," + y + "px) scale(" + s + ")";
  }
  window.addEventListener("resize", escalar);
  escalar();

  /* ---------- Sincronização com o modo apresentador ---------- */
  var canal = null;
  try { canal = new BroadcastChannel("sg-apresentacao"); } catch (e) { canal = null; }
  function anunciar() {
    if (esp) return;
    var msg = { tipo: "slide", indice: atual, total: total };
    if (canal) canal.postMessage(msg);
    try { localStorage.setItem("sg-slide", JSON.stringify({ indice: atual, t: Date.now() })); } catch (e) {}
  }
  if (canal) {
    canal.onmessage = function (ev) {
      var m = ev.data || {};
      if (esp) {
        if (m.tipo === "slide") irEspelho(m.indice);
        if (m.tipo === "audio" && esp === "atual") mostrarAudio(m);
        return;
      }
      if (m.tipo === "ir") ir(m.indice);
      if (m.tipo === "pedir") anunciar();
      if (m.tipo === "audio") mostrarAudio(m);
    };
  }
  function irEspelho(i) {
    if (esp === "proximo") {
      var fim = i + 1 >= total;
      document.documentElement.classList.toggle("espelho-fim", fim);
      if (!fim) ir(i + 1);
    } else {
      ir(i);
    }
  }
  window.addEventListener("storage", function (ev) {
    if (esp) {
      if (ev.key === "sg-slide" && ev.newValue) { try { irEspelho(JSON.parse(ev.newValue).indice); } catch (e) {} }
      return;
    }
    if (ev.key === "sg-ir" && ev.newValue) {
      try { ir(JSON.parse(ev.newValue).indice); } catch (e) {}
    }
    // reserva para navegadores sem BroadcastChannel
    if (ev.key === "sg-audio" && ev.newValue && !canal) {
      try { mostrarAudio(JSON.parse(ev.newValue)); } catch (e) {}
    }
  });

  /* ---------- Navegação ---------- */
  function ir(n) {
    n = Math.max(0, Math.min(total - 1, n | 0));
    if (n !== atual) esconderAudio(); // trocou de slide: tira o aviso de áudio
    slides[atual].classList.remove("ativo");
    slides[atual].setAttribute("aria-hidden", "true");
    atual = n;
    slides[atual].classList.add("ativo");
    slides[atual].removeAttribute("aria-hidden");

    el.progresso.style.width = ((atual + 1) / total * 100) + "%";
    el.contador.textContent = (atual + 1) + " / " + total;

    var p = integrante(infoSlide(atual).quem);
    // Na capa os nomes já aparecem; a faixa fica só nos outros slides
    el.quem.innerHTML = p && atual > 0 ? "Apresenta: <b>" + p.nome + "</b>" : "";

    if (!esp && location.hash !== "#" + (atual + 1)) {
      try { history.replaceState(null, "", "#" + (atual + 1)); } catch (e) {}
    }
    marcarGrade();
    anunciar();
  }
  function proximo() { ir(atual + 1); }
  function anterior() { ir(atual - 1); }

  slides.forEach(function (s, i) { if (i !== 0) s.setAttribute("aria-hidden", "true"); });
  var inicial = parseInt(location.hash.replace("#", ""), 10);
  slides[0].classList.add("ativo");
  ir(isNaN(inicial) ? 0 : inicial - 1);

  window.addEventListener("hashchange", function () {
    var n = parseInt(location.hash.replace("#", ""), 10);
    if (!isNaN(n) && n - 1 !== atual) ir(n - 1);
  });

  // No espelho não há teclado, botões nem cliques: só acompanha o telão
  if (esp) {
    if (canal) canal.postMessage({ tipo: "pedir" });
    return;
  }

  /* ---------- Tela cheia ---------- */
  function telaCheia() {
    var d = document;
    if (!d.fullscreenElement && !d.webkitFullscreenElement) {
      var r = d.documentElement;
      (r.requestFullscreen || r.webkitRequestFullscreen || function () {}).call(r);
    } else {
      (d.exitFullscreen || d.webkitExitFullscreen || function () {}).call(d);
    }
  }

  /* ---------- Modo apresentador ---------- */
  var janelaApres = null;
  function abrirApresentador() {
    janelaApres = window.open("apresentador.html#" + (atual + 1), "sg-apresentador",
      "width=1100,height=760");
    // Nunca abre o roteiro nesta janela (é a do projetor)
    if (!janelaApres) aviso("O navegador bloqueou a janela. Permita pop-ups para este site e aperte P de novo.");
  }

  var toastTimer = null;
  function aviso(txt) {
    var t = document.getElementById("toast");
    t.textContent = txt;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 5000);
  }

  /* ---------- Visão geral ---------- */
  function montarGrade() {
    el.gradeLista.innerHTML = "";
    slides.forEach(function (s, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "mini";
      var tela = document.createElement("div");
      tela.className = "mini-tela";
      var clone = s.cloneNode(true);
      clone.classList.add("ativo");
      clone.removeAttribute("aria-hidden");
      tela.appendChild(clone);
      var info = infoSlide(i), p = integrante(info.quem);
      var leg = document.createElement("div");
      leg.className = "mini-legenda";
      leg.innerHTML = "<b>" + (i + 1) + "</b> " + (s.getAttribute("data-titulo") || "") +
        (p ? " <span>· " + p.nome.split(" ")[0] + "</span>" : "");
      b.appendChild(tela);
      b.appendChild(leg);
      b.addEventListener("click", function () { fecharGrade(); ir(i); });
      el.gradeLista.appendChild(b);
    });
  }
  function escalarMinis() {
    var telas = el.gradeLista.querySelectorAll(".mini-tela");
    for (var i = 0; i < telas.length; i++) {
      var s = telas[i].clientWidth / W;
      telas[i].firstChild.style.transform = "scale(" + s + ")";
    }
  }
  function marcarGrade() {
    var minis = el.gradeLista.querySelectorAll(".mini");
    for (var i = 0; i < minis.length; i++) minis[i].classList.toggle("atual", i === atual);
  }
  function abrirGrade() {
    if (!el.gradeLista.children.length) montarGrade();
    el.grade.hidden = false;
    marcarGrade();
    escalarMinis();
    var a = el.gradeLista.children[atual];
    if (a) a.focus();
  }
  function fecharGrade() { el.grade.hidden = true; }
  window.addEventListener("resize", function () { if (!el.grade.hidden) escalarMinis(); });

  function alternarAjuda(mostrar) {
    el.ajuda.hidden = mostrar === undefined ? !el.ajuda.hidden : !mostrar;
  }

  /* ---------- Teclado ---------- */
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key;
    var modal = !el.grade.hidden || !el.ajuda.hidden;

    if (k === "Escape") { fecharGrade(); alternarAjuda(false); return; }
    if (modal && k !== "g" && k !== "G" && k !== "?") return;
    // Enter/Espaço num botão focado já fazem o clique dele
    if ((k === "Enter" || k === " ") && e.target.closest && e.target.closest("button, a")) return;

    switch (k) {
      case "ArrowRight": case "ArrowDown": case "PageDown": case " ": case "Enter":
        e.preventDefault(); proximo(); break;
      case "ArrowLeft": case "ArrowUp": case "PageUp": case "Backspace":
        e.preventDefault(); anterior(); break;
      case "Home": e.preventDefault(); ir(0); break;
      case "End": e.preventDefault(); ir(total - 1); break;
      case "f": case "F": telaCheia(); break;
      case "g": case "G": el.grade.hidden ? abrirGrade() : fecharGrade(); break;
      case "p": case "P": abrirApresentador(); break;
      case "r": case "R":
        if (!window.open("roteiros.html", "_blank")) aviso("O navegador bloqueou a nova aba. Permita pop-ups para este site.");
        break;
      case "?": alternarAjuda(); break;
      default:
        if (/^[1-9]$/.test(k)) ir(parseInt(k, 10) - 1);
    }
  });

  /* ---------- Botões ---------- */
  document.getElementById("btn-prev").addEventListener("click", anterior);
  document.getElementById("btn-next").addEventListener("click", proximo);
  document.getElementById("btn-grade").addEventListener("click", abrirGrade);
  document.getElementById("btn-apres").addEventListener("click", abrirApresentador);
  document.getElementById("btn-tela").addEventListener("click", telaCheia);
  document.getElementById("btn-ajuda").addEventListener("click", function () { alternarAjuda(true); });
  document.getElementById("ajuda-fechar").addEventListener("click", function () { alternarAjuda(false); });
  document.getElementById("grade-fechar").addEventListener("click", fecharGrade);
  el.grade.addEventListener("click", function (e) { if (e.target === el.grade) fecharGrade(); });
  el.ajuda.addEventListener("click", function (e) { if (e.target === el.ajuda) alternarAjuda(false); });

  /* Clique no slide avança (lado direito) ou volta (lado esquerdo) */
  stage.addEventListener("click", function (e) {
    if (e.target.closest("a, button")) return;
    var r = stage.getBoundingClientRect();
    if (e.clientX > r.left + r.width / 2) proximo(); else anterior();
  });

  /* Deslizar no celular/tablet */
  var toqueX = null;
  stage.addEventListener("touchstart", function (e) { toqueX = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener("touchend", function (e) {
    if (toqueX === null) return;
    var dx = e.changedTouches[0].clientX - toqueX;
    if (Math.abs(dx) > 50) { dx < 0 ? proximo() : anterior(); }
    toqueX = null;
  });

  /* Controles somem com o mouse parado (bom para o projetor) */
  var timer = null;
  function mostrarControles() {
    el.controles.classList.remove("oculto");
    document.body.style.cursor = "";
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (el.controles.matches(":hover")) return;
      el.controles.classList.add("oculto");
      document.body.style.cursor = "none";
    }, 2500);
  }
  document.addEventListener("mousemove", mostrarControles);
  mostrarControles();
})();
