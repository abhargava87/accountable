import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { keys } from '../../api/queries';
import { ACME } from '../../test/fixtures';
import { renderWithData } from '../../test/renderWithData';
import { ContactForm } from './ContactForm';

function renderNewContact(onClose = vi.fn()) {
  return renderWithData(<ContactForm contact={null} onClose={onClose} />, [[keys.organizations, [ACME]]]);
}

describe('ContactForm', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('asks for a name before saving', async () => {
    const user = userEvent.setup();
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    renderNewContact();
    await user.click(screen.getByRole('button', { name: 'Add contact' }));
    expect(await screen.findByText('Enter a name.')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('asks for an address when the email does not look like one', async () => {
    const user = userEvent.setup();
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    renderNewContact();
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Maya Chen');
    await user.type(screen.getByRole('textbox', { name: 'Email' }), 'maya at acme');
    await user.click(screen.getByRole('button', { name: 'Add contact' }));
    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('starts a new contact as a lead', () => {
    renderNewContact();
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Lead');
  });
});
