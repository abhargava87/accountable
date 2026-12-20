// Add or edit a deal (spec 2.1, 2.2). The stage rules are applied here as the user types (R1, R3, R4), and
// the server applies them again on save. Mounted only while open.
import { useState } from 'react';
import { Controller, FormProvider, useForm, useFormContext, useWatch } from 'react-hook-form';
import {
  useContacts,
  useCreateDeal,
  useOrganizations,
  useStages,
  useUpdateDeal,
  type DealInput,
} from '../../api/queries';
import type { Deal, StageInfo, StageKey } from '../../api/types';
import { Dialog } from '../../components/Dialog';
import { Field } from '../../components/Field';
import { FormFooter } from '../../components/FormFooter';
import { Select, type SelectOption } from '../../components/Select';
import { isOpenStage, REOPEN_DAYS } from '../../lib/deals';
import { addDaysIso, todayIso } from '../../lib/format';
import { applyServerErrors } from '../../lib/forms';
import { isBlank, isRealIsoDate, MESSAGES, parseDollars, parsePercent } from '../../lib/validation';

interface Values {
  name: string;
  organization_id: string;
  main_contact_id: string;
  stage: StageKey;
  value: string;
  probability: string;
  close_date: string;
}

interface DealFormProps {
  onClose: () => void;
  // Null when adding.
  deal: Deal | null;
  // The stage a new deal starts in, when it was added from a pipeline column.
  initialStage?: StageKey;
  today?: string;
}

