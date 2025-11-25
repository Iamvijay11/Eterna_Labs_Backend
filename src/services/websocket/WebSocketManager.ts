import type { WebSocket } from '@fastify/websocket';
import { OrderStatusUpdate, OrderStatus, DexType } from '../../models/Order';

export class WebSocketManager {
  private connections: Map<string, WebSocket[]>;

  constructor() {
    this.connections = new Map();
  }

  /**
   * Register a WebSocket connection for an order
   */
  registerConnection(orderId: string, socket: WebSocket): void {
    const existing = this.connections.get(orderId) || [];
    existing.push(socket);
    this.connections.set(orderId, existing);

    console.log(`🔌 WebSocket connected for order ${orderId}`);

    // Handle socket close
    socket.on('close', () => {
      this.removeConnection(orderId, socket);
    });

    socket.on('error', (error: Error) => {
      console.error(`WebSocket error for order ${orderId}:`, error);
      this.removeConnection(orderId, socket);
    });
  }

  /**
   * Remove a WebSocket connection
   */
  private removeConnection(orderId: string, socket: WebSocket): void {
    const connections = this.connections.get(orderId);
    if (connections) {
      const filtered = connections.filter((s) => s !== socket);
      if (filtered.length === 0) {
        this.connections.delete(orderId);
        console.log(`🔌 All WebSocket connections closed for order ${orderId}`);
      } else {
        this.connections.set(orderId, filtered);
      }
    }
  }

  /**
   * Send status update to all connections for an order
   */
  sendStatusUpdate(update: OrderStatusUpdate): void {
    const orderIdStr = update.orderId.toString();
    const connections = this.connections.get(orderIdStr);
    
    if (!connections || connections.length === 0) {
      console.warn(`No WebSocket connections found for order ${update.orderId}`);
      return;
    }

    const message = JSON.stringify(update);
    
    connections.forEach((socket) => {
      try {
        if (socket.readyState === 1) { // WebSocket.OPEN
          socket.send(message);
          console.log(`📤 Sent status update for order ${update.orderId}: ${update.status}`);
        }
      } catch (error) {
        console.error(`Error sending WebSocket message:`, error);
      }
    });
  }

  /**
   * Send pending status
   */
  sendPending(orderId: number): void {
    this.sendStatusUpdate({
      orderId,
      status: OrderStatus.PENDING,
      timestamp: new Date(),
    });
  }

  /**
   * Send routing status with quotes
   */
  sendRouting(orderId: number, quotes: any[]): void {
    this.sendStatusUpdate({
      orderId,
      status: OrderStatus.ROUTING,
      timestamp: new Date(),
      data: { quotes },
    });
  }

  /**
   * Send building status with selected DEX
   */
  sendBuilding(orderId: number, selectedDex: DexType): void {
    this.sendStatusUpdate({
      orderId,
      status: OrderStatus.BUILDING,
      timestamp: new Date(),
      data: { selectedDex },
    });
  }

  /**
   * Send submitted status
   */
  sendSubmitted(orderId: number): void {
    this.sendStatusUpdate({
      orderId,
      status: OrderStatus.SUBMITTED,
      timestamp: new Date(),
    });
  }

  /**
   * Send confirmed status with transaction details
   */
  sendConfirmed(orderId: number, txHash: string, executedPrice: number): void {
    this.sendStatusUpdate({
      orderId,
      status: OrderStatus.CONFIRMED,
      timestamp: new Date(),
      data: { txHash, executedPrice },
    });
  }

  /**
   * Send failed status with error
   */
  sendFailed(orderId: number, error: string): void {
    this.sendStatusUpdate({
      orderId,
      status: OrderStatus.FAILED,
      timestamp: new Date(),
      data: { error },
    });
  }

  /**
   * Close all connections for an order
   */
  closeConnections(orderId: string): void {
    const connections = this.connections.get(orderId);
    if (connections) {
      connections.forEach((socket) => {
        try {
          socket.close();
        } catch (error) {
          console.error('Error closing WebSocket:', error);
        }
      });
      this.connections.delete(orderId);
    }
  }

  /**
   * Get connection count for an order
   */
  getConnectionCount(orderId: string): number {
    return this.connections.get(orderId)?.length || 0;
  }
}

export default WebSocketManager;

