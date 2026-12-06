/**
 * Convert an Atlas `mongodb+srv://` URI into a plain `mongodb://` URI that lists
 * the replica-set members explicitly.
 *
 * Why this exists: a `+srv` URI requires the driver to perform an SRV DNS
 * lookup on `_mongodb._tcp.<host>`. Some school, ISP and corporate networks
 * refuse that query — Node reports `ECONNREFUSED` and Atlas becomes unusable
 * even though the cluster is healthy and reachable. Ordinary `mongodb://` URIs
 * need no SRV lookup, so resolving the record once over DNS-over-HTTPS and
 * baking the resulting host list into the URI sidesteps the block entirely.
 *
 * Usage: npm run fix-uri
 * Reads MONGODB_URI from server/.env, rewrites it in place, prints the result
 * with the password masked.
 */
import fs from 'node:fs'
import path from 'node:path'
import https from 'node:https'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const envPath = path.resolve(here, '..', '.env')

/** Minimal DNS-over-HTTPS query against Google's resolver. No dependency needed. */
function doh(name, type) {
  const url = `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { accept: 'application/dns-json' }, timeout: 10_000 }, (res) => {
      let body = ''
      res.on('data', (chunk) => (body += chunk))
      res.on('end', () => {
        try {
          resolve(JSON.parse(body))
        } catch (error) {
          reject(new Error(`DNS-over-HTTPS returned something that is not JSON: ${error.message}`))
        }
      })
    })
    req.on('timeout', () => {
      req.destroy()
      reject(new Error('DNS-over-HTTPS timed out. Check this machine has internet access.'))
    })
    req.on('error', (error) => reject(new Error(`DNS-over-HTTPS failed: ${error.code || error.message}`)))
  })
}

function readEnvValue(key) {
  if (!fs.existsSync(envPath)) return undefined
  const line = fs
    .readFileSync(envPath, 'utf8')
    .split(/\r?\n/)
    .find((l) => l.trim().startsWith(`${key}=`))
  return line?.slice(line.indexOf('=') + 1).trim()
}

function writeEnvValue(key, value) {
  const contents = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : ''
  const line = `${key}=${value}`
  const pattern = new RegExp(`^${key}=.*$`, 'm')
  const next = pattern.test(contents)
    ? contents.replace(pattern, line)
    : `${contents.replace(/\s*$/, '')}\n${line}\n`
  fs.writeFileSync(envPath, next, 'utf8')
}

function mask(uri) {
  return uri.replace(/:\/\/([^:]+):([^@]*)@/, (_, user, pass) => `://${user}:${'*'.repeat(Math.min(pass.length, 10))}@`)
}

async function main() {
  const raw = (process.env.MONGODB_URI || readEnvValue('MONGODB_URI') || '').trim()

  if (!raw) {
    console.error(
      'MONGODB_URI is not set in server/.env.\n' +
        'Paste your Atlas connection string (Connect → Drivers) into that line first.',
    )
    process.exit(1)
  }

  if (!raw.startsWith('mongodb+srv://')) {
    console.log('This URI is already a standard mongodb:// URI — it needs no SRV lookup.')
    console.log(`  ${mask(raw)}`)
    return
  }

  // mongodb+srv://user:pass@host/db?opts
  const match = /^mongodb\+srv:\/\/(?:(.*?)@)?([^/?]+)(?:\/([^?]*))?(?:\?(.*))?$/.exec(raw)
  if (!match) {
    console.error('That does not look like a MongoDB connection string. Copy it again from Atlas → Connect → Drivers.')
    process.exit(1)
  }
  const [, userinfo, host, db, query] = match

  if (!userinfo || userinfo.includes('<db_password>')) {
    console.error(
      'The password is still the placeholder, or missing.\n' +
        'Replace <db_password> with the real password before running this.',
    )
    process.exit(1)
  }

  console.log(`Looking up the replica set for ${host} over DNS-over-HTTPS …`)

  const [srv, txt] = await Promise.all([doh(`_mongodb._tcp.${host}`, 'SRV'), doh(host, 'TXT')])

  if (!srv.Answer?.length) {
    console.error(
      `No SRV record found for ${host}.\n` +
        'Check the cluster name matches the one in Atlas → Database → Connect.',
    )
    process.exit(1)
  }

  const members = srv.Answer.map((answer) => {
    const parts = answer.data.trim().split(/\s+/)
    return `${parts[3].replace(/\.$/, '')}:${parts[2]}`
  })
  console.log(`  found ${members.length} members:\n    ${members.join('\n    ')}`)

  // The TXT record carries authSource and replicaSet, e.g.
  //   authSource=admin&replicaSet=atlas-391zyb-shard-0
  const txtRecord = (txt.Answer || [])
    .map((answer) => answer.data.replace(/^"|"$/g, ''))
    .find((value) => value.includes('authSource'))

  if (!txtRecord) {
    console.error('The cluster has no TXT record describing its replica set; cannot build a safe URI.')
    process.exit(1)
  }
  console.log(`  ${txtRecord}`)

  const options = new URLSearchParams(query || '')
  options.delete('retryWrites')
  options.set('ssl', 'true')
  options.set('retryWrites', 'true')
  options.set('w', 'majority')

  const txtParams = new URLSearchParams(txtRecord)
  const replicaSet = txtParams.get('replicaSet')
  const authSource = txtParams.get('authSource') || 'admin'
  if (!replicaSet) {
    console.error('The TXT record has no replicaSet name; cannot build a safe URI.')
    process.exit(1)
  }
  options.set('replicaSet', replicaSet)
  options.set('authSource', authSource)

  const database = db || 'kld-practicum'
  const standard = `mongodb://${userinfo}@${members.join(',')}/${database}?${options.toString()}`

  writeEnvValue('MONGODB_URI', standard)

  console.log('\nWrote a standard URI to server/.env — it no longer needs an SRV lookup:')
  console.log(`  ${mask(standard)}`)
  console.log('\nNow check it:')
  console.log('  npm run check-db')
}

main().catch((error) => {
  console.error(`\nCould not rewrite the URI: ${error.message}`)
  process.exit(1)
})
