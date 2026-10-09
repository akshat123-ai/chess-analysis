# Importer API Terms, Specifications, and Limits

Date of Verification: October 9, 2026

## 1. Lichess API

### Reference Documentation
- Official API docs: https://lichess.org/api
- Games export docs: https://lichess.org/api#tag/Games/operation/apiGamesUser
- Single game export docs: https://lichess.org/api#tag/Games/operation/gamePgn
- Terms of Service / Rate Limiting: https://lichess.org/api#section/Introduction/Rate-limiting

### Endpoints
1. **User Games Export:**
   - URL: `GET https://lichess.org/api/games/user/{username}`
   - Formats supported:
     - PGN stream: `Accept: application/x-chess-pgn`
     - NDJSON stream: `Accept: application/x-ndjson`
   - Query Parameters:
     - `max` (integer): Maximum number of games to fetch (default: all; our server caps at `IMPORT_MAX_GAMES`).
     - `since` (integer timestamp ms): Games played since timestamp.
     - `until` (integer timestamp ms): Games played until timestamp.
     - `perfType` (string): Filter by variant/speed (e.g. `ultraBullet`, `bullet`, `blitz`, `rapid`, `classical`, `correspondence`, `chess960`, etc.).
     - `clocks` (boolean): Include clock comments `[%clk ...]`.
     - `evals` (boolean): Include server analysis evaluations `[%eval ...]`.
     - `opening` (boolean): Include opening name / ECO headers.
     - `ongoing` (boolean): Include ongoing games (default false).
     - `finished` (boolean): Only finished games (default true).
     - `sort` (string): `dateDesc` (default) or `dateAsc`.

2. **Single Game Export:**
   - URL: `GET https://lichess.org/game/export/{gameId}`
   - Returns PGN text when `Accept: application/x-chess-pgn` is requested or `.pgn` extension is used.
   - Returns JSON when `Accept: application/json` is requested.
   - Accepts 8-character game ID (e.g. `q7ZvsdUF`). Can also accept 12-character game IDs where the last 4 characters indicate a move ply, which our strict parser trims to the 8-character game ID.

### Rate Limiting & Concurrency Terms
- **Single in-flight request:** Lichess explicitly requires clients to run only **one request at a time** for user game exports per IP. Parallel game export calls will trigger HTTP 429.
- **HTTP 429 Cooldown:** When receiving HTTP 429, respect `Retry-After` header if present; otherwise apply at least 60 seconds backoff before retrying.
- **Authentication:** Optional `LICHESS_TOKEN` sent as `Authorization: Bearer <token>`. Personal tokens give higher rate limits and avoid anonymous IP throttling. Stored strictly in server environment variables and never logged or exposed to the client.
- **User-Agent:** Descriptive `User-Agent` identifying the application and contact point is required.

### Username & Game ID Rules
- Username: `^[A-Za-z0-9][A-Za-z0-9_-]{0,28}$` (1 to 29 characters, starts with alphanumeric, can include underscores and hyphens).
- Game ID: `^[A-Za-z0-9]{8}$` (8 alphanumeric characters).

---

## 2. Chess.com Published-Data API

### Reference Documentation
- Official API docs: https://www.chess.com/news/view/published-data-api
- Archives endpoint: https://api.chess.com/pub/player/{username}/games/archives
- Monthly games endpoint: https://api.chess.com/pub/player/{username}/games/{YYYY}/{MM}
- Monthly PGN endpoint: https://api.chess.com/pub/player/{username}/games/{YYYY}/{MM}/pgn

### Endpoints
1. **User Archives List:**
   - URL: `GET https://api.chess.com/pub/player/{username}/games/archives`
   - Returns JSON:
     ```json
     {
       "archives": [
         "https://api.chess.com/pub/player/{username}/games/2023/11",
         "https://api.chess.com/pub/player/{username}/games/2023/12"
       ]
     }
     ```

2. **Monthly Games JSON:**
   - URL: `GET https://api.chess.com/pub/player/{username}/games/{YYYY}/{MM}`
   - Returns JSON with `{ "games": [ ... ] }`. Each game contains:
     - `url` (string): URL of the game on Chess.com
     - `pgn` (string): Complete PGN text including headers and moves
     - `time_control` (string): e.g. `600` or `180+2`
     - `end_time` (integer timestamp seconds)
     - `rated` (boolean)
     - `white` / `black`: `{ "username": "...", "rating": 1500, "result": "win" }`
     - `rules` (string): `chess`, `chess960`, etc.

3. **Monthly PGN Multi-Game Stream:**
   - URL: `GET https://api.chess.com/pub/player/{username}/games/{YYYY}/{MM}/pgn`
   - Returns concatenated PGN text for all games in the specified month.

### Rate Limiting & Concurrency Terms
- **Serial requests:** Clients must make requests serially; burst parallel requests from an IP will receive HTTP 429 Too Many Requests.
- **Cache & Freshness:** Data in monthly archives is refreshed up to every 12 hours. Completed months are static and effectively immutable. Our server employs an in-memory cache with configurable TTL (`IMPORT_CACHE_TTL_MS`, default 10 minutes) and in-flight deduplication.
- **Mandatory User-Agent:** Chess.com requires a descriptive `User-Agent` header with contact information (email or URL). Generic user-agents like `curl`, `python-requests`, or `Wget` are blocked with 403 Forbidden.
- **No Scraping:** Only the official Published-Data API endpoints are used. No HTML scraping or undocumented web callbacks.

### Username Rules
- Username: `^[A-Za-z0-9_-]{3,25}$` (3 to 25 characters, letters, numbers, hyphens, and underscores).

---

## 3. Server Architecture & Safety Requirements

1. **Pluggable `GameSource` Interface:**
   - `listGames(query)` returns standardized summary objects.
   - `getPgn(id)` returns raw PGN string.
   - Implemented by `LichessSource` and `ChesscomSource`.
2. **Serial Upstream Queue:**
   - Both Lichess and Chess.com enforce serial access for game export endpoints.
   - A per-upstream serial queue ensures only 1 upstream request is active at any time for that provider.
3. **In-Flight Request Deduplication & In-Memory Caching:**
   - Concurrent requests for identical queries share the same in-flight upstream promise.
   - Responses are cached in-memory with a size limit and TTL.
4. **Streaming Response Size Cap & Timeouts:**
   - Upstream streaming responses are aborted if byte count exceeds `IMPORT_MAX_BYTES` (e.g., 5MB).
   - Abort returns error code `IMPORT_TOO_LARGE`.
   - Requests timeout after `IMPORT_TIMEOUT_MS` (e.g., 10000ms).
5. **No Open Redirects / SSRF Prevention:**
   - Upstream hosts come strictly from server configuration (`LICHESS_BASE_URL`, `CHESSCOM_BASE_URL`).
   - Client input is strictly validated via Zod schemas. URLs provided by the client are never fetched directly; for pasted Lichess URLs, the 8-character ID is extracted server-side and fetched from the configured host.
