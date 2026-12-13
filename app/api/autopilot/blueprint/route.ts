import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type BlueprintItem = {
  title: string;
  whyChosen: string;
  hook: string;
  beats: { time: string; narration: string; visual: string }[];
  scores: {
    overall: number;
    hookStrength: number;
    retentionPacing: number;
    seoCtr: number;
    copyrightSafety: number;
  };
  estimatedViews: string;
  bestPostSlot: string;
};

const NICHE_BLUEPRINTS: Record<string, BlueprintItem[]> = {
  tech: [
    {
      title: "3 Hidden Smartphone Settings Jo Battery Aur Speed 2x Kar Deti Hain",
      whyChosen: "Tech & Gadgets audience me 'Hidden Phone Settings' videos par average 82% watch-through aur 3.4x zyada saves aate hain.",
      hook: "Aapke phone ki yeh 3 default settings chupchap aapki battery aur internet dono khatam kar rahi hain—abhi band karo!",
      beats: [
        { time: "0-4s", narration: "Aapke phone ki yeh 3 default settings chupchap aapki battery khatam kar rahi hain!", visual: "Close-up glowing phone screen + red warning badge" },
        { time: "4-16s", narration: "Setting #1: Settings me jaakar Background App Refresh aur Wi-Fi Scanning off karein.", visual: "Step-by-step UI zoom with yellow karaoke highlight" },
        { time: "16-30s", narration: "Setting #2: Diagnostic & Usage Data sharing disable karein—CPU load turant kam hoga.", visual: "Clean animated toggle switch + speed meter rising" },
        { time: "30-42s", narration: "Setting #3: Adaptive Battery ON karein aur is reel ko save karke doston ko bhejein!", visual: "100% battery shield icon + Save & Subscribe CTA" },
      ],
      scores: { overall: 96, hookStrength: 97, retentionPacing: 95, seoCtr: 94, copyrightSafety: 100 },
      estimatedViews: "18K – 65K Views",
      bestPostSlot: "6:00 PM IST (Peak Tech Slot)",
    },
    {
      title: "2026 Ke 3 Free AI Tools Jo Ghanton Ka Kaam 5 Minute Me Karte Hain",
      whyChosen: "AI productivity tools Indian 18-34 creator demographic me sabse high-shareable topic hai.",
      hook: "Agar aap abhi bhi presentations, editing aur notes manually bana rahe ho, to yeh 3 free AI tools dekho!",
      beats: [
        { time: "0-4s", narration: "Agar aap abhi bhi yeh kaam manually kar rahe ho, to aap har roz 3 ghante waste kar rahe ho!", visual: "Split-screen stressed vs relaxed AI workflow" },
        { time: "4-17s", narration: "Tool #1: Ek click me full script aur voiceover ready.", visual: "Live AI waveform + crisp kinetic text" },
        { time: "17-31s", narration: "Tool #2 & #3: Auto-captions aur 4K visuals bina watermark ke.", visual: "Fast-paced 3-card comparison grid" },
        { time: "31-40s", narration: "Naam comment me 'AI' likho, direct link mil jayega!", visual: "Bold callout banner + engagement trigger" },
      ],
      scores: { overall: 95, hookStrength: 96, retentionPacing: 94, seoCtr: 95, copyrightSafety: 100 },
      estimatedViews: "22K – 80K Views",
      bestPostSlot: "6:00 PM IST",
    },
  ],
  psychology: [
    {
      title: "Silent Confidence: Bina Bole Logon Ka Respect Kaise Jeetein?",
      whyChosen: "Dark & Practical Psychology Shorts par evening slot me highest completion rate (84%) aur repeat views milte hain.",
      hook: "Jo log kam bolte hain, unki har baat par log itna dhyan kyun dete hain? Yeh 3 psychology rules dekho!",
      beats: [
        { time: "0-4s", narration: "Jo log kam bolte hain, unki har baat par log itna dhyan kyun dete hain?", visual: "Moody dark cinematic silhouette + eye-contact zoom" },
        { time: "4-16s", narration: "Rule #1: Jawab dene se pehle 2 second ka pause lein—is se aapka control dikhta hai.", visual: "Minimal timer animation + bold caption pop" },
        { time: "16-30s", narration: "Rule #2 & #3: Over-explaining band karein aur calm eye-contact maintain karein.", visual: "Contrasting body-language visual frames" },
        { time: "30-42s", narration: "Aaj se yeh 3 rules try karein aur farq khud dekhein!", visual: "High-contrast authority closing card" },
      ],
      scores: { overall: 97, hookStrength: 98, retentionPacing: 96, seoCtr: 95, copyrightSafety: 100 },
      estimatedViews: "25K – 95K Views",
      bestPostSlot: "6:00 PM IST / 9:00 PM IST",
    },
  ],
  finance: [
    {
      title: "₹5,000 Mahine Se ₹1 Crore Ka Smart 15-15-15 Formula (Real Math)",
      whyChosen: "Finance & Wealth Mindset videos par YouTube Shorts aur Reels dono par high RPM aur strong saves milte hain.",
      hook: "Sirf ₹5,000 mahina bacha kar bhi aap bada wealth corpus bana sakte ho—bas yeh 1 galti mat karna!",
      beats: [
        { time: "0-4s", narration: "Sirf ₹5,000 mahina bacha kar bhi aap bada wealth corpus bana sakte ho!", visual: "Rupee growth graph + bold hook banner" },
        { time: "4-18s", narration: "Step 1: Salary aate hi auto-SIP set karein—kharch ke baad bachane ka wait mat karein.", visual: "Clean paycheck split visual diagram" },
        { time: "18-32s", narration: "Step 2: Har saal 10% step-up karne se compounding double speed se kaam karti hai.", visual: "Exponential curve comparison chart" },
        { time: "32-45s", narration: "Apne doston ke saath share karein aur follow karein daily money clarity ke liye!", visual: "Clean green checkmark summary" },
      ],
      scores: { overall: 95, hookStrength: 95, retentionPacing: 94, seoCtr: 96, copyrightSafety: 100 },
      estimatedViews: "15K – 55K Views",
      bestPostSlot: "7:30 PM IST",
    },
  ],
};

