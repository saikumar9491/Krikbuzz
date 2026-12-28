import { useEffect, useRef, useState } from 'react';
import { api, getWsBaseUrl } from '../api/client.js';

/**
 * Manages the native WebSocket connection to /ws?matchId=<id>&since=<lastSeq>.
 * Guarantees automatic reconnect with jittered exponential backoff, duplicate
 * suppression by `seq`, and automatic gap detection with REST catch-up recovery.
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
  onSync,
  onGapDetected,
  onPredictionEvent
}) {
  const [status, setStatus] = useState('connecting'); // connecting | live | reconnecting | offline
  const [replayedCount, setReplayedCount] = useState(0);
  const [gapRecoveries, setGapRecoveries] = useState(0);
  const lastSeqRef = useRef(initialSeq);
  const recoveringGapRef = useRef(false);
  const callbacksRef = useRef({
    onBall,
    onCommentary,
    onChat,
    onLeaderboard,
    onInningsSummary,
    onSync,
    onGapDetected,
    onPredictionEvent
  });

  callbacksRef.current = {
    onBall,
    onCommentary,
    onChat,
    onLeaderboard,
    onInningsSummary,
    onSync,
    onGapDetected,
    onPredictionEvent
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

    async function recoverGap(fromSeq) {
      if (recoveringGapRef.current) return;
      recoveringGapRef.current = true;
      try {
        const res = await api.getBalls(matchId, fromSeq);
        const balls = Array.isArray(res?.balls) ? res.balls : [];
        for (const ball of balls) {
          if (ball.seq <= lastSeqRef.current) continue;
          lastSeqRef.current = ball.seq;
          callbacksRef.current.onBall?.({
            type: 'ball',
            seq: ball.seq,
            matchId,
            ball,
            scorecard: ball.snapshot,
            replayed: true
          });
        }
        setGapRecoveries((c) => c + 1);
      } catch {
        // Next WS reconnect will replay cleanly
      } finally {
        recoveringGapRef.current = false;
      }
    }

    function connect() {
      if (closedByUser) return;
      if (!navigator.onLine) {
        setStatus('offline');
        return;
      }
      if (ws && (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN)) {
        return;
      }
      if (retryTimer) {
        clearTimeout(retryTimer);
        retryTimer = null;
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
            if (msg.seq <= lastSeqRef.current) return; // Strict duplicate suppression

            // Gap detection: if we jumped ahead by >1 ball, backfill missing sequence via REST
            if (lastSeqRef.current > 0 && msg.seq > lastSeqRef.current + 1) {
              const missingFrom = lastSeqRef.current;
              cb.onGapDetected?.({ fromSeq: missingFrom, toSeq: msg.seq });
              recoverGap(missingFrom);
            }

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
          } else if (
            msg.type === 'prediction_open' ||
            msg.type === 'prediction_locked' ||
            msg.type === 'prediction_result'
          ) {
            cb.onPredictionEvent?.(msg);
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

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        navigator.onLine &&
        (!ws || ws.readyState === WebSocket.CLOSED)
      ) {
        if (retryTimer) clearTimeout(retryTimer);
        attempt = 1;
        connect();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    connect();

    return () => {
      closedByUser = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (retryTimer) clearTimeout(retryTimer);
      if (ws) ws.close();
    };
  }, [matchId, enabled]);

  return { status, replayedCount, gapRecoveries, lastSeqRef };
}

export const useWebSocket = useMatchSocket;
