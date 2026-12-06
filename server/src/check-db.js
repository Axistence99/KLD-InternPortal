/**
 * Connection checker: `npm run check-db`
 *
 * Connects to whatever MONGODB_URI is set in server/.env and reports what it
 * finds. Written because the failure message from a bad connection string is
 * usually a wall of driver output, and the fix is almost always one of a few
 * things — this says which one.
 *
 * It never prints the connection string, only the host and database name, so it
 * is safe to paste the output somewhere.
 */
import 'dotenv/config'
import mongoose from 'mongoose'

const uri = process.env.MONGODB_URI

/** Prints the URI with the password removed. */
function safeTarget(value) {
  try {
    const parsed = new URL(value)
    const host = parsed.host || '(no host)'
    /**
     * A \`new URL\` gives \`pathname: ''\` for the multi-host form used after
     * \`npm run fix-uri\` (\`mongodb://u:p@h1,h2,h3/db\`), so the database name came
     * back as "?" and the output was useless. Read the path straight from the
     * string instead, which works for both shapes.
     */
    const withoutScheme = value.replace(/^mongodb(\+srv)?:\/\//, '')
    const afterHosts = withoutScheme.slice(withoutScheme.indexOf('/') === -1 ? withoutScheme.length : withoutScheme.indexOf('/'))
    const database =
      afterHosts.replace(/^\//, '').split('?')[0].trim() || '(none — defaults to "test")'
    return { host, database }
  } catch {
    return { host: value.replace(/:\/\/[^@]*@/, '://***@'), database: '?' }
  }
}

function diagnose(error) {
  const message = String(error?.message ?? error)
  if (/bad auth|Authentication failed/i.test(message)) {
    return [
      'The username or password is wrong.',
      '  - In Atlas: Database Access → edit the user → Edit Password, then set a new one.',
      '  - If the password contains @ : / or ?, it must be URL-encoded (@ becomes %40).',
    ]
  }
  if (/ENOTFOUND|querySrv|getaddrinfo/i.test(message)) {
    return [
      'The hostname does not resolve.',
      '  - Check you copied the whole string, including the cluster name.',
      '  - If you are offline or behind a school firewall, SRV lookups can fail.',
    ]
  }
  if (/timed out|ETIMEDOUT|Server selection/i.test(message)) {
    return [
      'Connected to the network but no cluster answered.',
      '  - This is almost always the IP allowlist: Atlas → Network Access.',
      '  - Add your current IP, or 0.0.0.0/0 when the API is on a host like Render.',
      '  - Also check the cluster is not still paused.',
    ]
  }
  if (/Invalid scheme|must begin with/i.test(message)) {
    return ['The string does not start with mongodb:// or mongodb+srv://.']
  }
  return [message]
}

if (!uri) {
  console.log('MONGODB_URI is not set in server/.env.')
  console.log('Until you set it, `npm run demo` uses a temporary in-memory database.')
  process.exit(0)
}

const target = safeTarget(uri)
console.log(`Connecting to ${target.host} …`)
console.log(`Database: ${target.database}`)

try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 })
  console.log('\nConnected.\n')

  const names = await mongoose.connection.db.listCollections().toArray()
  if (names.length === 0) {
    console.log('The database is empty. Run `npm run seed` to create the demo data.')
  } else {
    console.log('Collections:')
    for (const name of names.map(collection => collection.name).sort()) {
      const count = await mongoose.connection.db.collection(name).countDocuments()
      console.log(`  ${name.padEnd(16)} ${count} document${count === 1 ? '' : 's'}`)
    }
    const users = await mongoose.connection.db.collection('users').countDocuments()
    if (users === 0) console.log('\nNo users yet — run `npm run seed`.')
  }

  await mongoose.disconnect()
  process.exit(0)
} catch (error) {
  console.log('\nCould not connect.\n')
  for (const line of diagnose(error)) console.log(line)
  process.exit(1)
}
