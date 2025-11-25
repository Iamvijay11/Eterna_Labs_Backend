import { DexQuote, DexType } from '../../models/Order';
import MockDexRouter from './MockDexRouter';

export class DexRouter {
  private mockRouter: MockDexRouter;

  constructor() {
    this.mockRouter = new MockDexRouter();
  }

  /**
   * Get quotes from both DEXs and select the best one
   */
  async getBestQuote(
    tokenIn: string,
    tokenOut: string,
    amountIn: number
  ): Promise<{
    selectedQuote: DexQuote;
    allQuotes: DexQuote[];
  }> {
    console.log(`🔍 Fetching quotes for ${amountIn} ${tokenIn} → ${tokenOut}`);

    // Fetch quotes from both DEXs in parallel
    const [raydiumQuote, meteorQuote] = await Promise.all([
      this.mockRouter.getRaydiumQuote(tokenIn, tokenOut, amountIn),
      this.mockRouter.getMeteorQuote(tokenIn, tokenOut, amountIn),
    ]);

    const allQuotes = [raydiumQuote, meteorQuote];

    // Select the quote with the highest estimated output
    const selectedQuote = raydiumQuote.estimatedOutput > meteorQuote.estimatedOutput
      ? raydiumQuote
      : meteorQuote;

    // Log routing decision
    const priceDiff = Math.abs(
      raydiumQuote.estimatedOutput - meteorQuote.estimatedOutput
    );
    const priceDiffPercent = (
      (priceDiff / Math.max(raydiumQuote.estimatedOutput, meteorQuote.estimatedOutput)) * 100
    ).toFixed(2);

    console.log(`📊 DEX Comparison:`);
    console.log(`  - Raydium: ${raydiumQuote.estimatedOutput.toFixed(6)} (fee: ${(raydiumQuote.fee * 100).toFixed(2)}%)`);
    console.log(`  - Meteora: ${meteorQuote.estimatedOutput.toFixed(6)} (fee: ${(meteorQuote.fee * 100).toFixed(2)}%)`);
    console.log(`  - Selected: ${selectedQuote.dex} (${priceDiffPercent}% better)`);

    return {
      selectedQuote,
      allQuotes,
    };
  }

  /**
   * Route order to the selected DEX and execute swap
   */
  async routeAndExecute(
    dex: DexType,
    tokenIn: string,
    tokenOut: string,
    amountIn: number,
    expectedPrice: number,
    slippage: number
  ): Promise<{
    txHash: string;
    executedPrice: number;
    executedAmount: number;
  }> {
    console.log(`⚡ Routing order to ${dex}...`);

    const result = await this.mockRouter.executeSwap(
      dex,
      tokenIn,
      tokenOut,
      amountIn,
      expectedPrice,
      slippage
    );

    // Validate slippage
    const actualSlippage = Math.abs(result.executedPrice - expectedPrice) / expectedPrice;
    if (actualSlippage > slippage) {
      throw new Error(
        `Slippage exceeded: Expected ${(slippage * 100).toFixed(2)}%, got ${(actualSlippage * 100).toFixed(2)}%`
      );
    }

    return result;
  }
}

export default DexRouter;
