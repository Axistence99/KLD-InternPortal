import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import request from 'supertest'

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-secret-for-the-test-suite-only'

let mongo
let app
let connect
let disconnect
let User
let Company
let Requirement

before(async () => {
  mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
  const db = await import('../src/db.js')
  connect = db.connect
  disconnect = db.disconnect
  await connect(mongo.getUri())
  const models = await import('../src/models.js')
  User = models.User
  Company = models.Company
  Requirement = models.Requirement
  const { createApp } = await import('../src/index.js')
  app = createApp()
})

after(async () => {
  await disconnect()
  await mongo.stop()
})

/**
 * Integration suite for the Express API, run against an in-memory MongoDB.
 * 30 tests across health, auth, the coordinator gate, company/slot maths,
 * uploads (magic-number sniffing, size cap, per-student isolation), review
 * verdicts, certificates and stats. Front end has no test runner of its own.
 */
/** Registers a student and returns an agent that keeps its session cookie. */
async function signedInStudent(email = 'student@kld.edu.ph') {
  const agent = request.agent(app)
  const res = await agent
    .post('/api/auth/register')
    .send({ name: 'Test Student', email, password: 'password123' })
  assert.equal(res.status, 201, JSON.stringify(res.body))
  return { agent, user: res.body.user }
}

/** Creates a coordinator directly (registration can never mint one). */
async function signedInCoordinator(email = 'coord@kld.edu.ph') {
  const bcrypt = (await import('bcryptjs')).default
  await User.create({
    name: 'Test Coordinator',
    email,
    passwordHash: await bcrypt.hash('password123', 4),
    role: 'coordinator',
  })
  const agent = request.agent(app)
  const res = await agent.post('/api/auth/login').send({ email, password: 'password123' })
  assert.equal(res.status, 200, JSON.stringify(res.body))
  return agent
}

async function makeCompany(overrides = {}) {
  return Company.create({
    name: 'Test Hospital',
    address: 'Dasmariñas',
    contactPerson: 'Dr. Test',
    field: 'Clinical Support',
    quota: 2,
    occupied: 0,
    ...overrides,
  })
}

describe('health', () => {
  it('reports connected', async () => {
    const res = await request(app).get('/api/health')
    assert.equal(res.status, 200)
    assert.equal(res.body.database, 'connected')
  })
})

describe('auth', () => {
  it('rejects a bad password with the same message as an unknown user', async () => {
    await signedInStudent('dupe@kld.edu.ph')
    const wrong = await request(app).post('/api/auth/login').send({ email: 'dupe@kld.edu.ph', password: 'nope' })
    const missing = await request(app).post('/api/auth/login').send({ email: 'ghost@kld.edu.ph', password: 'nope' })
    assert.equal(wrong.status, 401)
    assert.equal(missing.status, 401)
    assert.equal(wrong.body.error, missing.body.error)
  })

  it('never returns the password hash', async () => {
    const { user } = await signedInStudent('hashcheck@kld.edu.ph')
    assert.equal(user.passwordHash, undefined)
    const stored = await User.findOne({ email: 'hashcheck@kld.edu.ph' }).select('+passwordHash')
    assert.match(stored.passwordHash, /^\$2[aby]\$/)
  })

  it('will not let registration create a coordinator', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Sneaky', email: 'sneaky@kld.edu.ph', password: 'password123', role: 'coordinator' })
    assert.equal(res.status, 201)
    assert.equal(res.body.user.role, 'student')
  })

  it('rejects a short password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Short', email: 'short@kld.edu.ph', password: 'abc' })
    assert.equal(res.status, 400)
  })

  it('restores a session from the cookie and clears it on logout', async () => {
    const { agent } = await signedInStudent('session@kld.edu.ph')
    assert.equal((await agent.get('/api/auth/me')).status, 200)
    await agent.post('/api/auth/logout')
    assert.equal((await agent.get('/api/auth/me')).status, 401)
  })

  it('keeps student and coordinator sessions separate within one browser cookie jar', async () => {
    await signedInCoordinator('two-tabs-coordinator@kld.edu.ph')
    const browser = request.agent(app)
    const student = await browser.post('/api/auth/register').set('X-KLD-Session', 'anonymous')
      .send({ name: 'Two Tabs Student', email: 'two-tabs-student@kld.edu.ph', password: 'password123' })
    assert.equal(student.status, 201)
    const coordinator = await browser.post('/api/auth/login').set('X-KLD-Session', 'anonymous')
      .send({ email: 'two-tabs-coordinator@kld.edu.ph', password: 'password123' })
    assert.equal(coordinator.status, 200)
    const studentMe = await browser.get('/api/auth/me').set('X-KLD-Session', 'student')
    const coordinatorMe = await browser.get('/api/auth/me').set('X-KLD-Session', 'coordinator')
    assert.equal(studentMe.body.user.email, 'two-tabs-student@kld.edu.ph')
    assert.equal(coordinatorMe.body.user.email, 'two-tabs-coordinator@kld.edu.ph')
    assert.equal((await browser.get('/api/auth/me').set('X-KLD-Session', 'anonymous')).status, 401)
    assert.equal((await browser.get('/api/requirements/queue').set('X-KLD-Session', 'student')).status, 403)
    assert.equal((await browser.get('/api/requirements/queue').set('X-KLD-Session', 'coordinator')).status, 200)
    await browser.post('/api/auth/logout').set('X-KLD-Session', 'student')
    assert.equal((await browser.get('/api/auth/me').set('X-KLD-Session', 'student')).status, 401)
    assert.equal((await browser.get('/api/auth/me').set('X-KLD-Session', 'coordinator')).status, 200)
  })

  it('refuses protected routes when anonymous', async () => {
    assert.equal((await request(app).get('/api/companies')).status, 401)
    assert.equal((await request(app).get('/api/requirements')).status, 401)
  })
})

