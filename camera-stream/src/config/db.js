const mongoose = require("mongoose");

const connectionManager = new Map();
const connectionPromises = new Map();

const normalizeDbKeyToEnvSuffix = (value) =>
  String(value || "")
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toUpperCase();

const getCentralMongoUri = () => {
  if (!process.env.MONGODB_URI_CENTRAL) {
    throw new Error("MONGODB_URI_CENTRAL is required.");
  }

  return process.env.MONGODB_URI_CENTRAL;
};

const getTenantMongoUri = (dbKey) => {
  const envKey = `MONGODB_URI_${normalizeDbKeyToEnvSuffix(dbKey)}`;
  const explicitUri = process.env[envKey];

  if (explicitUri) {
    return explicitUri;
  }

  if (dbKey === "eld_a" && process.env.MONGODB_URI_PRIMARY) {
    return process.env.MONGODB_URI_PRIMARY;
  }

  if (dbKey === "eld_b" && process.env.MONGODB_URI_SECONDARY) {
    return process.env.MONGODB_URI_SECONDARY;
  }

  throw new Error(
    `MongoDB URI not configured for tenant dbKey "${dbKey}". Expected ${envKey}.`
  );
};

const createConnection = async (name, uri) => {
  const connection = mongoose.createConnection(uri);

  connection.on("error", (error) => {
    console.error(`MongoDB connection error [${name}]:`, error.message);
  });

  await connection.asPromise();
  return connection;
};

const getRegistryConnectionName = () => "registry";

const initializeConnection = async (name, uri) => {
  if (connectionManager.has(name)) {
    return connectionManager.get(name);
  }

  if (!connectionPromises.has(name)) {
    connectionPromises.set(
      name,
      createConnection(name, uri)
        .then((connection) => {
          connectionManager.set(name, connection);
          connectionPromises.delete(name);
          console.log(`MongoDB connected [${name}] -> ${connection.name}`);
          return connection;
        })
        .catch((error) => {
          connectionPromises.delete(name);
          throw error;
        })
    );
  }

  return connectionPromises.get(name);
};

const getConnection = (name) => {
  const connection = connectionManager.get(name);

  if (!connection) {
    throw new Error(`MongoDB connection "${name}" is not initialized.`);
  }

  return connection;
};

const getOrCreateTenantConnection = async (dbKey) => {
  const connectionName = `tenant:${dbKey}`;
  return initializeConnection(connectionName, getTenantMongoUri(dbKey));
};

const connectDB = async () => {
  const { getTenantModel } = require("../models");
  const registryConnection = await initializeConnection(
    getRegistryConnectionName(),
    getCentralMongoUri()
  );
  const Tenant = getTenantModel(registryConnection);

  const tenants = await Tenant.find({ isActive: true })
    .select("dbKey")
    .lean();

  await Promise.all(
    tenants
      .map((tenant) => tenant.dbKey)
      .filter(Boolean)
      .map((dbKey) => getOrCreateTenantConnection(dbKey))
  );

  return registryConnection;
};

module.exports = {
  connectDB,
  getConnection,
  getOrCreateTenantConnection,
};
