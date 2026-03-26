const stopWords = new Set([
  "the", "a", "an", "and", "or", "to", "for", "in", "on", "of", "with", "is", "are", "at", "by", "from", "as", "that", "this", "it"
]);

function sentenceSplit(text = "") {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

export function summarizeText(text, maxSentences = 2) {
  const sentences = sentenceSplit(text);
  if (!sentences.length) return "";
  return sentences.slice(0, Math.max(1, maxSentences)).join(" ");
}

export function transformContent(text, tone, channel) {
  const channelFormats = {
    linkedin: "Use professional language, include one clear takeaway, and end with a CTA.",
    instagram: "Keep it short, visually descriptive, and include 3-5 hashtags.",
    x: "Make it punchy, conversational, and under 280 characters.",
    blog: "Expand context, add structure, and include action-oriented subheads."
  };

  const toneHint = tone ? `Tone: ${tone}.` : "Tone: confident and engaging.";
  const channelHint = channelFormats[channel] ?? "Adapt format to your selected channel.";
  return `${toneHint} ${channelHint}\n\n${text}`;
}

export function suggestImprovements({ draft, audience, goal }) {
  const checklist = [
    "Open with a sharper hook in the first sentence.",
    "Add one concrete metric or proof point to improve credibility.",
    "Use a stronger CTA aligned with the campaign objective.",
    "Break long sections into shorter skimmable chunks.",
    "Include channel-specific keywords for better discovery."
  ];

  return {
    audienceInsight: audience
      ? `Prioritize language that resonates with ${audience}.`
      : "Define a clear target audience segment to improve relevance.",
    goalInsight: goal
      ? `Optimize messaging for the goal: ${goal}.`
      : "Set a primary campaign goal (awareness, engagement, or conversion).",
    realtimeSuggestions: checklist.slice(0, 3)
  };
}

export function extractTags(text = "") {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 3 && !stopWords.has(word));

  const counts = words.reduce((accumulator, word) => {
    accumulator[word] = (accumulator[word] || 0) + 1;
    return accumulator;
  }, {});

  return Object.entries(counts)
    .sort((first, second) => second[1] - first[1])
    .slice(0, 6)
    .map(([word]) => word);
}

export function discoverContent(topic = "") {
  const seedIdeas = [
    "Create a 30-second explainer reel with one actionable tip.",
    "Repurpose your top-performing blog into a LinkedIn carousel.",
    "Publish a before/after case story with measurable impact.",
    "Run a short audience poll to collect content preferences.",
    "Draft an FAQ thread based on recent customer support tickets."
  ];

  if (!topic) return seedIdeas;
  return seedIdeas.map((idea) => `${idea} Topic angle: ${topic}.`);
}

export function buildPerformanceInsights(records) {
  if (!records.length) {
    return {
      engagementRate: 0,
      clickThroughRate: 0,
      topChannel: "n/a",
      recommendation: "Start publishing to gather baseline analytics."
    };
  }

  const totals = records.reduce(
    (accumulator, record) => {
      accumulator.impressions += record.impressions;
      accumulator.clicks += record.clicks;
      accumulator.interactions += record.likes + record.comments + record.shares;
      accumulator.channels[record.channel] = (accumulator.channels[record.channel] || 0) + record.impressions;
      return accumulator;
    },
    {
      impressions: 0,
      clicks: 0,
      interactions: 0,
      channels: {}
    }
  );

  const topChannel = Object.entries(totals.channels).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "n/a";
  const engagementRate = (totals.interactions / Math.max(1, totals.impressions)) * 100;
  const clickThroughRate = (totals.clicks / Math.max(1, totals.impressions)) * 100;

  return {
    engagementRate: Number(engagementRate.toFixed(2)),
    clickThroughRate: Number(clickThroughRate.toFixed(2)),
    topChannel,
    recommendation: `Double down on ${topChannel} and A/B test hooks in the first 7 words.`
  };
}
