import mongoose from 'mongoose'

/**
 * Single place that owns the Mongo connection. `connect()` is idempotent so tests
 * can call it repeatedly, and it returns the connection rather than mutating
 * global state, which keeps it usable from both the server and the seed script.
 */
export async function connect(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error(
      'MONGODB_URI is not set. Copy server/.env.example to server/.env and add your connection string.',
    )
  }
  mongoose.set('strictQuery', true)

  if (mongoose.connection.readyState === 1) return mongoose.connection

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000,
    // Keep the pool small: the free Atlas tier allows a limited number of
    // connections and a school project does not need more.
    maxPoolSize: 10,
  })
  return mongoose.connection
}

export async function disconnect() {
  await mongoose.disconnect()
}

/** True when the database is reachable; the health endpoint reports this. */
export function isConnected() {
  return mongoose.connection.readyState === 1
}
