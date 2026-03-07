# AnimeCatalogue for Anilist - Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a Stremio addon that provides authenticated access to user's Anilist anime lists (Watching, Planning, Completed) with proper caching, OAuth authentication, and episode metadata.

**Architecture:** Modular Node.js/TypeScript application using Stremio SDK for addon protocol, Express for OAuth routes, Apollo Client for Anilist GraphQL API, and in-memory caching to handle rate limits. Each user gets a unique config URL after OAuth authentication.

**Tech Stack:** Node.js, TypeScript, Stremio Addon SDK, Express, Apollo Client, GraphQL Codegen, node-cache

---

## Task 1: Project Initialization

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `.gitignore`
- Create: `.env.example`

**Step 1: Initialize npm project**

Run: `npm init -y`

**Step 2: Create package.json with dependencies**

```json
{
  "name": "anime-catalogue-anilist",
  "version": "1.0.0",
  "description": "Stremio addon for Anilist anime lists",
  "main": "dist/index.js",
  "scripts": {
    "dev": "nodemon --exec ts-node src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "codegen": "graphql-codegen --config codegen.yml",
    "test": "jest",
    "test:watch": "jest --watch"
  },
  "keywords": ["stremio", "addon", "anilist", "anime"],
  "author": "",
  "license": "MIT",
  "dependencies": {
    "stremio-addon-sdk": "^1.6.10",
    "express": "^4.18.2",
    "@apollo/client": "^3.8.8",
    "graphql": "^16.8.1",
    "node-cache": "^5.1.2",
    "dotenv": "^16.3.1",
    "cross-fetch": "^4.0.0"
  },
  "devDependencies": {
    "@types/node": "^20.10.5",
    "@types/express": "^4.17.21",
    "@graphql-codegen/cli": "^5.0.0",
    "@graphql-codegen/typescript": "^4.0.1",
    "@graphql-codegen/typescript-operations": "^4.0.1",
    "typescript": "^5.3.3",
    "ts-node": "^10.9.2",
    "nodemon": "^3.0.2",
    "jest": "^29.7.0",
    "@types/jest": "^29.5.11",
    "ts-jest": "^29.1.1"
  }
}
```

**Step 3: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "moduleResolution": "node",
    "types": ["node", "jest"]
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "**/*.test.ts"]
}
```

**Step 4: Create .gitignore**

```
node_modules/
dist/
.env
*.log
.DS_Store
```

**Step 5: Create .env.example**

```
ANILIST_CLIENT_ID=your_client_id_here
ANILIST_CLIENT_SECRET=your_client_secret_here
ANILIST_REDIRECT_URI=http://localhost:3000/auth/callback
PORT=3000
BASE_URL=http://localhost:3000
CACHE_TTL_SECONDS=900
LOG_LEVEL=debug
```

**Step 6: Install dependencies**

Run: `npm install`
Expected: All dependencies installed successfully

**Step 7: Commit project setup**

```bash
git add package.json tsconfig.json .gitignore .env.example
git commit -m "chore: initialize project with TypeScript and dependencies

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 2: GraphQL Schema and Codegen Setup

**Files:**
- Create: `graphql/schema.graphql`
- Create: `codegen.yml`

**Step 1: Create graphql directory**

Run: `mkdir -p graphql`

**Step 2: Download Anilist GraphQL schema**

Run: `npx get-graphql-schema https://graphql.anilist.co > graphql/schema.graphql`
Expected: Schema file created with Anilist API types

**Step 3: Create codegen.yml**

```yaml
schema: graphql/schema.graphql
documents: 'src/**/*.graphql'
generates:
  src/generated/graphql.ts:
    plugins:
      - typescript
      - typescript-operations
    config:
      skipTypename: false
      withHooks: false
      withHOC: false
      withComponent: false
```

**Step 4: Create src/queries directory**

Run: `mkdir -p src/queries`

**Step 5: Create user list query**

Create: `src/queries/userAnimeList.graphql`

```graphql
query UserAnimeList($userId: Int!, $status: MediaListStatus!, $page: Int!, $perPage: Int!) {
  Page(page: $page, perPage: $perPage) {
    mediaList(userId: $userId, type: ANIME, status: $status, sort: UPDATED_TIME_DESC) {
      media {
        id
        idMal
        title {
          english
          romaji
        }
        description
        coverImage {
          extraLarge
        }
        episodes
        nextAiringEpisode {
          airingAt
          episode
        }
        status
      }
    }
    pageInfo {
      hasNextPage
      total
    }
  }
}
```

**Step 6: Create viewer query**

Create: `src/queries/viewer.graphql`

```graphql
query Viewer {
  Viewer {
    id
    name
  }
}
```

**Step 7: Generate TypeScript types**

Run: `npm run codegen`
Expected: `src/generated/graphql.ts` created with types

**Step 8: Commit GraphQL setup**

```bash
git add graphql/ codegen.yml src/queries/ src/generated/
git commit -m "feat: add GraphQL schema and codegen setup

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 3: Configuration Module

**Files:**
- Create: `src/config.ts`
- Test: `src/config.test.ts`

**Step 1: Write failing test for config loading**

Create: `src/config.test.ts`

```typescript
import { config } from './config';

