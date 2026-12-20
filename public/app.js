// ---- Elementos da tela ----
const botao = document.getElementById("botao");
const icone = document.getElementById("icone");
const rotulo = document.getElementById("rotulo");
const dica = document.getElementById("dica");
const bemvindo = document.getElementById("bemvindo");
const cartao = document.getElementById("cartao");
const elTraducao = document.getElementById("traducao");
const elOriginal = document.getElementById("original");
const chkVoz = document.getElementById("chkVoz");
const chkOriginal = document.getElementById("chkOriginal");
const aviso = document.getElementById("aviso");

let ligado = false;
let modo = "navegador"; // "servidor" (com chave) ou "navegador" (gratis)
let reconhecimento = null; // Web Speech
let gravador = null; // MediaRecorder
let fluxoAudio = null;
let timerBloco = null;
let vozes = [];

// ---- Avisos amigaveis ----
function mostrarAviso(texto, some = 6000) {
  aviso.textContent = texto;
  aviso.hidden = false;
  clearTimeout(aviso._t);
  if (some) aviso._t = setTimeout(() => (aviso.hidden = true), some);
}

// ---- Falar a traducao no fone ----
function carregarVozes() { vozes = window.speechSynthesis ? speechSynthesis.getVoices() : []; }
if (window.speechSynthesis) {
  carregarVozes();
  speechSynthesis.onvoiceschanged = carregarVozes;
}
function escolherVozBrasileira() {
  const lista = vozes.length ? vozes : (window.speechSynthesis ? speechSynthesis.getVoices() : []);
  const lang = (v) => (v.lang || "").toLowerCase().replace("_", "-");
  // 1) Exatamente pt-BR  2) nomes de vozes brasileiras conhecidas  3) qualquer pt que NAO seja Portugal
  return (
    lista.find((v) => lang(v) === "pt-br") ||
    lista.find((v) => /luciana|fernanda|brazil|brasil|google portugu[eê]s do brasil/i.test(v.name || "")) ||
    lista.find((v) => lang(v).startsWith("pt") && !lang(v).startsWith("pt-pt")) ||
    lista.find((v) => lang(v).startsWith("pt")) ||
    null
  );
}
let avisouVoz = false;
function temVozBrasileira() {
  const lista = vozes.length ? vozes : (window.speechSynthesis ? speechSynthesis.getVoices() : []);
  return lista.some((v) => (v.lang || "").toLowerCase().replace("_", "-") === "pt-br");
}
function falar(texto) {
  if (!chkVoz.checked || !window.speechSynthesis || !texto) return;
  // Avisa uma vez se o aparelho so tem voz de Portugal
  if (!avisouVoz && !temVozBrasileira() && /iPad|iPhone|iPod/.test(navigator.userAgent)) {
    avisouVoz = true;
    mostrarAviso("Para voz do Brasil: Ajustes > Acessibilidade > Conteúdo Falado > Vozes > Português > Brasil (baixar Luciana).", 12000);
  }
  speechSynthesis.cancel(); // nao enfileira, fala logo o mais recente
  const fala = new SpeechSynthesisUtterance(texto);
  fala.lang = "pt-BR";
  const voz = escolherVozBrasileira();
  if (voz) fala.voice = voz;
  fala.rate = 1.05;
  speechSynthesis.speak(fala);
}

// ---- Mostrar resultado ----
function mostrarResultado(traducao, original) {
  bemvindo.hidden = true;
  cartao.hidden = false;
  if (traducao) {
    elTraducao.textContent = traducao;
    elTraducao.classList.remove("vazia");
  }
  elOriginal.textContent = chkOriginal.checked && original ? original : "";
}

function estadoEscutando() {
  elTraducao.textContent = "Escutando…";
  elTraducao.classList.add("vazia");
  elOriginal.textContent = "";
  bemvindo.hidden = true;
  cartao.hidden = false;
}

// ---- Botao liga/desliga ----
function setBotao(estado) {
  botao.classList.remove("ouvir", "parar", "carregando", "pulso");
  if (estado === "ouvir") {
    icone.textContent = "▶"; rotulo.textContent = "Ouvir";
    botao.classList.add("ouvir");
    dica.textContent = "Toque no botão para começar a ouvir";
  } else if (estado === "parar") {
    icone.textContent = "⏸"; rotulo.textContent = "Parar";
    botao.classList.add("parar", "pulso");
    dica.textContent = "Ouvindo… a tradução aparece abaixo";
  }
}

botao.addEventListener("click", () => {
  if (ligado) pararTudo();
  else iniciar();
});

chkOriginal.addEventListener("change", () => {
  if (!chkOriginal.checked) elOriginal.textContent = "";
});

