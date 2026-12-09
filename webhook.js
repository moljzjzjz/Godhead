const BOT_TOKEN = '9271108097:AAGroKahsinaB-11yDhGnv6hXjxbvi2b2tU';

exports.handler = async (event) => {
  try {
    const body = JSON.parse(event.body || '{}');

    if (body.pre_checkout_query) {
      await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/answerPreCheckoutQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pre_checkout_query_id: body.pre_checkout_query.id,
          ok: true
        })
      });
    }

    if (body.message && body.message.successful_payment) {
      const chatId = body.message.chat.id;
      const stars = body.message.successful_payment.total_amount;
      await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: `⭐ Спасибо за поддержку CLOVER DEBT 5×3 (${stars} Stars)! Награда зачислена в игру.`
        })
      });
    }
  } catch (e) {}

  return { statusCode: 200, body: 'OK' };
};
