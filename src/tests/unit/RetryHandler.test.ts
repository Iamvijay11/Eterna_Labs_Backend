import { RetryHandler } from '../../services/orders/RetryHandler';

describe('RetryHandler', () => {
  let retryHandler: RetryHandler;

  beforeEach(() => {
    retryHandler = new RetryHandler();
  });

  describe('calculateDelay', () => {
    it('should calculate exponential backoff delays', () => {
      expect(retryHandler.calculateDelay(1)).toBe(1000); // 1s
      expect(retryHandler.calculateDelay(2)).toBe(2000); // 2s
      expect(retryHandler.calculateDelay(3)).toBe(4000); // 4s
      expect(retryHandler.calculateDelay(4)).toBe(8000); // 8s
    });
  });

  describe('shouldRetry', () => {
    it('should allow retries within max attempts', () => {
      expect(retryHandler.shouldRetry(1)).toBe(true);
      expect(retryHandler.shouldRetry(2)).toBe(true);
    });

    it('should not allow retries after max attempts', () => {
      expect(retryHandler.shouldRetry(3)).toBe(false);
      expect(retryHandler.shouldRetry(4)).toBe(false);
    });
  });

  describe('executeWithRetry', () => {
    it('should succeed on first attempt', async () => {
      const mockFn = jest.fn().mockResolvedValue('success');
      
      const result = await retryHandler.executeWithRetry(mockFn, 'Test operation');
      
      expect(result).toBe('success');
      expect(mockFn).toHaveBeenCalledTimes(1);
    });

    it('should retry on failure and eventually succeed', async () => {
      const mockFn = jest.fn()
        .mockRejectedValueOnce(new Error('Fail 1'))
        .mockResolvedValueOnce('success');
      
      const result = await retryHandler.executeWithRetry(mockFn, 'Test operation');
      
      expect(result).toBe('success');
      expect(mockFn).toHaveBeenCalledTimes(2);
    });

    it('should throw error after max retries', async () => {
      const mockFn = jest.fn().mockRejectedValue(new Error('Always fails'));
      
      await expect(
        retryHandler.executeWithRetry(mockFn, 'Test operation')
      ).rejects.toThrow('failed after 3 attempts');
      
      expect(mockFn).toHaveBeenCalledTimes(3);
    });

    it('should wait between retries', async () => {
      jest.useFakeTimers();
      
      const mockFn = jest.fn()
        .mockRejectedValueOnce(new Error('Fail 1'))
        .mockResolvedValueOnce('success');
      
      const promise = retryHandler.executeWithRetry(mockFn, 'Test operation');
      
      // Fast-forward through first retry delay (1000ms)
      await jest.advanceTimersByTimeAsync(1000);
      
      const result = await promise;
      expect(result).toBe('success');
      
      jest.useRealTimers();
    });
  });
});
