import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { dashboardPlacementMetrics } from '../src/admin/dashboardMetrics.ts'
import type { ApiTrackerStudent } from '../src/lib/api'

function student(overrides: Partial<ApiTrackerStudent> = {}): ApiTrackerStudent {
  return { id: '1', name: 'Student', email: 'test@example.com', studentId: '', company: '', field: '', verifiedRequirements: 0, requiredRequirements: 7, completedHours: 0, requiredHours: 400, ...overrides }
}

test('counts only actual assigned student records, not outside occupancy', () => {
  const result = dashboardPlacementMetrics([student({ company: 'A', field: 'Human Resources' })])
  assert.equal(result.placedStudents.length, 1)
  assert.deepEqual(result.placementByField, [{ field: 'Human Resources', count: 1 }])
})

test('ignores unassigned records and labels missing fields', () => {
  const result = dashboardPlacementMetrics([student(), student({ id: '2', company: 'A' }), student({ id: '3', company: 'B', field: 'Clinical Support' })])
  assert.equal(result.placedStudents.length, 2)
  assert.deepEqual(result.placementByField, [{ field: 'Clinical Support', count: 1 }, { field: 'Field not specified', count: 1 }])
})
