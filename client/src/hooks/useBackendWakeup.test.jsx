import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { BackendWakeupBanner } from '../components/BackendWakeupBanner.jsx';
import { api } from '../api/client.js';

describe('BackendWakeupBanner & useBackendWakeup', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('stays hidden when /health resolves quickly', async () => {
    vi.spyOn(api, 'wakeupHealth').mockResolvedValue({ status: 'ok' });

    render(<BackendWakeupBanner />);
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows cold-start progress, retries, and auto-dismisses on recovery', async () => {
    const spy = vi
      .spyOn(api, 'wakeupHealth')
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce({ status: 'ok' });

    render(<BackendWakeupBanner />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(700);
    });
    expect(screen.getByText('Connecting to live cricket server...')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2100);
    });

    expect(spy).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Connected successfully!')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1900);
    });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows manual retry button after all retry attempts fail and recovers on retry', async () => {
    const spy = vi
      .spyOn(api, 'wakeupHealth')
      .mockRejectedValueOnce(new Error('Cold start timeout'))
      .mockRejectedValueOnce(new Error('Cold start timeout'))
      .mockRejectedValueOnce(new Error('Cold start timeout'))
      .mockRejectedValueOnce(new Error('Cold start timeout'))
      .mockRejectedValueOnce(new Error('Cold start timeout'))
      .mockRejectedValueOnce(new Error('Cold start timeout'))
      .mockResolvedValueOnce({ status: 'ok' });

    render(<BackendWakeupBanner />);

    // Advance through all 5 retry intervals (2s + 3s + 4s + 5s + 7s = 21s)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(22000);
    });

    expect(spy).toHaveBeenCalledTimes(6);
    const retryBtn = screen.getByRole('button', { name: /retry/i });
    expect(retryBtn).toBeInTheDocument();

    fireEvent.click(retryBtn);
    await act(async () => {
      await Promise.resolve();
    });

    expect(spy).toHaveBeenCalledTimes(7);
    expect(screen.getByText('Connected successfully!')).toBeInTheDocument();
  });
});
