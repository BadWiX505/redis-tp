# TP – API Express, MongoDB et cache Redis

API REST permettant d'importer les produits de [DummyJSON](https://dummyjson.com/docs/products), de les stocker dans MongoDB et de mettre en cache les réponses de `/products` avec Redis.

## Technologies

- Node.js
- Express
- MongoDB (driver officiel `mongodb`)
- Redis (client officiel `redis`)

## Prérequis

- Node.js 18 ou supérieur (pour `fetch` natif)
- Docker et Docker Compose, ou des instances MongoDB et Redis déjà démarrées

## Installation et démarrage

```bash
git clone https://github.com/BadWiX505/redis-tp.git
cd redis-tp
npm install
cp .env.example .env
docker compose up -d
npm start
```

L'API écoute par défaut sur `http://localhost:3000`.

## Endpoints

### `POST /seed/products`

Récupère toutes les pages de produits depuis `https://dummyjson.com/products`, puis insère les produits absents de MongoDB. L'identifiant DummyJSON `id` est unique et `$setOnInsert` évite de remplacer les produits déjà présents. Le cache des produits est invalidé après le seed.

Exemple :

```bash
curl -X POST http://localhost:3000/seed/products
```

### `GET /products?limit=10&skip=0`

Récupère les produits stockés dans MongoDB avec pagination.

- `limit` : nombre de produits à retourner (défaut `10`, maximum `1000`).
- `skip` : nombre de produits à ignorer (défaut `0`).
- `cache` : `MISS` si la réponse vient de MongoDB, `HIT` si elle vient de Redis.
- `duration` : durée de traitement de la requête en millisecondes.

Exemple :

```bash
curl "http://localhost:3000/products?limit=10&skip=0"
```

Relancer exactement la même URL pour observer `cache: "HIT"`. Une URL avec des paramètres différents possède une entrée de cache distincte. Le TTL du cache est de 300 secondes par défaut.

### `GET /health`

Vérifie que le serveur HTTP répond.

## Configuration

Les variables d'environnement sont documentées dans `.env.example` :

| Variable | Valeur par défaut | Description |
|---|---|---|
| `PORT` | `3000` | Port HTTP |
| `MONGODB_URI` | `mongodb://localhost:27017` | URI MongoDB |
| `MONGODB_DB` | `redis_tp` | Nom de la base |
| `REDIS_URL` | `redis://localhost:6379` | URL Redis |
| `CACHE_TTL` | `300` | Durée du cache en secondes |

## Structure du projet

```text
redis-tp/
├── src/
│   └── server.js
├── .env.example
├── .gitignore
├── docker-compose.yml
├── package.json
└── README.md
```
