# Local community service

A working local HTTP service for shared swell conditions, clean tube-time records and asynchronous heats. **Every submitted result is self-reported and unverified.** The service validates payloads, identities, duplicate attempts and scoring arithmetic. It does not simulate/replay a ride to prove the score or prove that the player used the supplied conditions. This is a local development service, not a deployed public backend.

## Run

From the wave-lab root, with Node 20 or later:

```sh
node scripts/surf-community-server.mjs
```

Default: `127.0.0.1:5193`, data in `.local/community.json`. Override with `COMMUNITY_PORT` and `COMMUNITY_DATA_FILE`. Keep the data file outside version control. The file contains player names, hashed session capabilities and submitted results. Do not delete it when preserving local records. Run only one server process per data file; writes within that process are serialized and atomically replaced after flushing the temporary file.

The server always binds loopback. Only localhost/127.0.0.1/IPv6-loopback origins and hosts are accepted. Browser requests use a same-origin Vite proxy, configured by the game integration:

```ts
server: {
  proxy: {'/community': {target: 'http://127.0.0.1:5193', changeOrigin: true}}
}
```

Do not silently enable public binding or deploy this file as a public service. Public deployment, account recovery, authoritative score validation and moderation are separate work.

## Browser client

`src/surf-community-client.ts` exports `SurfCommunityClient`, `CommunityError`, `communitySubmissionId()` and the shared response types. Construct with no options for `/community` through the Vite proxy. Tests can inject a loopback `baseUrl`, `storage`, `fetchImpl` and `timeoutMs`.

```ts
const community = new SurfCommunityClient();
const status = await community.health();
const player = community.hasSession
  ? await community.profile()
  : await community.register('My surfer');
const forecast = await community.getForecast();
const heat = await community.createHeat({forecastId: forecast.id});
```

Registration returns a public profile. An opaque 256-bit token remains private to the client, stored under `breakwater.community.session.v1`, and is sent in the `Authorization: Bearer …` header for authenticated requests. It is never put in a URL or included in public leaderboard responses. A copied token grants that local identity, so treat it as a capability. Creating another identity is intentionally possible locally; this is not an anti-cheat identity scheme. Duplicate display names are allowed and player IDs remain distinct. Render names and heat labels as text, never HTML.

`CommunityError` provides `code`, readable `message` and HTTP `status`. Service/network timeouts return `SERVICE_UNAVAILABLE`; absence of a player session returns `SESSION_REQUIRED`. Offline failures preserve the session token. `forgetSession()` is explicit, intended for switching a local test player. Browser storage failures fall back to an in-memory session for the current tab.

## API

All paths begin `/community`. Requests with a body require JSON. Body limit: 8 KiB, including chunked requests. Extra fields, invalid ranges and attempted player-ID overrides are rejected.

| Method | Path | Input / result |
| --- | --- | --- |
| GET | `/health` | Ready state, service version, server time and `verification: 'self-reported'` |
| POST | `/sessions` | `{name}` → `{token, profile}` |
| GET / PATCH | `/profile` | Authenticated profile; PATCH accepts `{name}` |
| GET | `/forecast` | Current deterministic shared swell |
| POST | `/tubes` | Authenticated `{submissionId, breakId, tubeSeconds, waveScore, cleanExit:true, forecastId?}` → `{entry,duplicate}` |
| GET | `/tubes?breakId=…&forecastId=…` | Best clean tube per player, sorted by tube seconds, maximum 50 rows |
| POST | `/heats` | Authenticated `{forecastId,label?}` → new heat with creator joined |
| GET | `/heats/:id` | Pinned conditions, status and standings |
| POST | `/heats/:id/join` | Authenticated `{}`; join once, maximum eight players |
| POST | `/heats/:id/waves` | Authenticated `{submissionId,conditionsId,waveNumber,score,tubeSeconds}` → updated heat |

Forecast windows are UTC days. `id`, `version:1`, `conditionsId`, `startsAt`, `endsAt`, `seed`, `breakId` and `conditions` are identical for everyone inside a window; only `serverTime` changes per response. Conditions use the simulation contract: `seed`, `waveIndex:0`, `swellSize` multiplier, `swellPeriod` seconds, relative `swellDirection` degrees, `tide` from −1 to 1, `wind`, `windStrength`, `variability` and `currentStrength`. Client gameplay must apply the break and entire condition set, retaining `conditionsId` for result submission. Shared tube submissions must name the active forecast and its break. General tube submissions can omit `forecastId`.

Each heat snapshots its forecast, including conditions, for 24 hours after creation, even if the global forecast rotates. Each surfer gets ten wave numbers, 1–10; a wave score is a **judged 0–10 score**, not raw arcade points. The game should advance `conditions.waveIndex` to `waveNumber - 1` for matched sequential wave attempts. Zero is a valid failed wave. The service takes the two highest scores, breaks total-score ties by the highest single wave, and shares rank when both remain equal. Tube time is displayed separately and never breaks a heat tie.

Generate one stable `submissionId` when a result becomes banked. Reuse it on a network retry. Identical repeats are idempotent; conflicting reuse of an ID or heat wave number returns `409 DUPLICATE_SUBMISSION`. Once submitted, wave results cannot be edited. Session tokens decide result ownership; callers cannot submit another player's ID. Heat standings and leaderboard rows always state `verification: 'self-reported'`.

## Verification

```sh
node --test scripts/surf-community-server.test.mjs
node --import tsx --test src/surf-community-client.test.ts scripts/surf-community-server.integration.test.ts
```

Tests start ephemeral loopback ports with temporary data directories and close them afterward. They cover deterministic forecast rotation, immutable heat conditions, profile capabilities, persistence across restarts, concurrent retries, clean-exit tube rankings independent of wave score, best-two heat arithmetic, ten-wave and eight-player limits, invalid/oversized/chunked bodies, origin/host restrictions, client timeout/offline handling and two independent browser-client identities using the real HTTP service.