describe('authorization', () => {
  it('blocks students from coordinator endpoints', async () => {
    const { agent } = await signedInStudent('student-authz@kld.edu.ph')
    const queue = await agent.get('/api/requirements/queue')
    assert.equal(queue.status, 403)
    const create = await agent.post('/api/companies').send({
      name: 'Should Not Exist', address: 'Dasmariñas', contactPerson: 'Dr. No', field: 'HR', quota: 1,
    })
    assert.equal(create.status, 403)
    assert.equal((await agent.get('/api/activity')).status, 403)
    assert.equal((await agent.get('/api/stats')).status, 403)
  })
})

describe('companies', () => {
  it('derives available and status from quota and occupied', async () => {
    const coordinator = await signedInCoordinator('coord2@kld.edu.ph')
    const full = await coordinator.post('/api/companies').send({
      name: 'Full Co', address: 'Dasmariñas', contactPerson: 'Dr. Full', field: 'HR', quota: 3, occupied: 3,
    })
    assert.equal(full.status, 201)
    assert.equal(full.body.company.available, 0)
    assert.equal(full.body.company.status, 'FULL')
  })

  it('rejects occupied greater than quota', async () => {
    const coordinator = await signedInCoordinator('coord3@kld.edu.ph')
    const res = await coordinator.post('/api/companies').send({
      name: 'Bad Co', address: 'Dasmariñas', contactPerson: 'Dr. Bad', field: 'HR', quota: 2, occupied: 5,
    })
    assert.equal(res.status, 400)
    assert.match(res.body.error, /cannot exceed quota/)
  })

  it('searches by name without breaking on regex characters', async () => {
    await makeCompany({ name: 'Unique Searchable Centre' })
    const { agent } = await signedInStudent('search@kld.edu.ph')
    const hit = await agent.get('/api/companies?q=Searchable')
    assert.equal(hit.status, 200)
    assert.ok(hit.body.companies.some(c => c.name === 'Unique Searchable Centre'))
    const paren = await agent.get('/api/companies?q=(')
    assert.equal(paren.status, 200)
  })
})

