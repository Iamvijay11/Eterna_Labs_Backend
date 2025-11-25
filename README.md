# Order Execution Engine

A high-performance order execution engine with DEX routing (Raydium & Meteora), real-time WebSocket status updates, and concurrent order processing using BullMQ.

## 🎯 Overview

This backend system processes **Market Orders** with intelligent DEX routing, providing real-time status updates through WebSocket connections. Built with Node.js, TypeScript, Fastify, and BullMQ.

## 🔑 Key Features

- **Market Order Execution** - Immediate execution at best available price
- **DEX Routing** - Automatic price comparison between Raydium and Meteora
- **WebSocket Status Updates** - Real-time order progress (pending → routing → building → submitted → confirmed/failed)
- **Concurrent Processing** - Up to 10 concurrent orders with 100 orders/minute throughput
- **Retry Logic** - Exponential backoff with max 3 retry attempts
- **Comprehensive Testing** - 10+ unit and integration tests with >80% coverage

## 📋 Order Type Choice: Market Order

**Why Market Order?**
1. **Immediate Execution** - Best demonstration of DEX routing and real-time updates
2. **Real-World Use Case** - Most common order type in DEX trading
3. **Simplicity** - Clear flow from submission to confirmation

**Extension Path for Other Order Types:**
- **Limit Orders**: Add a price monitoring service that polls DEX prices every second and triggers execution when target price is reached using the same execution engine
- **Sniper Orders**: Add a pool monitoring service that watches for new token launches via Solana program logs and triggers execution on detection using the same execution engine

Both extensions would leverage the existing `OrderExecutor` class, just with different trigger mechanisms before calling `executeOrder()`.

## 🏗️ Architecture

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│   Client    │────▶│   Fastify    │────▶│   BullMQ    │
│  (HTTP/WS)  │     │   Server     │     │    Queue    │
└─────────────┘     └──────────────┘     └─────────────┘
                           │                      │
                           │                      ▼
                           │              ┌─────────────┐
                           │              │   Worker    │
                           │              │  (10 conc)  │
                           │              └─────────────┘
                           │                      │
                           ▼                      ▼
                    ┌──────────────┐     ┌─────────────┐
                    │  WebSocket   │     │ DEX Router  │
                    │   Manager    │     │   Service   │
                    └──────────────┘     └─────────────┘
                           │                      │
                           │                      ▼
                           │              ┌─────────────┐
                           │              │ Mock Raydium│
                           │              │& Meteora SDK│
                           │              └─────────────┘
                           ▼
                    ┌──────────────┐
                    │  PostgreSQL  │
                    │   (Orders)   │
                    └──────────────┘
```

## 🚀 Quick Start

### Prerequisites

- Node.js 18+ and npm
- Docker & Docker Compose (for PostgreSQL and Redis)
- Or local PostgreSQL and Redis installations

### Installation

1. **Clone the repository**
   ```bash
   cd Eterna_Labs_Backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   # Edit .env if needed
   ```

4. **Start PostgreSQL and Redis**
   ```bash
   docker-compose up -d
   ```

5. **Build the project**
   ```bash
   npm run build
   ```

6. **Start the server**
   ```bash
   # Development mode (with hot reload)
   npm run dev

   # Production mode
   npm start
   ```

The server will start at `http://localhost:3000`

## 📡 API Endpoints

### Health Check
```bash
GET /health
```

### Submit Order (HTTP → WebSocket)
```bash
POST /api/orders/execute
Content-Type: application/json

{
  "type": "MARKET",
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amountIn": 10,
  "slippage": 0.01
}
```

**Response:**
```json
{
  "orderId": "uuid-here",
  "status": "pending",
  "message": "Order submitted successfully. Connect via WebSocket for status updates."
}
```

### WebSocket Connection
```javascript
// Connect to WebSocket with order ID
const ws = new WebSocket('ws://localhost:3000/api/orders/execute?orderId=<order-id>');

ws.onmessage = (event) => {
  const update = JSON.parse(event.data);
  console.log('Status:', update.status);
  // Status flow: pending → routing → building → submitted → confirmed
};
```

### Get Order Details
```bash
GET /api/orders/:orderId
```

### Get Queue Statistics
```bash
GET /api/orders/queue/stats
```

## 🔄 Order Execution Flow

1. **Submit Order** (POST) → Returns `orderId`
2. **Connect WebSocket** → Receive real-time updates:
   - `pending` - Order queued
   - `routing` - Comparing Raydium & Meteora prices
   - `building` - Creating transaction with selected DEX
   - `submitted` - Transaction sent to network
   - `confirmed` - Success ✅ (includes txHash, executedPrice)
   - `failed` - Error ❌ (includes error message)

## 🧪 Testing

### Run All Tests
```bash
npm test
```

### Run Specific Test Suites
```bash
# Unit tests only
npm run test:unit

# Integration tests only
npm run test:integration

# Watch mode
npm run test:watch
```

