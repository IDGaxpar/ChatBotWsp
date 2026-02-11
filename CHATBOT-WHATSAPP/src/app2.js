const express = require("express");
const axios = require("axios");
const bodyParser = require("body-parser");
require("dotenv").config();

const app = express();
app.use(bodyParser.json());

const sessions = {};
const SHEETS_URL = process.env.SHEETS_WEBHOOK_URL;

// UTILIDADEs

function normalize(txt) {
    return typeof txt === "string" ? txt.trim().toUpperCase() : "";
}

async function sendMessage(to, body) {
    await axios.post(
        `https://graph.facebook.com/v18.0/${process.env.PHONE_NUMBER_ID}/messages`,
        {
            messaging_product: "whatsapp",
            to,
            ...body
        },
        {
            headers: {
                Authorization: `Bearer ${process.env.ACCESS_TOKEN}`,
                "Content-Type": "application/json"
            }
        }
    );
}

// CATÁLOGO VISUAL (PEGA AQUÍ 👇)

const catalogoBikinis = [
    {
        codigo: "BK01",
        nombre: "Bikini Negro",
        imagen: "https://drive.google.com/uc?export=view&id=1BgBWDLjuggObn9xhTaUGAAzk8NOYfPgZ"
    },
    {
        codigo: "BK02",
        nombre: "Bikini Rosado",
        imagen: "https://drive.google.com/uc?export=view&id=16-q_WSdKg_qNnZrcTF21tCInWYykE2OW"
    }
];

// MENÚ
async function showMenu(to) {
    await sendMessage(to, {
        type: "text",
        text: {
            body:
                "🛍️ *Season Store*\n\n" +
                "Escribe el número de la opción:\n\n" +
                "1️⃣ Bikinis\n" +
                "2️⃣ Ropa Mujer (próx.)\n" +
                "3️⃣ Ropa Hombre (próx.)\n" +
                "4️⃣ Ropa Niño (próx.)\n" +
                "5️⃣ Cases celular (próx.)\n" +
                "6️⃣ Hablar con asesor"
        }
    });
}