describe('site capacity and coordinator assignments', () => {
  it('tracks portal and external students separately and frees capacity on removal', async () => {
    const coordinator = await signedInCoordinator('capacity-coord@kld.edu.ph')
    const { user: first } = await signedInStudent('capacity-first@kld.edu.ph')
    const { user: second } = await signedInStudent('capacity-second@kld.edu.ph')
    const company = await makeCompany({ name: 'Capacity Test Site', quota: 3, occupied: 1 })
    const assign = await coordinator.post(`/api/companies/${company._id}/assignments`).send({ studentId: first.id })
    assert.equal(assign.status, 200)
    assert.equal(assign.body.company.assignedCount, 1)
    assert.equal(assign.body.company.externalOccupied, 1)
    assert.equal(assign.body.company.available, 1)
    const updated = await coordinator.patch(`/api/companies/${company._id}`).send({ externalOccupied: 2 })
    assert.equal(updated.status, 200)
    assert.equal(updated.body.company.status, 'FULL')
    assert.equal((await coordinator.post(`/api/companies/${company._id}/assignments`).send({ studentId: second.id })).status, 409)
    const tooSmall = await coordinator.patch(`/api/companies/${company._id}`).send({ quota: 2 })
    assert.equal(tooSmall.status, 400)
    const remove = await coordinator.delete(`/api/companies/${company._id}/assignments/${first.id}`)
    assert.equal(remove.status, 200)
    assert.equal(remove.body.company.available, 1)
    assert.equal(remove.body.company.externalOccupied, 2)
    assert.equal((await User.findById(first.id)).company, null)
    const list = await coordinator.get('/api/companies')
    const site = list.body.companies.find(c => c.id === String(company._id))
    assert.equal(site.assignedCount, 0)
    assert.equal(site.externalOccupied, 2)
  })

  it('shows the same saved site changes to students and coordinators and rejects stale edits', async () => {
    const coordinator = await signedInCoordinator('sync-coord@kld.edu.ph')
    const student = await signedInStudent('sync-student@kld.edu.ph')
    const create = await coordinator.post('/api/companies').send({ name: 'Shared Sync Site', address: 'Main Street', contactPerson: 'Coordinator', field: 'Human Resources', quota: 2, occupied: 0 })
    assert.equal(create.status, 201)
    const site = create.body.company
    const studentList = await student.agent.get('/api/companies')
    assert.equal(studentList.headers['cache-control'], 'no-store')
    assert.equal(studentList.body.companies.find(c => c.id === site.id).available, 2)
    const updated = await coordinator.patch(`/api/companies/${site.id}`).send({ name: 'Shared Updated Site', quota: 3, expectedUpdatedAt: site.updatedAt })
    assert.equal(updated.status, 200)
    const after = (await student.agent.get('/api/companies')).body.companies.find(c => c.id === site.id)
    assert.equal(after.name, 'Shared Updated Site')
    assert.equal(after.available, 3)
    const stale = await coordinator.patch(`/api/companies/${site.id}`).send({ quota: 2, expectedUpdatedAt: '2000-01-01T00:00:00.000Z' })
    assert.equal(stale.status, 409)
    assert.equal((await student.agent.post(`/api/companies/${site.id}/reserve`)).status, 200)
    const seenByCoordinator = (await coordinator.get('/api/companies')).body.companies.find(c => c.id === site.id)
    assert.equal(seenByCoordinator.assignedCount, 1)
    assert.equal(seenByCoordinator.available, 2)
  })

  it('blocks students from assigning and handles the final slot under concurrency', async () => {
    const coordinator = await signedInCoordinator('capacity-race-coord@kld.edu.ph')
    const a = await signedInStudent('capacity-race-a@kld.edu.ph')
    const b = await signedInStudent('capacity-race-b@kld.edu.ph')
    const company = await makeCompany({ name: 'Capacity Race Site', quota: 1, occupied: 0 })
    assert.equal((await a.agent.post(`/api/companies/${company._id}/assignments`).send({ studentId: b.user.id })).status, 403)
    const results = await Promise.all([
      coordinator.post(`/api/companies/${company._id}/assignments`).send({ studentId: a.user.id }),
      b.agent.post(`/api/companies/${company._id}/reserve`),
    ])
    assert.deepEqual(results.map(r => r.status).sort(), [200, 409])
    const count = await User.countDocuments({ role: 'student', company: company._id })
    assert.equal(count, 1)
    assert.equal((await Company.findById(company._id)).occupied, 1)
  })
})

describe('slot reservation', () => {
  it('decrements availability and assigns the student', async () => {
    const company = await makeCompany({ name: 'Slot Co', quota: 2 })
    const { agent } = await signedInStudent('reserve@kld.edu.ph')
    const res = await agent.post(`/api/companies/${company._id}/reserve`)
    assert.equal(res.status, 200)
    assert.equal(res.body.company.occupied, 1)
    assert.equal(res.body.company.available, 1)
    assert.equal((await agent.get('/api/auth/me')).body.user.company, String(company._id))
  })

  it('refuses a second reservation by the same student', async () => {
    const a = await makeCompany({ name: 'Slot Co A' })
    await makeCompany({ name: 'Slot Co B' })
    const { agent } = await signedInStudent('double@kld.edu.ph')
    assert.equal((await agent.post(`/api/companies/${a._id}/reserve`)).status, 200)
    const duplicate = await agent.post(`/api/companies/${a._id}/reserve`)
    assert.equal(duplicate.status, 409)
    assert.equal(duplicate.body.error, 'You already chose a company')
  })

  it('refuses when no slots are left', async () => {
    const company = await makeCompany({ name: 'Tiny Co', quota: 1, occupied: 1 })
    const { agent } = await signedInStudent('noslot@kld.edu.ph')
    const res = await agent.post(`/api/companies/${company._id}/reserve`)
    assert.equal(res.status, 409)
  })

  it('does not oversell the last slot under concurrent requests', async () => {
    const company = await makeCompany({ name: 'Race Co', quota: 1 })
    const students = await Promise.all(
      ['race1', 'race2', 'race3', 'race4', 'race5'].map(n => signedInStudent(`${n}@kld.edu.ph`)),
    )
    const results = await Promise.all(
      students.map(s => s.agent.post(`/api/companies/${company._id}/reserve`)),
    )
    const successes = results.filter(r => r.status === 200).length
    assert.equal(successes, 1, 'exactly one reservation should win')
    const fresh = await Company.findById(company._id)
    assert.equal(fresh.occupied, 1)
    assert.ok(fresh.occupied <= fresh.quota)
  })
})