### Test Coverage
```bash
npm test -- --coverage
```

Target: >80% coverage across all metrics

## 📊 Testing Details

The test suite includes **10+ comprehensive tests**:

**Unit Tests:**
- ✅ DEX Router: Quote comparison, fee calculation, price variance (5 tests)
- ✅ Retry Handler: Exponential backoff, max attempts (3 tests)
- ✅ WebSocket Manager: Connection management, status updates (7 tests)

**Integration Tests:**
- ✅ Order Execution: Full flow testing (3 tests)

## 📦 Postman Collection

Import `postman_collection.json` into Postman to test the API:

1. Open Postman
2. Import → Upload Files → Select `postman_collection.json`
3. Set `base_url` variable to your server URL
4. Test endpoints:
   - Execute order
   - Get order details
   - Check queue stats
   - Health check

**WebSocket Testing:**
Use a WebSocket client (e.g., [Postman WebSocket](https://www.postman.com/), [websocat](https://github.com/vi/websocat), or browser console) to connect and receive status updates.

## 🔧 Configuration

Environment variables (`.env`):

```bash
# Server
PORT=3000
HOST=0.0.0.0
NODE_ENV=development

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# PostgreSQL
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=order_execution
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres

# Order Processing
MAX_CONCURRENT_ORDERS=10
MAX_ORDERS_PER_MINUTE=100
MAX_RETRY_ATTEMPTS=3
```

## 🎯 Design Decisions

### Mock Implementation
Using mock DEX simulation instead of real Raydium/Meteora SDKs:
- **Focus on Architecture** - Demonstrates routing logic and real-time updates
- **Reliability** - No devnet rate limits or network issues
- **Testing** - Predictable behavior for testing
- **Easy Extension** - Can swap mock services with real SDKs later

### HTTP → WebSocket Pattern
- Single endpoint handles both protocols
- POST request creates order and returns `orderId`
- Client upgrades to WebSocket with `orderId` query param
- Real-time status streaming without polling

### Tech Stack Choices
- **Fastify** - Fast, low overhead, built-in WebSocket support
- **BullMQ** - Robust queue with concurrency control and rate limiting
- **PostgreSQL** - Reliable order history and audit trail
- **Redis** - Fast queue backend and active order cache
- **TypeScript** - Type safety and better developer experience

## 📁 Project Structure

```
src/
├── index.ts                  # Main entry point
├── config/
│   └── index.ts             # Configuration
├── database/
│   ├── postgres.ts          # PostgreSQL client & operations
│   └── redis.ts             # Redis client
├── models/
│   └── Order.ts             # Type definitions
├── routes/
│   ├── orders.ts            # Order API routes
│   └── health.ts            # Health check routes
├── services/
│   ├── dex/
│   │   ├── MockDexRouter.ts # Mock DEX implementation
│   │   └── DexRouter.ts     # Main routing logic
│   ├── orders/
│   │   ├── OrderExecutor.ts # Order execution engine
│   │   ├── OrderQueue.ts    # BullMQ queue management
│   │   └── RetryHandler.ts  # Retry logic
│   └── websocket/
│       └── WebSocketManager.ts # WebSocket connections
└── tests/
    ├── unit/
    │   ├── DexRouter.test.ts
    │   ├── RetryHandler.test.ts
    │   └── WebSocketManager.test.ts
    └── integration/
        └── OrderExecution.test.ts
```

## 🚀 Deployment

### Prerequisites for Production
- Node.js 18+ runtime
- PostgreSQL database
- Redis instance
- Environment variables configured

### Build for Production
```bash
npm run build
NODE_ENV=production npm start
```

### Docker Deployment (Optional)
```bash
# Build image
docker build -t order-execution-engine .

# Run with docker-compose
docker-compose up
```

## 📈 Performance

- **Concurrency**: 10 simultaneous orders
- **Throughput**: 100 orders per minute
- **Retry Strategy**: Exponential backoff (1s, 2s, 4s) with max 3 attempts
- **Order Execution Time**: 2-4 seconds (mock simulation)

## 🔍 Monitoring

### Queue Statistics
Monitor queue health:
```bash
curl http://localhost:3000/api/orders/queue/stats
```

Response:
```json
{
  "waiting": 5,
  "active": 3,
  "completed": 100,
  "failed": 2
}
```

### Health Check
```bash
curl http://localhost:3000/health
```

## 🛠️ Development

### Code Style
```bash
npm run lint
```

### Database Migrations
Database schema is auto-created on server start. For production, consider using migration tools like `node-pg-migrate`.

## 📝 License

MIT

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Write tests for new features
4. Ensure all tests pass
5. Submit a pull request

## 📞 Support

For issues or questions, please open an issue on GitHub.

---

**Built with ❤️ for Eterna Labs**
