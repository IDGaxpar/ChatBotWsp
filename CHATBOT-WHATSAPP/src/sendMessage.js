require('dotenv').config();
const axios = require('axios');

const token = process.env.WHATSAPP_TOKEN;
const phoneNumberId = process.env.PHONE_NUMBER_ID;

// 👉 TU número personal (con código país, sin + ni espacios)
const to = '51978612932';

axios.post(
  `https://graph.facebook.com/v19.0/${phoneNumberId}/messages`,
  {
    messaging_product: 'whatsapp',
    to: to,
    type: 'text',
    text: {
      body: '🔥 Hola, este es mi primer mensaje desde mi chatbot en Node.js'
    }
  },
  {
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  }
)
.then(res => {
  console.log('Mensaje enviado correctamente');
})
.catch(err => {
  console.error('Error al enviar mensaje:', err.response?.data || err.message);
});
