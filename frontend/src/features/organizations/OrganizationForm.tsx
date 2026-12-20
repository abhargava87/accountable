// Add or edit an organization (spec 2.1). Name is required. The dialog is mounted only while it is open,
// so every open starts from the record's current values.
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import { useForm } from 'react-hook-form';
import { useCreateOrganization, useUpdateOrganization } from '../../api/queries';
import type { Organization } from '../../api/types';
import { Dialog } from '../../components/Dialog';
import { Field } from '../../components/Field';
import { FormFooter } from '../../components/FormFooter';
import { applyServerErrors } from '../../lib/forms';
import { isBlank, MESSAGES } from '../../lib/validation';

interface Values {
  name: string;
  website: string;
  industry: string;
  notes: string;
}

interface OrganizationFormProps {
  onClose: () => void;
  // Null when adding.
  organization: Organization | null;
}

function valuesOf(organization: Organization | null): Values {
  return {
    name: organization?.name ?? '',
    website: organization?.website ?? '',
    industry: organization?.industry ?? '',
    notes: organization?.notes ?? '',
  };
}

function trimmed(values: Values): Values {
  return {
    name: values.name.trim(),
    website: values.website.trim(),
    industry: values.industry.trim(),
    notes: values.notes.trim(),
  };
}

export function OrganizationForm({ onClose, organization }: OrganizationFormProps) {
  const editing = organization !== null;
  const create = useCreateOrganization();
  const update = useUpdateOrganization(organization?.id ?? 0);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values>({ defaultValues: valuesOf(organization) });

  const submit = handleSubmit(async (values) => {
    try {
      if (editing) await update.mutateAsync(trimmed(values));
      else await create.mutateAsync(trimmed(values));
      onClose();
    } catch (error) {
      const root = applyServerErrors(error, setError);
      if (root) setError('root', { message: root });
    }
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={editing ? 'Edit organization' : 'Add organization'}>
      <form onSubmit={submit} noValidate>
        {errors.root ? (
          <p className="field-error form-root-error" role="alert">
            {errors.root.message}
          </p>
        ) : null}
        <OrganizationFields register={register} errors={errors} />
        <FormFooter
          onCancel={onClose}
          submitLabel={editing ? 'Save' : 'Add organization'}
          pending={create.isPending || update.isPending}
        />
      </form>
    </Dialog>
  );
}

function OrganizationFields({ register, errors }: { register: UseFormRegister<Values>; errors: FieldErrors<Values> }) {
  return (
    <>
      <Field label="Name" error={errors.name?.message}>
        <input type="text" {...register('name', { validate: (value) => !isBlank(value) || MESSAGES.name })} />
      </Field>
      <Field label="Website" error={errors.website?.message}>
        <input type="text" {...register('website')} />
      </Field>
      <Field label="Industry" error={errors.industry?.message}>
        <input type="text" {...register('industry')} />
      </Field>
      <Field label="Notes" error={errors.notes?.message}>
        <textarea rows={4} {...register('notes')} />
      </Field>
    </>
  );
}
