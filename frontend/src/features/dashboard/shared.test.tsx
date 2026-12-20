import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithData } from '../../test/renderWithData';
import { PanelHead, RecordLink, stageFill, stageInk } from './shared';

describe('stage colours', () => {
  it('fills a stage with its colour token, so the pills and the charts share one source', () => {
    expect(stageFill('qualified')).toBe('var(--stage-qualified)');
  });

  it('writes Midnight text on the light stages', () => {
    for (const stage of ['new', 'qualified', 'proposal', 'lost'] as const) {
      expect(stageInk(stage)).toBe('#073B4C');
    }
  });

  it('writes white text on Negotiation and Won', () => {
    expect(stageInk('negotiation')).toBe('#FFFFFF');
    expect(stageInk('won')).toBe('#FFFFFF');
  });
});

describe('panel heading', () => {
  it('shows only the title when there is no meta text or action', () => {
    renderWithData(<PanelHead title="Sales funnel" />);
    expect(screen.getByRole('heading', { name: 'Sales funnel' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('shows the meta text beside the title', () => {
    renderWithData(<PanelHead title="Revenue won" meta="By month, last 12 months" />);
    expect(screen.getByText('By month, last 12 months')).toBeInTheDocument();
  });

  it('shows the action beside the title, and it works', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    renderWithData(
      <PanelHead title="Deals won">
        <button type="button" onClick={onToggle}>
          Show as table
        </button>
      </PanelHead>,
    );
    await user.click(screen.getByRole('button', { name: 'Show as table' }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});

describe('record links', () => {
  it('links a contact to its page', () => {
    renderWithData(<RecordLink recordType="contact" recordId={3} name="Priya Shah" />);
    expect(screen.getByRole('link', { name: 'Priya Shah' })).toHaveAttribute('href', '/contacts/3');
  });

  it('links a deal to its page', () => {
    renderWithData(<RecordLink recordType="deal" recordId={7} name="Calder records upgrade" />);
    expect(screen.getByRole('link', { name: 'Calder records upgrade' })).toHaveAttribute('href', '/deals/7');
  });

  it('shows a name with no link when the record has gone', () => {
    renderWithData(<RecordLink recordType="deal" recordId={null} name="Old renewal" />);
    expect(screen.getByText('Old renewal')).toBeInTheDocument();
    expect(screen.queryByRole('link')).toBeNull();
  });
});
