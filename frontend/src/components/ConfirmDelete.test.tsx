import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDelete, deleteDescription } from './ConfirmDelete';

const CANT_UNDO = "This can't be undone.";

function renderConfirm(
  props: Partial<Parameters<typeof ConfirmDelete>[0]> &
    Pick<Parameters<typeof ConfirmDelete>[0], 'kind' | 'name' | 'counts'>,
) {
  const onConfirm = vi.fn();
  const onOpenChange = vi.fn();
  render(<ConfirmDelete open onOpenChange={onOpenChange} pending={false} onConfirm={onConfirm} {...props} />);
  return { onConfirm, onOpenChange };
}

describe('the text of the delete confirmation', () => {
  it('names the contacts and deals of an organization, with their counts', () => {
    expect(deleteDescription('organization', { contacts: 3, deals: 4 })).toBe(
      `Its 3 contacts and 4 deals stay, but they lose their organization. ${CANT_UNDO}`,
    );
  });

  it('uses the singular when one record stays', () => {
    expect(deleteDescription('organization', { contacts: 1, deals: 0 })).toBe(
      `Its 1 contact stays, but it loses its organization. ${CANT_UNDO}`,
    );
  });

  it('says only that it cannot be undone when nothing is linked', () => {
    expect(deleteDescription('organization', { contacts: 0, deals: 0 })).toBe(CANT_UNDO);
  });

  it('names the deals and activities of a contact', () => {
    expect(deleteDescription('contact', { deals: 2, activities: 5 })).toBe(
      `The 2 deals stay, but they lose their main contact. The 5 activities on this contact are deleted too. ${CANT_UNDO}`,
    );
  });

  it('names the timeline entries of a deal', () => {
    expect(deleteDescription('deal', { activities: 1 })).toBe(
      `The 1 timeline entry on this deal is deleted too. ${CANT_UNDO}`,
    );
  });

  it('asks about an activity with no counts', () => {
    expect(deleteDescription('activity', {})).toBe(CANT_UNDO);
  });
});

describe('ConfirmDelete', () => {
  it('shows the record name in the title and the counts in the text', () => {
    renderConfirm({ kind: 'organization', name: 'Acme Corp', counts: { contacts: 3, deals: 4 } });
    expect(screen.getByRole('heading', { name: 'Delete Acme Corp?' })).toBeInTheDocument();
    expect(screen.getByText(/Its 3 contacts and 4 deals stay/)).toBeInTheDocument();
  });

  it('Cancel closes the dialog and deletes nothing', async () => {
    const user = userEvent.setup();
    const { onConfirm, onOpenChange } = renderConfirm({
      kind: 'deal',
      name: 'Line upgrade',
      counts: { activities: 0 },
    });
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('Delete confirms', async () => {
    const user = userEvent.setup();
    const { onConfirm } = renderConfirm({ kind: 'activity', name: '', counts: {} });
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
