const BOT_TOKEN = '9271108097:AAFEc_3Yoy0oyDOcPyhcODqNYMRCKnHO1Ps';

const PRODUCTS = {
  shards_25: {
    title: 'Мешок Осколков (+25 🍀)',
    description: 'Постоянная валюта для прокачки Алтаря в CLOVER DEBT 5×3',
    label: '25 Клевер-осколков',
    amount: 25
  },
  coins_1000: {
    title: 'Казна +1 000 🪙',
    description: 'Мгновенное пополнение баланса на 1 000 монет в забеге',
    label: '1 000 монет',
    amount: 15
  },
  fever_3: {
    title: 'Клеверная Лихорадка ×2.5',
    description: '3 бесплатных спина с множителем ×2.5 и повышенным шансом джокеров',
    label: '3 спина Лихорадки',
    amount: 30
  },
  relic_chest: {
    title: 'Сундук Мифической Реликвии',
    description: 'Случайная легендарная или мифическая реликвия в текущий забег',
    label: 'Сундук Реликвии',
    amount: 50
  }
};

exports.handler = async (event) => {
  try {
    const body = JSON.parse(event.body || '{}');
    const productId = body.productId || 'shards_25';
    const userId = body.userId || 0;
    const item = PRODUCTS[productId] || PRODUCTS.shards_25;

    const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/createInvoiceLink`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: item.title,
        description: item.description,
        payload: `${productId}:${userId}:${Date.now()}`,
        provider_token: '',
        currency: 'XTR',
        prices: [{ label: item.label, amount: item.amount }]
      })
    });

    const data = await response.json();
    if (!data.ok) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: data.description || 'Telegram API error' })
      };
    }

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invoiceLink: data.result })
    };
  } catch (error) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: error.message })
    };
  }
};