describe('requirements', () => {
  async function studentWithRequirement(email) {
    const { agent, user } = await signedInStudent(email)
    const requirement = await Requirement.create({
      student: user.id, name: 'Medical Clearance', phase: 'pre', order: 0,
    })
    return { agent, requirement }
  }

  it('upload moves a row to Pending Review', async () => {
    const { agent, requirement } = await studentWithRequirement('upload@kld.edu.ph')
    const res = await agent.post(`/api/requirements/${requirement._id}/upload`).send({ file: 'scan.pdf' })
    assert.equal(res.status, 200)
    assert.equal(res.body.requirement.status, 'Pending Review')
    assert.equal(res.body.requirement.file, 'scan.pdf')
  })

  it('a student cannot upload to someone else’s requirement', async () => {
    const { requirement } = await studentWithRequirement('owner@kld.edu.ph')
    const { agent: intruder } = await signedInStudent('intruder@kld.edu.ph')
    const res = await intruder.post(`/api/requirements/${requirement._id}/upload`).send({ file: 'x.pdf' })
    assert.equal(res.status, 404)
  })

  it('coordinator verification updates the student’s row and is logged', async () => {
    const { agent, requirement } = await studentWithRequirement('verify@kld.edu.ph')
    await agent.post(`/api/requirements/${requirement._id}/upload`).send({ file: 'scan.pdf' })
    const coordinator = await signedInCoordinator('verifier@kld.edu.ph')

    const queue = await coordinator.get('/api/requirements/queue')
    assert.ok(queue.body.queue.some(r => r.document === 'Medical Clearance'))

    const verdict = await coordinator
      .post(`/api/requirements/${requirement._id}/review`)
      .send({ decision: 'Verified' })
    assert.equal(verdict.status, 200)
    assert.equal(verdict.body.requirement.status, 'Verified')

    // The checklist is ordered by `order`, so the reviewed row is looked up by
    // name rather than assumed to be first.
    const mine = await agent.get('/api/requirements')
    const reviewed = mine.body.requirements.find(r => r.name === 'Medical Clearance / Health Certificate')
    assert.equal(reviewed.status, 'Verified')

    const logs = await coordinator.get('/api/activity')
    assert.ok(logs.body.activity.some(a => a.action === 'Approved a document'))
  })

  it('rejecting without a remark is refused', async () => {
    const { agent, requirement } = await studentWithRequirement('reject@kld.edu.ph')
    await agent.post(`/api/requirements/${requirement._id}/upload`).send({ file: 'scan.pdf' })
    const coordinator = await signedInCoordinator('rejecter@kld.edu.ph')
    const res = await coordinator
      .post(`/api/requirements/${requirement._id}/review`)
      .send({ decision: 'Rejected' })
    assert.equal(res.status, 400)
  })

  it('resubmitting clears the old rejection remark', async () => {
    const session = await signedInStudent('resubmit@kld.edu.ph')
    // Reviewing a placeholder named "Medical Clearance" moves the verdict onto the
    // student's canonical "Medical Clearance / Health Certificate" row, so that is
    // the row the student then re-uploads against.
    const placeholder = await Requirement.create({
      student: session.user.id, name: 'Medical Clearance', phase: 'pre', order: 99,
    })
    await session.agent.post(`/api/requirements/${placeholder._id}/upload`).send({ file: 'bad.pdf' })

    const coordinator = await signedInCoordinator('resubmitcoord@kld.edu.ph')
    await coordinator
      .post(`/api/requirements/${placeholder._id}/review`)
      .send({ decision: 'Rejected', remarks: 'Blurry' })

    const mine = await session.agent.get('/api/requirements')
    const targeted = mine.body.requirements.find(r => r.name === 'Medical Clearance / Health Certificate')
    assert.equal(targeted.status, 'Rejected')
    assert.equal(targeted.remarks, 'Blurry')

    const again = await session.agent
      .post(`/api/requirements/${targeted.id}/upload`)
      .send({ file: 'good.pdf' })
    assert.equal(again.body.requirement.remarks, null)
    assert.equal(again.body.requirement.status, 'Pending Review')
  })
})

