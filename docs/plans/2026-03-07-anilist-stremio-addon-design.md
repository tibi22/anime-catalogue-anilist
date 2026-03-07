# AnimeCatalogue for Anilist - Stremio Addon Design

**Date:** 2026-03-07
**Status:** Approved

## Overview

A Stremio addon that provides users access to their Anilist anime lists (Watching, Planning, Completed) as catalogues within Stremio. The addon integrates with the Anilist GraphQL API using OAuth authentication and displays anime metadata including title, description, poster, and released episode count.

## Goals

- Provide Anilist list integration for Stremio users
- Support catalogue browsing for Watching, Planning, and Completed lists
- Show only released episodes based on anime status
- Sort entries by latest episode release date (newest first)
- Handle Anilist API rate limits (30 req/min) with caching
- Expose Anilist API errors to users via HTTP status codes
- Maintain clean, reviewable code architecture

## Architecture Overview

### Technology Stack

- **Runtime:** Node.js with TypeScript
- **Addon Framework:** Stremio Addon SDK
- **Web Server:** Express (for OAuth routes)
- **GraphQL Client:** Apollo Client with code generation
- **Caching:** node-cache (in-memory with TTL)
- **Authentication:** OAuth 2.0 flow with Anilist

### System Components

The addon consists of:

1. **Stremio Addon Endpoints** - Manifest and catalogue handlers (SDK-managed)
2. **OAuth Flow Endpoints** - Login and callback routes (Express)
3. **Token Storage** - In-memory map: `configId -> accessToken`
4. **GraphQL Client** - Apollo Client with Anilist schema
5. **Cache Layer** - TTL-based caching (15 min) to respect rate limits

### User-Scoped Configuration

Each user gets a unique configuration URL containing their auth token reference. When users install the addon, Stremio uses URLs like:
```
http://localhost:3000/<configId>/manifest.json
```

This allows the addon to serve personalized catalogues for each authenticated user.

## Data Flow

### Authentication Flow

1. User visits `/auth/login` → redirected to Anilist OAuth page
2. User authorizes → Anilist redirects to `/auth/callback?code=...`
3. Server exchanges authorization code for access token
4. Server generates unique `configId`, stores mapping: `configId -> accessToken`
5. Server returns Stremio install URL: `http://localhost:3000/<configId>/manifest.json`
6. User installs addon in Stremio using that URL

### Catalogue Request Flow

1. Stremio requests: `GET /:configId/catalogue/anime/anilist-watching.json?skip=0`
2. Extract `configId` from URL → lookup access token
3. Extract list type (`watching`, `planning`, `completed`) and pagination (`skip`)
4. Check cache: `cache.get(configId:listType:page)`
5. On cache miss:
   - Query Anilist GraphQL API with Apollo Client using access token
   - Transform Anilist response to Stremio meta objects
   - Calculate released episode count based on anime status
   - Sort by latest episode release date (most recent first)
   - Cache result with 15-min TTL
6. Return Stremio-formatted JSON response

### Error Handling

- No configId or invalid configId → **404 Not Found**
- Anilist API rate limit (429) → **429 Too Many Requests** with retry-after header
- Anilist API errors (400, 500) → Corresponding HTTP error code
- Network failures → **502 Bad Gateway**
- All errors logged with context (configId, list type, timestamp)

## GraphQL Schema & Data Transformation

### Anilist GraphQL Queries

**1. User Lists Query**

Fetches anime from user's lists with pagination:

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

**2. Viewer Query**

Gets authenticated user's ID:

```graphql
query Viewer {
  Viewer {
    id
    name
  }
}
```

### Data Transformation

**Anilist Media → Stremio Meta:**

| Anilist Field | Stremio Field | Notes |
|--------------|---------------|-------|
| `idMal` | `id` | MyAnimeList ID for compatibility with other addons |
| `title.english \|\| title.romaji` | `name` | Prefer English title |
| `description` | `description` | HTML stripped |
| `coverImage.extraLarge` | `poster` | Image URL |
| - | `type` | Always `"series"` |

### Released Episodes Calculation

