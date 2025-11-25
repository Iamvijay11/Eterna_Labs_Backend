import { DexQuote, DexType } from '../../models/Order';

const sleep = (ms: number): Promise<void> => 
  new Promise((resolve) => setTimeout(resolve, ms));

export class MockDexRouter {
  /**
   * Get quote from Raydium pool
   * Simulates network delay and price variance
   */
  async getRaydiumQuote(
    tokenIn: string,
    tokenOut: string,
    amountIn: number
  ): Promise<DexQuote> {
    // Simulate network delay (200ms)
    await sleep(200);

    // Calculate base price (simulated exchange rate)
    const basePrice = this.calculateBasePrice(tokenIn, tokenOut);
    
    // Add price variance (0.98 to 1.02 multiplier)
    const priceWithVariance = basePrice * (0.98 + Math.random() * 0.04);
    
    // Raydium fee: 0.3%
    const fee = 0.003;
    
    // Calculate estimated output
    const estimatedOutput = amountIn * priceWithVariance * (1 - fee);

    return {
      dex: DexType.RAYDIUM,
      price: priceWithVariance,
      fee,
      estimatedOutput,
      timestamp: new Date(),
    };
  }

  /**
   * Get quote from Meteora pool
   * Simulates network delay and price variance
   */
  async getMeteorQuote(
    tokenIn: string,
    tokenOut: string,
    amountIn: number
  ): Promise<DexQuote> {
    // Simulate network delay (200ms)
    await sleep(200);

    // Calculate base price (simulated exchange rate)
    const basePrice = this.calculateBasePrice(tokenIn, tokenOut);
    
    // Add price variance (0.97 to 1.02 multiplier) - slightly wider range
    const priceWithVariance = basePrice * (0.97 + Math.random() * 0.05);
    
    // Meteora fee: 0.2%
    const fee = 0.002;
    
    // Calculate estimated output
    const estimatedOutput = amountIn * priceWithVariance * (1 - fee);

    return {
      dex: DexType.METEORA,
      price: priceWithVariance,
      fee,
      estimatedOutput,
      timestamp: new Date(),
    };
  }

  /**
   * Execute swap on selected DEX
   * Simulates 2-3 second execution time
   */
  async executeSwap(
    dex: DexType,
    _tokenIn: string,
    _tokenOut: string,
    amountIn: number,
    expectedPrice: number,
    slippage: number
  ): Promise<{
    txHash: string;
    executedPrice: number;
    executedAmount: number;
  }> {
    // Simulate execution delay (2-3 seconds)
    const executionDelay = 2000 + Math.random() * 1000;
    await sleep(executionDelay);

    // Simulate slight price movement during execution
    const priceSlippage = 1 + (Math.random() - 0.5) * slippage;
    const executedPrice = expectedPrice * priceSlippage;
    
    // Calculate executed amount
    const fee = dex === DexType.RAYDIUM ? 0.003 : 0.002;
    const executedAmount = amountIn * executedPrice * (1 - fee);

    // Generate mock transaction hash
    const txHash = this.generateMockTxHash();

    console.log(`✅ Swap executed on ${dex}:`, {
      txHash,
      executedPrice: executedPrice.toFixed(6),
      executedAmount: executedAmount.toFixed(6),
    });

    return {
      txHash,
      executedPrice,
      executedAmount,
    };
  }

  /**
   * Calculate base price for token pair
   * In a real implementation, this would fetch from price oracles
   */
  private calculateBasePrice(tokenIn: string, tokenOut: string): number {
    // Simulate different exchange rates for different pairs
    const pairKey = `${tokenIn}-${tokenOut}`.toLowerCase();
    
    // Mock prices for common pairs
    const mockPrices: Record<string, number> = {
      'sol-usdc': 100,
      'usdc-sol': 0.01,
      'sol-usdt': 99.5,
      'usdt-sol': 0.01005,
      'sol-bonk': 1000000,
      'bonk-sol': 0.000001,
    };

    // Return mock price or default to 1:1
    return mockPrices[pairKey] || 1;
  }

  /**
   * Generate a mock Solana transaction hash
   */
  private generateMockTxHash(): string {
    const chars = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    let hash = '';
    for (let i = 0; i < 88; i++) {
      hash += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return hash;
  }
}

export default MockDexRouter;
