/* Modo apresentador: mostra a fala do slide atual e controla a apresentação */
(function () {
  "use strict";

  var SG = window.SG;
  var total = SG.slides.length;
  var atual = 0;
  var conectado = false;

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
  // Destaca em itálico os trechos entre aspas simples (palavras em inglês)
  function formatar(t) {
    return esc(t).replace(/'([^']+)'/g, "<em>$1</em>");
  }

  /* ---------- Desenho ---------- */
  $("total").textContent = total;

  var pontos = $("pontos");
  SG.slides.forEach(function (s, i) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = i + 1;
    b.title = s.titulo;
    b.addEventListener("click", function () { pedirIr(i); });
    pontos.appendChild(b);
  });

  var ordem = $("ordem");
  SG.integrantes.forEach(function (p) {
    var li = document.createElement("li");
    li.id = "ordem-" + p.id;
    li.innerHTML = "<b>" + esc(p.nome) + "</b><span>slides " + p.slides.join(" e ") + " · " + esc(p.tempo) + "</span>";
    ordem.appendChild(li);
  });

  function mostrar(n) {
    atual = Math.max(0, Math.min(total - 1, n));
    var s = SG.slides[atual];
    var p = integrante(s.quem);

    $("n").textContent = atual + 1;
    $("titulo").textContent = s.titulo;
    $("quem").textContent = p ? p.nome : "—";
    $("fala").innerHTML = s.fala.map(function (par) { return "<p>" + formatar(par) + "</p>"; }).join("");
    $("fala").scrollTop = 0;

    var prox = SG.slides[atual + 1];
    if (prox) {
      var pp = integrante(prox.quem);
      var troca = pp && p && pp.id !== p.id;
      $("proximo").innerHTML = (atual + 2) + " · " + esc(prox.titulo) +
        "<span class='" + (troca ? "troca" : "") + "'>" + (troca ? "passa para " : "continua com ") + esc(pp ? pp.nome.split(" ")[0] : "") + "</span>";
    } else {
      $("proximo").innerHTML = "Fim da apresentação<span>perguntas da turma</span>";
    }

    $("pron").innerHTML = (s.pronuncia || []).map(function (par) {
      return "<dt>" + SG.botaoOuvir(par[0]) + esc(par[0]) + "</dt><dd>" + esc(par[1]) + "</dd>";
    }).join("") || "<dd>Nenhuma palavra em inglês neste slide.</dd>";

    var bs = pontos.children;
    for (var i = 0; i < bs.length; i++) bs[i].classList.toggle("atual", i === atual);
    SG.integrantes.forEach(function (q) {
      $("ordem-" + q.id).classList.toggle("atual", p && q.id === p.id);
    });

    $("ant").disabled = atual === 0;
    $("prox").disabled = atual === total - 1;
    try { history.replaceState(null, "", "#" + (atual + 1)); } catch (e) {}
  }

  /* ---------- Sincronização com a janela da apresentação ---------- */
  var canal = null;
  try { canal = new BroadcastChannel("sg-apresentacao"); } catch (e) {}

  function pedirIr(n) {
    n = Math.max(0, Math.min(total - 1, n));
    mostrar(n); // atualiza aqui mesmo se a apresentação não estiver aberta
    if (canal) canal.postMessage({ tipo: "ir", indice: n });
    try { localStorage.setItem("sg-ir", JSON.stringify({ indice: n, t: Date.now() })); } catch (e) {}
  }

  function recebeu(indice) {
    if (!conectado) {
      conectado = true;
      $("aviso").textContent = "Conectado à apresentação: os botões daqui mudam o slide do projetor.";
      $("aviso").classList.add("ok");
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
      $("aviso").textContent = "Apresentação não conectada. Abra pelo botão “Apresentador” da apresentação (ou tecla P). Dá para ler os roteiros mesmo assim.";
    }
  }, 1200);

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

  /* ---------- Tamanho do texto ---------- */
  var tam = parseFloat(localStorage.getItem("sg-fonte")) || 24;
  function aplicarFonte() {
    document.documentElement.style.setProperty("--fala", tam + "px");
    try { localStorage.setItem("sg-fonte", tam); } catch (e) {}
  }
  $("fonte-menos").addEventListener("click", function () { tam = Math.max(16, tam - 2); aplicarFonte(); });
  $("fonte-mais").addEventListener("click", function () { tam = Math.min(40, tam + 2); aplicarFonte(); });
  aplicarFonte();

  /* ---------- Cronômetro e relógio ---------- */
  var inicio = null, acumulado = 0, tick = null;
  function fmt(ms) {
    var s = Math.floor(ms / 1000);
    return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  }
  function atualizarCron() {
    var ms = acumulado + (inicio ? Date.now() - inicio : 0);
    $("cron").textContent = fmt(ms);
    $("cron").classList.toggle("passou", ms > 7 * 60 * 1000);
  }
  $("cron-play").addEventListener("click", function () {
    if (inicio) { acumulado += Date.now() - inicio; inicio = null; clearInterval(tick); this.textContent = "Continuar"; }
    else { inicio = Date.now(); tick = setInterval(atualizarCron, 250); this.textContent = "Pausar"; }
    atualizarCron();
  });
  $("cron-zerar").addEventListener("click", function () {
    inicio = null; acumulado = 0; clearInterval(tick);
    $("cron-play").textContent = "Iniciar"; atualizarCron();
  });
  function relogio() {
    var d = new Date();
    $("hora").textContent = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }
  relogio(); setInterval(relogio, 10000);
})();