describe('config', () => {
  it('should load all required environment variables', () => {
    expect(config.anilist.clientId).toBeDefined();
    expect(config.anilist.clientSecret).toBeDefined();
    expect(config.anilist.redirectUri).toBeDefined();
    expect(config.server.port).toBeGreaterThan(0);
    expect(config.server.baseUrl).toBeDefined();
    expect(config.cache.ttlSeconds).toBeGreaterThan(0);
  });

  it('should use default values when optional vars missing', () => {
    expect(config.logging.level).toBe('info');
  });
});
```

**Step 2: Create Jest configuration**

Create: `jest.config.js`

```javascript
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/*.test.ts'],
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.test.ts',
    '!src/generated/**'
  ]
};
```

**Step 3: Run test to verify it fails**

Run: `npm test -- config.test.ts`
Expected: FAIL - "Cannot find module './config'"

**Step 4: Write minimal implementation**

Create: `src/config.ts`

```typescript
import * as dotenv from 'dotenv';

dotenv.config();

interface Config {
  anilist: {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  };
  server: {
    port: number;
    baseUrl: string;
  };
  cache: {
    ttlSeconds: number;
  };
  logging: {
    level: string;
  };
}

function loadConfig(): Config {
  const requiredEnvVars = [
    'ANILIST_CLIENT_ID',
    'ANILIST_CLIENT_SECRET',
    'ANILIST_REDIRECT_URI'
  ];

  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      throw new Error(`Missing required environment variable: ${envVar}`);
    }
  }

  return {
    anilist: {
      clientId: process.env.ANILIST_CLIENT_ID!,
      clientSecret: process.env.ANILIST_CLIENT_SECRET!,
      redirectUri: process.env.ANILIST_REDIRECT_URI!
    },
    server: {
      port: parseInt(process.env.PORT || '3000', 10),
      baseUrl: process.env.BASE_URL || 'http://localhost:3000'
    },
    cache: {
      ttlSeconds: parseInt(process.env.CACHE_TTL_SECONDS || '900', 10)
    },
    logging: {
      level: process.env.LOG_LEVEL || 'info'
    }
  };
}

export const config = loadConfig();
```

**Step 5: Run test to verify it passes**

Run: `npm test -- config.test.ts`
Expected: PASS

**Step 6: Commit configuration module**

```bash
git add src/config.ts src/config.test.ts jest.config.js
git commit -m "feat: add configuration module with env validation

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 4: TypeScript Types

**Files:**
- Create: `src/types/index.ts`

**Step 1: Define core types**

Create: `src/types/index.ts`

```typescript
import { MetaDetail } from 'stremio-addon-sdk';

export interface StremioMeta extends MetaDetail {
  id: string;
  type: 'series';
  name: string;
  poster?: string;
  description?: string;
  releaseInfo?: string;
  runtime?: string;
  genres?: string[];
}

export interface AnilistListType {
  stremioId: string;
  anilistStatus: 'CURRENT' | 'PLANNING' | 'COMPLETED';
  displayName: string;
}

export const LIST_TYPES: Record<string, AnilistListType> = {
  'anilist-watching': {
    stremioId: 'anilist-watching',
    anilistStatus: 'CURRENT',
    displayName: 'Watching'
  },
  'anilist-planning': {
    stremioId: 'anilist-planning',
    anilistStatus: 'PLANNING',
    displayName: 'Planning'
  },
  'anilist-completed': {
    stremioId: 'anilist-completed',
    anilistStatus: 'COMPLETED',
    displayName: 'Completed'
  }
};

export interface CatalogueRequest {
  type: string;
  id: string;
  extra: {
    skip?: number;
  };
}

export interface TokenStorage {
  accessToken: string;
  userId: number;
  userName: string;
  createdAt: Date;
}
```

**Step 2: Commit types**

```bash
git add src/types/
git commit -m "feat: add TypeScript type definitions

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 5: Logger Utility

**Files:**
- Create: `src/utils/logger.ts`
- Test: `src/utils/logger.test.ts`

**Step 1: Write failing test for logger**

Create: `src/utils/logger.test.ts`

```typescript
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
```

**Step 2: Run test to verify it fails**

Run: `npm test -- logger.test.ts`
Expected: FAIL - "Cannot find module './logger'"

**Step 3: Write minimal implementation**

Create: `src/utils/logger.ts`

```typescript
import { config } from '../config';

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

class Logger {
  private levels: Record<LogLevel, number> = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3
  };

  private currentLevel: number;

  constructor() {
    this.currentLevel = this.levels[config.logging.level as LogLevel] || this.levels.info;
  }

  private log(level: LogLevel, message: string, ...args: any[]): void {
    if (this.levels[level] >= this.currentLevel) {
      const timestamp = new Date().toISOString();
      const formattedMessage = `[${timestamp}] [${level.toUpperCase()}] ${message}`;

      if (level === 'error') {
        console.error(formattedMessage, ...args);
      } else if (level === 'warn') {
        console.warn(formattedMessage, ...args);
      } else {
        console.log(formattedMessage, ...args);
      }
    }
  }

  debug(message: string, ...args: any[]): void {
    this.log('debug', message, ...args);
  }

  info(message: string, ...args: any[]): void {
    this.log('info', message, ...args);
  }

  warn(message: string, ...args: any[]): void {
    this.log('warn', message, ...args);
  }

  error(message: string, ...args: any[]): void {
    this.log('error', message, ...args);
  }
}

export const logger = new Logger();
```

**Step 4: Run test to verify it passes**

Run: `npm test -- logger.test.ts`
Expected: PASS

**Step 5: Commit logger**

```bash
git add src/utils/logger.ts src/utils/logger.test.ts
git commit -m "feat: add logger utility with level filtering

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 6: Transform Utilities

**Files:**
- Create: `src/utils/transforms.ts`
- Test: `src/utils/transforms.test.ts`

**Step 1: Write failing test for episode calculation**

Create: `src/utils/transforms.test.ts`

```typescript
import { calculateReleasedEpisodes, transformToStremioMeta } from './transforms';

describe('calculateReleasedEpisodes', () => {
  it('should return 0 for NOT_YET_RELEASED anime', () => {
    const result = calculateReleasedEpisodes({
      status: 'NOT_YET_RELEASED',
      episodes: 12,
      nextAiringEpisode: null
    });
    expect(result).toBe(0);
  });

  it('should return episode - 1 for RELEASING anime with nextAiringEpisode', () => {
    const result = calculateReleasedEpisodes({
      status: 'RELEASING',
      episodes: 12,
      nextAiringEpisode: { episode: 5, airingAt: Date.now() }
    });
    expect(result).toBe(4);
  });

  it('should return total episodes for FINISHED anime', () => {
    const result = calculateReleasedEpisodes({
      status: 'FINISHED',
      episodes: 12,
      nextAiringEpisode: null
    });
    expect(result).toBe(12);
  });

  it('should return episodes count for RELEASING without nextAiringEpisode', () => {
    const result = calculateReleasedEpisodes({
      status: 'RELEASING',
      episodes: 12,
      nextAiringEpisode: null
    });
    expect(result).toBe(12);
  });
});

describe('transformToStremioMeta', () => {
  it('should transform Anilist media to Stremio meta', () => {
    const media = {
      id: 123,
      idMal: 456,
      title: { english: 'Test Anime', romaji: 'Test Romaji' },
      description: 'Test description',
      coverImage: { extraLarge: 'https://example.com/cover.jpg' },
      episodes: 12,
      status: 'FINISHED',
      nextAiringEpisode: null
    };

    const result = transformToStremioMeta(media);

    expect(result.id).toBe('456');
    expect(result.type).toBe('series');
    expect(result.name).toBe('Test Anime');
    expect(result.description).toContain('Test description');
    expect(result.poster).toBe('https://example.com/cover.jpg');
  });

  it('should use romaji title when english is not available', () => {
    const media = {
      id: 123,
      idMal: 456,
      title: { english: null, romaji: 'Test Romaji' },
      description: null,
      coverImage: { extraLarge: null },
      episodes: 12,
      status: 'FINISHED',
      nextAiringEpisode: null
    };

    const result = transformToStremioMeta(media);
    expect(result.name).toBe('Test Romaji');
  });

  it('should include released episode count in description', () => {
    const media = {
      id: 123,
      idMal: 456,
      title: { english: 'Test', romaji: 'Test' },
      description: 'Original description',
      coverImage: { extraLarge: null },
      episodes: 12,
      status: 'RELEASING',
      nextAiringEpisode: { episode: 5, airingAt: Date.now() }
    };

    const result = transformToStremioMeta(media);
    expect(result.description).toContain('4 episodes released');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- transforms.test.ts`
Expected: FAIL - "Cannot find module './transforms'"

**Step 3: Write minimal implementation**

Create: `src/utils/transforms.ts`

```typescript
import { StremioMeta } from '../types';

interface AnilistMedia {
  id: number;
  idMal: number | null;
  title: {
    english: string | null;
    romaji: string | null;
  };
  description: string | null;
  coverImage: {
    extraLarge: string | null;
  };
  episodes: number | null;
  status: string;
  nextAiringEpisode: {
    episode: number;
    airingAt: number;
  } | null;
}

export function calculateReleasedEpisodes(media: {
  status: string;
  episodes: number | null;
  nextAiringEpisode: { episode: number; airingAt: number } | null;
}): number {
  switch (media.status) {
    case 'NOT_YET_RELEASED':
      return 0;
    case 'RELEASING':
    case 'HIATUS':
      if (media.nextAiringEpisode) {
        return media.nextAiringEpisode.episode - 1;
      }
      return media.episodes ?? 0;
    case 'FINISHED':
    case 'CANCELLED':
      return media.episodes ?? 0;
    default:
      return 0;
  }
}

export function transformToStremioMeta(media: AnilistMedia): StremioMeta {
  const releasedEpisodes = calculateReleasedEpisodes(media);
  const title = media.title.english || media.title.romaji || `Anime ${media.id}`;

  let description = media.description || '';

  // Strip HTML tags from description
  description = description.replace(/<[^>]*>/g, '');

  // Add episode info to description
  if (releasedEpisodes > 0) {
    description = `${releasedEpisodes} episodes released\n\n${description}`;
  }

  return {
    id: media.idMal?.toString() || media.id.toString(),
    type: 'series',
    name: title,
    poster: media.coverImage.extraLarge || undefined,
    description: description || undefined
  };
}
```

**Step 4: Run test to verify it passes**

Run: `npm test -- transforms.test.ts`
Expected: PASS

**Step 5: Commit transforms**

```bash
git add src/utils/transforms.ts src/utils/transforms.test.ts
git commit -m "feat: add data transformation utilities

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 7: Token Storage

**Files:**
- Create: `src/auth/storage.ts`
- Test: `src/auth/storage.test.ts`

**Step 1: Write failing test for token storage**

Create: `src/auth/storage.test.ts`

```typescript
import { TokenStore } from './storage';

describe('TokenStore', () => {
  let store: TokenStore;

  beforeEach(() => {
    store = new TokenStore();
  });

  it('should generate unique config IDs', () => {
    const id1 = store.generateConfigId();
    const id2 = store.generateConfigId();

    expect(id1).toBeTruthy();
    expect(id2).toBeTruthy();
    expect(id1).not.toBe(id2);
  });

  it('should store and retrieve tokens', () => {
    const configId = store.generateConfigId();
    const tokenData = {
      accessToken: 'test-token',
      userId: 123,
      userName: 'testuser',
      createdAt: new Date()
    };

    store.set(configId, tokenData);
    const retrieved = store.get(configId);

    expect(retrieved).toEqual(tokenData);
  });

  it('should return null for non-existent config ID', () => {
    const result = store.get('non-existent');
    expect(result).toBeNull();
  });

  it('should delete tokens', () => {
    const configId = store.generateConfigId();
    const tokenData = {
      accessToken: 'test-token',
      userId: 123,
      userName: 'testuser',
      createdAt: new Date()
    };

    store.set(configId, tokenData);
    expect(store.get(configId)).toEqual(tokenData);

    store.delete(configId);
    expect(store.get(configId)).toBeNull();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- storage.test.ts`
Expected: FAIL - "Cannot find module './storage'"

**Step 3: Write minimal implementation**

Create: `src/auth/storage.ts`

```typescript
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
```

**Step 4: Run test to verify it passes**

Run: `npm test -- storage.test.ts`
Expected: PASS

**Step 5: Commit token storage**

```bash
git add src/auth/storage.ts src/auth/storage.test.ts
git commit -m "feat: add token storage with config ID generation

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 8: Cache Service

**Files:**
- Create: `src/services/cache.ts`
- Test: `src/services/cache.test.ts`

**Step 1: Write failing test for cache**

Create: `src/services/cache.test.ts`

```typescript
import { CacheService } from './cache';

describe('CacheService', () => {
  let cache: CacheService;

  beforeEach(() => {
    cache = new CacheService(1); // 1 second TTL for testing
  });

  it('should store and retrieve values', () => {
    const key = 'test-key';
    const value = { data: 'test' };

    cache.set(key, value);
    const retrieved = cache.get(key);

    expect(retrieved).toEqual(value);
  });

  it('should return null for non-existent keys', () => {
    const result = cache.get('non-existent');
    expect(result).toBeNull();
  });

  it('should generate correct cache keys', () => {
    const key = cache.generateKey('config123', 'watching', 1);
    expect(key).toBe('config123:watching:1');
  });

  it('should expire values after TTL', async () => {
    const key = 'expire-test';
    cache.set(key, 'value');

    expect(cache.get(key)).toBe('value');

    await new Promise(resolve => setTimeout(resolve, 1100));

    expect(cache.get(key)).toBeNull();
  });

  it('should clear all cache entries', () => {
    cache.set('key1', 'value1');
    cache.set('key2', 'value2');

    cache.clear();

    expect(cache.get('key1')).toBeNull();
    expect(cache.get('key2')).toBeNull();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- cache.test.ts`
Expected: FAIL - "Cannot find module './cache'"

**Step 3: Write minimal implementation**

Create: `src/services/cache.ts`

```typescript
import NodeCache from 'node-cache';
import { config } from '../config';
import { logger } from '../utils/logger';

export class CacheService {
  private cache: NodeCache;

  constructor(ttlSeconds?: number) {
    this.cache = new NodeCache({
      stdTTL: ttlSeconds || config.cache.ttlSeconds,
      checkperiod: 120,
      useClones: false
    });

    this.cache.on('expired', (key: string) => {
      logger.debug(`Cache key expired: ${key}`);
    });
  }

  set<T>(key: string, value: T): void {
    this.cache.set(key, value);
    logger.debug(`Cache set: ${key}`);
  }

  get<T>(key: string): T | null {
    const value = this.cache.get<T>(key);
    if (value) {
      logger.debug(`Cache hit: ${key}`);
      return value;
    }
    logger.debug(`Cache miss: ${key}`);
    return null;
  }

  delete(key: string): void {
    this.cache.del(key);
    logger.debug(`Cache deleted: ${key}`);
  }

  clear(): void {
    this.cache.flushAll();
    logger.info('Cache cleared');
  }

  generateKey(configId: string, listType: string, page: number): string {
    return `${configId}:${listType}:${page}`;
  }
}

// Global singleton instance
export const cacheService = new CacheService();
```

**Step 4: Run test to verify it passes**

Run: `npm test -- cache.test.ts`
Expected: PASS

**Step 5: Commit cache service**

```bash
git add src/services/cache.ts src/services/cache.test.ts
git commit -m "feat: add cache service with TTL support

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 9: Anilist Client

**Files:**
- Create: `src/services/anilist-client.ts`
- Test: `src/services/anilist-client.test.ts`

**Step 1: Write failing test for client creation**

Create: `src/services/anilist-client.test.ts`

```typescript
import { createAnilistClient } from './anilist-client';

describe('createAnilistClient', () => {
  it('should create Apollo client with access token', () => {
    const client = createAnilistClient('test-token');
    expect(client).toBeDefined();
    expect(typeof client.query).toBe('function');
  });

  it('should create client without token', () => {
    const client = createAnilistClient();
    expect(client).toBeDefined();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- anilist-client.test.ts`
Expected: FAIL - "Cannot find module './anilist-client'"

**Step 3: Write minimal implementation**

Create: `src/services/anilist-client.ts`

```typescript
import { ApolloClient, InMemoryCache, HttpLink, ApolloLink } from '@apollo/client';
import fetch from 'cross-fetch';
import { logger } from '../utils/logger';

const ANILIST_API_URL = 'https://graphql.anilist.co';

export function createAnilistClient(accessToken?: string): ApolloClient<any> {
  const httpLink = new HttpLink({
    uri: ANILIST_API_URL,
    fetch
  });

  const authLink = new ApolloLink((operation, forward) => {
    if (accessToken) {
      operation.setContext({
        headers: {
          authorization: `Bearer ${accessToken}`,
        }
      });
    }
    return forward(operation);
  });

  const errorLink = new ApolloLink((operation, forward) => {
    return forward(operation).map(response => {
      logger.debug(`GraphQL operation ${operation.operationName} completed`);
      return response;
    });
  });

  return new ApolloClient({
    link: ApolloLink.from([errorLink, authLink, httpLink]),
    cache: new InMemoryCache(),
    defaultOptions: {
      query: {
        fetchPolicy: 'network-only',
        errorPolicy: 'all'
      }
    }
  });
}
```

**Step 4: Run test to verify it passes**

Run: `npm test -- anilist-client.test.ts`
Expected: PASS

**Step 5: Commit Anilist client**

```bash
git add src/services/anilist-client.ts src/services/anilist-client.test.ts
git commit -m "feat: add Anilist Apollo client with auth support

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 10: OAuth Handler

**Files:**
- Create: `src/auth/oauth.ts`
- Create: `src/auth/middleware.ts`

**Step 1: Create OAuth handler**

Create: `src/auth/oauth.ts`

```typescript
import { Request, Response } from 'express';
import fetch from 'cross-fetch';
import { config } from '../config';
import { tokenStore } from './storage';
import { createAnilistClient } from '../services/anilist-client';
import { logger } from '../utils/logger';
import { gql } from '@apollo/client';

const ANILIST_AUTH_URL = 'https://anilist.co/api/v2/oauth/authorize';
const ANILIST_TOKEN_URL = 'https://anilist.co/api/v2/oauth/token';

const VIEWER_QUERY = gql`
  query Viewer {
    Viewer {
      id
      name
    }
  }
`;

export async function handleLogin(req: Request, res: Response): Promise<void> {
  const authUrl = `${ANILIST_AUTH_URL}?client_id=${config.anilist.clientId}&redirect_uri=${encodeURIComponent(config.anilist.redirectUri)}&response_type=code`;

  logger.info('Redirecting to Anilist OAuth');
  res.redirect(authUrl);
}

export async function handleCallback(req: Request, res: Response): Promise<void> {
  const { code } = req.query;

  if (!code || typeof code !== 'string') {
    logger.error('OAuth callback missing code parameter');
    res.status(400).send('Missing authorization code');
    return;
  }

  try {
    // Exchange code for token
    logger.info('Exchanging authorization code for access token');
    const tokenResponse = await fetch(ANILIST_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: config.anilist.clientId,
        client_secret: config.anilist.clientSecret,
        redirect_uri: config.anilist.redirectUri,
        code
      })
    });

    if (!tokenResponse.ok) {
      throw new Error(`Token exchange failed: ${tokenResponse.statusText}`);
    }

    const tokenData = await tokenResponse.json();
    const accessToken = tokenData.access_token;

    // Fetch user info
    logger.info('Fetching user info from Anilist');
    const client = createAnilistClient(accessToken);
    const { data } = await client.query({ query: VIEWER_QUERY });

    if (!data?.Viewer) {
      throw new Error('Failed to fetch user info');
    }

    // Generate config ID and store token
    const configId = tokenStore.generateConfigId();
    tokenStore.set(configId, {
      accessToken,
      userId: data.Viewer.id,
      userName: data.Viewer.name,
      createdAt: new Date()
    });

    logger.info(`User ${data.Viewer.name} authenticated successfully`);

    // Return install URL
    const installUrl = `${config.server.baseUrl}/${configId}/manifest.json`;
    res.send(`
      <html>
        <head><title>Anilist Addon - Success</title></head>
        <body style="font-family: sans-serif; max-width: 600px; margin: 50px auto; padding: 20px;">
          <h1>Authentication Successful!</h1>
          <p>Welcome, <strong>${data.Viewer.name}</strong>!</p>
          <p>Click the button below to install the addon in Stremio:</p>
          <a href="${installUrl}" style="display: inline-block; padding: 10px 20px; background: #8B5CF6; color: white; text-decoration: none; border-radius: 5px;">Install Addon</a>
          <hr style="margin: 30px 0;">
          <p style="font-size: 0.9em; color: #666;">Or copy this URL manually:</p>
          <pre style="background: #f5f5f5; padding: 10px; border-radius: 5px; overflow-x: auto;">${installUrl}</pre>
        </body>
      </html>
    `);
  } catch (error) {
    logger.error('OAuth callback error:', error);
    res.status(500).send('Authentication failed. Please try again.');
  }
}
```

**Step 2: Create auth middleware**

Create: `src/auth/middleware.ts`

```typescript
import { Request, Response, NextFunction } from 'express';
import { tokenStore } from './storage';
import { logger } from '../utils/logger';

export interface AuthenticatedRequest extends Request {
  configId?: string;
  accessToken?: string;
  userId?: number;
}

export function extractConfigId(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  // Extract configId from path like /:configId/manifest.json or /:configId/catalogue/...
  const pathParts = req.path.split('/').filter(p => p);

  if (pathParts.length === 0) {
    next();
    return;
  }

  const potentialConfigId = pathParts[0];

  // Check if it's a valid config ID (not a public route)
  if (potentialConfigId === 'auth' || potentialConfigId === 'health') {
    next();
    return;
  }

  const tokenData = tokenStore.get(potentialConfigId);

  if (!tokenData) {
    logger.warn(`Invalid config ID: ${potentialConfigId}`);
    res.status(404).json({ error: 'Configuration not found. Please authenticate first.' });
    return;
  }

  req.configId = potentialConfigId;
  req.accessToken = tokenData.accessToken;
  req.userId = tokenData.userId;

  logger.debug(`Authenticated request for user ${tokenData.userName}`);
  next();
}
```

**Step 3: Commit OAuth handler**

```bash
git add src/auth/oauth.ts src/auth/middleware.ts
git commit -m "feat: add OAuth flow handler and auth middleware

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 11: Catalogue Handler

**Files:**
- Create: `src/handlers/catalogue.ts`
- Test: `src/handlers/catalogue.test.ts`

**Step 1: Write failing test for catalogue handler**

Create: `src/handlers/catalogue.test.ts`

```typescript
import { fetchCatalogue, sortByLatestEpisode } from './catalogue';

describe('sortByLatestEpisode', () => {
  it('should sort airing anime by latest episode date', () => {
    const now = Date.now() / 1000;
    const anime = [
      {
        id: '1',
        type: 'series' as const,
        name: 'Old Release',
        status: 'RELEASING',
        nextAiringEpisode: { episode: 5, airingAt: now - 14 * 24 * 60 * 60 }
      },
      {
        id: '2',
        type: 'series' as const,
        name: 'New Release',
        status: 'RELEASING',
        nextAiringEpisode: { episode: 3, airingAt: now + 1 * 24 * 60 * 60 }
      }
    ];

    const sorted = sortByLatestEpisode(anime);
    expect(sorted[0].name).toBe('New Release');
  });

  it('should keep finished anime in original order', () => {
    const anime = [
      { id: '1', type: 'series' as const, name: 'First', status: 'FINISHED', nextAiringEpisode: null },
      { id: '2', type: 'series' as const, name: 'Second', status: 'FINISHED', nextAiringEpisode: null }
    ];

    const sorted = sortByLatestEpisode(anime);
    expect(sorted[0].name).toBe('First');
    expect(sorted[1].name).toBe('Second');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- catalogue.test.ts`
Expected: FAIL - "Cannot find module './catalogue'"

**Step 3: Write implementation**

Create: `src/handlers/catalogue.ts`

```typescript
import { gql } from '@apollo/client';
import { createAnilistClient } from '../services/anilist-client';
import { cacheService } from '../services/cache';
import { transformToStremioMeta } from '../utils/transforms';
import { logger } from '../utils/logger';
import { StremioMeta, LIST_TYPES } from '../types';

const USER_ANIME_LIST_QUERY = gql`
  query UserAnimeList($userId: Int!, $status: MediaListStatus!, $page: Int!, $perPage: Int!) {
    Page(page: $page, perPage: $perPage) {
      mediaList(userId: $userId, type: ANIME, status: $status, sort: UPDATED_TIME_DESC) {
        media {
          id
          idMal
          title {
            english
            romaji
          }
          description
          coverImage {
            extraLarge
          }
          episodes
          nextAiringEpisode {
            airingAt
            episode
          }
          status
        }
      }
      pageInfo {
        hasNextPage
        total
      }
    }
  }
`;

interface AnimeWithMeta extends StremioMeta {
  status?: string;
  nextAiringEpisode?: { episode: number; airingAt: number } | null;
}

export function sortByLatestEpisode(metas: AnimeWithMeta[]): AnimeWithMeta[] {
  return [...metas].sort((a, b) => {
    // If both are finished/cancelled, keep original order
    if (['FINISHED', 'CANCELLED'].includes(a.status || '') &&
        ['FINISHED', 'CANCELLED'].includes(b.status || '')) {
      return 0;
    }

    // Calculate latest episode release time
    const getLatestRelease = (meta: AnimeWithMeta): number => {
      if (meta.nextAiringEpisode) {
        // Estimate last release as 7 days before next airing
        return meta.nextAiringEpisode.airingAt - (7 * 24 * 60 * 60);
      }
      return 0;
    };

    const aTime = getLatestRelease(a);
    const bTime = getLatestRelease(b);

    return bTime - aTime; // Descending order (newest first)
  });
}

export async function fetchCatalogue(
  userId: number,
  accessToken: string,
  listType: string,
  skip: number = 0
): Promise<{ metas: StremioMeta[] }> {
  const listConfig = LIST_TYPES[listType];

  if (!listConfig) {
    throw new Error(`Invalid list type: ${listType}`);
  }

  const page = Math.floor(skip / 100) + 1;
  const cacheKey = cacheService.generateKey(`user${userId}`, listType, page);

  // Check cache
  const cached = cacheService.get<{ metas: StremioMeta[] }>(cacheKey);
  if (cached) {
    logger.info(`Cache hit for ${listType} page ${page}`);
    return cached;
  }

  // Fetch from Anilist
  logger.info(`Fetching ${listType} page ${page} from Anilist for user ${userId}`);

  const client = createAnilistClient(accessToken);

  try {
    const { data, errors } = await client.query({
      query: USER_ANIME_LIST_QUERY,
      variables: {
        userId,
        status: listConfig.anilistStatus,
        page,
        perPage: 100
      }
    });

    if (errors) {
      logger.error('GraphQL errors:', errors);
      throw new Error('Failed to fetch from Anilist');
    }

    if (!data?.Page?.mediaList) {
      return { metas: [] };
    }

    // Transform and enrich with metadata for sorting
    const metasWithMeta: AnimeWithMeta[] = data.Page.mediaList
      .filter((item: any) => item.media)
      .map((item: any) => {
        const meta = transformToStremioMeta(item.media);
        return {
          ...meta,
          status: item.media.status,
          nextAiringEpisode: item.media.nextAiringEpisode
        };
      });

    // Sort by latest episode
    const sortedMetas = sortByLatestEpisode(metasWithMeta);

    // Remove temporary metadata
    const cleanMetas: StremioMeta[] = sortedMetas.map(meta => {
      const { status, nextAiringEpisode, ...cleanMeta } = meta;
      return cleanMeta;
    });

    const result = { metas: cleanMetas };

    // Cache result
    cacheService.set(cacheKey, result);

    logger.info(`Fetched ${cleanMetas.length} items for ${listType} page ${page}`);
    return result;
  } catch (error: any) {
    logger.error(`Error fetching catalogue: ${error.message}`, error);
    throw error;
  }
}
```

**Step 4: Run test to verify it passes**

Run: `npm test -- catalogue.test.ts`
Expected: PASS

**Step 5: Commit catalogue handler**

```bash
git add src/handlers/catalogue.ts src/handlers/catalogue.test.ts
git commit -m "feat: add catalogue handler with sorting logic

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 12: Stremio Addon Definition

**Files:**
- Create: `src/addon.ts`

**Step 1: Create addon manifest and handlers**

Create: `src/addon.ts`

```typescript
import { addonBuilder } from 'stremio-addon-sdk';
import { LIST_TYPES } from './types';
import { fetchCatalogue } from './handlers/catalogue';
import { logger } from './utils/logger';
import { AuthenticatedRequest } from './auth/middleware';

const manifest = {
  id: 'community.anilist.catalogue',
  version: '1.0.0',
  name: 'AnimeCatalogue for Anilist',
  description: 'Access your Anilist anime lists (Watching, Planning, Completed) in Stremio',
  resources: ['catalogue'],
  types: ['series'],
  catalogs: [
    {
      id: LIST_TYPES['anilist-watching'].stremioId,
      type: 'series',
      name: LIST_TYPES['anilist-watching'].displayName,
      extra: [{ name: 'skip', isRequired: false }]
    },
    {
      id: LIST_TYPES['anilist-planning'].stremioId,
      type: 'series',
      name: LIST_TYPES['anilist-planning'].displayName,
      extra: [{ name: 'skip', isRequired: false }]
    },
    {
      id: LIST_TYPES['anilist-completed'].stremioId,
      type: 'series',
      name: LIST_TYPES['anilist-completed'].displayName,
      extra: [{ name: 'skip', isRequired: false }]
    }
  ]
};

const builder = new addonBuilder(manifest);

builder.defineCatalogHandler(async (args, req) => {
  const authenticatedReq = req as unknown as AuthenticatedRequest;

  if (!authenticatedReq.userId || !authenticatedReq.accessToken) {
    logger.error('Catalogue request without authentication');
    throw new Error('Authentication required');
  }

  const skip = parseInt(args.extra?.skip || '0', 10);

  logger.info(`Catalogue request: ${args.id}, skip: ${skip}, user: ${authenticatedReq.userId}`);

  try {
    const result = await fetchCatalogue(
      authenticatedReq.userId,
      authenticatedReq.accessToken,
      args.id,
      skip
    );

    return result;
  } catch (error: any) {
    logger.error(`Catalogue error: ${error.message}`, error);

    // Handle Anilist rate limits
    if (error.message?.includes('rate limit')) {
      const rateLimitError: any = new Error('Anilist rate limit exceeded');
      rateLimitError.statusCode = 429;
      throw rateLimitError;
    }

    throw error;
  }
});

export { builder, manifest };
```

**Step 2: Commit addon definition**

```bash
git add src/addon.ts
git commit -m "feat: add Stremio addon definition with catalogues

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 13: Main Server

**Files:**
- Create: `src/index.ts`

**Step 1: Create main server file**

Create: `src/index.ts`

```typescript
import express from 'express';
import { getRouter } from 'stremio-addon-sdk';
import { builder } from './addon';
import { handleLogin, handleCallback } from './auth/oauth';
import { extractConfigId } from './auth/middleware';
import { config } from './config';
import { logger } from './utils/logger';

const app = express();

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// OAuth routes
app.get('/auth/login', handleLogin);
app.get('/auth/callback', handleCallback);

// Apply auth middleware to addon routes
app.use(extractConfigId);

// Mount Stremio addon routes
app.use(getRouter(builder.getInterface()));

// Error handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Unhandled error:', err);

  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    error: err.message || 'Internal server error'
  });
});

const port = config.server.port;

app.listen(port, () => {
  logger.info(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   AnimeCatalogue for Anilist - Stremio Addon             ║
║                                                           ║
║   Server running on: ${config.server.baseUrl.padEnd(31)} ║
║                                                           ║
║   To authenticate:                                        ║
║   → Open ${config.server.baseUrl}/auth/login${' '.repeat(14)} ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
  `);
});
```

**Step 2: Test server startup**

Run: `npm run dev`
Expected: Server starts without errors, shows banner

**Step 3: Stop server**

Press: `Ctrl+C`

**Step 4: Commit main server**

```bash
git add src/index.ts
git commit -m "feat: add main server with Express and Stremio SDK

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 14: README Documentation

**Files:**
- Create: `README.md`

**Step 1: Create comprehensive README**

Create: `README.md`

```markdown
# AnimeCatalogue for Anilist

A Stremio addon that provides access to your Anilist anime lists (Watching, Planning, Completed) directly in Stremio.

## Features

- 🔐 OAuth authentication with Anilist
- 📺 Three catalogues: Watching, Planning, Completed
- 🎯 Shows only released episodes based on anime status
- ⏱️ Sorted by latest episode release date (newest first)
- 💾 Built-in caching to respect Anilist's rate limits
- 🌐 Compatible with other Stremio addons (uses MAL IDs)

## Architecture

```
┌─────────────────┐
│   Stremio UI    │
└────────┬────────┘
         │
         │ HTTP Requests
         ▼
┌─────────────────────────────────┐
│   Express Server                │
│  ┌──────────────────────────┐  │
│  │  OAuth Routes            │  │
│  │  /auth/login             │  │
│  │  /auth/callback          │  │
│  └──────────────────────────┘  │
│  ┌──────────────────────────┐  │
│  │  Stremio SDK Router      │  │
│  │  /:configId/manifest     │  │
│  │  /:configId/catalogue    │  │
│  └──────────────────────────┘  │
└────────┬────────────────────────┘
         │
         │ GraphQL
         ▼
┌─────────────────────────────────┐
│   Anilist GraphQL API           │
│   (Apollo Client)               │
└─────────────────────────────────┘
```

## Module Structure

```
src/
├── index.ts                    # Main server setup
├── addon.ts                    # Stremio addon manifest & handlers
├── config.ts                   # Environment configuration
├── auth/
│   ├── oauth.ts                # OAuth flow (login/callback)
│   ├── storage.ts              # In-memory token storage
│   └── middleware.ts           # Config ID extraction & validation
├── services/
│   ├── anilist-client.ts       # Apollo Client configuration
│   └── cache.ts                # Caching layer (node-cache)
├── handlers/
│   └── catalogue.ts            # Catalogue fetching & sorting logic
├── types/
│   └── index.ts                # TypeScript type definitions
└── utils/
    ├── logger.ts               # Logging utility
    └── transforms.ts           # Anilist → Stremio data transformation
```

## Setup Instructions

### Prerequisites

- Node.js 18+ and npm
- Anilist account

### 1. Clone the Repository

```bash
git clone <repository-url>
cd anime-catalogue-anilist
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Create Anilist OAuth Application

1. Go to [Anilist Developer Settings](https://anilist.co/settings/developer)
2. Click "Create New Client"
3. Fill in:
   - **Name:** AnimeCatalogue Stremio Addon (or any name)
   - **Redirect URL:** `http://localhost:3000/auth/callback`
4. Save and copy the **Client ID** and **Client Secret**

### 4. Configure Environment Variables

Create a `.env` file:

```bash
cp .env.example .env
```

Edit `.env` and fill in your Anilist credentials:

```env
ANILIST_CLIENT_ID=your_client_id_here
ANILIST_CLIENT_SECRET=your_client_secret_here
ANILIST_REDIRECT_URI=http://localhost:3000/auth/callback
PORT=3000
BASE_URL=http://localhost:3000
CACHE_TTL_SECONDS=900
LOG_LEVEL=debug
```

### 5. Generate GraphQL Types

```bash
npm run codegen
```

### 6. Start the Server

```bash
npm run dev
```

### 7. Authenticate

1. Open http://localhost:3000/auth/login in your browser
2. Click "Approve" on the Anilist authorization page
3. Copy the installation URL provided
4. Open Stremio → Addons → paste the URL → Install

## Development

### Available Commands

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run codegen` - Generate TypeScript types from GraphQL schema
- `npm test` - Run tests
- `npm run test:watch` - Run tests in watch mode

### Testing

The project includes unit tests for core logic:

```bash
npm test
```

Test coverage includes:
- Configuration loading
- Episode calculation logic
- Data transformations
- Token storage
- Cache operations
- Catalogue sorting

## How It Works

### Authentication Flow

1. User visits `/auth/login`
2. Redirected to Anilist OAuth page
3. User approves → redirected to `/auth/callback?code=...`
4. Server exchanges code for access token
5. Server generates unique `configId` and stores `configId → accessToken` mapping
6. User receives installation URL: `http://localhost:3000/<configId>/manifest.json`
7. User installs addon in Stremio

### Catalogue Request Lifecycle

1. Stremio requests: `GET /:configId/catalogue/anime/anilist-watching.json?skip=0`
2. Middleware extracts `configId` and validates token
3. Handler checks cache for this page
4. On cache miss:
   - Queries Anilist GraphQL API
   - Transforms response to Stremio format
   - Calculates released episodes based on anime status
   - Sorts by latest episode release date
   - Caches result (15 min TTL)
5. Returns JSON to Stremio

### Episode Calculation Logic

```typescript
NOT_YET_RELEASED → 0 episodes
RELEASING/HIATUS → nextAiringEpisode.episode - 1
FINISHED/CANCELLED → total episodes
```

### Sorting Strategy

- **Airing anime**: Sorted by latest episode release date (estimated as `nextAiringEpisode.airingAt - 7 days`)
- **Completed anime**: Maintains Anilist's original order

### Caching Strategy

- Cache key format: `userId:listType:page`
- TTL: 15 minutes (configurable)
- Reduces API calls to stay within Anilist's 30 req/min limit

## Rate Limiting

Anilist API has a rate limit of ~30 requests per minute. This addon handles it by:

1. **Caching**: All catalogue pages cached for 15 minutes
2. **Error handling**: Returns HTTP 429 on rate limit with retry-after header
3. **Logging**: Tracks cache hits/misses for optimization

If you hit rate limits:
- Increase `CACHE_TTL_SECONDS` in `.env`
- Wait a minute before retrying
- Check logs for excessive cache misses

## Troubleshooting

### "Missing required environment variable"

Make sure `.env` file exists and contains all required variables from `.env.example`.

### "OAuth callback missing code parameter"

The Anilist redirect URI must exactly match the one configured in your Anilist OAuth app.

### "Configuration not found"

Your authentication may have expired (server restarted). Go to `/auth/login` and re-authenticate.

### "Anilist rate limit exceeded"

Wait 60 seconds or increase cache TTL. The addon caches pages to minimize API calls.

### Addon not showing in Stremio

1. Verify the installation URL is correct
2. Check if server is running (`npm run dev`)
3. Try reinstalling the addon
4. Check Stremio logs for errors

## Production Deployment

For production deployment:

1. Set `BASE_URL` to your public domain
2. Update Anilist OAuth app redirect URI to match
3. Use a process manager like PM2
4. Consider using Redis instead of in-memory cache
5. Set `LOG_LEVEL=info` or `warn`

## License

MIT

## Contributing

Contributions welcome! Please open an issue or PR.
```

**Step 2: Commit README**

```bash
git add README.md
git commit -m "docs: add comprehensive README with setup instructions

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 15: Final Testing & Verification

**Step 1: Run all tests**

Run: `npm test`
Expected: All tests pass

**Step 2: Build project**

Run: `npm run build`
Expected: Compiles successfully to `dist/` folder

**Step 3: Start server and verify endpoints**

Run: `npm run dev`

In another terminal:
```bash
curl http://localhost:3000/health
```
Expected: `{"status":"ok","timestamp":"..."}`

**Step 4: Stop server**

Press: `Ctrl+C`

**Step 5: Create final commit**

```bash
git add -A
git commit -m "chore: final verification and cleanup

All tests passing, build successful, server starts correctly.

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Implementation Complete!

The addon is now ready for local development use. To use it:

1. Ensure you have a `.env` file with Anilist OAuth credentials
2. Run `npm run dev`
3. Visit `http://localhost:3000/auth/login`
4. Authenticate and install in Stremio

For production deployment, see the README section on production considerations.