export function DealForm({ onClose, deal, initialStage = 'new', today = todayIso() }: DealFormProps) {
  const editing = deal !== null;
  const stages = useStages().data;
  const create = useCreateDeal();
  const update = useUpdateDeal(deal?.id ?? 0);
  const startStage: StageKey = deal?.stage ?? initialStage;
  const form = useForm<Values>({
    defaultValues: valuesOf(deal, startStage, usualProbability(stages, startStage), today),
  });
  const {
    handleSubmit,
    setError,
    formState: { errors },
  } = form;

  const submit = handleSubmit(async (values) => {
    const body = bodyOf(values, editing);
    try {
      if (editing) await update.mutateAsync(body);
      else await create.mutateAsync(body);
      onClose();
    } catch (error) {
      const root = applyServerErrors(error, setError);
      if (root) setError('root', { message: root });
    }
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={editing ? 'Edit deal' : 'Add deal'}>
      <FormProvider {...form}>
        <form onSubmit={submit} noValidate>
          {errors.root ? (
            <p className="field-error form-root-error" role="alert">
              {errors.root.message}
            </p>
          ) : null}
          <DealPartyFields />
          <DealTermsFields deal={deal} today={today} />
          <FormFooter
            onCancel={onClose}
            submitLabel={editing ? 'Save' : 'Add deal'}
            pending={create.isPending || update.isPending}
          />
        </form>
      </FormProvider>
    </Dialog>
  );
}

function valuesOf(deal: Deal | null, startStage: StageKey, usual: number | undefined, today: string): Values {
  return {
    name: deal?.name ?? '',
    organization_id: deal?.organization ? String(deal.organization.id) : '',
    main_contact_id: deal?.main_contact ? String(deal.main_contact.id) : '',
    stage: startStage,
    value: deal ? String(deal.value) : '',
    probability: deal ? String(deal.probability) : String(usual ?? ''),
    close_date: deal ? deal.close_date : addDaysIso(today, REOPEN_DAYS),
  };
}

function bodyOf(values: Values, editing: boolean): DealInput {
  return {
    name: values.name.trim(),
    organization_id: Number(values.organization_id),
    main_contact_id: Number(values.main_contact_id),
    stage: values.stage,
    // A blank value is $0 (spec 2.1). parseDollars returns null for a blank field.
    value: parseDollars(values.value) ?? 0,
    probability: parsePercent(values.probability) as number,
    ...closeDateFields(values, editing),
  };
}

// A closed deal's date is set by the server, so it's only sent when the deal is open, or when adding one.
// A new open deal with no date is sent as null, and the server closes it 30 days out (spec 2.1).
function closeDateFields(values: Values, editing: boolean): { close_date?: string | null } {
  if (isOpenStage(values.stage)) return { close_date: values.close_date || null };
  return editing ? {} : { close_date: null };
}

// The name and the two links a deal needs (spec 2.1).
function DealPartyFields() {
  const organizations = useOrganizations().data ?? [];
  const contacts = useContacts().data ?? [];
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<Values>();
  const organizationOptions: SelectOption[] = organizations.map((organization) => ({
    value: String(organization.id),
    label: organization.name,
  }));
  const contactOptions: SelectOption[] = contacts.map((contact) => ({
    value: String(contact.id),
    label: contact.name,
  }));

  return (
    <>
      <Field label="Name" error={errors.name?.message}>
        <input type="text" {...register('name', { validate: (value) => !isBlank(value) || MESSAGES.name })} />
      </Field>
      <div className="form-row">
        <Controller
          name="organization_id"
          control={control}
          rules={{ validate: (value) => value !== '' || MESSAGES.organization }}
          render={({ field }) => (
            <Field label="Organization" error={errors.organization_id?.message}>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                options={organizationOptions}
                placeholder="Choose an organization"
              />
            </Field>
          )}
        />
        <Controller
          name="main_contact_id"
          control={control}
          rules={{ validate: (value) => value !== '' || MESSAGES.mainContact }}
          render={({ field }) => (
            <Field label="Main contact" error={errors.main_contact_id?.message}>
              <Select
                value={field.value}
                onValueChange={field.onChange}
                options={contactOptions}
                placeholder="Choose a main contact"
              />
            </Field>
          )}
        />
      </div>
    </>
  );
}

// The stage, value, probability and close date. The stage rules (R1, R3, R4) are applied here as the user types.
function DealTermsFields({ deal, today }: { deal: Deal | null; today: string }) {
  const editing = deal !== null;
  const stages = useStages().data;
  const {
    register,
    control,
    setValue,
    getValues,
    formState: { errors },
  } = useFormContext<Values>();
  // Once the user types a probability, a stage change leaves it alone (R1).
  const [probabilityTyped, setProbabilityTyped] = useState(false);
  const stage = useWatch({ control, name: 'stage' });
  const closed = !isOpenStage(stage);
  // A closed deal's date is the day it was won or lost: the saved date if the stage is unchanged, else today (R3).
  const closedDate = deal && stage === deal.stage ? deal.close_date : today;
  const stageOptions: SelectOption[] = (stages ?? []).map((info) => ({ value: info.key, label: info.label }));

  function changeStage(next: StageKey) {
    const current = getValues('stage');
    setValue('stage', next);
    if (!probabilityTyped) {
      const usual = usualProbability(stages, next);
      if (usual !== undefined) setValue('probability', String(usual));
    }
    // Reopening a won or lost deal sets the close date 30 days out, unless the user types another (R4).
    if (isOpenStage(next) && !isOpenStage(current)) setValue('close_date', addDaysIso(today, REOPEN_DAYS));
  }

  return (
    <>
      <div className="form-row">
        <Controller
          name="stage"
          control={control}
          render={({ field }) => (
            <Field label="Stage" error={errors.stage?.message}>
              <Select
                value={field.value}
                onValueChange={(value) => changeStage(value as StageKey)}
                options={stageOptions}
              />
            </Field>
          )}
        />
        <Field label="Value" error={errors.value?.message} hint="Whole dollars. Leave blank for $0.">
          <input
            type="text"
            inputMode="numeric"
            {...register('value', {
              validate: (value) => isBlank(value) || parseDollars(value) !== null || MESSAGES.dollars,
            })}
          />
        </Field>
      </div>
      <div className="form-row">
        <Field label="Probability" error={errors.probability?.message} hint="A whole percent, from 0 to 100.">
          <input
            type="text"
            inputMode="numeric"
            {...register('probability', {
              onChange: () => setProbabilityTyped(true),
              validate: (value) => parsePercent(value) !== null || MESSAGES.percent,
            })}
          />
        </Field>
        {closed ? (
          <Field label="Close date" hint="Set to the day the deal was won or lost.">
            <input type="date" readOnly value={closedDate} />
          </Field>
        ) : (
          <Field
            label="Close date"
            error={errors.close_date?.message}
            hint={
              editing
                ? 'The date you expect the deal to close.'
                : 'The date you expect the deal to close. Leave it blank to close 30 days out.'
            }
          >
            <input
              type="date"
              {...register('close_date', {
                // A new deal may leave the date blank (spec 2.1); an edited open deal needs one.
                validate: (value) => {
                  if (!value) return editing ? MESSAGES.closeDate : true;
                  return isRealIsoDate(value) || MESSAGES.date;
                },
              })}
            />
          </Field>
        )}
      </div>
    </>
  );
}

// The usual probability of a stage, from the server's stage list (R1). Undefined until the list has loaded.
function usualProbability(stages: StageInfo[] | undefined, stage: StageKey): number | undefined {
  return stages?.find((info) => info.key === stage)?.probability;
}
