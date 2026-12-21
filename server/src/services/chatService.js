import { ChatMessage } from '../models/ChatMessage.js';
import { Match } from '../models/Match.js';
import { notFound, tooManyRequests, unprocessable } from '../utils/errors.js';

export function createChatService({ rateLimiter, moderationService, onMessageCreated = () => {} }) {
  async function getRecentMessages(matchId, limit = 50) {
    const safeLimit = Math.min(Math.max(Number.parseInt(limit, 10) || 50, 1), 200);
    const docs = await ChatMessage.find({ matchId })
      .sort({ createdAt: -1 })
      .limit(safeLimit)
      .lean();

    return docs.reverse().map((d) => ({
      id: String(d._id),
      matchId: d.matchId,
      userId: String(d.userId),
      userName: d.userName,
      role: d.role,
      text: d.text,
      createdAt: d.createdAt
    }));
  }

  async function postMessage({ matchId, user, text }) {
    const matchExists = await Match.exists({ matchId });
    if (!matchExists) throw notFound(`Match "${matchId}" not found`);

    // 1. Rate limit: 5 messages per 10 seconds per user
    const rateResult = await rateLimiter.consume(`${matchId}:${user.id}`);
    if (!rateResult.allowed) {
      throw tooManyRequests(
        'Rate limit exceeded: maximum 5 messages per 10 seconds',
        rateResult.retryAfterSec
      );
    }

    // 2. Moderation: rules + AI (fail-closed 503 on AI outage) -> HTTP 422 on abusive content
    const modResult = await moderationService.moderate(text);
    if (!modResult.allowed) {
      throw unprocessable(modResult.reason || 'Message blocked by moderation', 'MODERATION_BLOCKED', {
        by: modResult.by,
        category: modResult.category || 'abuse'
      });
    }

    const doc = await ChatMessage.create({
      matchId,
      userId: user.id,
      userName: user.name,
      role: user.role,
      text: text.trim(),
      moderationStatus: 'approved',
      moderatedBy: modResult.by
    });

    const message = {
      id: String(doc._id),
      matchId: doc.matchId,
      userId: String(doc.userId),
      userName: doc.userName,
      role: doc.role,
      text: doc.text,
      createdAt: doc.createdAt
    };

    onMessageCreated({ matchId, message });
    return message;
  }

  return { getRecentMessages, postMessage };
}
