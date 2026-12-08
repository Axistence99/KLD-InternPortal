import 'dotenv/config'
import mongoose from 'mongoose'
import { randomBytes } from 'node:crypto'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { User, Requirement } from '../src/models.js'
import { checklistRowsFor } from '../src/checklist.js'
import { hashPassword } from '../src/auth.js'

// Run from server/ with MONGODB_URI in server/.env. This script never deletes,
// resets, or updates existing users. Passwords are generated locally and printed
// once, immediately after each successful account creation.
const rl = createInterface({ input: stdin, output: stdout })
const uri = process.env.MONGODB_URI

async function askEmail(question, fallback) {
  const answer = (await rl.question(`${question} [${fallback}]: `)).trim().toLowerCase() || fallback
  if (!/^\S+@\S+\.\S+$/.test(answer)) throw new Error('Invalid email address.')
  return answer
}

try {
  if (!uri || !/^mongodb(\+srv)?:\/\//.test(uri)) {
    throw new Error('Set MONGODB_URI in server/.env before running this script.')
  }
  const studentEmail = await askEmail('Student test email', 'student.test@kld.edu.ph')
  const coordinatorEmail = await askEmail('Coordinator test email', 'coordinator.test@kld.edu.ph')
  if (studentEmail === coordinatorEmail) throw new Error('The two email addresses must differ.')

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000, autoIndex: false })
  console.log(`\nConnected to database: ${mongoose.connection.name}`)
  console.log(`Will create a student (${studentEmail}) and a coordinator (${coordinatorEmail}).`)
  console.log('Existing accounts will not be modified. Save the passwords printed below securely.')
  const confirm = await rl.question('Type CREATE to continue: ')
  if (confirm.trim() !== 'CREATE') {
    console.log('Cancelled; no accounts created.')
  } else {
    // Check both first so a known duplicate doesn't cause a partial run.
    const existing = await User.findOne({ email: { $in: [studentEmail, coordinatorEmail] } }).lean()
    if (existing) throw new Error(`An account already uses ${existing.email}; no accounts were created. Choose different emails.`)

    for (const account of [
      { email: studentEmail, name: 'Test Student', role: 'student' },
      { email: coordinatorEmail, name: 'Test OJT Coordinator', role: 'coordinator' },
    ]) {
      const password = randomBytes(18).toString('base64url')
      const passwordHash = await hashPassword(password)
      const user = await User.create({ ...account, passwordHash })
      console.log(`\nCREATED ${account.role.toUpperCase()}\nEmail: ${account.email}\nPassword: ${password}`)
      if (account.role === 'student') {
        try {
          await Requirement.insertMany(checklistRowsFor(user._id))
          console.log('Student checklist created.')
        } catch {
          console.error('The student account was created, but its checklist could not be fully created. Keep the credentials above and ask for help; do not rerun with the same email.')
          throw new Error('Checklist setup failed; coordinator may not have been created.')
        }
      }
    }
    console.log('\nDone. Store these credentials securely. These are test accounts with access to the connected database.')
  }
} catch (error) {
  // Database errors may contain credentials or connection details; don't print them.
  if (error?.code === 11000) console.error('An account or unique value already exists. Existing records were not changed. Check any CREATED messages above before retrying.')
  else if (error?.name?.includes('Mongo') || error?.name === 'MongooseServerSelectionError') console.error('Database connection or write failed. Check Atlas Network Access, the database user permissions, and MONGODB_URI. Check any CREATED messages above before retrying.')
  else console.error(error.message)
  process.exitCode = 1
} finally {
  rl.close()
  await mongoose.disconnect().catch(() => {})
}
