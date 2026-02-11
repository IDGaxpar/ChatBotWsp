const VERIFY_TOKEN = process.env.VERIFY_TOKEN

const verifyWebhook = (req, res) => {
  const mode = req.query['hub.mode']
  const token = req.query['hub.verify_token']
  const challenge = req.query['hub.challenge']

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('Webhook verificado correctamente')
    res.status(200).send(challenge)
  } else {
    res.sendStatus(403)
  }
}

const receiveMessage = (req, res) => {
  const entry = req.body.entry?.[0]
  const changes = entry?.changes?.[0]
  const value = changes?.value
  const messages = value?.messages

  if (messages) {
    const message = messages[0]
    console.log('📩 Mensaje recibido:', message.text?.body)
  }

  res.sendStatus(200)
}

module.exports = {
  verifyWebhook,
  receiveMessage
}
