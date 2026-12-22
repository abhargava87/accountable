// Log an activity, or edit one (spec 2.4). A note, call or email, with a time and an optional follow-up date.
// The dialog is mounted only while it is open, so every open starts from the entry's current values.
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useCreateActivity, useTeamTime, useUpdateActivity, type ActivityInput } from '../../api/queries';
import type { ActivityKind, TimelineEntry } from '../../api/types';
import { Checkbox } from '../../components/Checkbox';
import { Dialog } from '../../components/Dialog';
import { Field } from '../../components/Field';
import { FormFooter } from '../../components/FormFooter';
import { Select } from '../../components/Select';
import { toInputValue } from '../../lib/dates';
import { applyServerErrors } from '../../lib/forms';
import { isBlank, isRealIsoDate, MESSAGES } from '../../lib/validation';

interface Values {
  kind: ActivityKind;
  occurred_at: string;
  description: string;
  follow_up_date: string;
  done: boolean;
}

const KIND_OPTIONS = [
  { value: 'note', label: 'Note' },
  { value: 'call', label: 'Call' },
  { value: 'email', label: 'Email' },
];

interface ActivityDialogProps {
  onClose: () => void;
  // Where a new activity goes: a contact or a deal.
  parent: { contactId: number } | { dealId: number };
  // The entry being edited, or null when logging a new one.
  activity: TimelineEntry | null;
}

function valuesFor(activity: TimelineEntry | null, defaultWhen: string): Values {
  return {
    kind: activity && activity.kind !== 'stage_change' ? activity.kind : 'note',
    occurred_at: activity ? toInputValue(activity.occurred_at) : defaultWhen,
    description: activity?.description ?? '',
    follow_up_date: activity?.follow_up_date ?? '',
    done: activity?.done ?? false,
  };
}

// A datetime-local value: a real date, then a time of day.
function isValidDateTime(value: string): boolean {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/.exec(value);
  return Boolean(match) && isRealIsoDate(match![1]) && Number(match![2]) < 24 && Number(match![3]) < 60;
}

export function ActivityDialog({ onClose, parent, activity }: ActivityDialogProps) {
  const editing = activity !== null;
  // The When field holds the team's minute when the dialog opened. Left alone, it isn't sent, so the server stamps the exact time.
  const { now } = useTeamTime();
  const [defaultWhen] = useState(now);
  const initialWhen = activity ? toInputValue(activity.occurred_at) : defaultWhen;
  const create = useCreateActivity();
  const update = useUpdateActivity(activity?.id ?? 0);
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<Values>({ defaultValues: valuesFor(activity, defaultWhen) });

  const submit = handleSubmit(async (values) => {
    const body: ActivityInput = {
      kind: values.kind,
      description: values.description.trim(),
      follow_up_date: values.follow_up_date || null,
      ...(values.occurred_at === initialWhen ? {} : { occurred_at: values.occurred_at }),
    };
    try {
      if (editing) {
        await update.mutateAsync({ ...body, done: values.done });
      } else {
        const target = 'contactId' in parent ? { contact_id: parent.contactId } : { deal_id: parent.dealId };
        await create.mutateAsync({ ...body, ...target });
      }
      onClose();
    } catch (error) {
      const root = applyServerErrors(error, setError);
      if (root) setError('root', { message: root });
    }
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={editing ? 'Edit activity' : 'Log activity'}>
      <form onSubmit={submit} noValidate>
        {errors.root ? (
          <p className="field-error form-root-error" role="alert">
            {errors.root.message}
          </p>
        ) : null}
        <div className="form-row">
          <Controller
            name="kind"
            control={control}
            render={({ field }) => (
              <Field label="Type" error={errors.kind?.message}>
                <Select value={field.value} onValueChange={field.onChange} options={KIND_OPTIONS} />
              </Field>
            )}
          />
          <Field label="When" error={errors.occurred_at?.message}>
            <input
              type="datetime-local"
              {...register('occurred_at', { validate: (value) => isValidDateTime(value) || MESSAGES.dateTime })}
            />
          </Field>
        </div>
        <Field label="Description" error={errors.description?.message}>
          <textarea
            rows={3}
            {...register('description', { validate: (value) => !isBlank(value) || MESSAGES.description })}
          />
        </Field>
        <Field
          label="Follow-up date"
          error={errors.follow_up_date?.message}
          hint="Optional. It shows on the dashboard until it's done."
        >
          <input
            type="date"
            {...register('follow_up_date', { validate: (value) => !value || isRealIsoDate(value) || MESSAGES.date })}
          />
        </Field>
        {editing ? (
          <Controller
            name="done"
            control={control}
            render={({ field }) => (
              <div className="field field-check">
                <Checkbox label="Done" checked={field.value} onCheckedChange={field.onChange} />
                <span>Done</span>
              </div>
            )}
          />
        ) : null}
        <FormFooter
          onCancel={onClose}
          submitLabel={editing ? 'Save' : 'Log activity'}
          pending={create.isPending || update.isPending}
        />
      </form>
    </Dialog>
  );
}