Logic based on anime status:

```typescript
function calculateReleasedEpisodes(media: AnilistMedia): number {
  switch (media.status) {
    case 'NOT_YET_RELEASED':
      return 0;
    case 'RELEASING':
    case 'HIATUS':
      return media.nextAiringEpisode
        ? media.nextAiringEpisode.episode - 1
        : media.episodes ?? 0;
    case 'FINISHED':
    case 'CANCELLED':
      return media.episodes ?? 0;
    default:
      return 0;
  }
}
```

### Sorting Strategy

- **Completed anime** (`FINISHED`, `CANCELLED`): Use Anilist's `UPDATED_TIME_DESC` sorting
- **Airing anime** (`RELEASING`, `HIATUS`): Sort by latest episode release date
  - Calculate from: `nextAiringEpisode.airingAt - 7 days` (weekly episode assumption)
  - Fall back to updated time if no airing data
- **Not yet released**: Use Anilist sorting

### Pagination

- Stremio sends `skip` parameter (e.g., `skip=0`, `skip=100`)
- Convert to Anilist page: `page = Math.floor(skip / 100) + 1, perPage = 100`
- Cache each page separately with key: `${configId}:${listType}:${page}`

## File Structure

```
anime-catalogue-anilist/
├── src/
│   ├── index.ts                    # Server setup, Express + Stremio SDK integration
│   ├── addon.ts                    # Stremio addon manifest builder & route handlers
│   ├── config.ts                   # Environment variables, constants
│   ├── auth/
│   │   ├── oauth.ts                # OAuth login/callback handlers, token exchange
│   │   ├── storage.ts              # In-memory token storage (Map)
│   │   └── middleware.ts           # Extract & validate configId from path
│   ├── services/
│   │   ├── anilist-client.ts       # Apollo Client setup, GraphQL schema codegen
│   │   ├── anilist-queries.ts      # GraphQL query definitions
│   │   └── cache.ts                # node-cache wrapper with TTL config
│   ├── handlers/
│   │   └── catalogue.ts            # Catalogue logic, transformation, sorting
│   ├── types/
│   │   └── index.ts                # Custom TypeScript types
│   └── utils/
│       ├── logger.ts               # Logging utility
│       └── transforms.ts           # Anilist → Stremio transformation functions
├── graphql/
│   └── schema.graphql              # Anilist GraphQL schema for codegen
├── package.json
├── tsconfig.json
├── .env.example
├── .gitignore
└── README.md                       # Architecture docs, setup instructions
```

## Module Responsibilities

| Module | Responsibility |
|--------|----------------|
| **index.ts** | Express server setup, mounts Stremio SDK router and OAuth routes |
| **addon.ts** | Creates Stremio addon builder, defines manifest with catalogs, registers handlers |
| **config.ts** | Loads environment variables, exports configuration constants |
| **auth/oauth.ts** | Handles OAuth flow, exchanges code for token with Anilist API |
| **auth/storage.ts** | Simple Map-based storage, generates random configIds |
| **auth/middleware.ts** | Extracts configId from URL, attaches access token to request context |
| **services/anilist-client.ts** | Creates Apollo Client instance with auth link |
| **services/anilist-queries.ts** | GraphQL query definitions for Anilist API |
| **services/cache.ts** | Wraps node-cache, provides get/set with configId-based keys |
| **handlers/catalogue.ts** | Main business logic - fetches, transforms, sorts, paginates |
| **utils/transforms.ts** | Pure functions for converting Anilist objects to Stremio metas |
| **utils/logger.ts** | Centralized logging configuration |

## Configuration & Setup

### Environment Variables

```env
# Anilist OAuth
ANILIST_CLIENT_ID=<your_client_id>
ANILIST_CLIENT_SECRET=<your_client_secret>
ANILIST_REDIRECT_URI=http://localhost:3000/auth/callback

# Server
PORT=3000
BASE_URL=http://localhost:3000

# Cache
CACHE_TTL_SECONDS=900  # 15 minutes

# Logging
LOG_LEVEL=debug
```

### Anilist OAuth App Setup

