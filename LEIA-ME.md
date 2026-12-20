# Tradutor — app de tradução em tempo real

App web simples: ouve o que falam ao redor (inglês), mostra a tradução em
português em letras grandes e fala no fone de ouvido. Feito para ser fácil
para uma pessoa de 60 anos usar — uma tela, um botão grande.

## Como funciona

- **Botão verde "Ouvir"** → começa a escutar. Vira vermelho "Parar".
- Tradução em letras grandes na tela + voz no fone.
- Opção de mostrar o inglês original (desligada por padrão).

## Dois modos

1. **Grátis (sem chave)** — usa o reconhecimento de voz do próprio navegador
   e tradução keyless. Funciona muito bem no **Chrome do Android**. No
   **iPhone/Safari** costuma falhar, porque a Apple limita essa função.

2. **Alta qualidade (chave opcional)** — grava o áudio em blocos de 5s e usa a
   OpenAI (Whisper + tradução) para transcrever. Funciona **perfeitamente no
   iPhone**, com qualidade ótima. Custo de centavos por sessão. É só definir a
   variável de ambiente `OPENAI_API_KEY` — o app detecta sozinho e muda de modo.

## Rodar localmente

```bash
npm install
# modo grátis:
npm start
# modo alta qualidade (recomendado para o iPhone dela):
OPENAI_API_KEY=sua_chave npm start
```

Abra http://localhost:3000

## Publicar para ela usar (grátis)

Opções fáceis que servem HTTPS (o microfone só funciona em HTTPS):
- **Render.com** ou **Railway.app**: conecte o repositório, comando de start
  `node server.js`. Defina `OPENAI_API_KEY` nas variáveis de ambiente se quiser
  o modo de alta qualidade.

Depois, no iPhone dela: abra o link no Safari → botão compartilhar →
"Adicionar à Tela de Início". Vira um ícone de app.

## Importante sobre o iPhone

Para a experiência dela ficar boa de verdade na missa, recomendo o **modo de
alta qualidade** (com a chave). O modo grátis existe para você testar sem gastar
nada, mas no iPhone XR ele é instável.
