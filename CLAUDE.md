# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A Stremio addon that provides access to Anilist anime lists (Watching, Planning, Completed). Uses OAuth authentication, GraphQL for data fetching, and implements a per-user configuration system where each user gets a unique config ID after authentication.

## Development Commands

```bash
# Development (with hot reload)
npm run dev

# Build for production
npm run build

# Start production server
npm run start

# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Generate TypeScript types from GraphQL schema
npm run codegen
```

**IMPORTANT:** After modifying any `.graphql` files or the GraphQL schema (`graphql/schema.graphql`), you MUST run `npm run codegen` to regenerate TypeScript types in `src/generated/graphql.ts`.

## Architecture

### Request Flow

```
User → /auth/login → Anilist OAuth → /auth/callback
→ Generate configId → Store (configId → accessToken + userId)
→ User receives installation URL: /{configId}/manifest.json
→ Stremio requests: /{configId}/catalogue/anime/{listType}.json
→ Middleware extracts configId, validates token, sets AsyncLocalStorage context
→ Stremio SDK handler gets context from AsyncLocalStorage
→ Fetch from cache or Anilist GraphQL API
→ Transform data (query database for IMDB/Kitsu/MAL IDs)
→ Return transformed data to Stremio
```

### Authentication Pattern (CRITICAL)

This addon uses a **unique authentication pattern** that differs from typical JWT/session-based auth:

1. **Config ID System**: Each authenticated user gets a unique `configId` (UUID)
2. **In-Memory Token Storage**: `configId` maps to `{accessToken, userId, userName}` in memory (`src/auth/storage.ts`)
3. **AsyncLocalStorage Context**: Since Stremio SDK handlers don't receive Express `req`/`res`, authentication context is passed via Node's `AsyncLocalStorage`

**Flow:**
- Middleware (`src/auth/middleware.ts`): Extracts `configId` from route param → validates token → calls `setRequestContext()`
- Handlers (`src/addon.ts`): Call `getRequestContext()` to access `{configId, userId, accessToken}`

**Why this matters:** When adding new handlers or modifying auth logic, you MUST use this AsyncLocalStorage pattern. Direct access to Express req/res is not available in Stremio SDK handlers.

### Module Structure

- `src/index.ts` - Express server setup, routes, error handling
- `src/addon.ts` - Stremio addon manifest, catalogue/meta handlers
- `src/config.ts` - Environment variable validation and configuration
- `src/auth/`
  - `oauth.ts` - OAuth login/callback flow
  - `storage.ts` - In-memory token storage (configId → token mapping)
  - `middleware.ts` - Extracts configId, validates auth
  - `context.ts` - AsyncLocalStorage for request context (IMPORTANT!)
- `src/services/`
  - `anilist-client.ts` - Apollo Client setup for Anilist GraphQL
  - `cache.ts` - Node-cache wrapper (15min TTL)
  - `database.ts` - Anime ID mapping database service (SQLite)
- `src/handlers/`
  - `catalogue.ts` - Fetches and sorts anime lists
  - `meta.ts` - Fetches individual anime metadata
- `src/utils/`
  - `transforms.ts` - Anilist → Stremio data transformation
  - `logger.ts` - Logging utility
- `src/types/index.ts` - TypeScript type definitions
- `src/queries/*.graphql` - GraphQL queries
- `src/generated/graphql.ts` - Auto-generated types (DO NOT EDIT MANUALLY)
- `data/anime_mappings.db` - Anime ID mappings database (checked into git)

## Key Implementation Details

### Anime ID Format and Mapping Database

The addon supports multiple anime ID formats for **cross-addon compatibility** in Stremio:

**Priority Order (for maximum compatibility):**
1. `tt{id}` - IMDB ID (best compatibility with general video addons)
2. `kitsu:{id}` - Kitsu ID (standard anime addon format)
3. `mal-{id}` - MyAnimeList ID (fallback for anime without IMDB/Kitsu)
4. `anilist-{id}` - Anilist ID (final fallback)

