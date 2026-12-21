import { useEffect, useRef, useState } from 'react';
import { getWsBaseUrl } from '../api/client.js';

/**
 * Manages the native WebSocket connection to /ws?matchId=<id>&since=<lastSeq>.
 * Guarantees automatic reconnect with jittered exponential backoff and client-side
 * deduplication by `seq` so fans never miss or duplicate deliveries.
 */
export function useMatchSocket({
  matchId,
  initialSeq = 0,
  enabled = true,
  onBall,
  onCommentary,
  onChat,
  onLeaderboard,
  onInningsSummary,
  onSync
}) {
  const [status, setStatus] = useState('connecting'); // connecting | live | reconnecting | offline
  const [replayedCount, setReplayedCount] = useState(0);
  const lastSeqRef = useRef(initialSeq);
  const callbacksRef = useRef({
    onBall,
    onCommentary,
    onChat,
    onLeaderboard,
    onInningsSummary,
    onSync
  });

  callbacksRef.current = {
    onBall,
    onCommentary,
    onChat,
    onLeaderboard,
    onInningsSummary,
    onSync
  };

  useEffect(() => {
    if (initialSeq > lastSeqRef.current) {
      lastSeqRef.current = initialSeq;
    }
  }, [initialSeq]);

  useEffect(() => {
    if (!enabled || !matchId) return undefined;

    let closedByUser = false;
    let ws = null;
    let retryTimer = null;
    let attempt = 0;

    function connect() {
      if (closedByUser) return;
      if (!navigator.onLine) {
        setStatus('offline');
        return;
      }

      setStatus(attempt === 0 ? 'connecting' : 'reconnecting');
      const url = `${getWsBaseUrl()}/ws?matchId=${encodeURIComponent(matchId)}&since=${encodeURIComponent(
        lastSeqRef.current
      )}`;

      ws = new WebSocket(url);

      ws.onopen = () => {
        attempt = 0;
        setStatus('live');
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          const cb = callbacksRef.current;

          if (msg.type === 'ball' && Number.isInteger(msg.seq)) {
            if (msg.seq <= lastSeqRef.current) return; // Strict dedupe
            lastSeqRef.current = msg.seq;
            cb.onBall?.(msg);
          } else if (msg.type === 'commentary') {
            cb.onCommentary?.(msg);
          } else if (msg.type === 'chat') {
            cb.onChat?.(msg.message);
          } else if (msg.type === 'leaderboard') {
            cb.onLeaderboard?.(msg);
          } else if (msg.type === 'innings_summary') {
            cb.onInningsSummary?.(msg);
          } else if (msg.type === 'sync') {
            if (msg.lastSeq > lastSeqRef.current) {
              lastSeqRef.current = msg.lastSeq;
            }
            setReplayedCount(msg.replayed || 0);
            cb.onSync?.(msg);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        if (closedByUser) return;
        if (!navigator.onLine) {
          setStatus('offline');
          return;
        }
        attempt += 1;
        setStatus('reconnecting');
        const delay = Math.min(8000, 500 * Math.pow(1.6, attempt)) + Math.floor(Math.random() * 400);
        retryTimer = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        try {
          ws.close();
        } catch {
          // noop
        }
      };
    }

    const handleOnline = () => {
      if (retryTimer) clearTimeout(retryTimer);
      attempt = 1;
      connect();
    };
    const handleOffline = () => {
      setStatus('offline');
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    connect();

    return () => {
      closedByUser = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (retryTimer) clearTimeout(retryTimer);
      if (ws) ws.close();
    };
  }, [matchId, enabled]);

  return { status, replayedCount, lastSeqRef };
}
