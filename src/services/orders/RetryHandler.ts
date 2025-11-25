import { config } from '../../config';

export class RetryHandler {
  private maxAttempts: number;
  private baseDelay: number;

  constructor() {
    this.maxAttempts = config.orderProcessing.maxRetryAttempts;
    this.baseDelay = 1000; // 1 second base delay
  }

  /**
   * Calculate delay for exponential backoff
   */
  calculateDelay(attemptNumber: number): number {
    // Exponential backoff: 1s, 2s, 4s, 8s, etc.
    return this.baseDelay * Math.pow(2, attemptNumber - 1);
  }

  /**
   * Check if should retry
   */
  shouldRetry(attemptNumber: number): boolean {
    return attemptNumber < this.maxAttempts;
  }

  /**
   * Wait for the calculated delay
   */
  async wait(attemptNumber: number): Promise<void> {
    const delay = this.calculateDelay(attemptNumber);
    console.log(`⏳ Waiting ${delay}ms before retry attempt ${attemptNumber}...`);
    return new Promise((resolve) => setTimeout(resolve, delay));
  }

  /**
   * Execute function with retry logic
   */
  async executeWithRetry<T>(
    fn: () => Promise<T>,
    context: string
  ): Promise<T> {
    let lastError: Error | null = null;
    
    for (let attempt = 1; attempt <= this.maxAttempts; attempt++) {
      try {
        console.log(`🔄 ${context} - Attempt ${attempt}/${this.maxAttempts}`);
        return await fn();
      } catch (error) {
        lastError = error as Error;
        console.error(`❌ ${context} - Attempt ${attempt} failed:`, error);

        if (this.shouldRetry(attempt)) {
          await this.wait(attempt);
        }
      }
    }

    // All retries exhausted
    throw new Error(
      `${context} failed after ${this.maxAttempts} attempts. Last error: ${lastError?.message}`
    );
  }
}

export default RetryHandler;