function pickBlueprint(category: string, variantIndex: number): BlueprintItem {
  const key = category.toLowerCase();
  const pool =
    NICHE_BLUEPRINTS[key] ||
    (key.includes("psych")
      ? NICHE_BLUEPRINTS.psychology
      : key.includes("fin") || key.includes("money")
      ? NICHE_BLUEPRINTS.finance
      : NICHE_BLUEPRINTS.tech);
  return pool[Math.abs(variantIndex) % pool.length];
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category") || "tech";
  const subCategory = searchParams.get("subCategory") || "hidden_iphone_tricks";
  const language = searchParams.get("language") || "hi";
  const variant = Number(searchParams.get("variant") || "0");

  let channelName = "Connected Channel";
  let videoCount = 0;

  try {
    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (userId) {
      const [yt, count] = await Promise.all([
        prisma.socialAccount.findFirst({ where: { userId, isConnected: true } }).catch(() => null),
        prisma.video.count({ where: { userId } }).catch(() => 0),
      ]);
      const ytRecord = yt as Record<string, unknown> | null;
      const resolvedName =
        typeof ytRecord?.channelTitle === "string"
          ? ytRecord.channelTitle
          : typeof ytRecord?.username === "string"
          ? ytRecord.username
          : "";
      if (resolvedName) channelName = resolvedName;
      videoCount = count;
    }
  } catch {}

  const blueprint = pickBlueprint(category, variant);

  return NextResponse.json({
    ok: true,
    nextVideoNumber: videoCount + 1,
    channelName,
    category,
    subCategory,
    language,
    blueprint,
  });
}