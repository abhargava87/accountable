// One deal (spec 2.4): a header with name, stage and value; a details panel with links, Late pill and Edit;
// the timeline with Log activity.
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ApiError } from '../../api/client';
import { useDeal, useTeamTime } from '../../api/queries';
import { ActivitySection } from '../activities/ActivitySection';
import { MissingLink } from '../../components/MissingLink';
import { NotSet } from '../../components/NotSet';
import { PageHeader } from '../../components/PageHeader';
import { Pill } from '../../components/Pill';
import { StagePill } from '../../components/StagePill';
import { isLate } from '../../lib/deals';
import { errorText } from '../../lib/forms';
import { formatDate, money, percent } from '../../lib/format';
import { DealForm } from './DealForm';

export function DealPage() {
  const { id = '' } = useParams();
  const { data, error } = useDeal(Number(id));
  const [editing, setEditing] = useState(false);
  const { today } = useTeamTime();

  if (error) {
    const message = error instanceof ApiError && error.status === 404 ? 'Deal not found.' : errorText(error);
    return (
      <>
        <PageHeader title="Deal" />
        <section className="panel">{message}</section>
      </>
    );
  }
  if (!data) return null;

  return (
    <>
      <PageHeader
        eyebrow="Details and the timeline."
        title={data.name}
        actions={
          <>
            <StagePill stage={data.stage} />
            <span className="num deal-value">{money(data.value)}</span>
          </>
        }
      />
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
              <dt>Organization</dt>
              <dd>
                {data.organization ? (
                  <Link className="record-link" to={`/organizations/${data.organization.id}`}>
                    {data.organization.name}
                  </Link>
                ) : (
                  <MissingLink text="No organization" />
                )}
              </dd>
              <dt>Main contact</dt>
              <dd>
                {data.main_contact ? (
                  <Link className="record-link" to={`/contacts/${data.main_contact.id}`}>
                    {data.main_contact.name}
                  </Link>
                ) : (
                  <MissingLink text="No contact" />
                )}
              </dd>
              <dt>Value</dt>
              <dd className="num">{money(data.value)}</dd>
              <dt>Probability</dt>
              <dd className="num">{percent(data.probability)}</dd>
              <dt>Close date</dt>
              <dd>
                {data.close_date ? <span className="num">{formatDate(data.close_date)}</span> : <NotSet />}
                {isLate(data, today) ? (
                  <Pill tone="late" className="late-tag">
                    Late
                  </Pill>
                ) : null}
              </dd>
            </dl>
            {data.added_by ? <p className="muted">Added by {data.added_by}</p> : null}
          </section>
        </div>
        <div className="record-column">
          <ActivitySection parent={{ dealId: data.id }} entries={data.timeline} />
        </div>
      </div>
      {editing ? <DealForm deal={data} onClose={() => setEditing(false)} today={today} /> : null}
    </>
  );
}
