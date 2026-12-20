import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { WebsiteLink } from './WebsiteLink';

describe('WebsiteLink', () => {
  it('links a website typed without a scheme to its https address', () => {
    render(<WebsiteLink website="acme.example" />);
    expect(screen.getByRole('link', { name: 'acme.example' })).toHaveAttribute('href', 'https://acme.example');
  });

  it.each(['http://acme.example', 'https://acme.example/about', 'HTTPS://ACME.EXAMPLE'])(
    'keeps the address %s as typed',
    (website) => {
      render(<WebsiteLink website={website} />);
      expect(screen.getByRole('link', { name: website })).toHaveAttribute('href', website);
    },
  );

  it('opens the website in a new tab, without a link back to this page', () => {
    render(<WebsiteLink website="acme.example" />);
    const link = screen.getByRole('link', { name: 'acme.example' });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noreferrer'));
  });

  it('does not pass a click on to the row it sits in', async () => {
    const user = userEvent.setup();
    const onRowClick = vi.fn();
    render(
      <table>
        <tbody>
          <tr onClick={onRowClick}>
            <td>
              <WebsiteLink website="acme.example" />
            </td>
          </tr>
        </tbody>
      </table>,
    );
    await user.click(screen.getByRole('link', { name: 'acme.example' }));
    expect(onRowClick).not.toHaveBeenCalled();
  });
});
