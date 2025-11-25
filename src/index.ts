import Fastify from 'fastify';
import websocketPlugin from '@fastify/websocket';
import { config } from './config';
import { initializeDatabase } from './database/postgres';
import { getRedisClient } from './database/redis';
import { WebSocketManager } from './services/websocket/WebSocketManager';
import { OrderQueue } from './services/orders/OrderQueue';
import { orderRoutes } from './routes/orders';
import { healthRoutes } from './routes/health';

async function startServer() {
  // Create Fastify instance
  const fastify = Fastify({
    logger: {
      level: config.server.env === 'development' ? 'info' : 'warn',
    },
  });

  try {
    // Initialize database
    console.log('🔧 Initializing database...');
    await initializeDatabase();

    // Initialize Redis
    console.log('🔧 Connecting to Redis...');
    getRedisClient();

    // Register WebSocket plugin
    await fastify.register(websocketPlugin, {
      options: {
        maxPayload: 1048576, // 1MB
      },
    });

    // Initialize services
    const wsManager = new WebSocketManager();
    const orderQueue = new OrderQueue(wsManager);

    // Register routes
    await healthRoutes(fastify);
    await orderRoutes(fastify, orderQueue, wsManager);

    // Start server
    await fastify.listen({
      port: config.server.port,
      host: config.server.host,
    });

    console.log('\n🚀 Order Execution Engine started successfully!');
    console.log(`📡 Server listening on http://${config.server.host}:${config.server.port}`);
    console.log(`📊 Environment: ${config.server.env}`);
    console.log(`⚙️  Max concurrent orders: ${config.orderProcessing.maxConcurrent}`);
    console.log(`⚙️  Max orders per minute: ${config.orderProcessing.maxOrdersPerMinute}\n`);

    // Graceful shutdown
    const gracefulShutdown = async (signal: string) => {
      console.log(`\n${signal} received, shutting down gracefully...`);
      
      await orderQueue.close();
      await fastify.close();
      process.exit(0);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  } catch (error) {
    console.error('❌ Error starting server:', error);
    process.exit(1);
  }
}

// Start the server
startServer();
