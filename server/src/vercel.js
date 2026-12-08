import { createApp } from './app.js'
import { connect, isConnected } from './db.js'

/**
 * Serverless entry point for Vercel.
 *
 * A serverless function is created on demand, frozen between requests, and
 * several copies may exist at once. Connect once per cold start, but never run
 * the destructive demo seeder as part of handling a request.
 *
 * `vercel.json` routes every `/api/*` request into this one function rather than
 * one function per route. That keeps the Express app exactly as it is — same
 * middleware order, same error handler, same tests — instead of re-deriving the
 * routing table in a second configuration file that would inevitably drift from
 * the first.
 */

let app = null
let initialising = null

async function initialise() {
  await connect()

  // Never seed on a serverless request: the demo seeder clears collections, and
  // concurrent cold starts can race even when a database initially has no users.
  // Production accounts must be provisioned separately and deliberately.
  return createApp()
}

export default async function handler(request, response) {
  if (!app) {
    // Concurrent cold requests share one initialisation instead of racing each
    // other into seeding the same empty collections.
    initialising = initialising ?? initialise()
    try {
      app = await initialising
    } catch (error) {
      initialising = null
      console.error('[api] Failed to initialise:', error.message)
      response.status(503).json({
        error: 'The server could not reach its database. Check MONGODB_URI in the Vercel project settings.',
      })
      return
    }
  }

  if (!isConnected()) {
    // A warm container can outlive its Mongo connection.
    await connect().catch(() => {})
  }

  return app(request, response)
}
