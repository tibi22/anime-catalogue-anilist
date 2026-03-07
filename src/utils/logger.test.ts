import { logger } from './logger';

describe('logger', () => {
  it('should have standard logging methods', () => {
    expect(typeof logger.debug).toBe('function');
    expect(typeof logger.info).toBe('function');
    expect(typeof logger.warn).toBe('function');
    expect(typeof logger.error).toBe('function');
  });

  it('should not throw when logging messages', () => {
    expect(() => logger.info('test message')).not.toThrow();
    expect(() => logger.error('error message', new Error('test'))).not.toThrow();
  });
});