For local development:

1. Go to Anilist Settings → Developer
2. Create new OAuth application
3. Set redirect URI to `http://localhost:3000/auth/callback`
4. Copy Client ID and Client Secret to `.env` file

### Development Workflow

1. Create/clone the `anime-catalogue-anilist` folder
2. Run `npm install` to install dependencies
3. Create `.env` file with Anilist OAuth credentials
4. Run `npm run codegen` to generate TypeScript types from GraphQL schema
5. Run `npm run dev` to start development server with hot reload
6. Navigate to `http://localhost:3000/auth/login` to authenticate
7. After OAuth, copy the install URL and add addon to Stremio

### Key Dependencies

- `stremio-addon-sdk` - Addon framework
- `express` - Web server
- `@apollo/client` - GraphQL client
- `graphql` - GraphQL core
- `@graphql-codegen/cli` - TypeScript codegen
- `@graphql-codegen/typescript` - TypeScript types generator
- `@graphql-codegen/typescript-operations` - Operation types
- `node-cache` - In-memory caching
- `dotenv` - Environment variable management
- TypeScript, ts-node, nodemon for development

## Testing Strategy

### Unit Tests

Focus on critical business logic:
- Transform functions (Anilist → Stremio conversion)
- Episode calculation logic based on status
- Sorting logic for different anime statuses
- Cache key generation

### Integration Tests

- Apollo Client queries with mocked GraphQL responses
- Catalogue handler with mocked Anilist client
- OAuth flow with mocked token exchange

### Manual Testing

- OAuth authentication flow
- Stremio addon installation
- Catalogue browsing in Stremio
- Pagination behavior
- Rate limit handling

**Test Framework:** Jest or Vitest

## Implementation Considerations

### Performance

- Cache entire pages (100 items) to minimize API calls
- Cache key format: `${configId}:${listType}:${page}`
- Consider request queue/throttling if rate limits become an issue
- Log cache hit/miss rates for optimization

### Error Scenarios

1. **Rate Limit (429)**: Return 429 with retry-after header, cache remains valid
2. **Invalid Token**: Clear from storage, return 401 to force re-authentication
3. **Missing MAL ID**: Skip item or use Anilist ID as fallback with warning log
4. **Network Timeout**: Retry once, then return 502

### Edge Cases

- Anime with no episodes data: Show as 0 episodes
- Anime with `nextAiringEpisode` but wrong episode number: Trust Anilist data
- User with empty lists: Return empty catalogue array
- Concurrent requests for same page: Cache handles deduplication

## README Documentation

The README.md should include:

1. **Project Overview** - What the addon does
2. **Architecture Diagram** - Visual representation of components
3. **Module Descriptions** - What each file/folder does
4. **Setup Instructions**:
   - Creating Anilist OAuth app
   - Environment variable configuration
   - Installing dependencies
5. **Development Commands**:
   - `npm run dev` - Start dev server
   - `npm run build` - Build for production
   - `npm run codegen` - Generate GraphQL types
   - `npm test` - Run tests
6. **How It Works**:
   - Authentication flow explanation
   - Catalogue request lifecycle
   - Caching strategy
7. **Rate Limiting Considerations** - How we handle Anilist's 30 req/min limit
8. **Troubleshooting** - Common issues and solutions

## Future Enhancements

Not in initial scope, but potential improvements:

- Persistent storage (Redis/database) for tokens
- Support for more list types (Paused, Dropped)
- Custom list ordering preferences
- Webhook support for real-time list updates
- Production deployment guide
- Docker containerization
- Rate limit queueing system

## Success Criteria

The addon is complete when:

1. Users can authenticate via Anilist OAuth
2. All three catalogues (Watching, Planning, Completed) are accessible
3. Metadata displays correctly with English titles preferred
4. Only released episodes are shown based on anime status
5. Entries are sorted by latest episode release date
6. Pagination works for lists over 100 entries
7. Caching reduces API calls and respects rate limits
8. Anilist API errors are properly exposed to users
9. Code is organized across multiple files for easy review
10. README clearly documents architecture and setup process