// WEBHOOK
app.post("/webhook", async (req, res) => {
    try {
        const msg =
            req.body?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];

        if (!msg) return res.sendStatus(200);

        const from = msg.from;
        const text = msg.text?.body;
        const image = msg.image;
        const input = normalize(text);

        if (!sessions[from]) {
            sessions[from] = { step: "menu" };
            await showMenu(from);
            return res.sendStatus(200);
        }

        const session = sessions[from];

        // COMANDOS GLOBALES

        if (input === "MENU" || input === "NUEVO") {
            sessions[from] = { step: "menu" };
            await showMenu(from);
            return res.sendStatus(200);
        }
        // CONFIRMAR PAGO (HUMANO)
        if (text && normalize(text).startsWith("CONFIRMAR ")) {
            const codigo = normalize(text).replace("CONFIRMAR ", "");

            await axios.post(SHEETS_URL, {
                action: "CONFIRMAR_PAGO",
                codigoTemp: codigo
            });

            await sendMessage(from, {
                type: "text",
                text: { body: "✅ Pago verificado. Pedido confirmado." }
            });

            delete sessions[from];
            return res.sendStatus(200);
        }
        // FLUJO
        switch (session.step) {

            case "menu":
                if (input === "1") {
                    session.step = "codigo";

                    // 👉 Enviar catálogo visual
                    for (const item of catalogoBikinis) {
                        await sendMessage(from, {
                            type: "image",
                            image: {
                                link: item.imagen,
                                caption: `👙 ${item.codigo} – ${item.nombre}`
                            }
                        });
                    }

                    await sendMessage(from, {
                        type: "text",
                        text: {
                            body:
                                "✍️ Escribe el *código* del producto que deseas\n" +
                                "Ejemplo: BK01"
                        }
                    });
                }
                break;


            case "codigo":
                session.codigo = input;
                session.step = "cantidad";
                await sendMessage(from, {
                    type: "text",
                    text: { body: "🔢 ¿Cuántas unidades deseas?" }
                });
                break;

            case "cantidad":
                if (!/^\d+$/.test(input) || Number(input) <= 0) {
                    await sendMessage(from, {
                        type: "text",
                        text: { body: "❌ Ingresa una cantidad válida (solo números)" }
                    });
                    return res.sendStatus(200);
                }

                session.cantidad = Number(input);
                session.step = "talla";

                await sendMessage(from, {
                    type: "text",
                    text: { body: "📐 Indica la talla (S, M o L)" }
                });
                break;


            case "talla": {
                session.talla = input;

                const stock = await axios.post(SHEETS_URL, {
                    action: "CHECK_STOCK",
                    codigo: session.codigo,
                    talla: session.talla,
                    cantidad: session.cantidad
                });

                if (!stock.data.ok) {
                    await sendMessage(from, {
                        type: "text",
                        text: {
                            body:
                                "❌ No tenemos stock suficiente.\n" +
                                "Elige menos unidades o escribe MENU."
                        }
                    });
                    delete sessions[from];
                    return res.sendStatus(200);
                }

                session.producto = stock.data.producto;
                session.precio = stock.data.precio;
                session.total = session.precio * session.cantidad;

                session.step = "nombre";
                await sendMessage(from, {
                    type: "text",
                    text: { body: "👤 Nombre completo del cliente" }
                });
                break;
            }

            case "nombre":
                session.cliente = text;
                session.step = "dni";
                await sendMessage(from, {
                    type: "text",
                    text: { body: "🪪 DNI (8 dígitos)" }
                });
                break;

            case "dni":
                if (!/^\d{8}$/.test(text)) {
                    await sendMessage(from, {
                        type: "text",
                        text: { body: "❌ El DNI debe tener exactamente 8 números" }
                    });
                    return res.sendStatus(200);
                }
                session.dni = text;
                session.step = "envio";
                await sendMessage(from, {
                    type: "text",
                    text: { body: "🚚 Envío:\n1️⃣ Delivery\n2️⃣ Shalom" }
                });
                break;

            case "envio":
                if (input !== "1" && input !== "2") {
                    await sendMessage(from, {
                        type: "text",
                        text: { body: "❌ Elige una opción válida:\n1️⃣ Delivery\n2️⃣ Shalom" }
                    });
                    return res.sendStatus(200);
                }

                session.envio = input === "1" ? "Delivery" : "Shalom";
                session.step = "direccion";

                await sendMessage(from, {
                    type: "text",
                    text: { body: "📍 Dirección exacta o agencia Shalom" }
                });
                break;


            case "direccion":
                session.direccion = text;

                await sendMessage(from, {
                    type: "text",
                    text: {
                        body:
                            "🧾 *Resumen del pedido*\n\n" +
                            `Cliente: ${session.cliente}\n` +
                            `DNI: ${session.dni}\n\n` +
                            `Producto: ${session.producto}\n` +
                            `Talla: ${session.talla}\n` +
                            `Cantidad: ${session.cantidad}\n` +
                            `Total: S/ ${session.total}\n\n` +
                            `🚚 Envío: ${session.envio}\n` +
                            `📍 ${session.direccion}\n\n` +
                            "Responde:\n" +
                            "1️⃣ Confirmar pedido\n" +
                            "2️⃣ Volver al menú"
                    }
                });

                session.step = "confirmar";
                break;

            case "confirmar":
                if (input === "1") {
                    await axios.post(SHEETS_URL, {
                        action: "CREATE_PEDIDO",
                        ...session
                    });

                    await sendMessage(from, {
                        type: "text",
                        text: {
                            body:
                                "📸 Envía la captura de tu pago por Yape\n\n" +
                                "Nuestro equipo validará el pago.\n" +
                                "⏱️ Pedido válido por 2 minutos"
                        }
                    });

                    session.step = "espera_pago";
                } else {
                    delete sessions[from];
                    await showMenu(from);
                }
                break;

            case "espera_pago":
                if (image) {
                    await sendMessage(from, {
                        type: "text",
                        text: { body: "⏳ Pago recibido. Validando..." }
                    });
                }
                break;
        }

        res.sendStatus(200);

    } catch (err) {
        console.error("❌ ERROR:", err);
        res.sendStatus(500);
    }
});

app.listen(process.env.PORT, () => {
    console.log("🛍️ Season Store conectado en puerto", process.env.PORT);
});
