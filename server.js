import express from "express";
import multer from "multer";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });

const PORT = process.env.PORT || 3000;
const OPENAI_KEY = process.env.OPENAI_API_KEY || "";

app.use(express.static(path.join(__dirname, "public")));
app.use(express.json());

// Diz ao frontend quais recursos estao disponiveis (sem vazar a chave).
app.get("/api/config", (req, res) => {
  res.json({ transcricaoServidor: Boolean(OPENAI_KEY) });
});

// Transcricao de alta qualidade (so funciona se houver chave OpenAI configurada).
// Recebe um bloco de audio, devolve o texto em ingles e a traducao em portugues.
app.post("/api/transcrever", upload.single("audio"), async (req, res) => {
  if (!OPENAI_KEY) {
    return res.status(503).json({ erro: "sem_chave" });
  }
  if (!req.file) {
    return res.status(400).json({ erro: "sem_audio" });
  }

  try {
    // 1) Audio -> texto (idioma de origem detectado automaticamente)
    const form = new FormData();
    form.append("file", new Blob([req.file.buffer], { type: req.file.mimetype || "audio/webm" }), "bloco.webm");
    form.append("model", "whisper-1");
    form.append("response_format", "json");
    form.append("language", "en"); // escuta ingles ao redor: mais rapido e preciso

    const tr = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${OPENAI_KEY}` },
      body: form,
    });
    if (!tr.ok) {
      const t = await tr.text();
      return res.status(502).json({ erro: "falha_transcricao", detalhe: t.slice(0, 300) });
    }
    const { text } = await tr.json();
    const original = (text || "").trim();
    if (!original) {
      return res.json({ original: "", traducao: "" });
    }

    // 2) Texto -> traducao em portugues (rapido e barato)
    const trad = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0,
        messages: [
          {
            role: "system",
            content:
              "Voce traduz para portugues do Brasil. Responda SOMENTE com a traducao, sem aspas, sem explicacao. Se ja estiver em portugues, repita igual.",
          },
          { role: "user", content: original },
        ],
      }),
    });
    if (!trad.ok) {
      return res.json({ original, traducao: original });
    }
    const dados = await trad.json();
    const traducao = (dados.choices?.[0]?.message?.content || original).trim();

    res.json({ original, traducao });
  } catch (e) {
    res.status(500).json({ erro: "erro_interno", detalhe: String(e).slice(0, 300) });
  }
});

app.listen(PORT, () => {
  console.log(`App rodando em http://localhost:${PORT}`);
  console.log(OPENAI_KEY ? "Modo: transcricao de alta qualidade (iPhone OK)" : "Modo: gratis pelo navegador (melhor no Android)");
});
