import { Order, OrderStatus, OrderType } from '../../models/Order';
import { DexRouter } from '../dex/DexRouter';
import { WebSocketManager } from '../websocket/WebSocketManager';
import { RetryHandler } from './RetryHandler';
import { updateOrder } from '../../database/postgres';

export class OrderExecutor {
  private dexRouter: DexRouter;
  private wsManager: WebSocketManager;
  private retryHandler: RetryHandler;

  constructor(wsManager: WebSocketManager) {
    this.dexRouter = new DexRouter();
    this.wsManager = wsManager;
    this.retryHandler = new RetryHandler();
  }

  /**
   * Execute a market order
   */
  async executeMarketOrder(order: Order): Promise<void> {
    console.log(`\n🚀 Executing Market Order ${order.id}`);
    console.log(`   ${order.amountIn} ${order.tokenIn} → ${order.tokenOut}`);
    console.log(`   Slippage: ${(order.slippage * 100).toFixed(2)}%\n`);

    try {
      // Step 1: Pending
      this.wsManager.sendPending(order.id);
      await updateOrder({ id: order.id, status: OrderStatus.PENDING });

      // Step 2: Routing - Get quotes from DEXs
      this.wsManager.sendStatusUpdate({
        orderId: order.id,
        status: OrderStatus.ROUTING,
        timestamp: new Date(),
      });
      await updateOrder({ id: order.id, status: OrderStatus.ROUTING });

      const { selectedQuote, allQuotes } = await this.retryHandler.executeWithRetry(
        () => this.dexRouter.getBestQuote(order.tokenIn, order.tokenOut, order.amountIn),
        `Getting DEX quotes for order ${order.id}`
      );

      // Send routing status with quotes
      this.wsManager.sendRouting(order.id, allQuotes);

      // Step 3: Building - Prepare transaction
      this.wsManager.sendBuilding(order.id, selectedQuote.dex);
      await updateOrder({ 
        id: order.id, 
        status: OrderStatus.BUILDING,
        dex: selectedQuote.dex 
      });

      // Simulate transaction building time
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Step 4: Submitted - Execute swap
      this.wsManager.sendSubmitted(order.id);
      await updateOrder({ id: order.id, status: OrderStatus.SUBMITTED });

      const executionResult = await this.retryHandler.executeWithRetry(
        () => this.dexRouter.routeAndExecute(
          selectedQuote.dex,
          order.tokenIn,
          order.tokenOut,
          order.amountIn,
          selectedQuote.price,
          order.slippage
        ),
        `Executing swap for order ${order.id}`
      );

      // Step 5: Confirmed - Order completed
      this.wsManager.sendConfirmed(
        order.id,
        executionResult.txHash,
        executionResult.executedPrice
      );

      await updateOrder({
        id: order.id,
        status: OrderStatus.CONFIRMED,
        txHash: executionResult.txHash,
        executedPrice: executionResult.executedPrice,
        executedAmount: executionResult.executedAmount,
      });

      console.log(`\n✅ Order ${order.id} completed successfully!`);
      console.log(`   TX: ${executionResult.txHash}`);
      console.log(`   Executed Price: ${executionResult.executedPrice.toFixed(6)}`);
      console.log(`   Executed Amount: ${executionResult.executedAmount.toFixed(6)}\n`);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`\n❌ Order ${order.id} failed:`, errorMessage);

      // Send failed status
      this.wsManager.sendFailed(order.id, errorMessage);
      
      await updateOrder({
        id: order.id,
        status: OrderStatus.FAILED,
        error: errorMessage,
        retryCount: this.retryHandler['maxAttempts'], // Mark retry count
      });

      throw error;
    }
  }

  /**
   * Execute order based on type
   */
  async executeOrder(order: Order): Promise<void> {
    switch (order.type) {
      case OrderType.MARKET:
        return this.executeMarketOrder(order);
      
      case OrderType.LIMIT:
        throw new Error('Limit orders not yet implemented');
      
      case OrderType.SNIPER:
        throw new Error('Sniper orders not yet implemented');
      
      default:
        throw new Error(`Unknown order type: ${order.type}`);
    }
  }
}

export default OrderExecutor;
