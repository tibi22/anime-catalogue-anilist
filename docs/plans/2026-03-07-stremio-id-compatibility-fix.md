# Stremio ID Compatibility Fix

**Date:** 2026-03-07
**Status:** Approved
**Author:** Claude (via brainstorming session)

## Problem Statement

The addon currently uses MAL/Anilist-specific ID formats (`mal-{id}`, `anilist-{id}`), which prevents integration with other Stremio addons. When users view anime metadata, video streams from other addons don't appear because those addons use standard Stremio ID formats (IMDB `tt{id}` or Kitsu `kitsu:{id}`).

## Solution Overview

Implement a three-tier ID fallback system using the Otaku Mappings database:
1. **IMDB first** (`tt{id}`) - best compatibility with general Stremio addons
2. **Kitsu second** (`kitsu:{id}`) - standard anime addon format
3. **MAL third** (`mal-{id}`) - fallback for anime not in above databases
4. **Anilist last** (`anilist-{id}`) - final fallback

## Design Decisions

### ID Priority
**Choice:** IMDB → Kitsu → MAL → Anilist
**Rationale:** Maximizes compatibility with other Stremio addons while ensuring all anime remain accessible in catalogues.

### Episode Format
**Choice:** Always use season 1, format as `{animeId}:1:{episode}`
**Rationale:** Anime episodes are typically numbered sequentially (1-24) rather than by TV seasons. Using season 1 is simple and follows Stremio conventions.

### Mapping Database
**Choice:** Otaku Mappings (SQLite database, bundled in repo)
**Rationale:**
- Comprehensive coverage (aggregates 6 sources)
- Maps between MAL, Anilist, Kitsu, IMDB, and more
- SQLite format enables fast local queries
- No network calls required

### Integration Approach
**Choice:** Download and bundle `anime_mappings.db` in repo
**Rationale:** Simple, reliable, no startup delays. Database can be manually updated periodically as needed.

### Migration Strategy
**Choice:** No migration needed
**Rationale:** Addon is not yet released, so no existing users to migrate.

## Architecture

### Database Service

**New file:** `src/services/anime-mappings.ts`

```typescript
interface AnimeMappings {
  anilistId?: number;
  malId?: number;
  imdbId?: string;
  kitsuId?: number;
}

// Initialize SQLite connection (read-only)
function initDatabase(): Database | null

// Query mappings by Anilist or MAL ID
function getMappingsByAnilistId(anilistId: number): AnimeMappings | null
function getMappingsByMalId(malId: number): AnimeMappings | null

// Reverse lookup by IMDB or Kitsu ID
function getMappingsByImdbId(imdbId: string): AnimeMappings | null
function getMappingsByKitsuId(kitsuId: number): AnimeMappings | null
```

**Error handling:**
- Return `null` on query failures (never throw)
- Log errors but don't crash
- Graceful degradation if database missing

### ID Formatting Changes

**File:** `src/utils/transforms.ts`

**Update `formatAnimeId()`:**
```typescript
function formatAnimeId(media: { id: number; idMal: number | null }): string {
  // 1. Query database using Anilist ID or MAL ID
  const mappings = getMappingsByAnilistId(media.id) ||
                   (media.idMal ? getMappingsByMalId(media.idMal) : null);

  // 2. Apply priority: IMDB → Kitsu → MAL → Anilist
  if (mappings?.imdbId) return mappings.imdbId; // Already formatted as tt{id}
  if (mappings?.kitsuId) return `kitsu:${mappings.kitsuId}`;
  if (media.idMal) return `mal-${media.idMal}`;
  return `anilist-${media.id}`;
}
```

**Update `parseAnimeId()`:**
```typescript
interface ParsedAnimeId {
  type: 'mal' | 'anilist' | 'kitsu' | 'imdb';
  id: number | string;
  original: string;
  // Reverse-lookup fields for Anilist API queries:
  anilistId?: number;
  malId?: number;
}

function parseAnimeId(id: string): ParsedAnimeId {
  // Parse format (mal-, anilist-, kitsu:, tt)
  // For IMDB/Kitsu: query database for reverse lookup
  // Return ParsedAnimeId with anilistId/malId populated
}
```

**Update Kitsu parsing:**
- Change from `kitsu-{id}` to `kitsu:{id}` (colon separator)
- Query database to find Anilist/MAL IDs for API queries

### Episode ID Changes

**File:** `src/handlers/meta.ts` (line 127)

**Before:**
```typescript
id: `${animeId}:${i}`  // e.g., mal-30276:5
```

