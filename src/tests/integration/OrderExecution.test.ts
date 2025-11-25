import { Order, OrderType, OrderStatus } from '../../models/Order';
import { OrderExecutor } from '../../services/orders/OrderExecutor';
import { WebSocketManager } from '../../services/websocket/WebSocketManager';

describe('OrderExecutor Integration', () => {
  let orderExecutor: OrderExecutor;
  let wsManager: WebSocketManager;

  beforeEach(() => {
    wsManager = new WebSocketManager();
    orderExecutor = new OrderExecutor(wsManager);
  });

  describe('executeMarketOrder', () => {
    it('should execute market order successfully', async () => {
      const order: Order = {
        id: 'test-order-1',
        type: OrderType.MARKET,
        status: OrderStatus.PENDING,
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 10,
        slippage: 0.01,
        createdAt: new Date(),
        updatedAt: new Date(),
        retryCount: 0,
      };

      await orderExecutor.executeMarketOrder(order);

      // Order should complete without throwing
      expect(true).toBe(true);
    }, 15000); // Allow 15 seconds for execution

    it('should handle execution with different token pairs', async () => {
      const orders: Order[] = [
        {
          id: 'test-order-sol-usdc',
          type: OrderType.MARKET,
          status: OrderStatus.PENDING,
          tokenIn: 'SOL',
          tokenOut: 'USDC',
          amountIn: 10,
          slippage: 0.01,
          createdAt: new Date(),
          updatedAt: new Date(),
          retryCount: 0,
        },
        {
          id: 'test-order-usdc-sol',
          type: OrderType.MARKET,
          status: OrderStatus.PENDING,
          tokenIn: 'USDC',
          tokenOut: 'SOL',
          amountIn: 1000,
          slippage: 0.01,
          createdAt: new Date(),
          updatedAt: new Date(),
          retryCount: 0,
        },
      ];

      for (const order of orders) {
        await orderExecutor.executeMarketOrder(order);
      }

      expect(true).toBe(true);
    }, 30000);

    it('should handle different slippage values', async () => {
      const order: Order = {
        id: 'test-order-high-slippage',
        type: OrderType.MARKET,
        status: OrderStatus.PENDING,
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 5,
        slippage: 0.05, // 5% slippage
        createdAt: new Date(),
        updatedAt: new Date(),
        retryCount: 0,
      };

      await orderExecutor.executeMarketOrder(order);

      expect(true).toBe(true);
    }, 15000);
  });

  describe('executeOrder', () => {
    it('should throw error for unimplemented order types', async () => {
      const limitOrder: Order = {
        id: 'test-limit-order',
        type: OrderType.LIMIT,
        status: OrderStatus.PENDING,
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 10,
        slippage: 0.01,
        createdAt: new Date(),
        updatedAt: new Date(),
        retryCount: 0,
      };

      await expect(orderExecutor.executeOrder(limitOrder)).rejects.toThrow(
        'Limit orders not yet implemented'
      );
    });

    it('should throw error for sniper orders', async () => {
      const sniperOrder: Order = {
        id: 'test-sniper-order',
        type: OrderType.SNIPER,
        status: OrderStatus.PENDING,
        tokenIn: 'SOL',
        tokenOut: 'BONK',
        amountIn: 10,
        slippage: 0.01,
        createdAt: new Date(),
        updatedAt: new Date(),
        retryCount: 0,
      };

      await expect(orderExecutor.executeOrder(sniperOrder)).rejects.toThrow(
        'Sniper orders not yet implemented'
      );
    });
  });
});
