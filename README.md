# AnimeCatalogue for Anilist

A Stremio addon that provides access to your Anilist anime lists (Watching, Planning, Completed) directly in Stremio.

## Features

- 🔐 OAuth authentication with Anilist
- 📺 Three catalogues: Watching, Planning, Completed
- 🎯 Shows only released episodes based on anime status
- ⏱️ Sorted by latest episode release date (newest first)
- 💾 Built-in caching to respect Anilist's rate limits
- 🌐 Cross-addon compatibility (supports IMDB, Kitsu, MAL, Anilist IDs)
- 🗃️ Anime ID mapping database for maximum compatibility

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
│   ├── cache.ts                # Caching layer (node-cache)
│   └── database.ts             # Anime ID mapping database (SQLite)
├── handlers/
│   └── catalogue.ts            # Catalogue fetching & sorting logic
├── types/
│   └── index.ts                # TypeScript type definitions
└── utils/
    ├── logger.ts               # Logging utility
    └── transforms.ts           # Anilist → Stremio data transformation
data/
└── anime_mappings.db           # Anime ID mappings (IMDB, Kitsu, MAL, Anilist)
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

## Anime ID Formats

This addon uses multiple ID formats to maximize compatibility with other Stremio addons:

### Priority Order

1. **IMDB** (`tt{id}`) - Best compatibility with general video addons
   - Example: `tt4508902` (One Punch Man)
   - Episode format: `tt4508902:1:5` (season 1, episode 5)

2. **Kitsu** (`kitsu:{id}`) - Standard anime addon format
   - Example: `kitsu:10740` (One Punch Man)
   - Episode format: `kitsu:10740:1:5`

3. **MyAnimeList** (`mal-{id}`) - Fallback for anime without IMDB/Kitsu
   - Example: `mal-30276` (One Punch Man)
   - Episode format: `mal-30276:1:5`

4. **Anilist** (`anilist-{id}`) - Final fallback
   - Example: `anilist-21` (One Punch Man)
   - Episode format: `anilist-21:1:5`

### ID Mapping Database

The addon uses the [Otaku Mappings](https://github.com/Goldenfreddy0703/Otaku-Mappings) database to map between different anime databases. This enables:
- Cross-addon compatibility in Stremio
- Support for multiple ID formats
- Automatic fallback when IDs are unavailable

### Updating the Database

To update the ID mappings database:

```bash
curl -L https://github.com/Goldenfreddy0703/Otaku-Mappings/raw/main/anime_mappings.db -o data/anime_mappings.db
npm run build
npm run start
```

The database is bundled with the addon and checked into git for reliability.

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
