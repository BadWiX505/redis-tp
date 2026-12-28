const express = require('express'); // Express 5
const { MongoClient } = require('mongodb');
const { createClient } = require('redis');

const PORT = process.env.PORT || 3000;
const CACHE_TTL = Number(process.env.CACHE_TTL) || 300;

const app = express();
const mongo = new MongoClient(process.env.MONGODB_URI || 'mongodb://localhost:27017');
const redis = createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379',
  disableOfflineQueue: true // si Redis tombe, échouer tout de suite au lieu d'attendre
});
redis.on('error', console.error);

let products;

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.post('/seed/products', async (req, res) => {
  const response = await fetch('https://dummyjson.com/products?limit=0');
  if (!response.ok) throw new Error(`DummyJSON : statut ${response.status}`);
  const data = await response.json();

  await products.bulkWrite(data.products.map((p) => ({
    updateOne: { filter: { id: p.id }, update: { $setOnInsert: p }, upsert: true }
  })));

  // Vide le cache des produits
  const keys = await redis.keys('products:*');
  if (keys.length) await redis.del(keys);

  res.json({
    message: 'Seed terminé avec succès.',
    productsReceived: data.products.length,
    productsInDatabase: await products.countDocuments()
  });
});

app.get('/products', async (req, res) => {
  const start = Date.now();
  const limit = Number(req.query.limit ?? 10);
  const skip = Number(req.query.skip ?? 0);

  if (!Number.isInteger(limit) || limit < 1 || limit > 1000 || !Number.isInteger(skip) || skip < 0) {
    return res.status(400).json({ error: 'limit (1 à 1000) ou skip (0 ou plus) invalide.' });
  }

  const key = `products:${limit}:${skip}`;

  // 1. Chercher dans Redis
  const cached = await redis.get(key).catch(() => null);
  if (cached) {
    return res.json({ ...JSON.parse(cached), cache: 'HIT', duration: Date.now() - start });
  }

  // 2. Sinon, lire MongoDB
  const data = {
    products: await products.find({}, { projection: { _id: 0 } })
      .sort({ id: 1 }).skip(skip).limit(limit).toArray(),
    total: await products.countDocuments(),
    skip,
    limit
  };

  // 3. Mettre le résultat en cache
  await redis.setEx(key, CACHE_TTL, JSON.stringify(data)).catch(console.error);

  res.json({ ...data, cache: 'MISS', duration: Date.now() - start });
});

app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).json({ error: 'Erreur interne du serveur.' });
});

async function start() {
  await mongo.connect();
  products = mongo.db(process.env.MONGODB_DB || 'redis_tp').collection('products');
  await products.createIndex({ id: 1 }, { unique: true });
  await redis.connect();
  app.listen(PORT, () => console.log(`API démarrée sur http://localhost:${PORT}`));
}

start().catch((error) => {
  console.error('Impossible de démarrer le serveur:', error);
  process.exit(1);
});
