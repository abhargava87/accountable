// Add or edit a contact (spec 2.1). Name is required; the email must look like an address if given.
// New contacts start as leads. Mounted only while open.
import type { Control, FieldErrors, UseFormRegister } from 'react-hook-form';
import { Controller, useForm } from 'react-hook-form';
import { useCreateContact, useOrganizations, useUpdateContact, type ContactInput } from '../../api/queries';
import type { Contact, ContactStatus, Organization } from '../../api/types';
import { Dialog } from '../../components/Dialog';
import { Field } from '../../components/Field';
import { FormFooter } from '../../components/FormFooter';
import { Select, type SelectOption } from '../../components/Select';
import { applyServerErrors } from '../../lib/forms';
import { isBlank, isEmail, MESSAGES } from '../../lib/validation';

// Radix Select can't hold an empty value, so "no organization" is an option of its own.
export const NO_ORGANIZATION = 'none';

const STATUS_OPTIONS: SelectOption[] = [
  { value: 'lead', label: 'Lead' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'customer', label: 'Customer' },
];

interface Values {
  name: string;
  email: string;
  phone: string;
  job_title: string;
  organization_id: string;
  status: string;
}

interface ContactFormProps {
  onClose: () => void;
  // Null when adding.
  contact: Contact | null;
}

function valuesOf(contact: Contact | null): Values {
  return {
    name: contact?.name ?? '',
    email: contact?.email ?? '',
    phone: contact?.phone ?? '',
    job_title: contact?.job_title ?? '',
    organization_id: contact?.organization ? String(contact.organization.id) : NO_ORGANIZATION,
    status: contact?.status ?? 'lead',
  };
}

function bodyOf(values: Values): ContactInput {
  return {
    name: values.name.trim(),
    email: values.email.trim(),
    phone: values.phone.trim(),
    job_title: values.job_title.trim(),
    organization_id: values.organization_id === NO_ORGANIZATION ? null : Number(values.organization_id),
    status: values.status as ContactStatus,
  };
}

function organizationOptionsOf(organizations: Organization[] | undefined): SelectOption[] {
  return [
    { value: NO_ORGANIZATION, label: 'No organization' },
    ...(organizations ?? []).map((organization) => ({ value: String(organization.id), label: organization.name })),
  ];
}

export function ContactForm({ onClose, contact }: ContactFormProps) {
  const editing = contact !== null;
  const organizations = useOrganizations();
  const create = useCreateContact();
  const update = useUpdateContact(contact?.id ?? 0);
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<Values>({ defaultValues: valuesOf(contact) });

  const submit = handleSubmit(async (values) => {
    try {
      if (editing) await update.mutateAsync(bodyOf(values));
      else await create.mutateAsync(bodyOf(values));
      onClose();
    } catch (error) {
      const root = applyServerErrors(error, setError);
      if (root) setError('root', { message: root });
    }
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={editing ? 'Edit contact' : 'Add contact'}>
      <form onSubmit={submit} noValidate>
        {errors.root ? (
          <p className="field-error form-root-error" role="alert">
            {errors.root.message}
          </p>
        ) : null}
        <ContactFields
          register={register}
          control={control}
          errors={errors}
          organizationOptions={organizationOptionsOf(organizations.data)}
        />
        <FormFooter
          onCancel={onClose}
          submitLabel={editing ? 'Save' : 'Add contact'}
          pending={create.isPending || update.isPending}
        />
      </form>
    </Dialog>
  );
}

interface ContactFieldsProps {
  register: UseFormRegister<Values>;
  control: Control<Values>;
  errors: FieldErrors<Values>;
  organizationOptions: SelectOption[];
}

function ContactFields({ register, control, errors, organizationOptions }: ContactFieldsProps) {
  return (
    <>
      <Field label="Name" error={errors.name?.message}>
        <input type="text" {...register('name', { validate: (value) => !isBlank(value) || MESSAGES.name })} />
      </Field>
      <Field label="Email" error={errors.email?.message}>
        <input
          type="email"
          {...register('email', { validate: (value) => isBlank(value) || isEmail(value) || MESSAGES.email })}
        />
      </Field>
      <Field label="Phone" error={errors.phone?.message}>
        <input type="tel" {...register('phone')} />
      </Field>
      <Field label="Job title" error={errors.job_title?.message}>
        <input type="text" {...register('job_title')} />
      </Field>
      <Controller
        name="organization_id"
        control={control}
        render={({ field }) => (
          <Field label="Organization" error={errors.organization_id?.message}>
            <Select value={field.value} onValueChange={field.onChange} options={organizationOptions} />
          </Field>
        )}
      />
      <Controller
        name="status"
        control={control}
        render={({ field }) => (
          <Field label="Status" error={errors.status?.message}>
            <Select value={field.value} onValueChange={field.onChange} options={STATUS_OPTIONS} />
          </Field>
        )}
      />
    </>
  );
}
