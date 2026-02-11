console.log("🤖 WhatsApp DOM Bot activo");

// =======================
// UTILIDADES
// =======================

function normalize(txt) {
  return typeof txt === "string" ? txt.trim().toUpperCase() : "";
}

function sleep(ms) {
  return new Promise(res => setTimeout(res, ms));
}

// =======================
// ENVÍO DE MENSAJES
// =======================

async function sendMessage(text) {
  const box = document.querySelector("div[contenteditable='true']");
  if (!box) return;

  box.focus();
  document.execCommand("insertText", false, text);
  await sleep(300);

  const sendBtn = document.querySelector("button span[data-icon='send']");
  sendBtn?.click();
}

// =======================
// SESIONES
// =======================

const sessions = {};

function getChatId() {
  const header = document.querySelector("header span[dir='auto']");
  return header ? header.innerText : "default";
}

function getSession(chatId) {
  if (!sessions[chatId]) {
    sessions[chatId] = { step: "menu" };
  }
  return sessions[chatId];
}

// =======================
// LÓGICA PRINCIPAL
// =======================

async function onMessage(text) {
  const input = normalize(text);
  const chatId = getChatId();
  const session = getSession(chatId);

  console.log("📩 Mensaje:", input, " | Paso:", session.step);

  switch (session.step) {

    case "menu":
      await sendMessage(
        "🛍️ *Season Store*\n\n" +
        "1️⃣ Bikinis\n" +
        "2️⃣ Hablar con asesor"
      );
      session.step = "espera_opcion";
      break;

    case "espera_opcion":
      if (input === "1") {
        session.step = "codigo";

        await sendMessage("👙 BK01 – Bikini Negro");
        await sendMessage("👙 BK02 – Bikini Rosado");
        await sendMessage("✍️ Escribe el código del producto");
      } else {
        await sendMessage("👩‍💼 Un asesor te contactará.");
        delete sessions[chatId];
      }
      break;

    case "codigo":
      session.codigo = input;
      session.step = "cantidad";
      await sendMessage("🔢 ¿Cuántas unidades deseas?");
      break;

    case "cantidad":
      if (!/^\d+$/.test(input)) {
        await sendMessage("❌ Ingresa solo números");
        return;
      }
      session.cantidad = input;
      await sendMessage("✅ Pedido registrado\nGracias 😊");
      delete sessions[chatId];
      break;
  }
}

// =======================
// DETECTOR DE MENSAJES
// =======================
console.log("🟢 Detector de mensajes entrantes activo");

let lastProcessed = "";

setInterval(() => {
  const incoming = document.querySelectorAll(
    "div.message-in span.selectable-text"
  );

  if (!incoming.length) return;

  const last = incoming[incoming.length - 1].innerText;

  if (!last || last === lastProcessed) return;

  lastProcessed = last;
  console.log("📥 Mensaje ENTRANTE:", last);

  onMessage(last);
}, 700);
