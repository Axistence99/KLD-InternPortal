import mongoose from 'mongoose'

/**
 * Single place that owns the Mongo connection. `connect()` is idempotent so tests
 * can call it repeatedly, and it returns the connection rather than mutating
 * global state, which keeps it usable from both the server and the seed script.
 *
 * When MONGODB_URI is not set it starts a throwaway in-memory MongoDB instead,
 * so the project can be run and marked up without creating an Atlas account
 * first.
 *
 * The data lives in memory and disappears when the process stops. That is a real
 * limitation and the server says so loudly on startup, but it is far more useful
 * than refusing to boot. Move to Atlas by setting MONGODB_URI in server/.env.
 */
let memoryServer = null

async function startMemoryDatabase() {
  const { MongoMemoryServer } = await import('mongodb-memory-server')
  memoryServer = await MongoMemoryServer.create({ instance: { dbName: 'kld-practicum' } })
  const base = memoryServer.getUri().replace(/\/$/, '')
  return `${base}/kld-practicum`
}

export async function connect(uri = process.env.MONGODB_URI) {
  mongoose.set('strictQuery', true)

  if (!uri) {
    console.warn(
      '\n  MONGODB_URI is not set.\n' +
      '  Starting an in-memory MongoDB for this session only.\n' +
      '  Data is lost when this process stops. Set MONGODB_URI in server/.env\n' +
      '  to persist data (see MERN_SETUP.md).\n',
    )
    uri = await startMemoryDatabase()
  }

  if (mongoose.connection.readyState === 1) return mongoose.connection

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10_000,
      // Keep the pool small: the free Atlas tier allows a limited number of
      // connections and a school project does not need more.
      maxPoolSize: 10,
    })
  } catch (error) {
    /**
     * A configured-but-unreachable database used to kill the process, which left
     * the developer staring at `ECONNREFUSED` and no app. Falling back to the
     * in-memory database keeps the project runnable — a school network that
     * blocks Atlas SRV lookups is common — while saying clearly what happened so
     * nobody mistakes the fallback for the real database.
     */
    if (process.env.STRICT_DB === 'true' || process.env.NODE_ENV === 'production') throw error
    console.warn(
      `\n  Could not reach the configured database:\n    ${String(error.message).split('\n')[0]}\n` +
      '  Falling back to an in-memory MongoDB for this session.\n' +
      '  Data will NOT persist. Fix MONGODB_URI in server/.env to use the real one,\n' +
      '  or set STRICT_DB=true to make this error fatal.\n',
    )
    await mongoose.disconnect().catch(() => {})
    uri = await startMemoryDatabase()
    await mongoose.connect(uri, { maxPoolSize: 10 })
  }
  return mongoose.connection
}

export async function disconnect() {
  await mongoose.disconnect()
  if (memoryServer) {
    await memoryServer.stop()
    memoryServer = null
  }
}

/** True when running against the throwaway in-memory database. */
export function isInMemory() {
  return memoryServer !== null
}

/** True when the database is reachable; the health endpoint reports this. */
export function isConnected() {
  return mongoose.connection.readyState === 1
}
