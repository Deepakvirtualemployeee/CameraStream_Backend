# Camera Stream Backend

Node.js backend API built with Express.js, MongoDB, Mongoose, JWT authentication, and bcrypt password hashing.

## Features

- Login API with JWT token generation
- Logout API
- Protected route using auth middleware
- MongoDB connection with Mongoose
- Environment-based configuration with dotenv
- Clean project structure

## Project Structure

```text
.
|-- config/
|   |-- db.js
|   `-- jwt.js
|-- controllers/
|   `-- authController.js
|-- middlewares/
|   `-- authMiddleware.js
|-- models/
|   `-- userModel.js
|-- routes/
|   `-- authRoutes.js
|-- utils/
|   `-- hashPassword.js
|-- .env.example
|-- package.json
|-- README.md
`-- server.js
```

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create your environment file:

```bash
copy .env.example .env
```

3. Update `.env` with your MongoDB URI and JWT secret.

4. Start development server:

```bash
npm run dev
```

5. Start production server:

```bash
npm start
```

## Sample User Document

Passwords must be stored hashed. You can create a user with a hashed password using a script, Mongo shell, or application code.

Example user document:

```json
{
  "name": "Admin User",
  "email": "admin@example.com",
  "password": "$2a$10$exampleHashedPasswordValue"
}
```

## APIs

### POST `/api/auth/login`

Request body:

```json
{
  "email": "admin@example.com",
  "password": "your_password"
}
```

Success response:

```json
{
  "success": true,
  "message": "Login successful.",
  "data": {
    "token": "jwt_token_here",
    "user": {
      "id": "user_id",
      "name": "Admin User",
      "email": "admin@example.com"
    }
  }
}
```

### POST `/api/auth/logout`

Success response:

```json
{
  "success": true,
  "message": "Logout successful. Remove the token on the client side."
}
```

### GET `/api/protected`

Headers:

```text
Authorization: Bearer <jwt_token_here>
```

Success response:

```json
{
  "success": true,
  "message": "Protected route accessed successfully.",
  "data": {
    "user": {
      "id": "user_id",
      "name": "Admin User",
      "email": "admin@example.com"
    }
  }
}
```
