# Connect the NCIBB website to RHI ATLAS

The RHI instance serves the 2021–2025 Silver Stage 2 OMOP 5.4 release through OHDSI ATLAS. Every active, signed-in NCIBB account can use the RHI release from the **Atlas** profile tab when the gateway points to RHI. This access includes the patient-level features and exports provided by the RHI WebAPI. A standalone connection uses SSH and HTTP Basic authentication.

| Component | Server location |
| --- | --- |
| ATLAS deployment and operations | `/storage03/Saboori/NCIBB_services/Atlas` |
| Website and Django gateway | `/storage03/Saboori/NCIBB_website` |
| Silver source | `/storage03/Saboori/NCIBB_data/Silver/data/RHI/silver_Stage_2/duckdb/RHI_2021_2025_stage2.duckdb` |
| ATLAS PostgreSQL data directory | `/storage03/Saboori/NCIBB_data/Silver/data/RHI/silver_Stage_2/postgre` |
| RHI service origin | `http://127.0.0.1:8181` |
| WebAPI source key | `RHI` |

## Open ATLAS directly

Forward port 8181 from your workstation. Use the `rhi` username and obtain its password from the deployment operator through the approved secret-sharing channel.

```sh
ssh -N -o ExitOnForwardFailure=yes -L 8181:127.0.0.1:8181 <user>@<server>
```

Open [RHI ATLAS](http://127.0.0.1:8181/atlas/) and confirm **RHI 2021–2025 Stage 2** is listed in **Configuration**. Use **Search** for OMOP concepts and choose RHI on the **Generation** tab of a cohort definition to run it against the release. The protected WebAPI serves `GET /WebAPI/info` for service readiness, `GET /WebAPI/source/RHI` for source metadata, and `GET /WebAPI/vocabulary/RHI/vocabularies` for a vocabulary read. ATLAS and WebAPI share the origin. [OHDSI WebAPI configuration](https://github.com/OHDSI/webapi-wiki/blob/master/CDM-Configuration.md)

## Use the existing website gateway

The website's ATLAS profile tab calls `POST /api/atlas/session/` with the user's JWT. Django returns `{"url": "/api/atlas/ui/"}` and issues a five-minute signed cookie. The session endpoint returns 401 without a valid JWT and 503 when the upstream is unavailable. The UI and WebAPI routes require the signed cookie and an active account, and return 403 if gateway access is denied. WebAPI writes also require the NCIBB origin. Nginx routes all of these paths through Django.

`/atlas-test` opens the standalone fullscreen ATLAS workspace. Set `ATLAS_TEST_USER_ID` to an active NCIBB account with the `profile.atlas` capability and set `ATLAS_TEST_PASSKEY_HASH` to a Django password hash in deployment settings. The passkey grants access to the same RHI WebAPI as the Atlas profile tab through an Atlas-only session. `GET /api/atlas/test/session/` returns the iframe URL when the test cookie is valid, or `{"url": null}`. `POST /api/atlas/test/session/` accepts `{"passkey": "..."}` and returns the iframe URL with an eight-hour cookie. Incorrect passkeys return 403, rate-limited attempts return 429, and missing configuration or upstream unavailability returns 503. Changing the hash or revoking the account's Atlas capability invalidates existing test sessions.

Set the following in the Django service environment. The host's current Django configuration can also read these settings from the ignored `backend/.env.debug-domain.local` file.

```dotenv
ATLAS_SERVICE_ORIGIN=http://127.0.0.1:8181
ATLAS_SERVICE_USERNAME=rhi
ATLAS_SERVICE_PASSWORD_FILE=/storage03/Saboori/NCIBB_services/Atlas/local/credentials/rhi-http-password
```

Django reads the password file when it starts and authenticates both readiness checks and proxy requests. The Django process needs read access to that file. Keep the password file private and keep the RHI proxy and PostgreSQL on their private listeners.

Restart Django and open the ATLAS profile tab with a standard signed-in account. Check that the iframe and bundle load, the browser uses `/api/atlas/WebAPI/`, `RHI` appears in the source list, and a vocabulary request succeeds. Check that a signed-out request cannot obtain a session or use the UI or WebAPI.

To restore the demo, remove the three RHI settings or restore the previous upstream and matching authentication settings. Restart Django and confirm the demo source in the profile tab.
