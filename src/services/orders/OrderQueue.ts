import { Queue, Worker, Job } from 'bullmq';
import { getRedisClient } from '../../database/redis';
import { Order } from '../../models/Order';
import { OrderExecutor } from './OrderExecutor';
import { WebSocketManager } from '../websocket/WebSocketManager';
import { config } from '../../config';

export class OrderQueue {
  private queue: Queue;
  private worker: Worker;
  private orderExecutor: OrderExecutor;

  constructor(wsManager: WebSocketManager) {
    const connection = getRedisClient();
    this.orderExecutor = new OrderExecutor(wsManager);

    // Create queue
    this.queue = new Queue('order-execution', {
      connection,
      defaultJobOptions: {
        attempts: 1, // We handle retries in OrderExecutor
        removeOnComplete: {
          count: 100, // Keep last 100 completed jobs
          age: 3600, // Remove jobs older than 1 hour
        },
        removeOnFail: {
          count: 100, // Keep last 100 failed jobs
          age: 7200, // Remove failed jobs older than 2 hours
        },
      },
    });

    // Create worker with concurrency and rate limiting
    this.worker = new Worker(
      'order-execution',
      async (job: Job<Order>) => {
        return this.processOrder(job);
      },
      {
        connection,
        concurrency: config.orderProcessing.maxConcurrent, // 10 concurrent orders
        limiter: {
          max: config.orderProcessing.maxOrdersPerMinute, // 100 orders per minute
          duration: 60000, // 1 minute
        },
      }
    );

    this.setupEventHandlers();
  }

  /**
   * Add an order to the queue
   */
  async addOrder(order: Order): Promise<void> {
    await this.queue.add('execute', order, {
      jobId: order.uuid, // Use UUID for job tracking (BullMQ requires string)
    });
    console.log(`📝 Order ${order.id} added to queue`);
  }

  /**
   * Process an order
   */
  private async processOrder(job: Job<Order>): Promise<void> {
    const order = job.data;
    console.log(`\n⚙️  Processing order ${order.id} from queue`);
    
    try {
      await this.orderExecutor.executeOrder(order);
    } catch (error) {
      console.error(`Failed to process order ${order.id}:`, error);
      throw error; // Re-throw to mark job as failed
    }
  }

  /**
   * Setup event handlers for monitoring
   */
  private setupEventHandlers(): void {
    // Worker events
    this.worker.on('completed', (job) => {
      console.log(`✅ Job ${job.id} completed successfully`);
    });

    this.worker.on('failed', (job, err) => {
      console.error(`❌ Job ${job?.id} failed:`, err.message);
    });

    this.worker.on('error', (err) => {
      console.error('Worker error:', err);
    });

    this.worker.on('active', (job) => {
      console.log(`▶️  Job ${job.id} is now active`);
    });

    // Queue events
    this.queue.on('error', (err) => {
      console.error('Queue error:', err);
    });
  }

  /**
   * Get queue statistics
   */
  async getStats(): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
  }> {
    const [waiting, active, completed, failed] = await Promise.all([
      this.queue.getWaitingCount(),
      this.queue.getActiveCount(),
      this.queue.getCompletedCount(),
      this.queue.getFailedCount(),
    ]);

    return { waiting, active, completed, failed };
  }

  /**
   * Pause the queue
   */
  async pause(): Promise<void> {
    await this.queue.pause();
    console.log('⏸️  Queue paused');
  }

  /**
   * Resume the queue
   */
  async resume(): Promise<void> {
    await this.queue.resume();
    console.log('▶️  Queue resumed');
  }

  /**
   * Clean up and close connections
   */
  async close(): Promise<void> {
    await this.worker.close();
    await this.queue.close();
    console.log('🔌 Queue and worker closed');
  }
}

export default OrderQueue;