describe('certificates', () => {
  it('refuses a student who has not finished required hours', async () => {
    const coordinator = await signedInCoordinator('certs1@kld.edu.ph')
    const company = await makeCompany({ name: 'Cert Co' })
    const { user } = await signedInStudent('unfinished@kld.edu.ph')
    await User.findByIdAndUpdate(user.id, {
      company: company._id, field: 'Clinical Support', deploymentStatus: 'Completed', completedHours: 100, requiredHours: 400,
    })
    const res = await coordinator.post('/api/certificates').send({ studentIds: [user.id] })
    assert.equal(res.status, 409)
    assert.equal(res.body.issued.length, 0)
    assert.match(res.body.skipped[0].reason, /Only 100 of 400/)
  })

  it('issues once and refuses a duplicate', async () => {
    const coordinator = await signedInCoordinator('certs2@kld.edu.ph')
    const company = await makeCompany({ name: 'Cert Co 2' })
    const { agent, user } = await signedInStudent('finished@kld.edu.ph')
    await User.findByIdAndUpdate(user.id, {
      $set: {
        company: company._id, field: 'Clinical Support', deploymentStatus: 'Completed', completedHours: 400, requiredHours: 400,
        completedOn: 'May 24, 2025', studentId: '2024-99999',
      },
    })
    await Requirement.updateMany({ student: user.id, phase: 'post' }, { $set: { status: 'Verified' } })
    const first = await coordinator.post('/api/certificates').send({ studentIds: [user.id] })
    assert.equal(first.status, 201)
    assert.equal(first.body.issued.length, 1)

    const second = await coordinator.post('/api/certificates').send({ studentIds: [user.id] })
    assert.equal(second.body.issued.length, 0)
    assert.match(second.body.skipped[0].reason, /already issued/)

    const mine = await agent.get('/api/certificates/me')
    assert.equal(mine.body.certificate.studentName, 'Test Student')
  })
})

describe('stats', () => {
  it('returns four cards whose numbers match the collections', async () => {
    const coordinator = await signedInCoordinator('stats@kld.edu.ph')
    const res = await coordinator.get('/api/stats')
    assert.equal(res.status, 200)
    assert.equal(res.body.stats.length, 4)
    const students = await User.countDocuments({ role: 'student' })
    const card = res.body.stats.find(s => s.key === 'students')
    assert.equal(card.value, students)
  })
})