**After:**
```typescript
id: `${animeId}:1:${i}`  // e.g., tt4508902:1:5
```

Always use season 1 for all anime episodes.

### Reverse Lookup Flow

**Scenario:** Stremio requests `/{configId}/meta/series/tt4508902.json`

1. `parseAnimeId("tt4508902")` recognizes IMDB format
2. Query database: `getMappingsByImdbId("tt4508902")`
3. Returns `{anilistId: 21, malId: 30276, imdbId: "tt4508902", kitsuId: 10740}`
4. `meta.ts` uses `anilistId: 21` to query Anilist GraphQL API
5. Returns metadata with episodes formatted as `tt4508902:1:1`, `tt4508902:1:2`, etc.

## Error Handling

### Database Missing/Corrupted
- Log warning on startup
- Fallback to current behavior (MAL/Anilist IDs only)
- Don't crash server

### Anime Not in Database
- Expected for new/obscure anime
- Fallback to MAL ID or Anilist ID
- Log at debug level (not error)

### Reverse Lookup Failure
- IMDB/Kitsu ID not in database
- Return helpful error message
- Suggest re-authentication to refresh catalogue

### Database Query Errors
- Catch SQLite errors (locked database, invalid queries)
- Log error with context
- Return `null` from query functions

## Testing Strategy

### Database Service Tests (`src/services/anime-mappings.test.ts`)
- Database initialization (success and missing file)
- Query with known anime (all IDs present)
- Query with partial data (some IDs missing)
- Query with anime not in database (returns null)
- Error handling (database corruption)
- Use mocks for isolated tests

### ID Formatting Tests (extend `src/utils/transforms.test.ts`)
- IMDB priority: anime with IMDB → returns `tt{id}`
- Kitsu fallback: anime with Kitsu but no IMDB → returns `kitsu:{id}`
- MAL fallback: anime with MAL but no IMDB/Kitsu → returns `mal-{id}`
- Anilist fallback: anime with only Anilist → returns `anilist-{id}`
- Database failure → graceful fallback
- Mock database service

### Reverse Lookup Tests (extend `src/utils/transforms.test.ts`)
- Parse `tt123456` → IMDB type with Anilist/MAL IDs
- Parse `kitsu:10740` → Kitsu type with Anilist/MAL IDs
- Parse `mal-30276` → MAL type (no database needed)
- Parse `anilist-21` → Anilist type (no database needed)
- Database lookup failure → helpful error
- Mock database service

### Episode Format Tests
- Verify format `{animeId}:1:{episode}`
- Test with each ID type (IMDB, Kitsu, MAL, Anilist)

## Implementation Checklist

### Setup
- [ ] Download `anime_mappings.db` from [Otaku Mappings](https://github.com/Goldenfreddy0703/Otaku-Mappings)
- [ ] Create `data/` directory and place database file
- [ ] Install `better-sqlite3` and `@types/better-sqlite3`
- [ ] Update `.gitignore` if needed (ensure database is committed)

### New Files
- [ ] Create `src/services/anime-mappings.ts` (database service)
- [ ] Create `src/services/anime-mappings.test.ts` (tests)

### Modify Files
- [ ] Update `src/utils/transforms.ts`:
  - [ ] Update `formatAnimeId()` with database lookup
  - [ ] Update `parseAnimeId()` with reverse lookup
  - [ ] Update `ParsedAnimeId` interface
- [ ] Update `src/utils/transforms.test.ts` (extend tests)
- [ ] Update `src/handlers/meta.ts` (episode ID format)
- [ ] Update `package.json` (add better-sqlite3)

### Testing
- [ ] Run all tests to ensure backward compatibility
- [ ] Test with known anime (One Punch Man, Attack on Titan)
- [ ] Test with anime missing from database
- [ ] Test database error scenarios
- [ ] Manual test: verify streams appear from other addons

### Documentation
- [ ] Update README with new ID formats
- [ ] Document database update process

## Expected Outcomes

1. **Better compatibility:** Anime with IMDB IDs show streams from general Stremio addons
2. **Maintained coverage:** All anime remain accessible (even without IMDB IDs)
3. **Standard formats:** Follow Stremio conventions for episode IDs
4. **Graceful degradation:** System works even if database is missing

## Dependencies

- `better-sqlite3`: SQLite3 bindings for Node.js
- `@types/better-sqlite3`: TypeScript types
- Otaku Mappings database: ~68KB SQLite file

## Future Improvements

- Background job to auto-update database from GitHub releases
- Cache database queries in memory (if performance becomes an issue)
- Add TVDB/TMDB ID support if needed for additional compatibility
