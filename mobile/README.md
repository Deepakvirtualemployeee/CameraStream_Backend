# Mobile Service

Standalone backend service for the mobile app.

## Available APIs

- `POST /api/auth/login`
- `POST /api/auth/continue-login`
- `POST /api/auth/logout`
- `POST /api/auth/force-logout`

## Run

```bash
cd mobile
npm start
```

## Notes

- `apk/` is reserved for Android build output.
- `node_modules/` is linked to the existing `web/node_modules` dependency set.
