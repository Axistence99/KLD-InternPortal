import { INTERNS } from '../data/mockData'
import { areAllRequirementsVerified, completionPercent, deploymentStatus } from '../lib/documentDisplay'
import { Badge, Icon } from '../components/primitives'
import { PageHeading } from '../components/shared'

const TABLE_COLUMNS = ['Student', 'Assigned Company', 'Field of Work', 'Pre-Deployment', 'Practicum Hours', 'Status']

/** Read-only tracker of placement, requirement and hour progress. */
export function DeploymentPage() {
  return <>
    <PageHeading title="Intern deployment tracker" sub="Monitor assigned placements, compliance, and practicum hour progress for all interns."/>

    <div className="filterbar">
      <div className="searchbox"><Icon name="search"/><input placeholder="Search intern name or email..." aria-label="Search intern name or email"/></div>
      <select aria-label="Filter by HTE company"><option>All HTE companies</option></select>
      <select aria-label="Filter by deployment status"><option>All deployment statuses</option></select>
    </div>

    <section className="panel table-wrap">
      <table>
        <thead><tr>{TABLE_COLUMNS.map(column => <th key={column}>{column}</th>)}</tr></thead>
        <tbody>
          {INTERNS.map(intern => {
            const requirementsVerified = areAllRequirementsVerified(intern.verifiedRequirements, intern.requiredRequirements)
            const status = deploymentStatus(intern.completedHours, intern.requiredHours)
            return <tr key={intern.email}>
              <td><b>{intern.name}</b><small>{intern.email}</small></td>
              <td>{intern.company}</td>
              <td><Badge tone="slate">{intern.field}</Badge></td>
              <td>
                <Badge tone={requirementsVerified ? 'emerald' : 'amber'}>
                  {intern.verifiedRequirements} / {intern.requiredRequirements} Verified
                </Badge>
              </td>
              <td>
                <div className="hours-cell">
                  <b>{intern.completedHours} / {intern.requiredHours} hrs</b>
                  <div><i style={{ width: `${completionPercent(intern.completedHours, intern.requiredHours)}%` }}/></div>
                </div>
              </td>
              <td><Badge tone={status.tone}>{status.label}</Badge></td>
            </tr>
          })}
        </tbody>
      </table>
    </section>
  </>
}