**Database Service (`src/services/database.ts`):**
- Uses SQLite database (`data/anime_mappings.db`) from [Otaku Mappings](https://github.com/Goldenfreddy0703/Otaku-Mappings)
- Provides `getAnimeMapping(anilistId)` to look up IMDB, Kitsu, and MAL IDs
- Initialized on server startup via `initDatabase()` in `src/index.ts`
- Database is checked into git for deployment reliability

**Key Functions:**
- `formatAnimeId()` in `src/utils/transforms.ts` - Converts Anilist ID to best available format using database lookup
- `parseAnimeId()` in `src/utils/transforms.ts` - Parses any ID format and performs reverse lookup to find Anilist ID
- Both functions use database queries to enable bidirectional mapping

**Episode ID Format:**
- Format: `{animeId}:{season}:{episode}`
- Example: `tt4508902:1:5` (IMDB), `kitsu:10740:1:5`, `mal-30276:1:5`, `anilist-21:1:5`

**Database Updates:**
The database is automatically updated every 2 days via GitHub Actions (`.github/workflows/update-database.yml`). The workflow:
- Downloads the latest database from Otaku Mappings
- Creates a PR if changes are detected
- Can be triggered manually from the Actions tab

To manually update the mapping database:
```bash
curl -L https://github.com/Goldenfreddy0703/Otaku-Mappings/raw/main/anime_mappings.db -o data/anime_mappings.db
```

### Episode Calculation Logic

Episodes shown depend on anime status (`src/utils/transforms.ts:calculateReleasedEpisodes()`):
- `NOT_YET_RELEASED` → 0 episodes
- `RELEASING/HIATUS` → `nextAiringEpisode.episode - 1`
- `FINISHED/CANCELLED` → total episodes

### Sorting Strategy

Catalogue sorting (`src/handlers/catalogue.ts:sortByLatestEpisode()`):
- **Airing anime**: Sorted by latest episode release date (estimated as `nextAiringEpisode.airingAt - 7 days`)
- **Completed/Cancelled anime**: Maintains original Anilist order (no re-sorting)

### Caching

- Cache key format: `user{userId}:{listType}:page{page}`
- TTL: 15 minutes (configurable via `CACHE_TTL_SECONDS` in `.env`)
- Implemented in `src/services/cache.ts`
- Critical for staying within Anilist's rate limit (~30 req/min)

### GraphQL Type Generation

The project uses `@graphql-codegen/cli` to generate TypeScript types from GraphQL schema and queries:
1. Schema: `graphql/schema.graphql` (Anilist GraphQL schema)
2. Queries: `src/queries/*.graphql`
3. Generated types: `src/generated/graphql.ts`
4. Configuration: `codegen.yml`

**When adding new GraphQL queries:**
1. Create `.graphql` file in `src/queries/`
2. Run `npm run codegen`
3. Import generated types from `src/generated/graphql`

## Environment Configuration

Required variables (see `.env.example`):
- `ANILIST_CLIENT_ID` - Anilist OAuth app client ID
- `ANILIST_CLIENT_SECRET` - Anilist OAuth app secret
- `ANILIST_REDIRECT_URI` - OAuth callback URL (e.g., `http://localhost:3000/auth/callback`)
- `PORT` - Server port (default: 3000)
- `BASE_URL` - Public base URL (e.g., `http://localhost:3000`)
- `CACHE_TTL_SECONDS` - Cache TTL in seconds (default: 900)
- `LOG_LEVEL` - Logging level: debug, info, warn, error (default: debug)

Configuration is validated on startup in `src/config.ts`. Missing required variables will cause the server to fail on startup.

## Testing

Test files are colocated with source files (`*.test.ts`). Core logic is tested:
- Configuration loading (`src/config.test.ts`)
- Episode calculation (`src/utils/transforms.test.ts`)
- Token storage (`src/auth/storage.test.ts`)
- Cache operations (`src/services/cache.test.ts`)
- Catalogue sorting (`src/handlers/catalogue.test.ts`)

When adding new logic, prefer unit tests for:
- Data transformations
- Business logic (episode calculation, sorting)
- Utility functions

## Common Tasks

### Adding a New Catalogue Type

1. Update `LIST_TYPES` in `src/types/index.ts`
2. Add new catalog entry in `src/addon.ts` manifest
3. Ensure `fetchCatalogue()` handles the new type
4. Test with authentication flow

### Modifying GraphQL Queries

1. Edit/add `.graphql` file in `src/queries/`
2. Run `npm run codegen` to regenerate types
3. Update handler code to use new fields
4. Update tests if data shape changed

### Debugging Authentication Issues

Common issues:
- **"Configuration not found"**: Token expired (server restarted) or invalid configId → re-authenticate at `/auth/login`
- **"Missing authentication context"**: AsyncLocalStorage not set → check middleware ordering in `src/index.ts`
- **Rate limits**: Increase `CACHE_TTL_SECONDS` or wait 60 seconds

Check logs for:
- `Authenticated request for user {userName}` (successful auth)
- `Cache hit for {listType} page {page}` (cache working)
- `Invalid config ID: {configId}` (auth failure)

### Working with AsyncLocalStorage

When adding new handlers that need authentication:

```typescript
// In handler (e.g., src/addon.ts)
const context = getRequestContext();
if (!context) {
  throw new Error('Authentication required');
}
const { userId, accessToken } = context;
```

The middleware (`src/auth/middleware.ts`) MUST run before handlers to populate the context.
