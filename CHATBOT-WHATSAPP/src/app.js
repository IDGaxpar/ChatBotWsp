// ======================
// IMPORTS & CONFIG
// ======================
const express = require("express");
const axios = require("axios");
require("dotenv").config();

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

// ======================
// SESIONES EN MEMORIA
// ======================
const sessions = {};

// ======================
// WHATSAPP CONFIG
// ======================
const WHATSAPP_API = `https://graph.facebook.com/v18.0/${process.env.PHONE_NUMBER_ID}/messages`;

async function sendMessage(to, payload) {
  try {
    await axios.post(
      WHATSAPP_API,
      {
        messaging_product: "whatsapp",
        to,
        ...payload,
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.ACCESS_TOKEN}`,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    console.error("❌ WhatsApp Error:", error.response?.data || error.message);
  }
}

// ======================
// GOOGLE SHEETS
// ======================

// 👉 Verificar disponibilidad (HOJA: Disponibilidad)
async function verificarFecha(fecha) {
  const res = await axios.post(process.env.SHEETS_WEBHOOK_URL, {
    tipo: "verificar_fecha",
    fecha,
  });
  return res.data.estado; // LIBRE | OCUPADO
}

// 👉 Guardar lead (HOJA 1)
async function guardarLead(data) {
  await axios.post(process.env.SHEETS_WEBHOOK_URL, {
    telefono: data.telefono,
    tipo_evento: data.tipo,
    fecha: data.fecha,
    lugar: data.lugar,
    invitados: data.invitados,
    horas: data.horas,
    sonido: data.sonido,
    luces: data.luces,
  });
}

// ======================
// MENÚ PRINCIPAL
// ======================
async function showMainMenu(to) {
  await sendMessage(to, {
    type: "interactive",
    interactive: {
      type: "button",
      body: { text: "🎧 *DJ Gaxpar*\n¿Qué deseas hacer?" },
      action: {
        buttons: [
          { type: "reply", reply: { id: "cotizar", title: "📋 Cotizar evento" } },
          { type: "reply", reply: { id: "asesor", title: "📞 Hablar con asesor" } },
        ],
      },
    },
  });
}

// ======================
// WEBHOOK WHATSAPP
// ======================
app.post("/webhook", async (req, res) => {
  res.sendStatus(200);

  const message = req.body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
  if (!message) return;

  const from = message.from;
  let text = "";
  let buttonId = null;

  if (message.type === "text") text = message.text.body.trim();
  if (message.type === "interactive")
    buttonId = message.interactive.button_reply.id;

  // Crear sesión si no existe
  if (!sessions[from]) {
    sessions[from] = { step: "menu", data: { telefono: from } };
    await showMainMenu(from);
    return;
  }

  const session = sessions[from];

  // ======================
  // FLUJO PRINCIPAL
  // ======================
  switch (session.step) {
    // ======================
    // MENÚ PRINCIPAL
    // ======================
    case "menu":

      // 👉 Iniciar cotización
      if (buttonId === "cotizar") {
        session.step = "tipo";

        // 🔁 Reiniciamos data pero mantenemos la sesión
        session.data = {
          telefono: from
        };

        await sendMessage(from, {
          type: "text",
          text: { body: "🎉 ¿Tipo de evento?" }
        });
        break;
      }

      // 👉 Hablar con asesor
      if (buttonId === "asesor") {
        await sendMessage(from, {
          type: "text",
          text: { body: "📞 Un asesor se comunicará contigo en breve." }
        });

        // ⚠️ NO borramos sesión, solo volvemos al menú
        session.step = "menu";
        break;
      }

      break;

    // ======================
    // TIPO DE EVENTO
    // ======================
    case "tipo":

      // Guardamos el tipo de evento
      session.data.tipo = text;

      // Siguiente paso → fecha
      session.step = "fecha";

      await sendMessage(from, {
        type: "text",
        text: {
          body: "📅 Escribe la *fecha del evento* en formato:\n\n👉 DD/MM/AAAA\n\nEjemplo: 10/01/2026"
        }
      });

      break;

    // ======================
    // FECHA + VERIFICACIÓN
    // ======================
    case "fecha":
      session.data.fecha = text;

      await sendMessage(from, {
        type: "text",
        text: { body: "🔍 Verificando disponibilidad..." },
      });

      const estado = await verificarFecha(text);

      if (estado === "OCUPADO") {
        await sendMessage(from, {
          type: "text",
          text: {
            body:
              "❌ Esa fecha ya está *OCUPADA*.\nPor favor intenta con otra fecha.",
          },
        });
        delete sessions[from];
        await showMainMenu(from);
        return;
      }

      // Fecha libre → continuar
      session.step = "lugar";
      await sendMessage(from, {
        type: "text",
        text: { body: "📍 ¿Lugar del evento?" },
      });
      break;

    case "lugar":
      session.data.lugar = text;
      session.step = "invitados";
      await sendMessage(from, {
        type: "text",
        text: { body: "🙋 ¿Cantidad de invitados?" },
      });
      break;

    case "invitados":
      session.data.invitados = text;
      session.step = "horas";
      await sendMessage(from, {
        type: "text",
        text: { body: "⏰ ¿Cuántas horas durará el evento?" },
      });
      break;

    case "horas":
      session.data.horas = text;
      session.step = "sonido";
      await sendMessage(from, {
        type: "text",
        text: { body: "🔈 ¿Deseas equipo de sonido? (sí / no)" },
      });
      break;

    case "sonido":
      session.data.sonido = text;
      session.step = "luces";
      await sendMessage(from, {
        type: "text",
        text: { body: "🚥 ¿Deseas juegos de luces? (sí / no)" },
      });
      break;

    case "luces":
      session.data.luces = text;
      session.step = "confirmar";

      await sendMessage(from, {
        type: "interactive",
        interactive: {
          type: "button",
          body: {
            text:
              "✅ *Resumen del evento*\n\n" +
              `🎉 Evento: ${session.data.tipo}\n` +
              `📅 Fecha: ${session.data.fecha}\n` +
              `📍 Lugar: ${session.data.lugar}\n` +
              `🙋 Invitados: ${session.data.invitados}\n` +
              `⏰ Horas: ${session.data.horas}\n` +
              `🔈 Sonido: ${session.data.sonido}\n` +
              `🚥 Luces: ${session.data.luces}`,
          },
          action: {
            buttons: [
              { type: "reply", reply: { id: "confirmar", title: "✅ Confirmar" } },
              { type: "reply", reply: { id: "menu", title: "⬅️ Menú principal" } },
            ],
          },
        },
      });
      break;

    case "confirmar":
      try {
        const response = await axios.post(process.env.SHEETS_WEBHOOK_URL, {
          telefono: from,
          fecha_evento: session.data.fecha,
          tipo_evento: session.data.tipo,
          lugar: session.data.lugar,
          invitados: session.data.invitados,
          horas: session.data.horas,
          sonido: session.data.sonido,
          luces: session.data.luces
        });

        if (response.data.status === "ocupado") {
          await sendMessage(from, {
            type: "text",
            text: {
              body: "❌ *La fecha elegida ya está ocupada.*\n\nPor favor elige otra fecha."
            }
          });

          delete sessions[from];
          await showMainMenu(from);
          return;
        }

        await sendMessage(from, {
          type: "text",
          text: {
            body: "✅ *Evento registrado correctamente.*\nTe contactaremos pronto."
          }
        });

        delete sessions[from];
        await showMainMenu(from);

      } catch (err) {
        console.error("Error Sheets:", err.message);
      }
      break;

  }
});

// ======================
app.listen(PORT, () =>
  console.log(`🚀 Servidor activo en puerto ${PORT}`)
);
