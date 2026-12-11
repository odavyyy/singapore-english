/* Tela do operador: troca os slides, toca os áudios e controla o tempo */
(function () {
  "use strict";

  var SG = window.SG;
  SG.transmitirAudio = true; // o telão mostra a palavra enquanto o áudio toca
  var total = SG.slides.length;
  var atual = 0;
  var conectado = false;
  var rodando = false, ultimo = 0, totalMs = 0, porQuem = {}, tick = null; // cronômetros

  function $(id) { return document.getElementById(id); }
  function integrante(id) {
    for (var i = 0; i < SG.integrantes.length; i++) if (SG.integrantes[i].id === id) return SG.integrantes[i];
    return null;
  }
  function esc(t) {
    return String(t).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  // "≈ 1 min 30 s" → 90
  function segundos(t) {
    var m = /(\d+)\s*min/.exec(t || ""), s = /(\d+)\s*s\b/.exec(t || "");
    return (m ? +m[1] * 60 : 0) + (s ? +s[1] : 0);
  }
  function fmt(seg) {
    seg = Math.floor(seg);
    return Math.floor(seg / 60) + ":" + String(seg % 60).padStart(2, "0");
  }
  // Última frase da fala do slide: é a deixa para avançar
  function deixa(s) {
    var txt = s.fala[s.fala.length - 1];
    var frases = txt.match(/[^.!?]+[.!?]+/g) || [txt];
    var ult = frases[frases.length - 1].trim();
    if (ult.length < 25 && frases.length > 1) ult = frases[frases.length - 2].trim() + " " + ult;
    return ult.replace(/'([^']+)'/g, "$1");
  }

  /* ---------- Espelhos do telão ---------- */
  $("esp-atual").src = "index.html?espelho=atual";
  $("esp-prox").src = "index.html?espelho=proximo";
  function escalarEspelhos() {
    // A miniatura do telão encolhe para os botões Voltar/Avançar caberem sem rolar
    var principal = document.querySelector(".col-telao .espelho");
    principal.style.width = "";
    var col = document.querySelector(".col-telao");
    var outros = 0, filhos = col.children;
    for (var i = 0; i < filhos.length; i++) if (filhos[i] !== principal) outros += filhos[i].offsetHeight;
    outros += 12 * (filhos.length - 1); // espaços entre os blocos
    var livre = document.querySelector(".corpo").clientHeight - 32 - outros;
    var larg = Math.min(col.clientWidth, Math.max(320, livre * 16 / 9));
    principal.style.width = larg + "px";
    document.querySelectorAll(".espelho").forEach(function (box) {
      var f = box.querySelector("iframe");
      var s = box.clientWidth / 1280;
      f.style.transform = "scale(" + s + ")";
      box.style.height = (720 * s) + "px";
    });
  }
  window.addEventListener("resize", escalarEspelhos);
  escalarEspelhos();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(escalarEspelhos);

  /* ---------- Botões dos slides ---------- */
  $("total").textContent = total;
  var pontos = $("pontos");
  SG.slides.forEach(function (s, i) {
    var p = integrante(s.quem);
    var b = document.createElement("button");
    b.type = "button";
    b.innerHTML = "<b>" + (i + 1) + "</b><span>" + esc(p ? p.nome.split(" ")[0] : "") + "</span>";
    b.title = s.titulo;
    b.addEventListener("click", function () { pedirIr(i); });
    pontos.appendChild(b);
  });

  function mostrar(n) {
    atual = Math.max(0, Math.min(total - 1, n));
    var s = SG.slides[atual];
    var p = integrante(s.quem);

    $("n").textContent = atual + 1;
    $("titulo").textContent = s.titulo;
    $("quem").textContent = p ? p.nome : "—";
    $("quem-parte").textContent = p ? p.parte + " · slides " + p.slides.join(" e ") : "";
    $("deixa").innerHTML = atual === total - 1
      ? "Último slide: depois do agradecimento, abram para perguntas."
      : "Avance quando ouvir: <q>" + esc(deixa(s)) + "</q>";

    var prox = SG.slides[atual + 1];
    if (prox) {
      var pp = integrante(prox.quem);
      var troca = pp && p && pp.id !== p.id;
      $("proximo").innerHTML = (atual + 2) + " · " + esc(prox.titulo) +
        (troca ? "<span class='troca'>troca: fala " + esc(pp.nome.split(" ")[0]) + "</span>"
               : "<span>continua com " + esc(pp ? pp.nome.split(" ")[0] : "") + "</span>");
    } else {
      $("proximo").innerHTML = "Fim da apresentação<span>perguntas da turma</span>";
    }

    $("pron").innerHTML = (s.pronuncia || []).map(function (par) {
      return SG.itemOuvir(par[0], par[1]);
    }).join("") || "<p class='pron-vazio'>Nenhuma palavra em inglês neste slide.</p>";

    var bs = pontos.children;
    for (var i = 0; i < bs.length; i++) bs[i].classList.toggle("atual", i === atual);
    $("ant").disabled = atual === 0;
    $("prox").disabled = atual === total - 1;
    try { history.replaceState(null, "", "#" + (atual + 1)); } catch (e) {}
    atualizarTempoQuem();
  }

  /* ---------- Sincronização com o telão ---------- */
  var canal = null;
  try { canal = new BroadcastChannel("sg-apresentacao"); } catch (e) {}

  function pedirIr(n) {
    n = Math.max(0, Math.min(total - 1, n));
    mostrar(n);
    if (canal) canal.postMessage({ tipo: "ir", indice: n });
    try { localStorage.setItem("sg-ir", JSON.stringify({ indice: n, t: Date.now() })); } catch (e) {}
  }
  function recebeu(indice) {
    if (!conectado) {
      conectado = true;
      $("aviso").textContent = "Conectado: o que você fizer aqui aparece no telão.";
      $("aviso").className = "aviso ok";
    }
    if (indice !== atual) mostrar(indice);
  }
  if (canal) {
    canal.onmessage = function (ev) {
      var m = ev.data || {};
      if (m.tipo === "slide") recebeu(m.indice);
    };
  }
  window.addEventListener("storage", function (ev) {
    if (ev.key === "sg-slide" && ev.newValue) {
      try { recebeu(JSON.parse(ev.newValue).indice); } catch (e) {}
    }
  });

  var inicial = parseInt(location.hash.replace("#", ""), 10);
  mostrar(isNaN(inicial) ? 0 : inicial - 1);
  if (canal) canal.postMessage({ tipo: "pedir" });
  setTimeout(function () {
    if (!conectado) {
      $("aviso").textContent = "Telão não conectado. Abra a apresentação e aperte P (ou o botão “Apresentador”).";
      $("aviso").className = "aviso erro";
    }
  }, 1500);

  $("ant").addEventListener("click", function () { pedirIr(atual - 1); });
  $("prox").addEventListener("click", function () { pedirIr(atual + 1); });

  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest && e.target.closest("button") && (e.key === " " || e.key === "Enter")) return;
    switch (e.key) {
      case "ArrowRight": case "PageDown": case " ": e.preventDefault(); pedirIr(atual + 1); break;
      case "ArrowLeft": case "PageUp": e.preventDefault(); pedirIr(atual - 1); break;
      case "Home": pedirIr(0); break;
      case "End": pedirIr(total - 1); break;
      default: if (/^[1-9]$/.test(e.key)) pedirIr(parseInt(e.key, 10) - 1);
    }
  });

  /* ---------- Cronômetro total e tempo de cada integrante ---------- */
  function passo() {
    var agora = Date.now(), d = agora - ultimo;
    ultimo = agora;
    totalMs += d;
    var q = SG.slides[atual].quem;
    porQuem[q] = (porQuem[q] || 0) + d;
    atualizarRelogios();
  }
  function atualizarRelogios() {
    var seg = Math.floor(totalMs / 1000);
    $("cron").textContent = String(Math.floor(seg / 60)).padStart(2, "0") + ":" + String(seg % 60).padStart(2, "0");
    $("cron").classList.toggle("passou", totalMs > 7 * 60 * 1000);
    atualizarTempoQuem();
  }
  function atualizarTempoQuem() {
    var s = SG.slides[atual], p = integrante(s.quem);
    if (!p) return;
    var meta = segundos(p.tempo), gasto = (porQuem[p.id] || 0) / 1000;
    $("quem-gasto").textContent = fmt(gasto);
    $("quem-meta").textContent = fmt(meta);
    $("quem-barra").style.width = (meta ? Math.min(100, gasto / meta * 100) : 0) + "%";
    $("quem-barra").classList.toggle("passou", gasto > meta);
  }
  $("cron-play").addEventListener("click", function () {
    if (rodando) { passo(); rodando = false; clearInterval(tick); this.textContent = "Continuar"; }
    else { rodando = true; ultimo = Date.now(); tick = setInterval(passo, 250); this.textContent = "Pausar"; }
  });
  $("cron-zerar").addEventListener("click", function () {
    rodando = false; clearInterval(tick); totalMs = 0; porQuem = {};
    $("cron-play").textContent = "Iniciar"; atualizarRelogios();
  });
  atualizarRelogios();

  function relogio() {
    var d = new Date();
    $("hora").textContent = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }
  relogio(); setInterval(relogio, 10000);
})();
