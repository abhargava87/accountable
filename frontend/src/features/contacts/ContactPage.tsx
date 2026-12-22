// One contact (spec 2.4): details with Edit, the deals where it is the main contact, and the timeline.
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ApiError } from '../../api/client';
import { useContact } from '../../api/queries';
import { ActivitySection } from '../activities/ActivitySection';
import { NotSet } from '../../components/NotSet';
import { PageHeader } from '../../components/PageHeader';
import { StagePill } from '../../components/StagePill';
import { StatusPill } from '../../components/StatusPill';
import { errorText } from '../../lib/forms';
import { formatDate, money } from '../../lib/format';
import { ContactForm } from './ContactForm';

export function ContactPage() {
  const { id = '' } = useParams();
  const { data, error } = useContact(Number(id));
  const [editing, setEditing] = useState(false);

  if (error) {
    const message = error instanceof ApiError && error.status === 404 ? 'Contact not found.' : errorText(error);
    return (
      <>
        <PageHeader title="Contact" />
        <section className="panel">{message}</section>
      </>
    );
  }
  if (!data) return null;

  return (
    <>
      <PageHeader eyebrow="Details, deals and the timeline." title={data.name} />
      <div className="record-layout">
        <div className="record-column">
          <section className="panel">
            <div className="panel-head">
              <h2>Details</h2>
              <button type="button" className="btn-secondary" onClick={() => setEditing(true)}>
                Edit
              </button>
            </div>
            <dl className="details">
              <dt>Status</dt>
              <dd>
                <StatusPill status={data.status} />
              </dd>
              <dt>Email</dt>
              <dd>
                {data.email ? (
                  <a className="record-link" href={`mailto:${data.email}`}>
                    {data.email}
                  </a>
                ) : (
                  <NotSet />
                )}
              </dd>
              <dt>Phone</dt>
              <dd>{data.phone ?? <NotSet />}</dd>
              <dt>Job title</dt>
              <dd>{data.job_title ?? <NotSet />}</dd>
              <dt>Organization</dt>
              <dd>
                {data.organization ? (
                  <Link className="record-link" to={`/organizations/${data.organization.id}`}>
                    {data.organization.name}
                  </Link>
                ) : (
                  <NotSet />
                )}
              </dd>
            </dl>
            {data.added_by ? <p className="muted">Added by {data.added_by}</p> : null}
          </section>
          <section className="panel">
            <div className="panel-head">
              <h2>Deals</h2>
            </div>
            {data.deals.length === 0 ? (
              <p className="muted">No deals where this contact is the main contact.</p>
            ) : (
              <table className="data-table compact-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Stage</th>
                    <th>Value</th>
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
                      <td className="num">{formatDate(deal.close_date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
        <div className="record-column">
          <ActivitySection parent={{ contactId: data.id }} entries={data.timeline} showDealNames />
        </div>
      </div>
      {editing ? <ContactForm contact={data} onClose={() => setEditing(false)} /> : null}
    </>
  );
}
