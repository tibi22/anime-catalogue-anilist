import { randomBytes } from 'crypto';
import { TokenStorage } from '../types';

export class TokenStore {
  private storage: Map<string, TokenStorage>;

  constructor() {
    this.storage = new Map();
  }

  generateConfigId(): string {
    return randomBytes(16).toString('hex');
  }

  set(configId: string, tokenData: TokenStorage): void {
    this.storage.set(configId, tokenData);
  }

  get(configId: string): TokenStorage | null {
    return this.storage.get(configId) || null;
  }

  delete(configId: string): void {
    this.storage.delete(configId);
  }

  has(configId: string): boolean {
    return this.storage.has(configId);
  }
}

// Global singleton instance
export const tokenStore = new TokenStore();
