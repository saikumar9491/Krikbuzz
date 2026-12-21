const ABUSIVE_PATTERNS = [
  /\b(idiot|moron|stupid\s+ass|dumbass|loser|scumbag|trash\s+human)\b/i,
  /\b(fuck|f\*ck|fuk|shit|sh\*t|bitch|b1tch|bastard|asshole|a\$\$hole|dick|pussy|cunt|whore|slut)\b/i,
  /\b(kill\s+yourself|kys|go\s+die|murder\s+you|i\s+will\s+hurt\s+you|threaten)\b/i,
  /\b(nigger|faggot|retard|spic|chink|kike)\b/i,
  /\b(madarchod|behenchod|bhenchod|chutiya|bhosdike|harami|randi|gandu|laude)\b/i,
  /(free\s+crypto|telegram\s+me|whatsapp\s+me\s+for\s+tips|guaranteed\s+fix\s+match)/i
];

function normalizeForModeration(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[@4]/g, 'a')
    .replace(/[1!]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[3]/g, 'e')
    .replace(/[$5]/g, 's')
    .replace(/(.)\1{3,}/g, '$1$1');
}

export function createModerationService({ aiProvider, enabled = true }) {
  function runRuleCheck(text) {
    const trimmed = String(text || '').trim();
    if (!trimmed) {
      return { allowed: false, reason: 'Message cannot be empty', by: 'rules' };
    }

    const normalized = normalizeForModeration(trimmed);
    for (const pattern of ABUSIVE_PATTERNS) {
      if (pattern.test(trimmed) || pattern.test(normalized)) {
        return {
          allowed: false,
          reason: 'Message violates community guidelines (abusive, hateful, or spam content)',
          by: 'rules'
        };
      }
    }

    return { allowed: true, reason: null, by: 'rules' };
  }

  async function moderate(text) {
    const ruleResult = runRuleCheck(text);
    if (!ruleResult.allowed) {
      return ruleResult;
    }

    if (!enabled || !aiProvider?.enabled) {
      return { allowed: true, reason: null, by: 'rules' };
    }

    try {
      const response = await aiProvider.generateText({
        systemInstruction:
          'You are a strict cricket fan-chat content moderator. Reply ONLY with valid JSON: {"allowed":true,"reason":""} or {"allowed":false,"reason":"short reason"}. Block profanity, hate speech, harassment, slurs, threats, match-fixing spam, or personal attacks. Allow normal cricket banter, excitement, and friendly criticism of play.',
        prompt: `Classify this fan chat message:\n"""${String(text).slice(0, 500)}"""`,
        temperature: 0,
        maxOutputTokens: 80
      });

      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed.allowed === false) {
          return {
            allowed: false,
            reason: parsed.reason || 'Message flagged by AI moderation for abusive content',
            by: 'ai'
          };
        }
        return { allowed: true, reason: null, by: 'rules+ai' };
      }
    } catch {
      // Rule check already passed; do not break chat if AI provider transiently fails
    }

    return { allowed: true, reason: null, by: 'rules' };
  }

  return { moderate, runRuleCheck };
}
