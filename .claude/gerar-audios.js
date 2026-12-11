// Gera os áudios de pronúncia pelo Voice Studio local (API em 127.0.0.1:3900).
// Cada palavra é gerada à parte, transcrita de volta e refeita (até 4 vezes) se
// a transcrição não bater; as partes são juntadas com uma pausa.
// Uso: node .claude/gerar-audios.js [slug ...]
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");

const API = "http://127.0.0.1:3900";
const PERFIL = "2ff88642"; // voz "Claude" do Voice Studio
const FFMPEG = "C:/ffmpeg/bin/ffmpeg.exe";
const raiz = path.resolve(__dirname, "..");
const saida = path.join(raiz, "audio");
const tmp = path.join(require("os").tmpdir(), "sg-audios");
fs.mkdirSync(saida, { recursive: true });
fs.mkdirSync(tmp, { recursive: true });

global.window = {};
eval(fs.readFileSync(path.join(raiz, "js/content.js"), "utf8"));
const SG = window.SG;

const slug = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const norm = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();

// partes: [texto falado, idioma, transcrições aceitas (null = aceita qualquer uma)]
const especial = {
  "Singapore": [["Singapore", "English", ["singapore"]]],
  "kiasu": [["kiasu", "English", ["kiasu", "kia su", "kiyasu", "kyasu"]]],
  "makan": [["makan", "Malay", ["makan", "macan", "mackan", "macken", "makkan"]]],
  "alamak": [["alamak!", "Malay", ["alamak", "ala mak"]]],
  "macha": [["macha", "English", ["macha", "matcha", "macha", "mucha", "machan"]]],
  "think": [["think", "English", ["think"]], ["tink", "English", null]],
  "this": [["this", "English", ["this"]], ["dis", "English", null]],
  "best": [["best", "English", ["best"]], ["bes", "English", null]],
  "beat / bit": [["beat", "English", ["beat", "beet"]], ["bit", "English", ["bit"]]],
  "pool / pull": [["pool", "English", ["pool"]], ["pull", "English", ["pull"]]],
  "car": [["car", "English", ["car", "ca", "cah"]]],
  "lah / leh / lor / mah": [["lah", "English", ["la", "lah"]], ["leh", "English", ["le", "leh", "lay"]], ["lor", "English", ["lor", "lore", "law", "low"]], ["mah", "English", ["ma", "mah"]]],
  "Shiok!": [["Shiok!", "English", ["shiok", "shock", "shook", "syok", "shyok"]]],
  "colour / centre": [["colour", "English", ["colour", "color"]], ["centre", "English", ["centre", "center"]]],
  "shiok / lepak": [["shiok", "English", ["shiok", "shock", "shook", "syok"]], ["lepak", "English", ["lepak", "le pak"]]]
};

async function gerar(texto, lingua, seed, arq) {
  const fd = new FormData();
  fd.append("text", texto);
  fd.append("language", lingua);
  fd.append("profile_id", PERFIL);
  fd.append("speed", "0.9");
  fd.append("seed", String(seed));
  const r = await fetch(API + "/generate", { method: "POST", body: fd });
  if (!r.ok) throw new Error("generate " + r.status + " " + (await r.text()).slice(0, 200));
  fs.writeFileSync(arq, Buffer.from(await r.arrayBuffer()));
}
async function ouvir(arq) {
  const fd = new FormData();
  fd.append("audio", new Blob([fs.readFileSync(arq)]), path.basename(arq));
  const r = await fetch(API + "/transcribe", { method: "POST", body: fd });
  if (!r.ok) return "";
  const j = await r.json();
  return (j.text || "").trim();
}
function aparar(ent, sai) {
  execFileSync(FFMPEG, ["-y", "-loglevel", "error", "-i", ent, "-af",
    "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse",
    "-ar", "24000", "-ac", "1", sai]);
}

const filtro = process.argv.slice(2);
(async () => {
  for (const p of SG.integrantes) {
    for (const [termo] of p.pronuncia) {
      const id = slug(termo);
      if (filtro.length && !filtro.includes(id)) continue;
      const partes = especial[termo] || [[termo, "English", [norm(termo)]]];
      const arquivos = [], ouvidos = [];
      for (let i = 0; i < partes.length; i++) {
        const [texto, lingua, aceitas] = partes[i];
        let melhor = null;
        for (let tent = 0; tent < 4; tent++) {
          const bruto = path.join(tmp, `${id}-${i}-${tent}.wav`);
          await gerar(texto, lingua, 1000 + tent * 17, bruto);
          const ouvido = await ouvir(bruto);
          const ok = !aceitas || aceitas.some(a => norm(ouvido) === a || norm(ouvido).includes(a));
          if (!melhor || ok) melhor = { bruto, ouvido, ok };
          if (ok) break;
        }
        const limpo = path.join(tmp, `${id}-${i}.wav`);
        aparar(melhor.bruto, limpo);
        arquivos.push(limpo);
        ouvidos.push((melhor.ok ? "" : "⚠ ") + melhor.ouvido);
      }
      // junta as partes com 0,5 s de pausa
      const args = ["-y", "-loglevel", "error"];
      arquivos.forEach(a => args.push("-i", a));
      args.push("-f", "lavfi", "-t", "0.5", "-i", "anullsrc=r=24000:cl=mono");
      const sil = arquivos.length;
      let f = "";
      arquivos.forEach((_, k) => { f += `[${k}:a]` + (k < arquivos.length - 1 ? `[${sil}:a]` : ""); });
      const n = arquivos.length * 2 - 1;
      f += `concat=n=${n}:v=0:a=1,apad=pad_dur=0.15[o]`;
      if (arquivos.length > 1) {
        // anullsrc só pode ser usado uma vez por entrada; repete a entrada
        args.splice(args.length - 6, 6);
        for (let k = 0; k < arquivos.length - 1; k++) args.push("-f", "lavfi", "-t", "0.5", "-i", "anullsrc=r=24000:cl=mono");
        f = "";
        arquivos.forEach((_, k) => { f += `[${k}:a]` + (k < arquivos.length - 1 ? `[${arquivos.length + k}:a]` : ""); });
        f += `concat=n=${n}:v=0:a=1,apad=pad_dur=0.15[o]`;
        args.push("-filter_complex", f, "-map", "[o]");
      } else {
        args.splice(args.length - 6, 6);
        args.push("-af", "apad=pad_dur=0.15");
      }
      args.push("-ac", "1", "-b:a", "96k", path.join(saida, id + ".mp3"));
      execFileSync(FFMPEG, args);
      console.log(`${id.padEnd(28)} | ${partes.map(x => x[0]).join(" + ").padEnd(30)} | ouvi: ${ouvidos.join(" / ")}`);
    }
  }
})().catch(e => { console.error(e); process.exit(1); });
