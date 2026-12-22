// One organization (spec 2.4): its details with Edit, then its contacts and deals. No timeline.
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useOrganization } from '../../api/queries';
import { ApiError } from '../../api/client';
import { NotSet } from '../../components/NotSet';
import { PageHeader } from '../../components/PageHeader';
import { StagePill } from '../../components/StagePill';
import { StatusPill } from '../../components/StatusPill';
import { errorText } from '../../lib/forms';
import { formatDate, money, percent } from '../../lib/format';
import { OrganizationForm } from './OrganizationForm';
import { WebsiteLink } from './WebsiteLink';

export function OrganizationPage() {
  const { id = '' } = useParams();
  const { data, error } = useOrganization(Number(id));
  const [editing, setEditing] = useState(false);

  if (error) {
    const message = error instanceof ApiError && error.status === 404 ? 'Organization not found.' : errorText(error);
    return (
      <>
        <PageHeader title="Organization" />
        <section className="panel">{message}</section>
      </>
    );
  }
  if (!data) return null;

  return (
    <>
      <PageHeader eyebrow="Details, contacts and deals for this organization." title={data.name} />
      <section className="panel">
        <div className="panel-head">
          <h2>Details</h2>
          <button type="button" className="btn-secondary" onClick={() => setEditing(true)}>
            Edit
          </button>
        </div>
        <dl className="details">
          <dt>Website</dt>
          <dd>{data.website ? <WebsiteLink website={data.website} /> : <NotSet />}</dd>
          <dt>Industry</dt>
          <dd>{data.industry ?? <NotSet />}</dd>
          <dt>Notes</dt>
          <dd className="notes">{data.notes ?? <NotSet />}</dd>
        </dl>
        {data.added_by ? <p className="muted">Added by {data.added_by}</p> : null}
      </section>
      <section className="panel">
        <div className="panel-head">
          <h2>Contacts</h2>
        </div>
        {data.contacts.length === 0 ? (
          <p className="muted">No contacts yet.</p>
        ) : (
          <table className="data-table compact-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Job title</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.contacts.map((contact) => (
                <tr key={contact.id}>
                  <td>
                    <Link className="record-link" to={`/contacts/${contact.id}`}>
                      {contact.name}
                    </Link>
                  </td>
                  <td>{contact.job_title ?? ''}</td>
                  <td>
                    <StatusPill status={contact.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section className="panel">
        <div className="panel-head">
          <h2>Deals</h2>
        </div>
        {data.deals.length === 0 ? (
          <p className="muted">No deals yet.</p>
        ) : (
          <table className="data-table compact-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Stage</th>
                <th>Value</th>
                <th>Probability</th>
                <th>Close date</th>
              </tr>
            </thead>
            <tbody>
              {data.deals.map((deal) => (
                <tr key={deal.id}>
                  <td>
                    <Link className="record-link" to={`/deals/${deal.id}`}>
                      {deal.name}
                    </Link>
                  </td>
                  <td>
                    <StagePill stage={deal.stage} />
                  </td>
                  <td className="num">{money(deal.value)}</td>
                  <td className="num">{percent(deal.probability)}</td>
                  <td className="num">{formatDate(deal.close_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      {editing ? <OrganizationForm organization={data} onClose={() => setEditing(false)} /> : null}
    </>
  );
}
