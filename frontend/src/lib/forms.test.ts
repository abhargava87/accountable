import { describe, expect, it, vi } from 'vitest';
import type { UseFormSetError } from 'react-hook-form';
import { ApiError, BackendUnreachableError } from '../api/client';
import { applyServerErrors, errorText } from './forms';

interface DealFields {
  name: string;
  value: string;
}

describe('errorText', () => {
  it('tells the user how to start the app when the backend is not answering', () => {
    expect(errorText(new BackendUnreachableError())).toBe(
      "Accountable isn't running. Start it with npm run dev, then try again.",
    );
  });

  it('shows the message of an ordinary error as it is', () => {
    expect(errorText(new Error('The deal is locked.'))).toBe('The deal is locked.');
  });

  it('falls back to a general message for anything that is not an error', () => {
    expect(errorText('oops')).toBe('Something went wrong. Try again.');
    expect(errorText(undefined)).toBe('Something went wrong. Try again.');
  });
});

describe('applyServerErrors', () => {
  it('puts each field error under its field and returns nothing for the top of the form', () => {
    const setError = vi.fn<UseFormSetError<DealFields>>();
    const error = new ApiError(422, 'Check the highlighted fields.', {
      name: 'Enter a name.',
      value: 'Enter a whole dollar amount, zero or more.',
    });

    expect(applyServerErrors<DealFields>(error, setError)).toBeNull();
    expect(setError).toHaveBeenCalledTimes(2);
    expect(setError).toHaveBeenCalledWith('name', { type: 'server', message: 'Enter a name.' });
    expect(setError).toHaveBeenCalledWith('value', {
      type: 'server',
      message: 'Enter a whole dollar amount, zero or more.',
    });
  });

  it('returns the message for the top of the form when the server names no field', () => {
    const setError = vi.fn<UseFormSetError<DealFields>>();
    const error = new ApiError(409, 'That deal was already closed.');

    expect(applyServerErrors<DealFields>(error, setError)).toBe('That deal was already closed.');
    expect(setError).not.toHaveBeenCalled();
  });

  it('returns the message when the server gives no field to any error', () => {
    const setError = vi.fn<UseFormSetError<DealFields>>();
    const error = new ApiError(500, 'Something went wrong. Try again.', {});

    expect(applyServerErrors<DealFields>(error, setError)).toBe('Something went wrong. Try again.');
    expect(setError).not.toHaveBeenCalled();
  });

  it('returns the browser message for a backend that is not running, without touching any field', () => {
    const setError = vi.fn<UseFormSetError<DealFields>>();

    expect(applyServerErrors<DealFields>(new BackendUnreachableError(), setError)).toBe(
      "Accountable isn't running. Start it with npm run dev, then try again.",
    );
    expect(setError).not.toHaveBeenCalled();
  });

  it('returns the message of an error that is not from the server', () => {
    const setError = vi.fn<UseFormSetError<DealFields>>();

    expect(applyServerErrors<DealFields>(new Error('Network hiccup'), setError)).toBe('Network hiccup');
    expect(applyServerErrors<DealFields>(42, setError)).toBe('Something went wrong. Try again.');
    expect(setError).not.toHaveBeenCalled();
  });
});
