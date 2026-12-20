// Turns a failed save into messages on the form: one under each field the server named, and one at the top
// for anything else. The dialog stays open so nothing is lost (spec 2.7).
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError, BackendUnreachableError } from '../api/client';

export function errorText(error: unknown): string {
  if (error instanceof BackendUnreachableError)
    return "Accountable isn't running. Start it with npm run dev, then try again.";
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Try again.';
}

export function applyServerErrors<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>): string | null {
  if (!(error instanceof ApiError)) return errorText(error);
  let placed = false;
  for (const [field, message] of Object.entries(error.fieldErrors)) {
    setError(field as Path<T>, { type: 'server', message });
    placed = true;
  }
  if (placed && Object.keys(error.fieldErrors).length > 0) return null;
  return error.message;
}
