// =====================================================
// APP3.JS – ENVÍO TEXTO + IMAGEN DESDE EXCEL (OPCIÓN 1)
// Delay: 5 segundos entre mensajes
// =====================================================

// ===== CARGAR VARIABLES DE ENTORNO =====
require("dotenv").config({ path: ".env3" });

const XLSX = require("xlsx");
const axios = require("axios");
const path = require("path");

// ===== CONFIGURACIÓN =====
const EXCEL_PATH = path.join(__dirname, "excel/contactos.xlsx");
const TOKEN = process.env.WHATSAPP_TOKEN;
const PHONE_ID = process.env.PHONE_NUMBER_ID;

// ===== VALIDAR ENV =====
if (!TOKEN || !PHONE_ID) {
  console.error("❌ Faltan WHATSAPP_TOKEN o PHONE_NUMBER_ID en .env3");
  process.exit(1);
}

console.log("📄 Ruta Excel:", EXCEL_PATH);

// ===== LEER EXCEL =====
const workbook = XLSX.readFile(EXCEL_PATH);
const sheet = workbook.Sheets[workbook.SheetNames[0]];
const filas = XLSX.utils.sheet_to_json(sheet, { defval: "" });

// ===== FUNCIÓN: ENVIAR TEXTO =====
async function enviarTexto(numero, mensaje) {
  return axios.post(
    `https://graph.facebook.com/v19.0/${PHONE_ID}/messages`,
    {
      messaging_product: "whatsapp",
      to: numero,
      type: "text",
      text: { body: mensaje },
    },
    {
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
      },
    }
  );
}

// ===== FUNCIÓN: ENVIAR IMAGEN =====
async function enviarImagen(numero, imageUrl, caption = "") {
  return axios.post(
    `https://graph.facebook.com/v19.0/${PHONE_ID}/messages`,
    {
      messaging_product: "whatsapp",
      to: numero,
      type: "image",
      image: {
        link: imageUrl,
        caption: caption,
      },
    },
    {
      headers: {
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
      },
    }
  );
}

// ===== PROCESO PRINCIPAL =====
(async () => {
  console.log("🚀 app3.js iniciado");

  for (const fila of filas) {
    const numero = fila.numero?.toString().trim();
    const mensaje = fila.mensaje?.toString().trim();
    const imagen = fila.imagen_url?.toString().trim(); // 👈 COLUMNA CLAVE

    console.log("DEBUG →", { numero, mensaje, imagen });

    if (!numero) {
      console.log("⚠️ Fila sin número, se omite");
      continue;
    }

    try {
      if (imagen) {
        console.log(`🖼️ Enviando imagen a ${numero}`);
        await enviarImagen(numero, imagen, mensaje);
        console.log(`✅ Imagen enviada a ${numero}`);
      } else if (mensaje) {
        console.log(`💬 Enviando texto a ${numero}`);
        await enviarTexto(numero, mensaje);
        console.log(`✅ Texto enviado a ${numero}`);
      } else {
        console.log(`⚠️ Fila sin mensaje ni imagen`);
      }
    } catch (error) {
      console.error(
        `❌ Error con ${numero}:`,
        error.response?.data || error.message
      );
    }

    // ⏱ DELAY 5 SEGUNDOS (ANTI DROP / ANTI RATE-LIMIT)
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }

  console.log("🎉 Proceso terminado");
})();
