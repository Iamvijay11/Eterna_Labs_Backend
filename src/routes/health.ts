import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { getRedisClient } from '../database/redis';
import { getPostgresPool } from '../database/postgres';

export async function healthRoutes(fastify: FastifyInstance): Promise<void> {
  /**
   * GET /health
   * Health check endpoint
   */
  fastify.get('/health', async (_request: FastifyRequest, reply: FastifyReply) => {
    const health = {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      services: {
        redis: 'unknown',
        postgres: 'unknown',
      },
    };

    // Check Redis
    try {
      const redis = getRedisClient();
      await redis.ping();
      health.services.redis = 'connected';
    } catch (error) {
      health.services.redis = 'disconnected';
      health.status = 'degraded';
    }

    // Check PostgreSQL
    try {
      const pool = getPostgresPool();
      await pool.query('SELECT 1');
      health.services.postgres = 'connected';
    } catch (error) {
      health.services.postgres = 'disconnected';
      health.status = 'degraded';
    }

    const statusCode = health.status === 'ok' ? 200 : 503;
    return reply.code(statusCode).send(health);
  });

  /**
   * GET /
   * Root endpoint
   */
  fastify.get('/', async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.send({
      name: 'Order Execution Engine',
      version: '1.0.0',
      description: 'DEX order execution with WebSocket status updates',
      endpoints: {
        health: 'GET /health',
        executeOrder: 'POST /api/orders/execute',
        getOrder: 'GET /api/orders/:orderId',
        queueStats: 'GET /api/orders/queue/stats',
      },
    });
  });
}

export default healthRoutes;
