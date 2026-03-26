const now = new Date();

export const db = {
  users: [],
  contents: [
    {
      id: crypto.randomUUID(),
      title: "Spring Product Launch Story",
      type: "article",
      channel: "blog",
      tags: ["launch", "product", "storytelling"],
      body: "We built our newest productivity suite for hybrid teams. This launch focuses on speed, clarity, and seamless collaboration across time zones.",
      status: "draft",
      updatedAt: now.toISOString(),
      performanceScore: 74
    },
    {
      id: crypto.randomUUID(),
      title: "Behind-the-scenes Reels Script",
      type: "video-script",
      channel: "instagram",
      tags: ["reels", "brand", "creative"],
      body: "Scene 1: quick office setup. Scene 2: team brainstorm. Scene 3: reveal final campaign visuals with CTA.",
      status: "ready",
      updatedAt: now.toISOString(),
      performanceScore: 81
    }
  ],
  schedules: [
    {
      id: crypto.randomUUID(),
      contentId: null,
      title: "Weekly thought leadership post",
      channels: ["linkedin", "x"],
      publishAt: new Date(now.getTime() + 36 * 60 * 60 * 1000).toISOString(),
      status: "queued"
    }
  ],
  analytics: [
    {
      id: crypto.randomUUID(),
      contentId: "demo-1",
      channel: "instagram",
      impressions: 10240,
      clicks: 978,
      likes: 610,
      comments: 83,
      shares: 120,
      createdAt: now.toISOString()
    },
    {
      id: crypto.randomUUID(),
      contentId: "demo-2",
      channel: "linkedin",
      impressions: 6020,
      clicks: 740,
      likes: 420,
      comments: 65,
      shares: 54,
      createdAt: now.toISOString()
    }
  ],
  personas: {
    writer: {
      preferredTone: "insightful",
      focus: ["clarity", "narrative hooks", "consistency"]
    },
    designer: {
      preferredTone: "visual-first",
      focus: ["contrast", "hierarchy", "brand consistency"]
    },
    marketer: {
      preferredTone: "conversion-driven",
      focus: ["audience fit", "CTA strength", "channel timing"]
    }
  }
};