describe('document files', () => {
  /** The smallest thing that is genuinely a PDF, for the magic-number check. */
  const REAL_PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF')

  /** `signedInStudent` returns `{ agent, user }`, so callers pass that object. */
  async function submittedRequirement(session) {
    const list = await session.agent.get('/api/requirements')
    const target = list.body.requirements[0]
    assert.ok(target, 'a newly registered student should already have a checklist')
    return target
  }

  it('stores the uploaded bytes and serves them back unchanged', async () => {
    const session = await signedInStudent('files@kld.edu.ph')
    const target = await submittedRequirement(session)

    const upload = await session.agent
      .post(`/api/requirements/${target.id}/upload`)
      .send({ file: 'medical-clearance.pdf', contentBase64: REAL_PDF.toString('base64') })
    assert.equal(upload.status, 200)
    assert.equal(upload.body.requirement.status, 'Pending Review')
    assert.equal(upload.body.requirement.hasFile, true)

    const download = await session.agent.get(`/api/requirements/${target.id}/file`)
    assert.equal(download.status, 200)
    assert.equal(download.headers['content-type'], 'application/pdf')
    // The body must be the exact bytes, not a JSON-escaped or truncated version.
    assert.equal(Buffer.byteLength(download.body), REAL_PDF.length)
    assert.ok(Buffer.from(download.body).equals(REAL_PDF))
  })

  it('marks a requirement without bytes as hasFile: false', async () => {
    const session = await signedInStudent('nofile@kld.edu.ph')
    const target = await submittedRequirement(session)
    assert.equal(target.hasFile, false)

    const download = await session.agent.get(`/api/requirements/${target.id}/file`)
    assert.equal(download.status, 404)
    assert.match(download.body.error, /no file has been uploaded/i)
  })

  it('rejects a file whose content is not a PDF, PNG or JPEG', async () => {
    const session = await signedInStudent('fake@kld.edu.ph')
    const target = await submittedRequirement(session)

    const res = await session.agent
      .post(`/api/requirements/${target.id}/upload`)
      .send({ file: 'disguised.pdf', contentBase64: Buffer.from('#!/bin/sh\nid\n').toString('base64') })
    assert.equal(res.status, 400)
    assert.match(res.body.error, /not a PDF, PNG or JPEG/i)
  })

  it('rejects a file over 10 MB', async () => {
    const session = await signedInStudent('big@kld.edu.ph')
    const target = await submittedRequirement(session)

    const oversize = Buffer.alloc(10 * 1024 * 1024 + 16, 0x41)
    oversize.write('%PDF-')
    const res = await session.agent
      .post(`/api/requirements/${target.id}/upload`)
      .send({ file: 'huge.pdf', contentBase64: oversize.toString('base64') })
    assert.equal(res.status, 400)
    assert.match(res.body.error, /limit is 10 MB/i)
  })

  it('will not let one student read another student\'s document', async () => {
    const ownerSession = await signedInStudent('files-owner@kld.edu.ph')
    const target = await submittedRequirement(ownerSession)
    await ownerSession.agent
      .post(`/api/requirements/${target.id}/upload`)
      .send({ file: 'mine.pdf', contentBase64: REAL_PDF.toString('base64') })

    const strangerSession = await signedInStudent('stranger@kld.edu.ph')
    const res = await strangerSession.agent.get(`/api/requirements/${target.id}/file`)
    assert.equal(res.status, 403)
  })

  it('lets a coordinator read any student\'s document', async () => {
    const ownerSession = await signedInStudent('reviewed@kld.edu.ph')
    const target = await submittedRequirement(ownerSession)
    await ownerSession.agent
      .post(`/api/requirements/${target.id}/upload`)
      .send({ file: 'theirs.pdf', contentBase64: REAL_PDF.toString('base64') })

    const coordinator = await signedInCoordinator('viewer@kld.edu.ph')
    const res = await coordinator.get(`/api/requirements/${target.id}/file`)
    assert.equal(res.status, 200)
    assert.equal(Buffer.byteLength(res.body), REAL_PDF.length)
  })

  it('replaces a verified file, resets review, and keeps the old file after an invalid replacement', async () => {
    const session = await signedInStudent('change-file@kld.edu.ph')
    const target = await submittedRequirement(session)
    const first = await session.agent.post(`/api/requirements/${target.id}/upload`)
      .send({ file: 'original.pdf', contentBase64: REAL_PDF.toString('base64') })
    assert.equal(first.status, 200)
    const coordinator = await signedInCoordinator('change-file-reviewer@kld.edu.ph')
    const review = await coordinator.post(`/api/requirements/${target.id}/review`).send({ decision: 'Verified' })
    assert.equal(review.status, 200)
    const bad = await session.agent.post(`/api/requirements/${target.id}/upload`)
      .send({ file: 'bad.pdf', contentBase64: Buffer.from('not a pdf').toString('base64') })
    assert.equal(bad.status, 400)
    const stillThere = await session.agent.get(`/api/requirements/${target.id}/file`)
    assert.ok(Buffer.from(stillThere.body).equals(REAL_PDF))
    const changedPdf = Buffer.from('%PDF-1.7\nreplacement content\n%%EOF')
    const replaced = await session.agent.post(`/api/requirements/${target.id}/upload`)
      .send({ file: 'corrected.pdf', contentBase64: changedPdf.toString('base64') })
    assert.equal(replaced.status, 200)
    assert.equal(replaced.body.requirement.status, 'Pending Review')
    assert.equal(replaced.body.requirement.file, 'corrected.pdf')
    const downloaded = await session.agent.get(`/api/requirements/${target.id}/file`)
    assert.ok(Buffer.from(downloaded.body).equals(changedPdf))
  })

  it('deletes the previous bytes when a document is replaced', async () => {
    const session = await signedInStudent('replace@kld.edu.ph')
    const target = await submittedRequirement(session)
    const { StoredFile } = await import('../src/models.js')

    await session.agent.post(`/api/requirements/${target.id}/upload`)
      .send({ file: 'first.pdf', contentBase64: REAL_PDF.toString('base64') })
    const afterFirst = await StoredFile.countDocuments({})

    await session.agent.post(`/api/requirements/${target.id}/upload`)
      .send({ file: 'second.pdf', contentBase64: REAL_PDF.toString('base64') })
    const afterSecond = await StoredFile.countDocuments({})

    // One in, one out: a replacement must not leave an orphan behind.
    assert.equal(afterSecond, afterFirst)
  })
})

