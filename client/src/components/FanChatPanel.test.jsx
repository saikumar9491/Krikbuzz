import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { FanChatPanel } from './FanChatPanel.jsx';

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({ user: { id: 'u1', name: 'Neha', role: 'fan' } })
}));

describe('FanChatPanel', () => {
  it('renders user chat text safely without HTML injection and shows character counter', () => {
    const xss = '<script>window.__xss = true</script><img src=x onerror="alert(1)" />';
    const { container } = render(
      <MemoryRouter>
        <FanChatPanel
          matchId="demo"
          messages={[
            {
              id: 'm1',
              userName: 'Neha',
              role: 'fan',
              text: xss,
              createdAt: '2026-12-21T08:00:00.000Z'
            }
          ]}
        />
      </MemoryRouter>
    );

    expect(screen.getByText(xss)).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('0/500')).toBeInTheDocument();
  });
});
