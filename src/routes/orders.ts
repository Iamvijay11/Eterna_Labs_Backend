import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { Order, OrderStatus, OrderType, CreateOrderResponse } from '../models/Order';
import { OrderQueue } from '../services/orders/OrderQueue';
import { WebSocketManager } from '../services/websocket/WebSocketManager';
import { saveOrder } from '../database/postgres';

// Request validation schema
const createOrderSchema = z.object({
  type: z.nativeEnum(OrderType),
  tokenIn: z.string().min(1),
  tokenOut: z.string().min(1),
  amountIn: z.number().positive(),
  slippage: z.number().min(0).max(1).optional().default(0.01), // Default 1% slippage
});

export async function orderRoutes(
  fastify: FastifyInstance,
  orderQueue: OrderQueue,
  wsManager: WebSocketManager
): Promise<void> {
  /**
   * POST /api/orders/execute
   * Submit a new order
   */
  fastify.post('/api/orders/execute', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      // Parse and validate request body
      const body = createOrderSchema.parse(request.body);

      // Validate order type (only MARKET is implemented)
      if (body.type !== OrderType.MARKET) {
        return reply.code(400).send({
          error: 'Invalid order type',
          message: `Only MARKET orders are currently supported. ${body.type} orders are not yet implemented.`,
        });
      }

      // Create order
      const order: Order = {
        id: 0, // Will be set by database auto-increment
        uuid: uuidv4(), // Internal tracking UUID
        type: body.type,
        status: OrderStatus.PENDING,
        tokenIn: body.tokenIn,
        tokenOut: body.tokenOut,
        amountIn: body.amountIn,
        slippage: body.slippage,
        createdAt: new Date(),
        updatedAt: new Date(),
        retryCount: 0,
      };

      // Save to database (this sets order.id from auto-increment)
      await saveOrder(order);

      // Add to queue
      await orderQueue.addOrder(order);

      // Return order ID
      const response: CreateOrderResponse = {
        orderId: order.id,
        status: OrderStatus.PENDING,
        message: 'Order submitted successfully. Connect via WebSocket for status updates.',
      };

      console.log(`\n📥 New order received: ${order.id}`);
      console.log(`   Type: ${order.type}`);
      console.log(`   ${order.amountIn} ${order.tokenIn} → ${order.tokenOut}\n`);

      return reply.code(201).send(response);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.code(400).send({
          error: 'Validation error',
          details: error.errors,
        });
      }

      console.error('Error creating order:', error);
      return reply.code(500).send({
        error: 'Internal server error',
        message: 'Failed to create order',
      });
    }
  });

  /**
   * GET /api/orders/ws
   * WebSocket endpoint for order status updates
   */
  fastify.get('/api/orders/ws', { websocket: true }, (socket, request) => {
    // Extract order ID from query params
    const { orderId } = request.query as { orderId?: string };

    if (!orderId) {
      socket.send(JSON.stringify({ error: 'Missing orderId query parameter' }));
      socket.close();
      return;
    }

    // Register WebSocket connection (use orderId as string for WebSocket tracking)
    wsManager.registerConnection(orderId, socket);

    // Send initial message
    socket.send(JSON.stringify({
      message: 'WebSocket connected',
      orderId: parseInt(orderId, 10),
      timestamp: new Date(),
    }));
  });

  /**
   * GET /api/orders/:orderId
   * Get order details
   */
  fastify.get('/api/orders/:orderId', async (request: FastifyRequest<{
    Params: { orderId: number };
  }>, reply: FastifyReply) => {
    try {
      const orderId = parseInt(request.params.orderId as any, 10);
      const { getOrderById } = await import('../database/postgres');
      
      const order = await getOrderById(orderId);

      if (!order) {
        return reply.code(404).send({
          error: 'Not found',
          message: `Order ${orderId} not found`,
        });
      }

      return reply.send(order);
    } catch (error) {
      console.error('Error fetching order:', error);
      return reply.code(500).send({
        error: 'Internal server error',
        message: 'Failed to fetch order',
      });
    }
  });

  /**
   * GET /api/orders/queue/stats
   * Get queue statistics
   */
  fastify.get('/api/orders/queue/stats', async (_request: FastifyRequest, reply: FastifyReply) => {
    try {
      const stats = await orderQueue.getStats();
      return reply.send(stats);
    } catch (error) {
      console.error('Error fetching queue stats:', error);
      return reply.code(500).send({
        error: 'Internal server error',
        message: 'Failed to fetch queue stats',
      });
    }
  });
}

export default orderRoutes;