describe('generated documents', () => {
  /** A student with a placement, so letters render with real values. */
  async function placedStudent(email) {
    const { agent, user } = await signedInStudent(email)
    const company = await makeCompany({ name: 'Metro Dasmariñas Medical Center', quota: 5, occupied: 1 })
    await User.findByIdAndUpdate(user.id, {
      company: company._id,
      field: 'Clinical Support',
      program: 'Bachelor of Science in Psychology',
      yearLevel: '4th',
      section: '4A',
      studentId: `2024-${String(Math.floor(Math.random() * 90000) + 10000)}`,
      contactNumber: '0917 000 0000',
      homeAddress: 'Antipolo, Rizal',
    })
    return { agent, user, company }
  }

  it('lists only the templates a student may generate', async () => {
    const { agent } = await placedStudent('docs-list@kld.edu.ph')
    const res = await agent.get('/api/documents/templates')
    assert.equal(res.status, 200)
    assert.deepEqual(res.body.templates.map(t => t.id), ['letter-of-intent'])
  })

  it('lists all four templates for a coordinator', async () => {
    const coordinator = await signedInCoordinator('docs-coord@kld.edu.ph')
    const res = await coordinator.get('/api/documents/templates')
    assert.equal(res.status, 200)
    assert.equal(res.body.templates.length, 4)
  })

  it('fills the Letter of Intent from the database', async () => {
    const { agent } = await placedStudent('docs-loi@kld.edu.ph')
    const res = await agent.get('/api/documents/letter-of-intent/preview')
    assert.equal(res.status, 200)
    const text = res.body.blocks.map(b => b.text ?? (b.lines ?? []).join(' ')).join(' ')
    assert.match(text, /Letter of Intent/i)
    // The student's own particulars must appear, not a placeholder.
    assert.match(text, /Bachelor of Science in Psychology/)
    assert.match(text, /Antipolo, Rizal/)
    // No unresolved placeholder may survive into the output.
    assert.ok(!/\{[a-zA-Z]/.test(text), 'unresolved placeholder left in the preview')
  })

  it('refuses to let a student generate an endorsement letter', async () => {
    const { agent } = await placedStudent('docs-forbid@kld.edu.ph')
    const res = await agent.get('/api/documents/endorsement/preview')
    assert.equal(res.status, 403)
  })

  it('renders the Memorandum of Agreement with every article', async () => {
    const coordinator = await signedInCoordinator('docs-moa@kld.edu.ph')
    const { user, company } = await placedStudent('docs-moa-student@kld.edu.ph')
    const res = await coordinator.get(
      `/api/documents/moa/pdf?studentId=${user.id}&companyId=${company._id}`,
    )
    assert.equal(res.status, 200)
    assert.equal(res.headers['content-type'], 'application/pdf')
    const bytes = Buffer.from(res.body)
    assert.equal(bytes.subarray(0, 5).toString(), '%PDF-')
    // The full instrument is long; a one-page stub would be far smaller.
    assert.ok(bytes.length > 6000, `MoA PDF looks truncated: ${bytes.length} bytes`)
  })

  it('issues a document, freezes it, and serves it back', async () => {
    const coordinator = await signedInCoordinator('docs-issue@kld.edu.ph')
    const { user, company } = await placedStudent('docs-issue-student@kld.edu.ph')

    const issued = await coordinator
      .post('/api/documents/endorsement/issue')
      .send({ studentId: user.id, companyId: company._id })
    assert.equal(issued.status, 201)
    assert.equal(issued.body.document.kind, 'endorsement')
    assert.match(issued.body.document.filename, /\.pdf$/)

    const download = await coordinator.get(`/api/documents/${issued.body.document.id}/file`)
    assert.equal(download.status, 200)
    assert.equal(Buffer.from(download.body).subarray(0, 5).toString(), '%PDF-')

    const list = await coordinator.get('/api/documents')
    assert.ok(list.body.documents.some(d => d.id === issued.body.document.id))

    const log = await coordinator.get('/api/activity')
    assert.ok(log.body.activity.some(a => a.action === 'Issued a document'))
  })

  it('will not let another student read an issued document', async () => {
    const coordinator = await signedInCoordinator('docs-priv@kld.edu.ph')
    const { user, company } = await placedStudent('docs-priv-student@kld.edu.ph')
    const issued = await coordinator
      .post('/api/documents/letter-of-intent/issue')
      .send({ studentId: user.id, companyId: company._id })

    const strangerSession = await signedInStudent('docs-priv-stranger@kld.edu.ph')
    const res = await strangerSession.agent.get(`/api/documents/${issued.body.document.id}/file`)
    assert.equal(res.status, 403)
  })

  it('lets a student fill in the profile fields the letters print', async () => {
    const { agent } = await placedStudent('docs-profile@kld.edu.ph')
    const res = await agent.patch('/api/students/me/profile').send({
      contactNumber: '0999 111 2222',
      homeAddress: 'Brgy. San Isidro, Antipolo',
      startDate: '2026-01-15',
    })
    assert.equal(res.status, 200)
    assert.equal(res.body.student.contactNumber, '0999 111 2222')

    const bad = await agent.patch('/api/students/me/profile').send({ startDate: 'not-a-date' })
    assert.equal(bad.status, 400)
  })
})

describe('manual deployment status', () => {
  it('allows only coordinators to set a valid status without changing hours', async () => {
    const { agent: student, user } = await signedInStudent('deployment-status-test@kld.edu.ph')
    const coordinator = await signedInCoordinator('deployment-coord-test@kld.edu.ph')
    const path = `/api/students/${user.id}/deployment-status`
    assert.equal((await student.patch(path).send({ status: 'Deployed' })).status, 403)
    assert.equal((await coordinator.patch(path).send({ status: 'Invalid' })).status, 400)
    assert.equal((await coordinator.patch('/api/students/invalid/deployment-status').send({ status: 'Deployed' })).status, 400)
    assert.equal((await coordinator.patch(path).send({ status: 'Completed' })).status, 200)
    const list = await coordinator.get('/api/students')
    const row = list.body.students.find(s => s.id === user.id)
    assert.equal(row.deploymentStatus, 'Completed')
    assert.equal(row.completedHours, 0)
  })
})


describe('certificate release restrictions', () => {
  it('requires coordinator, completed status, required hours, and each verified post-OJT document', async () => {
    const coordinator = await signedInCoordinator('cert-rule-coord@kld.edu.ph')
    const { agent, user } = await signedInStudent('cert-rule-student@kld.edu.ph')
    const company = await makeCompany({ name: 'Completion Rules Company' })
    await User.findByIdAndUpdate(user.id, { company: company._id, field: 'Clinical Support', studentId: 'CERT-RULE-1', completedHours: 400, requiredHours: 400 })
    const path = '/api/certificates'
    assert.equal((await agent.post(path).send({ studentIds: [user.id] })).status, 403)
    let response = await coordinator.post(path).send({ studentIds: [user.id] })
    assert.equal(response.status, 409)
    assert.match(response.body.error, /status/)
    await User.findByIdAndUpdate(user.id, { deploymentStatus: 'Completed', completedHours: 100 })
    response = await coordinator.post(path).send({ studentIds: [user.id] })
    assert.equal(response.status, 409)
    assert.match(response.body.error, /100 of 400/)
    await User.findByIdAndUpdate(user.id, { completedHours: 400 })
    await Requirement.updateMany({ student: user.id, phase: 'post', name: { $ne: 'Evaluation Form from Supervisor' } }, { $set: { status: 'Verified' } })
    response = await coordinator.post(path).send({ studentIds: [user.id] })
    assert.equal(response.status, 409)
    assert.match(response.body.error, /post-OJT/)
    assert.equal((await agent.get('/api/certificates/me')).body.certificate, null)
    assert.equal((await coordinator.get('/api/students/eligible')).body.students.some(s => s.id === user.id), false)
    await Requirement.updateOne({ student: user.id, name: 'Evaluation Form from Supervisor' }, { $set: { status: 'Verified' } })
    assert.equal((await coordinator.get('/api/students/eligible')).body.students.some(s => s.id === user.id), true)
    assert.equal((await coordinator.post(path).send({ studentIds: [user.id] })).status, 201)
    assert.ok((await agent.get('/api/certificates/me')).body.certificate)
  })
  it('only allows a coordinator to update hours', async () => {
    const { agent, user } = await signedInStudent('hours-rule-student@kld.edu.ph')
    const coordinator = await signedInCoordinator('hours-rule-coord@kld.edu.ph')
    const path = `/api/students/${user.id}/hours`
    assert.equal((await agent.patch(path).send({ completedHours: 400 })).status, 403)
    assert.equal((await coordinator.patch(path).send({ completedHours: -1 })).status, 400)
    assert.equal((await coordinator.patch(path).send({ completedHours: 400 })).status, 200)
    assert.equal((await User.findById(user.id)).completedHours, 400)
  })
})
