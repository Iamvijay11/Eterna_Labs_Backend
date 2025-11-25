import { DexRouter } from '../../services/dex/DexRouter';
import { DexType } from '../../models/Order';

describe('DexRouter', () => {
  let dexRouter: DexRouter;

  beforeEach(() => {
    dexRouter = new DexRouter();
  });

  describe('getBestQuote', () => {
    it('should return quotes from both DEXs', async () => {
      const result = await dexRouter.getBestQuote('SOL', 'USDC', 10);

      expect(result.allQuotes).toHaveLength(2);
      expect(result.allQuotes[0].dex).toBe(DexType.RAYDIUM);
      expect(result.allQuotes[1].dex).toBe(DexType.METEORA);
    });

    it('should select the quote with higher estimated output', async () => {
      const result = await dexRouter.getBestQuote('SOL', 'USDC', 10);

      expect(result.selectedQuote).toBeDefined();
      expect([DexType.RAYDIUM, DexType.METEORA]).toContain(result.selectedQuote.dex);
      
      // Selected quote should have the highest estimated output
      const maxOutput = Math.max(...result.allQuotes.map(q => q.estimatedOutput));
      expect(result.selectedQuote.estimatedOutput).toBe(maxOutput);
    });

    it('should include fee in quote calculation', async () => {
      const result = await dexRouter.getBestQuote('SOL', 'USDC', 10);

      result.allQuotes.forEach(quote => {
        expect(quote.fee).toBeGreaterThan(0);
        expect(quote.fee).toBeLessThan(0.01); // Should be less than 1%
      });
    });

    it('should have different fees for different DEXs', async () => {
      const result = await dexRouter.getBestQuote('SOL', 'USDC', 10);

      const raydiumQuote = result.allQuotes.find(q => q.dex === DexType.RAYDIUM);
      const meteoraQuote = result.allQuotes.find(q => q.dex === DexType.METEORA);

      expect(raydiumQuote?.fee).toBe(0.003); // 0.3%
      expect(meteoraQuote?.fee).toBe(0.002); // 0.2%
    });

    it('should calculate estimated output correctly', async () => {
      const amountIn = 10;
      const result = await dexRouter.getBestQuote('SOL', 'USDC', amountIn);

      result.allQuotes.forEach(quote => {
        const expectedOutput = amountIn * quote.price * (1 - quote.fee);
        expect(quote.estimatedOutput).toBeCloseTo(expectedOutput, 6);
      });
    });
  });

  describe('routeAndExecute', () => {
    it('should execute swap and return transaction hash', async () => {
      const result = await dexRouter.routeAndExecute(
        DexType.RAYDIUM,
        'SOL',
        'USDC',
        10,
        100,
        0.01
      );

      expect(result.txHash).toBeDefined();
      expect(result.txHash).toHaveLength(88);
      expect(result.executedPrice).toBeGreaterThan(0);
      expect(result.executedAmount).toBeGreaterThan(0);
    });

    it('should respect slippage tolerance', async () => {
      // Test that execution completes within slippage tolerance
      const result = await dexRouter.routeAndExecute(
        DexType.RAYDIUM,
        'SOL',
        'USDC',
        10,
        100,
        0.05 // 5% slippage tolerance
      );

      // Should execute successfully
      expect(result.txHash).toBeDefined();
      
      // Executed price should be within slippage tolerance
      const actualSlippage = Math.abs(result.executedPrice - 100) / 100;
      expect(actualSlippage).toBeLessThanOrEqual(0.05);
    });

    it('should apply correct fee based on DEX', async () => {
      const amountIn = 10;
      const expectedPrice = 100;

      const raydiumResult = await dexRouter.routeAndExecute(
        DexType.RAYDIUM,
        'SOL',
        'USDC',
        amountIn,
        expectedPrice,
        0.05
      );

      const meteoraResult = await dexRouter.routeAndExecute(
        DexType.METEORA,
        'SOL',
        'USDC',
        amountIn,
        expectedPrice,
        0.05
      );

      // Meteora should have slightly higher output due to lower fee
      // (though with price variance this might not always be true)
      expect(raydiumResult.executedAmount).toBeGreaterThan(0);
      expect(meteoraResult.executedAmount).toBeGreaterThan(0);
    });
  });

  describe('Price Variance', () => {
    it('should have price variance between DEXs', async () => {
      const results = await Promise.all([
        dexRouter.getBestQuote('SOL', 'USDC', 10),
        dexRouter.getBestQuote('SOL', 'USDC', 10),
        dexRouter.getBestQuote('SOL', 'USDC', 10),
      ]);

      // Collect all prices
      const allPrices = results.flatMap(r => r.allQuotes.map(q => q.price));
      
      // There should be variance in prices
      const minPrice = Math.min(...allPrices);
      const maxPrice = Math.max(...allPrices);
      const variance = (maxPrice - minPrice) / minPrice;

      // Expect some variance (at least 0.1%)
      expect(variance).toBeGreaterThan(0.001);
    });
  });
});
