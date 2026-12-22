// The sign-in screen, shown in place of every page while nobody is signed in (spec 2.9, 3.6). No rail and no top bar.
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Field } from '../../components/Field';
import { signIn } from './session';

interface Values {
  email: string;
  password: string;
}

const UNREACHABLE = "Accountable can't reach sign-in. Check the internet connection, then try again.";

export function SignInPage() {
  const [failure, setFailure] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ defaultValues: { email: '', password: '' } });

  const submit = handleSubmit(async (values) => {
    setFailure(null);
    try {
      await signIn(values.email.trim(), values.password);
    } catch (error) {
      setFailure(error instanceof Error ? error.message : UNREACHABLE);
    }
  });

  return (
    <main className="signin">
      <section className="signin-panel">
        <div className="mark" aria-hidden="true">
          A
        </div>
        <h1>Sign in to Accountable</h1>
        <form onSubmit={submit} noValidate>
          <Field label="Email" error={errors.email?.message}>
            <input
              type="email"
              autoComplete="email"
              {...register('email', { validate: (value) => value.trim() !== '' || 'Enter your email.' })}
            />
          </Field>
          <Field label="Password" error={errors.password?.message}>
            <input
              type="password"
              autoComplete="current-password"
              {...register('password', { validate: (value) => value !== '' || 'Enter your password.' })}
            />
          </Field>
          <button type="submit" className="btn signin-submit" disabled={isSubmitting}>
            Sign in
          </button>
          {failure ? (
            <p className="field-error form-root-error" role="alert">
              {failure}
            </p>
          ) : null}
        </form>
      </section>
    </main>
  );
}
