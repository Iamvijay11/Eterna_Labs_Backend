export enum OrderType {
  MARKET = 'MARKET',
  LIMIT = 'LIMIT',
  SNIPER = 'SNIPER'
}

export enum OrderStatus {
  PENDING = 'pending',
  ROUTING = 'routing',
  BUILDING = 'building',
  SUBMITTED = 'submitted',
  CONFIRMED = 'confirmed',
  FAILED = 'failed'
}

export enum DexType {
  RAYDIUM = 'RAYDIUM',
  METEORA = 'METEORA'
}

export interface Order {
  id: number; // Auto-incrementing integer ID
  uuid?: string; // Internal UUID for queue tracking
  type: OrderType;
  status: OrderStatus;
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
  slippage: number;
  createdAt: Date;
  updatedAt: Date;
  executedPrice?: number;
  executedAmount?: number;
  txHash?: string;
  dex?: DexType;
  error?: string;
  retryCount?: number;
}

export interface DexQuote {
  dex: DexType;
  price: number;
  fee: number;
  estimatedOutput: number;
  timestamp: Date;
}

export interface ExecutionResult {
  txHash: string;
  executedPrice: number;
  executedAmount: number;
  dex: DexType;
  timestamp: Date;
}

export interface OrderStatusUpdate {
  orderId: number;
  status: OrderStatus;
  timestamp: Date;
  data?: {
    quotes?: DexQuote[];
    selectedDex?: DexType;
    txHash?: string;
    executedPrice?: number;
    error?: string;
  };
}

export interface CreateOrderRequest {
  type: OrderType;
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
  slippage?: number;
}

export interface CreateOrderResponse {
  orderId: number;
  status: OrderStatus;
  message: string;
}