// ---- Iniciar conforme o modo ----
async function iniciar() {
  ligado = true;
  setBotao("parar");
  estadoEscutando();
  if (modo === "servidor") await iniciarServidor();
  else iniciarNavegador();
}

function pararTudo() {
  ligado = false;
  setBotao("ouvir");
  if (reconhecimento) { try { reconhecimento.stop(); } catch {} }
  if (timerBloco) { clearInterval(timerBloco); timerBloco = null; }
  if (gravador && gravador.state !== "inactive") { try { gravador.stop(); } catch {} }
  if (fluxoAudio) { fluxoAudio.getTracks().forEach((t) => t.stop()); fluxoAudio = null; }
  if (window.speechSynthesis) speechSynthesis.cancel();
}

// ===== MODO GRATIS: reconhecimento do navegador =====
function iniciarNavegador() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    mostrarAviso("Este navegador não reconhece voz. Abra no Chrome, ou peça para ativar o modo de alta qualidade.", 9000);
    pararTudo();
    return;
  }
  reconhecimento = new SR();
  reconhecimento.lang = "en-US"; // escuta ingles ao redor
  reconhecimento.continuous = true;
  reconhecimento.interimResults = true;

  let ultimaTraduzida = "";

  reconhecimento.onresult = async (ev) => {
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const r = ev.results[i];
      if (r.isFinal) {
        const texto = r[0].transcript.trim();
        if (texto && texto !== ultimaTraduzida) {
          ultimaTraduzida = texto;
          const t = await traduzirTexto(texto);
          mostrarResultado(t, texto);
          falar(t);
        }
      }
    }
  };
  reconhecimento.onerror = (e) => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") {
      mostrarAviso("Preciso de permissão para usar o microfone. Toque no botão do cadeado e permita.", 9000);
      pararTudo();
    } else if (e.error === "no-speech") {
      // silencio, ignora
    }
  };
  reconhecimento.onend = () => { if (ligado) { try { reconhecimento.start(); } catch {} } };

  try { reconhecimento.start(); }
  catch { mostrarAviso("Não consegui iniciar. Tente novamente.", 6000); pararTudo(); }
}

// Traducao gratis via Google translate endpoint publico (keyless), com fallback.
async function traduzirTexto(texto) {
  try {
    const url =
      "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=pt&dt=t&q=" +
      encodeURIComponent(texto);
    const r = await fetch(url);
    if (!r.ok) return texto;
    const dados = await r.json();
    return (dados[0] || []).map((p) => p[0]).join("").trim() || texto;
  } catch {
    return texto;
  }
}

// ===== MODO ALTA QUALIDADE: grava blocos e manda pro servidor =====
async function iniciarServidor() {
  try {
    fluxoAudio = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    mostrarAviso("Preciso de permissão para o microfone. Toque em permitir.", 9000);
    pararTudo();
    return;
  }
  gravarProximoBloco();
  // A cada 3s fecha um bloco e abre outro, dando tradução quase contínua.
  timerBloco = setInterval(() => {
    if (gravador && gravador.state === "recording") gravador.stop();
  }, 3000);
}

function gravarProximoBloco() {
  if (!ligado || !fluxoAudio) return;
  const pedacos = [];
  const tipo = MediaRecorder.isTypeSupported("audio/mp4") ? "audio/mp4" : "audio/webm";
  gravador = new MediaRecorder(fluxoAudio, { mimeType: tipo });
  gravador.ondataavailable = (e) => { if (e.data.size > 0) pedacos.push(e.data); };
  gravador.onstop = async () => {
    if (ligado) gravarProximoBloco(); // ja comeca o proximo
    const blob = new Blob(pedacos, { type: tipo });
    if (blob.size < 2000) return; // bloco vazio/silencio
    await enviarBloco(blob, tipo);
  };
  gravador.start();
}

async function enviarBloco(blob, tipo) {
  const form = new FormData();
  form.append("audio", blob, tipo === "audio/mp4" ? "bloco.mp4" : "bloco.webm");
  try {
    const r = await fetch("/api/transcrever", { method: "POST", body: form });
    if (!r.ok) return;
    const { original, traducao } = await r.json();
    if (traducao) {
      mostrarResultado(traducao, original);
      falar(traducao);
    }
  } catch {}
}

// ---- Descobre o modo ao abrir ----
(async function init() {
  setBotao("ouvir");
  try {
    const r = await fetch("/api/config");
    const cfg = await r.json();
    modo = cfg.transcricaoServidor ? "servidor" : "navegador";
  } catch {
    modo = "navegador";
  }
  // Dica honesta pra iPhone no modo gratis
  const ehIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const temWebSpeech = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (modo === "navegador" && ehIOS && !temWebSpeech) {
    mostrarAviso("Para funcionar bem no iPhone, peça para ativar o modo de alta qualidade.", 8000);
  }
})();
