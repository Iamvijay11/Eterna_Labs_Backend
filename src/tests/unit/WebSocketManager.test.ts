import { WebSocketManager } from '../../services/websocket/WebSocketManager';
import { OrderStatus, DexType } from '../../models/Order';

// Mock WebSocket interface matching @fastify/websocket
class MockSocket {
  readyState = 1; // WebSocket.OPEN
  messages: string[] = [];
  closed = false;
  listeners: Map<string, Function[]> = new Map();

  send(message: string) {
    this.messages.push(message);
  }

  close() {
    this.closed = true;
    this.readyState = 3; // WebSocket.CLOSED
    this.emit('close');
  }

  on(event: string, callback: Function) {
    const callbacks = this.listeners.get(event) || [];
    callbacks.push(callback);
    this.listeners.set(event, callbacks);
  }

  emit(event: string, ...args: any[]) {
    const callbacks = this.listeners.get(event) || [];
    callbacks.forEach(callback => callback(...args));
  }
}

describe('WebSocketManager', () => {
  let wsManager: WebSocketManager;

  beforeEach(() => {
    wsManager = new WebSocketManager();
  });

  describe('registerConnection', () => {
    it('should register a WebSocket connection', () => {
      const mockSocket = new MockSocket();
      
      wsManager.registerConnection('order-1', mockSocket as any);

      expect(wsManager.getConnectionCount('order-1')).toBe(1);
    });

    it('should allow multiple connections for same order', () => {
      const mockSocket1 = new MockSocket();
      const mockSocket2 = new MockSocket();
      
      wsManager.registerConnection('order-1', mockSocket1 as any);
      wsManager.registerConnection('order-1', mockSocket2 as any);

      expect(wsManager.getConnectionCount('order-1')).toBe(2);
    });
  });

  describe('sendStatusUpdate', () => {
    it('should send update to connected socket', () => {
      const mockSocket = new MockSocket();

      wsManager.registerConnection('order-1', mockSocket as any);
      wsManager.sendPending('order-1');

      expect(mockSocket.messages.length).toBe(1);
      const message = JSON.parse(mockSocket.messages[0]);
      expect(message.orderId).toBe('order-1');
      expect(message.status).toBe(OrderStatus.PENDING);
    });

    it('should send update to multiple connections', () => {
      const mockSocket1 = new MockSocket();
      const mockSocket2 = new MockSocket();

      wsManager.registerConnection('order-1', mockSocket1 as any);
      wsManager.registerConnection('order-1', mockSocket2 as any);
      wsManager.sendPending('order-1');

      expect(mockSocket1.messages.length).toBe(1);
      expect(mockSocket2.messages.length).toBe(1);
    });
  });

  describe('Status Updates', () => {
    let mockSocket: MockSocket;

    beforeEach(() => {
      mockSocket = new MockSocket();
      wsManager.registerConnection('order-1', mockSocket as any);
    });

    it('should send pending status', () => {
      wsManager.sendPending('order-1');
      
      const message = JSON.parse(mockSocket.messages[0]);
      expect(message.status).toBe(OrderStatus.PENDING);
    });

    it('should send routing status with quotes', () => {
      const quotes = [{ dex: 'RAYDIUM', price: 100 }];
      wsManager.sendRouting('order-1', quotes);
      
      const message = JSON.parse(mockSocket.messages[0]);
      expect(message.status).toBe(OrderStatus.ROUTING);
      expect(message.data.quotes).toEqual(quotes);
    });

    it('should send building status with selected DEX', () => {
      wsManager.sendBuilding('order-1', DexType.RAYDIUM);
      
      const message = JSON.parse(mockSocket.messages[0]);
      expect(message.status).toBe(OrderStatus.BUILDING);
      expect(message.data.selectedDex).toBe(DexType.RAYDIUM);
    });

    it('should send submitted status', () => {
      wsManager.sendSubmitted('order-1');
      
      const message = JSON.parse(mockSocket.messages[0]);
      expect(message.status).toBe(OrderStatus.SUBMITTED);
    });

    it('should send confirmed status with transaction details', () => {
      wsManager.sendConfirmed('order-1', 'tx-hash-123', 100.5);
      
      const message = JSON.parse(mockSocket.messages[0]);
      expect(message.status).toBe(OrderStatus.CONFIRMED);
      expect(message.data.txHash).toBe('tx-hash-123');
      expect(message.data.executedPrice).toBe(100.5);
    });

    it('should send failed status with error', () => {
      wsManager.sendFailed('order-1', 'Test error');
      
      const message = JSON.parse(mockSocket.messages[0]);
      expect(message.status).toBe(OrderStatus.FAILED);
      expect(message.data.error).toBe('Test error');
    });
  });

  describe('closeConnections', () => {
    it('should close all connections for an order', () => {
      const mockSocket1 = new MockSocket();
      const mockSocket2 = new MockSocket();

      wsManager.registerConnection('order-1', mockSocket1 as any);
      wsManager.registerConnection('order-1', mockSocket2 as any);

      wsManager.closeConnections('order-1');

      expect(mockSocket1.closed).toBe(true);
      expect(mockSocket2.closed).toBe(true);
      expect(wsManager.getConnectionCount('order-1')).toBe(0);
    });
  });
});
