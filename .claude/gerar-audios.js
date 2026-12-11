// Gera os áudios de pronúncia pelo Voice Studio local (API em 127.0.0.1:3900).
// Voz escolhida pelo grupo (amostra 2): voz criada por descrição ("male, young adult"),
// configurada como falante de malaio lendo em inglês, o que dá o ritmo "sílaba por
// sílaba" próximo do inglês de Singapura. Cada áudio é transcrito de volta para conferir.
// Uso: node .claude/gerar-audios.js [slug ...]
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");

const API = "http://127.0.0.1:3900";
const FFMPEG = "C:/ffmpeg/bin/ffmpeg.exe";
const raiz = path.resolve(__dirname, "..");
const saida = path.join(raiz, "audio");
const tmp = path.join(require("os").tmpdir(), "sg-audios");
fs.mkdirSync(saida, { recursive: true });
fs.mkdirSync(tmp, { recursive: true });

const VOZ_SG = { language: "Malay", instruct: "male, young adult", seed: 99 };
const VOZ_UK = { language: "English", instruct: "male, young adult, british accent", seed: 7 };
const VOZ_US = { language: "English", instruct: "male, young adult, american accent", seed: 7 };
const VOZ_AU = { language: "English", instruct: "male, young adult, australian accent", seed: 7 };

global.window = {};
eval(fs.readFileSync(path.join(raiz, "js/content.js"), "utf8"));
const SG = window.SG;

const slug = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const norm = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();

// Partes de cada áudio: [texto falado, voz]. Padrão: o próprio termo na voz de Singapura.
const especial = {
  "banana": [["banana.", VOZ_UK], ["banana.", VOZ_SG]],
  "think / tink": [["think.", VOZ_SG], ["tink.", VOZ_SG]],
  "this / dis": [["this.", VOZ_SG], ["dis.", VOZ_SG]],
  "best / bes": [["best.", VOZ_SG], ["bes.", VOZ_SG]],
  "beat / bit": [["beat.", VOZ_SG], ["bit.", VOZ_SG]],
  "pool / pull": [["pool.", VOZ_SG], ["pull.", VOZ_SG]],
  "colour / centre": [["colour.", VOZ_SG], ["centre.", VOZ_SG]],
  "color / center": [["color.", VOZ_US], ["center.", VOZ_US]],
  "mate": [["mate.", VOZ_AU]],
  "alamak": [["alamak!", VOZ_SG]],
  "macha": [["mah-cha.", VOZ_SG]] // grafia que faz a voz dizer "MÁ-tcha"
};

// Palavras soltas saem cortadas sem uma duração mínima
const curta = t => /^[^\s]+$/.test(t.trim()) && t.length <= 9;
async function gerar(texto, voz, arq) {
  const fd = new FormData();
  fd.append("text", texto);
  fd.append("language", voz.language);
  fd.append("instruct", voz.instruct);
  fd.append("seed", String(voz.seed));
  fd.append("speed", "0.95");
  if (curta(texto)) fd.append("duration", "1.3");
  const r = await fetch(API + "/generate", { method: "POST", body: fd });
  if (!r.ok) throw new Error("generate " + r.status + " " + (await r.text()).slice(0, 200));
  fs.writeFileSync(arq, Buffer.from(await r.arrayBuffer()));
}
async function ouvir(arq) {
  // 1 s de silêncio antes e depois: o transcritor ignora áudios muito curtos
  const pad = arq.replace(/\.wav$/, ".pad.wav");
  execFileSync(FFMPEG, ["-y", "-loglevel", "error", "-f", "lavfi", "-t", "1", "-i", "anullsrc=r=24000:cl=mono", "-i", arq,
    "-f", "lavfi", "-t", "1", "-i", "anullsrc=r=24000:cl=mono", "-filter_complex",
    "[0:a]aresample=24000[a];[1:a]aresample=24000[b];[2:a]aresample=24000[c];[a][b][c]concat=n=3:v=0:a=1", pad]);
  const fd = new FormData();
  fd.append("audio", new Blob([fs.readFileSync(pad)]), path.basename(arq));
  fd.append("mode", "accurate");
  const r = await fetch(API + "/transcribe", { method: "POST", body: fd });
  if (!r.ok) return "";
  return ((await r.json()).text || "").trim();
}
function aparar(ent, sai) {
  execFileSync(FFMPEG, ["-y", "-loglevel", "error", "-i", ent, "-af",
    "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse",
    "-ar", "24000", "-ac", "1", sai]);
}
function juntar(arquivos, destino) {
  const args = ["-y", "-loglevel", "error"];
  arquivos.forEach(a => args.push("-i", a));
  let f = "";
  arquivos.forEach((_, k) => {
    f += `[${k}:a]`;
    if (k < arquivos.length - 1) { args.push("-f", "lavfi", "-t", "0.55", "-i", "anullsrc=r=24000:cl=mono"); }
  });
  // reordena: parte, pausa, parte, pausa...
  f = "";
  for (let k = 0; k < arquivos.length; k++) {
    f += `[${k}:a]`;
    if (k < arquivos.length - 1) f += `[${arquivos.length + k}:a]`;
  }
  f += `concat=n=${arquivos.length * 2 - 1}:v=0:a=1,apad=pad_dur=0.15[o]`;
  args.push("-filter_complex", f, "-map", "[o]", "-ac", "1", "-b:a", "96k", destino);
  execFileSync(FFMPEG, args);
}

const filtro = process.argv.slice(2);
(async () => {
  const vistos = new Set();
  for (const s of SG.slides) {
    for (const [termo] of s.pronuncia || []) {
      const id = slug(termo);
      if (vistos.has(id)) continue;
      vistos.add(id);
      if (filtro.length && !filtro.includes(id)) continue;
      const partes = especial[termo] || [[termo, VOZ_SG]];
      const arquivos = [], ouvidos = [];
      for (let i = 0; i < partes.length; i++) {
        const [texto, voz] = partes[i];
        const bruto = path.join(tmp, `${id}-${i}.raw.wav`), limpo = path.join(tmp, `${id}-${i}.wav`);
        // se a transcrição voltar vazia, tenta outra pontuação (mesma voz)
        const base = texto.replace(/[.!?]+$/, "");
        let ouvido = "";
        for (const t of [texto, base + ".", base + "!", base + "..."]) {
          await gerar(t, voz, bruto);
          ouvido = await ouvir(bruto);
          if (ouvido) break;
        }
        aparar(bruto, limpo);
        ouvidos.push(ouvido);
        arquivos.push(limpo);
      }
      juntar(arquivos, path.join(saida, id + ".mp3"));
      const pedido = partes.map(p => p[0]).join(" ");
      const ok = norm(ouvidos.join(" ")) === norm(pedido) ? "OK " : "?? ";
      console.log(`${ok}${id.padEnd(28)} | pedi: ${pedido.padEnd(30)} | ouvi: ${ouvidos.join(" / ")}`);
    }
  }
})().catch(e => { console.error(e); process.exit(1); });
