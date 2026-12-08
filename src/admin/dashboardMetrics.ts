import type { ApiTrackerStudent } from '../lib/api'

/** Portal student records only; external site occupancy is not a student record. */
export function dashboardPlacementMetrics(students: ApiTrackerStudent[]) {
  const placedStudents = students.filter(student => Boolean(student.company))
  const counts = placedStudents.reduce<Record<string, number>>((totals, student) => {
    const field = student.field?.trim() || 'Field not specified'
    totals[field] = (totals[field] ?? 0) + 1
    return totals
  }, {})
  const placementByField = Object.entries(counts)
    .map(([field, count]) => ({ field, count }))
    .sort((a, b) => a.field.localeCompare(b.field))
  return { placedStudents, placementByField }
}
