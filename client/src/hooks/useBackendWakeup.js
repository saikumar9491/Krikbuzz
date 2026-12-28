import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';

const RETRY_DELAYS_MS = [2000, 3000, 4000, 5000, 7000];
const REQUEST_TIMEOUT_MS = 5500;
const SLOW_INDICATOR_DELAY_MS = 600;
const SUCCESS_DISMISS_MS = 1800;

let inFlightWakeup = null;

/**
 * Wakes up the Render backend early on app load via GET /health.
 * Uses controlled retries, request timeouts, and deduplication so fast/warm
 * loads never flash a banner while cold starts show clear progress.
 */
export function useBackendWakeup() {
  const [phase, setPhase] = useState('idle'); // idle | waking | ready | error
  const [visible, setVisible] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const mountedRef = useRef(true);
  const visibleRef = useRef(false);
  const dismissTimerRef = useRef(null);

  const showBanner = useCallback((next) => {
    visibleRef.current = next;
    if (mountedRef.current) setVisible(next);
  }, []);

  const runWakeup = useCallback(async () => {
    if (inFlightWakeup) return inFlightWakeup;

    if (dismissTimerRef.current) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }

    let slowTimer = null;
    let showedIndicator = visibleRef.current;

    const task = (async () => {
      if (mountedRef.current) {
        setPhase('waking');
        setErrorMessage('');
        setAttempt(1);
      }

      slowTimer = setTimeout(() => {
        showedIndicator = true;
        showBanner(true);
      }, SLOW_INDICATOR_DELAY_MS);

      const maxAttempts = RETRY_DELAYS_MS.length + 1;

      for (let current = 1; current <= maxAttempts; current += 1) {
        if (!mountedRef.current) return;
        setAttempt(current);

        if (current > 1) {
          showedIndicator = true;
          showBanner(true);
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

        try {
          await api.wakeupHealth({ signal: controller.signal });
          clearTimeout(timeoutId);
          clearTimeout(slowTimer);

          if (!mountedRef.current) return;
          setPhase('ready');

          if (showedIndicator) {
            showBanner(true);
            dismissTimerRef.current = setTimeout(() => {
              showBanner(false);
            }, SUCCESS_DISMISS_MS);
          } else {
            showBanner(false);
          }
          return;
        } catch (err) {
          clearTimeout(timeoutId);
          if (!mountedRef.current) return;

          if (current >= maxAttempts) {
            clearTimeout(slowTimer);
            setPhase('error');
            showBanner(true);
            setErrorMessage(
              err?.name === 'AbortError'
                ? 'Live cricket server is taking longer than expected to wake up.'
                : err?.message || 'Unable to reach the live cricket server.'
            );
            return;
          }

          const delay = RETRY_DELAYS_MS[current - 1] || 5000;
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    })();

    inFlightWakeup = task.finally(() => {
      inFlightWakeup = null;
      if (slowTimer) clearTimeout(slowTimer);
    });

    return inFlightWakeup;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    runWakeup();
    return () => {
      mountedRef.current = false;
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    };
  }, [runWakeup]);

  let message = 'Connecting to live cricket server...';
  if (phase === 'waking' && attempt >= 2) {
    message = 'Starting live match services...';
  } else if (phase === 'ready') {
    message = 'Connected successfully!';
  } else if (phase === 'error') {
    message = errorMessage || 'Unable to reach the live cricket server.';
  }

  return {
    phase,
    visible,
    attempt,
    message,
    retry: runWakeup,
    dismiss: () => showBanner(false)
  };
}
