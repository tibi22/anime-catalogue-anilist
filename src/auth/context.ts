// Request context storage for Stremio SDK handlers
// Since SDK handlers don't receive Express req/res, we store auth data here
// and access it via AsyncLocalStorage to maintain request context

import { AsyncLocalStorage } from 'async_hooks';

interface RequestContext {
  configId: string;
  userId: number;
  accessToken: string;
}

const asyncLocalStorage = new AsyncLocalStorage<RequestContext>();

export function setRequestContext(context: RequestContext): void {
  asyncLocalStorage.enterWith(context);
}

export function getRequestContext(): RequestContext | undefined {
  return asyncLocalStorage.getStore();
}
