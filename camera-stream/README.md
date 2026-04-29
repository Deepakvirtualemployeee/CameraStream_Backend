# Camera Stream Service

Standalone Node.js + Express service for database-per-tenant multi-tenancy.

## Structure

```text
camera-stream/
|-- controllers/
|-- middlewares/
|-- models/
|-- routes/
|-- services/
|-- config/
|-- package.json
|-- README.md
`-- server.js
```

## Environment

Copy [`.env.example`](c:/Users/deepakhs/Desktop/camera-stream/Camera-Stream-Backend/camera-stream/.env.example) to `.env` and update the values:

```env
PORT=3000
MONGODB_URI_CENTRAL=mongodb+srv://username:password@cluster.mongodb.net/central_db
MONGODB_URI_ELD_A=mongodb+srv://username:password@cluster.mongodb.net/eld_a
MONGODB_URI_ELD_B=mongodb+srv://username:password@cluster.mongodb.net/eld_b
JWT_SECRET=your-secret-here
JWT_EXPIRES_IN=1h
LOG_LEVEL=info
VSS_BASE_URL=https://your-vss-host
VSS_USERNAME=your-vss-username
VSS_PASSWORD_MD5=your-vss-password-md5
```

Tenant DB URI lookup is driven by the tenant registry `dbKey`:

- `dbKey: "eld_a"` -> `MONGODB_URI_ELD_A`
- `dbKey: "eld_b"` -> `MONGODB_URI_ELD_B`

If explicit tenant variables are missing, the code also supports legacy fallbacks:

- `MONGODB_URI_PRIMARY` -> `eld_a`
- `MONGODB_URI_SECONDARY` -> `eld_b`

## Multi-Tenant Design

- Central `tenants` database stores tenant registry records:
  - `tenantId`
  - `dbKey`
  - `name`
  - `isActive`
- On startup the service initializes the registry connection and preloads active tenant DB connections into an in-memory connection manager
- Database config exposes connection lookup helpers, and middleware resolves tenant context per request
- Each request sends `X-Tenant-Id`
- The middleware resolves the tenant from the registry DB, loads the tenant DB connection, and attaches:
  - `req.tenantId`
  - `req.dbKey`
  - `req.tenant`
  - `req.tenantConn`
- JWT tokens include:
  - `tenantId`
  - `dbKey`
  - `sub`
- Protected routes reject requests where the token tenant does not match the header-resolved tenant
- Controllers use `req.tenantConn` and services receive the resolved connection as their first argument

## Tenant Databases

Each tenant database can store tenant-scoped ELD collections such as:

- `users`
- `drivers`
- `vehicles`
- `logs`
- `hos_events`
- `inspections`
- `violations`
- `devices`
- `trips`
- `camera_streams`
- `camera_devices`

## Install and Run

```bash
npm install
npm run dev
```

## API

### POST `/api/camera-stream`

Headers:

```text
x-tenant-id: tenant-a
Authorization: Bearer <jwt>
Content-Type: application/json
```

Body:

```json
{
  "name": "Entrance Camera",
  "streamUrl": "rtsp://example.com/live"
}
```

### GET `/api/camera-stream?page=1&limit=10&status=active`

Headers:

```text
x-tenant-id: tenant-a
Authorization: Bearer <jwt>
```

### POST `/api/camera-devices`

Headers:

```text
x-tenant-id: tenant-a
Authorization: Bearer <jwt>
Content-Type: application/json
```

Body:

```json
{
  "deviceId": "CAM-1001",
  "deviceName": "Front Cabin Camera",
  "deviceType": "IPC",
  "channelName": "CH1",
  "fleetId": "FLEET-01",
  "nodeGuid": "NODE-GUID-01",
  "ioname": "IO1",
  "remarks": "Primary forward-facing camera",
  "companyId": "company-123",
  "vehicleId": "665c6f4b3c62d9db7877a111",
  "driverId": "665c6f4b3c62d9db7877a222"
}
```

### GET `/api/camera-devices?page=1&pageSize=20&keyword=cam&status=active&onlineStatus=online`

Headers:

```text
x-tenant-id: tenant-a
Authorization: Bearer <jwt>
```

### POST `/api/auth/login`

Headers:

```text
x-tenant-id: tenant-a
Content-Type: application/json
```

Body:

```json
{
  "email": "admin@tenant-a.com",
  "password": "your_password"
}
```
