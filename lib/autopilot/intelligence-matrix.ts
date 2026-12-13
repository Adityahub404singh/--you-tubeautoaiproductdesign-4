export interface NichePlaybookEntry {
  category: string;
  label: string;
  defaultSubCategory: string;
  subCategories: string[];
  keywords: string[];
  audiencePersona: string;
  contentStyle: string;
  recommendedCronUtc: string;
  recommendedIstWindow: string;
  winningHooks: string[];
  hookFormulas: string[];
  contentGaps: string[];
  bestTopics: string[];
  underperformingAngles: string[];
  calendarPlan: string[];
  visualDirection: string;
  pacingBpmLabel: string;
}

export const FULL_NICHE_INTELLIGENCE_MATRIX: Record<string, NichePlaybookEntry> = {
  psychology: {
    category: "psychology",
    label: "Psychology & Human Behavior",
    defaultSubCategory: "psychology_shorts",
    subCategories: ["psychology_shorts", "dark_psychology", "mindset_triggers", "body_language", "cognitive_biases"],
    keywords: ["psych", "mindset", "behavior", "manipulation", "brain", "habit", "trauma", "confidence", "ego", "overthinking"],
    audiencePersona: "18–34 Hindi & Hinglish mobile viewers seeking social confidence, emotional intelligence, and unspoken human behavior secrets.",
    contentStyle: "Fast-paced 35–50s visual storytelling with 3-second pattern-interrupt hooks, dark moody B-roll, and punchy captions.",
    recommendedCronUtc: "30 12 * * *",
    recommendedIstWindow: "6:00 PM IST (Peak Evening Shorts Window)",
    winningHooks: [
      "99% log ye 3 silent body-language signals miss kar dete hain...",
      "Agar koi baat karte waqt apni aankhein left-down le jaye, to samajh jao...",
      "Dark Psychology ka ye ek rule aapki respect turant 10x badha dega...",
      "Kisi ka asli character dekhna hai? Bas unke saath ye chhota test karo...",
      "Jo log zyada chup rehte hain, unke dimaag mein ye 3 cheezein chalti hain...",
      "Psychology kehti hai ki agar aap kisi ko ignore karte ho to unke brain mein kya hota hai?",
    ],
    hookFormulas: [
      "Numbered Curiosity + Micro-Expression Proof: '3 signs [behavior] -> instant brain reason'",
      "Contrast Pattern Interrupt: 'Log sochte hain X, par human psychology kehti hai Y'",
      "Self-Diagnostic Question: 'Kya aap bhi ye 2 mistakes karte ho jab koi aapko disrespect kare?'",
    ],
    contentGaps: [
      "Micro-expressions & silent confidence cues in everyday Indian social settings",
      "Dopamine loop & overthinking breaker frameworks in under 45 seconds",
      "High-status communication boundaries vs people-pleasing traps",
      "Subconscious first-impression triggers in the first 4 seconds of meeting someone",
    ],
    bestTopics: [
      "3 Signs Someone Secretly Respects You",
      "The Spotlight Effect: Why Nobody Is Actually Judging You",
      "How a 2-Second Silent Pause Makes You Look 10x More Confident",
      "5 Psychological Tricks That Stop Overthinking Instantly",
      "Why High-Value People Never Over-Explain Their Decisions",
    ],
    underperformingAngles: [
      "Long textbook definitions without real-life relatable examples",
      "Slow 8-second intros before stating the core psychological insight",
    ],
    calendarPlan: [
      "Mon 6:00 PM IST: 3 Body Language Signs People Notice First (Social Aura)",
      "Tue 6:00 PM IST: How Subtle Mirroring Builds Instant Trust (Dark Psychology)",
      "Wed 9:00 PM IST: The 5-Second Brain Reset for Overthinking (Mindset)",
      "Thu 6:00 PM IST: What People Judge in the First 4 Seconds (First Impression)",
      "Fri 6:00 PM IST: Saying No Without Explaining Yourself (Boundaries)",
      "Sat 11:00 AM IST: The Spotlight Effect Explained in 40 Seconds (Cognitive Bias)",
      "Sun 6:00 PM IST: 3 Mindset Shifts That Upgrade Your Aura (Weekly Recap)",
    ],
    visualDirection: "High-contrast cinematic silhouettes, eye-contact closeups, brain neural animations, bold yellow/cyan kinetic subtitles.",
    pacingBpmLabel: "115–128 BPM (Crisp 2.5s scene cuts)",
  },
  finance: {
    category: "finance",
    label: "Finance & Wealth",
    defaultSubCategory: "personal_finance",
    subCategories: ["personal_finance", "investing_habits", "money_psychology", "side_hustles", "tax_saving"],
    keywords: ["finance", "money", "invest", "stock", "wealth", "crypto", "tax", "sip", "mutual", "rupee", "crore", "salary", "income"],
    audiencePersona: "21–40 salaried professionals, college students, and young Indian earners looking to beat inflation, build SIP wealth, and avoid money traps.",
    contentStyle: "Number-driven 45–60s explainers with crisp rupee math overlays, compounding charts, and actionable step-by-step takeaways.",
    recommendedCronUtc: "30 13 * * *",
    recommendedIstWindow: "7:00 PM IST (Post-Work Finance Window)",
    winningHooks: [
      "₹5,000 mahine ki SIP aapko crorepati bana sakti hai — bas ye ek galti mat karna...",
      "Middle class aur rich mindset mein sirf is 1 habit ka farq hota hai...",
      "Bank aapko ye secret kabhi nahi batayega jab aap FD karate ho...",
      "25 ki umar mein agar aapne ye 3 money rules seekh liye to 40 tak retire ho sakte ho...",
      "Salary aate hi 80% log ye ek financial trap mein phas jaate hain...",
    ],
    hookFormulas: [
      "Exact Rupee Math Hook: '₹X per month -> ₹Y crore in Z years (with inflation reality)'",
      "Hidden Trap Expose: '90% Indians lose money on [product] because of this fine print'",
    ],
    contentGaps: [
      "Step-up SIP vs flat SIP real inflation-adjusted comparisons in INR",
      "Credit card reward optimization & hidden fee traps for first-time earners",
      "Emergency fund + health insurance blueprint before starting equity investing",
    ],
    bestTopics: [
      "The 50-30-20 Salary Rule Upgraded for 2026 Inflation",
      "Why Keeping All Savings in a Bank Account Silently Loses Money",
      "Step-Up SIP Magic: How 10% Yearly Increase Doubles Your Corpus",
      "3 Money Habits That Keep Smart People Broke",
    ],
    underperformingAngles: [
      "Jargon-heavy stock market commentary without clear personal action steps",
      "Clickbait overnight-rich claims without realistic math",
    ],
    calendarPlan: [
      "Mon 7:00 PM IST: The 50-30-20 Salary Allocation Rule (Budgeting)",
      "Tue 7:00 PM IST: Flat SIP vs 10% Step-Up SIP Math (Compounding)",
      "Wed 9:00 PM IST: 3 Hidden Charges Banks Don't Highlight (Awareness)",
      "Thu 7:00 PM IST: Emergency Fund Blueprint in 45 Seconds (Protection)",
      "Fri 7:00 PM IST: Good Debt vs Bad Debt Explained Simply (Mindset)",
      "Sat 11:00 AM IST: How Rich People Treat Every ₹1,000 Note (Wealth Habits)",
      "Sun 7:00 PM IST: Weekly Money Checklist Before Monday Morning (Recap)",
    ],
    visualDirection: "Clean dark-mode financial charts, INR currency motion graphics, minimalist wealth aesthetics.",
    pacingBpmLabel: "105–118 BPM (Clear 3.0s data-point cuts)",
  },
  ai: {
    category: "ai",
    label: "AI & Future Tools",
    defaultSubCategory: "ai_tools",
    subCategories: ["ai_tools", "ai_automation", "future_of_work", "ai_news", "prompt_engineering"],
    keywords: ["ai", "artificial", "gpt", "llm", "automation", "prompt", "gemini", "claude", "agent", "workflow", "video", "tool"],
    audiencePersona: "18–35 students, creators, developers, and freelancers seeking free AI workflows that save hours of manual work.",
    contentStyle: "Ultra-fast 30–45s screen-demo style hooks showing before/after speed, exact tool names, and zero-fluff workflows.",
    recommendedCronUtc: "30 12 * * *",
    recommendedIstWindow: "6:00 PM IST (Tech & Creator Discovery Peak)",
    winningHooks: [
      "Ye 3 free AI websites aapke 5 ghante ka kaam sirf 5 minute mein kar dengi...",
      "Abhi bhi manually PPT aur video edit kar rahe ho? Ye AI tool dekho...",
      "Students aur creators ke liye 2026 ke sabse dangerous free AI tools...",
      "Is ek prompt formula se ChatGPT aur Gemini pro-level output dene lagenge...",
      "99% logon ko nahi pata ki ye free AI tool bina watermark HD video banata hai...",
    ],
    hookFormulas: [
      "Time-Compression Hook: '5 hours of [task] -> 30 seconds with this free AI workflow'",
      "Secret Tool Reveal: 'Stop paying for [expensive app] when this free AI does it better'",
    ],
    contentGaps: [
      "Free-tier AI automation pipelines combining script + voice + video rendering",
      "B.Tech & college productivity AI workflows for coding, notes, and hackathons",
      "Prompt structure templates that eliminate generic robotic AI answers",
    ],
    bestTopics: [
      "3 Free AI Tools That Feel Illegal to Use in 2026",
      "How to Automate Faceless Shorts from Script to MP4",
      "The 4-Part Prompt Formula Used by Top AI Engineers",
      "5 Free AI Study & Coding Assistants Every Student Needs",
    ],
    underperformingAngles: [
      "Listing paid-only tools without mentioning free alternatives",
      "Abstract AI theory without showing a concrete use-case",
    ],
    calendarPlan: [
      "Mon 6:00 PM IST: 3 Free AI Websites That Save 4 Hours Daily (Productivity)",
      "Tue 6:00 PM IST: The 4-Part Master Prompt Formula (Prompting)",
      "Wed 9:00 PM IST: Free AI Voice + Video Workflow Breakdown (Creators)",
      "Thu 6:00 PM IST: Best Free AI Tools for Students & Coders (Education)",
      "Fri 6:00 PM IST: AI Automation Myth vs Reality (Tech Truth)",
      "Sat 11:00 AM IST: Build a 1-Click Content Pipeline with AI (Tutorial)",
      "Sun 6:00 PM IST: Top 3 AI Releases This Week in 45s (News Recap)",
    ],
    visualDirection: "Futuristic UI overlays, glowing neon cyan/violet tech visuals, fast zoom cuts.",
    pacingBpmLabel: "125–136 BPM (Rapid 2.0s visual transitions)",
  },
  tech: {
    category: "tech",
    label: "Tech & Gadgets",
    defaultSubCategory: "hidden_iphone_tricks",
    subCategories: ["hidden_iphone_tricks", "gadget_reviews", "cyber_privacy", "future_tech", "android_hacks"],
    keywords: ["tech", "gadget", "iphone", "android", "software", "coding", "laptop", "camera", "battery", "settings", "privacy", "app"],
    audiencePersona: "16–35 smartphone power users and tech enthusiasts looking for hidden settings, battery boosters, and privacy protection.",
    contentStyle: "Direct 30–40s visual walkthroughs with immediate setting names and instant payoff.",
    recommendedCronUtc: "30 12 * * *",
    recommendedIstWindow: "6:00 PM IST",
    winningHooks: [
      "Apne phone ki ye 2 settings abhi band karo warna battery aur data dono drain honge...",
      "iPhone aur Android ka ye hidden feature 95% users ko aaj tak nahi pata...",
      "Naya laptop lene se pehle processor ke end mein ye letter zaroor check karna...",
      "Kya aapka phone aapki baatein sun raha hai? 10 second mein check karo...",
    ],
    hookFormulas: [
      "Urgent Setting Warning: 'Turn off this 1 default setting on your phone right now'",
      "Buying Guide Insider Rule: 'Never buy a [gadget] without checking this spec'",
    ],
    contentGaps: [
      "H-series vs U-series laptop processor comparisons for coding & editing",
      "iPhone 48MP camera & storage optimization tips for creators",
      "UPI & smartphone scam prevention settings for families",
    ],
    bestTopics: [
      "3 Hidden Smartphone Settings That Double Battery Life",
      "H-Series vs U-Series Laptops: Which One Should You Buy?",
      "How to Stop Spam Calls & Trackers in 20 Seconds",
      "Pro Camera Settings for Crisp Reels on Any Phone",
    ],
    underperformingAngles: [
      "Reading spec sheets without real-world performance context",
    ],
    calendarPlan: [
      "Mon 6:00 PM IST: 3 Phone Settings to Disable Today (Privacy)",
      "Tue 6:00 PM IST: Camera Settings for Pro-Level Reels (Creator Tech)",
      "Wed 9:00 PM IST: Laptop Buying Mistake 90% Students Make (Hardware)",
      "Thu 6:00 PM IST: Secret Browser Shortcuts That Save Time (Productivity)",
      "Fri 6:00 PM IST: How to Protect Family Phones from Scam Links (Security)",
      "Sat 11:00 AM IST: Battery Health Myths Busted in 40s (Tech Facts)",
      "Sun 6:00 PM IST: Top 3 Useful Apps You Didn't Know Existed (Apps)",
    ],
    visualDirection: "Sleek device closeups, crisp callout badges, dark studio lighting.",
    pacingBpmLabel: "120–130 BPM",
  },
  motivation: {
    category: "motivation",
    label: "Motivation & Discipline",
    defaultSubCategory: "morning_discipline",
    subCategories: ["morning_discipline", "dopamine_detox", "mental_toughness", "focus_habits", "student_grind"],
    keywords: ["motiv", "discipline", "habit", "focus", "success", "grind", "lazy", "procrastination", "study", "goal", "mindset"],
    audiencePersona: "16–30 students, exam aspirants, and builders fighting procrastination, phone addiction, and self-doubt.",
    contentStyle: "High-conviction, emotionally resonant 35–50s speeches with dramatic atmospheric visuals and strong takeaway rules.",
    recommendedCronUtc: "30 3 * * *",
    recommendedIstWindow: "9:00 AM IST (Morning Momentum Slot)",
    winningHooks: [
      "Motivation sirf 5 minute rehti hai, par ye 1 discipline rule aapko unstoppable bana dega...",
      "Agar aap roz 'kal se karunga' bolte ho, to ye 30 second aapke liye hain...",
      "6 mahine gayab ho jao aur sirf apni skills par kaam karo — phir result dekho...",
      "Phone ki reels scroll karte karte aap apna sabse keemti saal kho rahe ho...",
    ],
    hookFormulas: [
      "Hard Truth Wake-Up Call: 'Nobody is coming to save you — here is your 3-step reset'",
      "6-Month Monk Mode Challenge: 'Do these 3 things for 90 days and watch your life shift'",
    ],
    contentGaps: [
      "Practical dopamine detox routines for students studying with smartphones",
      "2-minute rule to break exam & coding procrastination",
    ],
    bestTopics: [
      "Why Discipline Always Beats Motivation",
      "The 90-Day Silent Grind Blueprint",
      "How to Fix Your Attention Span in 7 Days",
      "3 Morning Habits of Top 1% Performers",
    ],
    underperformingAngles: [
      "Generic quotes without actionable daily habits",
    ],
    calendarPlan: [
      "Mon 9:00 AM IST: Why Discipline Beats Motivation Every Time (Mindset)",
      "Tue 6:00 PM IST: The 2-Minute Anti-Procrastination Rule (Focus)",
      "Wed 9:00 PM IST: How Phone Dopamine Kills Your Ambition (Detox)",
      "Thu 9:00 AM IST: 90 Days of Silent Focus Blueprint (Challenge)",
      "Fri 6:00 PM IST: Stop Waiting for the Perfect Moment (Action)",
      "Sat 11:00 AM IST: How to Build Unshakeable Self-Confidence (Growth)",
      "Sun 6:00 PM IST: Sunday Night Reset Routine for a Winning Week (Habits)",
    ],
    visualDirection: "Moody sunrise runners, rain/gym intensity, lone desk late-night focus, bold white/gold typography.",
    pacingBpmLabel: "110–124 BPM",
  },
  stoicism: {
    category: "stoicism",
    label: "Stoicism & Mindset",
    defaultSubCategory: "stoic_rules",
    subCategories: ["stoic_rules", "marcus_aurelius", "emotional_control", "inner_peace"],
    keywords: ["stoic", "philosophy", "marcus", "aurelius", "seneca", "peace", "wisdom", "calm", "anger", "control", "detachment"],
    audiencePersona: "20–38 thoughtful viewers seeking emotional mastery, calmness under pressure, and timeless philosophy.",
    contentStyle: "Deep, calm, authoritative narration with classical statues, moody clouds, and timeless aphorisms.",
    recommendedCronUtc: "30 15 * * *",
    recommendedIstWindow: "9:00 PM IST (Late-Night Reflection Slot)",
    winningHooks: [
      "2,000 saal pehle Marcus Aurelius ne ek line likhi thi jo aapka gussa khatam kar degi...",
      "Jis din aapne logon ke reaction ko control karna chhod diya, us din aap azaad ho...",
      "Stoic philosophy ke 4 rules jo aapko har situation mein calm rakhenge...",
    ],
    hookFormulas: [
      "Ancient Wisdom -> Modern Stress Cure: '2,000 years ago [Stoic] solved your exact problem'",
    ],
    contentGaps: [
      "Practical Stoic dichotomy of control applied to career, exams, and relationships",
    ],
    bestTopics: [
      "Marcus Aurelius on Controlling Anger in 5 Seconds",
      "The Stoic Art of Not Caring What People Think",
      "Memento Mori: How Remembering Time Makes You Fearless",
    ],
    underperformingAngles: [
      "Overly academic historical dates instead of emotional application",
    ],
    calendarPlan: [
      "Mon 9:00 PM IST: The Dichotomy of Control Explained (Core Rule)",
      "Tue 9:00 PM IST: How Stoics Handle Disrespect Silently (Calmness)",
      "Wed 9:00 PM IST: Marcus Aurelius on Morning Gratitude (Mindset)",
      "Thu 9:00 PM IST: Amor Fati — Loving Your Obstacles (Resilience)",
      "Fri 9:00 PM IST: Why Overthinking Is Suffering Twice (Seneca)",
      "Sat 11:00 AM IST: 4 Stoic Rules for Unbreakable Peace (Summary)",
      "Sun 9:00 PM IST: Weekly Stoic Self-Reflection Questions (Journal)",
    ],
    visualDirection: "Marble Greco-Roman busts, dramatic chiaroscuro lighting, slow cinematic push-ins.",
    pacingBpmLabel: "92–105 BPM",
  },
  business: {
    category: "business",
    label: "Business & Case Studies",
    defaultSubCategory: "growth_case_studies",
    subCategories: ["growth_case_studies", "startup_lessons", "marketing_psychology", "indian_brands"],
    keywords: ["business", "startup", "founder", "marketing", "sales", "brand", "profit", "customer", "revenue", "company"],
    audiencePersona: "20–40 aspiring founders, agency builders, and business enthusiasts fascinated by brand strategy and unit economics.",
    contentStyle: "Crisp 45–60s case-study storytelling breaking down how a brand won customers or turned losses into profit.",
    recommendedCronUtc: "30 12 * * *",
    recommendedIstWindow: "6:00 PM IST",
    winningHooks: [
      "Is Indian brand ne bina ₹1 ads par kharch kiye ₹100 crore ki company kaise banayi?",
      "Dmart aur Zomato ki is marketing trick se har business owner ko seekhna chahiye...",
      "90% startups pehle saal mein is ek pricing mistake ki wajah se band ho jaate hain...",
    ],
    hookFormulas: [
      "Brand Secret Breakdown: 'How [Brand] used [psychological pricing/distribution] to dominate'",
    ],
    contentGaps: [
      "Indian D2C & kirana supply-chain case studies explained in simple Hindi/Hinglish",
    ],
    bestTopics: [
      "How Zero-Ad-Spend Brands Win Word of Mouth",
      "Decoy Pricing: How Cafes Make You Buy the Large Cup",
      "3 Reasons Most Small Businesses Fail to Scale",
    ],
    underperformingAngles: [
      "Generic MBA buzzwords without concrete brand examples",
    ],
    calendarPlan: [
      "Mon 6:00 PM IST: Decoy Pricing Psychology Explained (Pricing)",
      "Tue 6:00 PM IST: How Indian D2C Brands Build Trust (Marketing)",
      "Wed 9:00 PM IST: Distribution vs Product — What Wins First? (Strategy)",
      "Thu 6:00 PM IST: Why Customers Buy Emotionally & Justify Logically (Sales)",
      "Fri 6:00 PM IST: 3 Startup Mistakes That Burn Cash Fast (Operations)",
      "Sat 11:00 AM IST: Case Study: Subscription Retention Secret (Growth)",
      "Sun 6:00 PM IST: Weekly Business Playbook Summary (Recap)",
    ],
    visualDirection: "Modern boardroom, retail store dynamics, clean revenue curve overlays.",
    pacingBpmLabel: "112–122 BPM",
  },
  health: {
    category: "health",
    label: "Health & Wellness",
    defaultSubCategory: "daily_habits",
    subCategories: ["daily_habits", "sleep_optimization", "nutrition_myths", "gut_brain"],
    keywords: ["health", "wellness", "sleep", "nutrition", "diet", "water", "sugar", "energy", "stress", "vitamin"],
    audiencePersona: "18–45 everyday viewers wanting simple, science-backed energy, sleep, and nutrition habits.",
    contentStyle: "Clear, trustworthy 35–45s explainers with relatable daily routine swaps.",
    recommendedCronUtc: "30 3 * * *",
    recommendedIstWindow: "9:00 AM IST",
    winningHooks: [
      "Subah uthte hi chai ya coffee peene se aapke body mein ye reaction hota hai...",
      "7 ghante sone ke baad bhi thakan lagti hai? Ye 2 sleep mistakes check karo...",
      "14 din tak refined sugar chhodne par aapke face aur energy mein kya badlav aata hai?",
    ],
    hookFormulas: [
      "Daily Habit Swap: 'Stop doing [common morning habit] -> do this 2-minute switch instead'",
    ],
    contentGaps: [
      "Circadian rhythm & sunlight exposure tips for desk workers and students",
    ],
    bestTopics: [
      "What Happens When You Quit Sugar for 14 Days",
      "3 Evening Habits That Ruin Deep Sleep",
      "Why Morning Sunlight Beats Extra Caffeine",
    ],
    underperformingAngles: [
      "Complex medical terminology without practical daily habits",
    ],
    calendarPlan: [
      "Mon 9:00 AM IST: Morning Sunlight vs Early Caffeine (Energy)",
      "Tue 6:00 PM IST: 14 Days Without Added Sugar Timeline (Nutrition)",
      "Wed 9:00 PM IST: 3 Habits That Destroy Deep Sleep (Recovery)",
      "Thu 9:00 AM IST: Hydration Timing Most People Get Wrong (Wellness)",
      "Fri 6:00 PM IST: Post-Meal 10-Minute Walk Benefit (Metabolism)",
      "Sat 11:00 AM IST: 3 Healthy Food Myths Debunked (Clarity)",
      "Sun 6:00 PM IST: Sunday Wellness Reset Checklist (Routine)",
    ],
    visualDirection: "Bright natural morning light, clean hydration & wellness B-roll.",
    pacingBpmLabel: "108–118 BPM",
  },
  fitness: {
    category: "fitness",
    label: "Fitness & Longevity",
    defaultSubCategory: "training_tips",
    subCategories: ["training_tips", "fat_loss", "muscle_building", "home_workouts"],
    keywords: ["fitness", "workout", "gym", "muscle", "fat", "protein", "cardio", "strength", "abs", "weight"],
    audiencePersona: "18–35 gym beginners and home-workout enthusiasts seeking faster fat loss and clean muscle gain.",
    contentStyle: "High-energy 30–45s form corrections, protein math, and myth-busting.",
    recommendedCronUtc: "30 12 * * *",
    recommendedIstWindow: "6:00 PM IST (Evening Gym Peak)",
    winningHooks: [
      "Daily 100 crunches karne se bhi belly fat kam nahi hoga jab tak aap ye nahi samajhte...",
      "Vegetarian diet se 100g daily protein poora karne ke 4 sabse saste tareeke...",
      "Gym mein 90% beginners is ek form mistake se apni growth rok lete hain...",
    ],
    hookFormulas: [
      "Fitness Myth Buster: 'Why [popular exercise] isn't giving you results + the real fix'",
    ],
    contentGaps: [
      "Budget Indian vegetarian high-protein meal combinations",
    ],
    bestTopics: [
      "Spot Reduction Myth: How Fat Loss Actually Works",
      "Budget Indian Vegetarian Protein Sources Ranked",
      "3 Gym Mistakes Beginners Must Fix Immediately",
    ],
    underperformingAngles: [
      "Overcomplicated split routines for beginners",
    ],
    calendarPlan: [
      "Mon 6:00 PM IST: Why Spot Reduction Is a Myth (Fat Loss)",
      "Tue 6:00 PM IST: Top 5 Budget Protein Foods in India (Diet)",
      "Wed 9:00 PM IST: Progressive Overload Explained in 35s (Muscle)",
      "Thu 6:00 PM IST: 3 Form Mistakes Slowing Your Gains (Training)",
      "Fri 6:00 PM IST: Steps vs Cardio — What Burns More Fat? (Science)",
      "Sat 11:00 AM IST: 15-Minute No-Equipment Home Routine (Workout)",
      "Sun 6:00 PM IST: Recovery & Sleep Rules for Muscle Growth (Rest)",
    ],
    visualDirection: "Dynamic gym lighting, anatomical movement highlights, bold stat counters.",
    pacingBpmLabel: "124–134 BPM",
  },
  history: {
    category: "history",
    label: "Untold History",
    defaultSubCategory: "untold_stories",
    subCategories: ["untold_stories", "indian_history", "ancient_empires", "historical_mysteries"],
    keywords: ["history", "ancient", "war", "empire", "untold", "king", "dynasty", "civilization", "century", "archaeology"],
    audiencePersona: "18–45 curious storytellers and history buffs who love dramatic turning points and forgotten legends.",
    contentStyle: "Cinematic 45–60s mini-documentary storytelling with suspenseful pacing and rich historical imagery.",
    recommendedCronUtc: "30 15 * * *",
    recommendedIstWindow: "9:00 PM IST",
    winningHooks: [
      "Itihaas ki kitabon se ye ek chapter jaan-boojh kar chhupaya gaya tha...",
      "Ek chhoti si galti ki wajah se duniya ka sabse bada empire 48 ghante mein gir gaya...",
      "Ancient India ki ye engineering dekh kar aaj ke scientists bhi hairan hain...",
    ],
    hookFormulas: [
      "Turning Point Suspense: 'One decision in [year] changed the entire map of the world'",
    ],
    contentGaps: [
      "Ancient Indian architectural & mathematical marvels told as gripping 45s stories",
    ],
    bestTopics: [
      "The Ancient Indian Temple Carved From a Single Rock",
      "How One Messenger Mistake Changed History Forever",
      "3 Lost Cities That Vanished Without a Trace",
    ],
    underperformingAngles: [
      "Dry chronological lists of dates without human drama",
    ],
    calendarPlan: [
      "Mon 9:00 PM IST: Monolithic Kailasa Temple Engineering Marvel (India)",
      "Tue 9:00 PM IST: The Greatest Blunder in Military History (Strategy)",
      "Wed 9:00 PM IST: How Ancient Libraries Preserved Lost Science (Knowledge)",
      "Thu 9:00 PM IST: 3 Historical Coincidences Hard to Believe (Mystery)",
      "Fri 9:00 PM IST: The Forgotten Sea Route That Connected Empires (Trade)",
      "Sat 11:00 AM IST: Lost Cities Discovered Under Jungles (Discovery)",
      "Sun 9:00 PM IST: Weekly History Deep-Dive Recap (Story)",
    ],
    visualDirection: "Epic cinematic ruins, parchment maps, dramatic torchlit atmosphere.",
    pacingBpmLabel: "100–114 BPM",
  },
  space: {
    category: "space",
    label: "Space & Astrophysics",
    defaultSubCategory: "cosmos_mysteries",
    subCategories: ["cosmos_mysteries", "black_holes", "isro_missions", "exoplanets"],
    keywords: ["space", "universe", "cosmos", "nasa", "isro", "planet", "black", "hole", "star", "galaxy", "mars", "moon"],
    audiencePersona: "15–38 science enthusiasts fascinated by scale comparisons, black holes, and ISRO achievements.",
    contentStyle: "Awe-inspiring 40–55s cosmic scale journeys with deep atmospheric soundscapes.",
    recommendedCronUtc: "30 15 * * *",
    recommendedIstWindow: "9:00 PM IST",
    winningHooks: [
      "Agar aap ek black hole ke paas chale gaye to aapke liye time ruk jayega...",
      "Hamari Milky Way galaxy mein ek aisa planet hai jahan kaanch ki baarish hoti hai...",
      "ISRO ne jitne budget mein Mars mission poora kiya, utne mein ek Hollywood movie banti hai...",
    ],
    hookFormulas: [
      "Cosmic Scale Shock: 'If the Sun were a football, Earth would be smaller than...'",
    ],
    contentGaps: [
      "ISRO upcoming missions & Chandrayaan discoveries explained visually",
    ],
    bestTopics: [
      "What Happens Inside a Black Hole's Event Horizon?",
      "3 Terrifying Exoplanets Discovered by James Webb",
      "How Time Dilation Actually Works in Space",
    ],
    underperformingAngles: [
      "Heavy astrophysics equations without visual scale analogies",
    ],
    calendarPlan: [
      "Mon 9:00 PM IST: Time Dilation Near a Black Hole (Relativity)",
      "Tue 9:00 PM IST: Weirdest Exoplanets in Our Galaxy (Planets)",
      "Wed 9:00 PM IST: How ISRO Achieves Impossible Budgets (Pride)",
      "Thu 9:00 PM IST: How Big Is the Observable Universe Really? (Scale)",
      "Fri 9:00 PM IST: What Would Happen If the Moon Disappeared? (What-If)",
      "Sat 11:00 AM IST: James Webb's Latest Mind-Blowing Image (Discovery)",
      "Sun 9:00 PM IST: 3 Cosmic Facts That Will Keep You Awake (Mystery)",
    ],
    visualDirection: "Deep-space nebulae, glowing accretion disks, planet scale comparisons.",
    pacingBpmLabel: "98–110 BPM",
  },
  facts: {
    category: "facts",
    label: "Mind-Blowing Facts",
    defaultSubCategory: "mind_blowing_facts",
    subCategories: ["mind_blowing_facts", "human_body_facts", "world_records", "science_curiosities"],
    keywords: ["fact", "science", "curiosity", "mystery", "weird", "unbelievable", "secret", "did", "you", "know"],
    audiencePersona: "14–35 mass Shorts audience who love rapid-fire dopamine curiosities and shareable trivia.",
    contentStyle: "Rapid 30–40s 3-fact countdowns with instant visual hooks every 4 seconds.",
    recommendedCronUtc: "30 12 * * *",
    recommendedIstWindow: "6:00 PM IST",
    winningHooks: [
      "3 aise facts jo aapko 10 second pehle tak bilkul jhooth lagte...",
      "Aapka dimaag har roz ek aisi cheez karta hai jiska aapko bilkul andaaza nahi...",
      "Number 1 fact sun kar aapka reaction bilkul badal jayega...",
    ],
    hookFormulas: [
      "3-Item Countdown with Escalating Payoff: 'Fact #3 is cool, but Fact #1 is unbelievable'",
    ],
    contentGaps: [
      "Human body & sensory illusions viewers can test right while watching",
    ],
    bestTopics: [
      "3 Mind-Blowing Facts About the Human Brain",
      "5 Everyday Objects With Hidden Secret Purposes",
      "3 Optical & Audio Illusions That Fool Everyone",
    ],
    underperformingAngles: [
      "Overused trivia everyone has already heard ten times",
    ],
    calendarPlan: [
      "Mon 6:00 PM IST: 3 Human Brain Glitches You Can Test Now (Brain)",
      "Tue 6:00 PM IST: Hidden Purposes of Everyday Objects (Design)",
      "Wed 9:00 PM IST: 3 Ocean Mysteries Deeper Than Space (Nature)",
      "Thu 6:00 PM IST: Rare Coincidences Caught in History (Curiosity)",
      "Fri 6:00 PM IST: 3 Animal Superpowers Science Just Explained (Wildlife)",
      "Sat 11:00 AM IST: Rapid-Fire 5 Facts in 35 Seconds (Weekend Mix)",
      "Sun 6:00 PM IST: Most Shareable Facts of the Week (Recap)",
    ],
    visualDirection: "Vibrant high-contrast visuals, bold numeric countdown badges, rapid cuts.",
    pacingBpmLabel: "126–138 BPM",
  },
  general: {
    category: "general",
    label: "General Viral Mix",
    defaultSubCategory: "viral_explainers",
    subCategories: ["viral_explainers", "life_hacks", "trending_stories"],
    keywords: ["general", "viral", "trending", "story", "life", "hack", "tips"],
    audiencePersona: "Broad 18–35 mobile audience engaging with high-retention storytelling and practical life upgrades.",
    contentStyle: "Balanced 40s high-retention explainer with clear 3-beat narrative arc.",
    recommendedCronUtc: "30 12 * * *",
    recommendedIstWindow: "6:00 PM IST",
    winningHooks: [
      "99% log is ek chhoti si mistake ki wajah se peeche reh jaate hain...",
      "Agar aapne ye 30-second rule samajh liya to sab kuch badal jayega...",
      "Ye secret koi aapko free mein nahi batayega — dhyaan se suno...",
    ],
    hookFormulas: [
      "Curiosity Gap -> 3-Step Framework -> High-Save Summary",
    ],
    contentGaps: [
      "Before-vs-after transformation stories in under 45 seconds",
    ],
    bestTopics: [
      "3 Hidden Mistakes Slowing Down Your Daily Progress",
      "The 1% Daily Rule Nobody Explains Properly",
      "5 Micro-Habits That Upgrade Your Routine",
    ],
    underperformingAngles: [
      "Slow introductions without an immediate hook",
    ],
    calendarPlan: [
      "Mon 6:00 PM IST: Myth vs Reality Breakdown (Curiosity)",
      "Tue 6:00 PM IST: 3 Actionable Steps You Can Start Today (How-To)",
      "Wed 9:00 PM IST: Biggest Mistake Beginners Make (Warning)",
      "Thu 6:00 PM IST: Hidden Framework Reveal (Secret)",
      "Fri 6:00 PM IST: Real-World Case Study in 45 Seconds (Proof)",
      "Sat 11:00 AM IST: Rapid-Fire Myths Debunked (Listicle)",
      "Sun 6:00 PM IST: Weekly Blueprint Summary (Recap)",
    ],
    visualDirection: "Clean modern B-roll, bold readable captions, smooth zoom transitions.",
    pacingBpmLabel: "115–125 BPM",
  },
};

export function getNichePlaybook(category?: string | null): NichePlaybookEntry {
  const key = String(category || "psychology").trim().toLowerCase();
  return FULL_NICHE_INTELLIGENCE_MATRIX[key] || FULL_NICHE_INTELLIGENCE_MATRIX.psychology;
}

export function detectLanguageFromSamples(texts: string[]): {
  language: "hi" | "hinglish" | "en";
  confidence: number;
  devanagariPct: number;
  hinglishMarkerHits: number;
} {
  const combined = texts.join(" ").trim();
  if (!combined) {
    return { language: "hi", confidence: 70, devanagariPct: 0, hinglishMarkerHits: 0 };
  }

  const devanagariMatches = combined.match(/[\u0900-\u097F]/g) || [];
  const alphaMatches = combined.match(/[A-Za-z\u0900-\u097F]/g) || [];
  const devanagariPct = alphaMatches.length > 0 ? Math.round((devanagariMatches.length / alphaMatches.length) * 100) : 0;

  const lower = combined.toLowerCase();
  const hinglishMarkers = [
    "kya",
    "kaise",
    "hai",
    "hain",
    "nahi",
    "log",
    "aap",
    "karo",
    "dekho",
    "samajh",
    "paisa",
    "zindagi",
    "dimaag",
    "baat",
    "sirf",
    "kyunki",
    "agar",
    "toh",
    "sabse",
    "ye",
    "woh",
  ];
  let hits = 0;
  for (const marker of hinglishMarkers) {
    const regex = new RegExp(`\\b${marker}\\b`, "i");
    if (regex.test(lower)) hits += 1;
  }

  if (devanagariPct >= 20) {
    return {
      language: "hi",
      confidence: Math.min(99, 82 + Math.floor(devanagariPct / 5)),
      devanagariPct,
      hinglishMarkerHits: hits,
    };
  }

  if (hits >= 2) {
    return {
      language: "hinglish",
      confidence: Math.min(96, 76 + hits * 4),
      devanagariPct,
      hinglishMarkerHits: hits,
    };
  }

  return {
    language: "en",
    confidence: 84,
    devanagariPct,
    hinglishMarkerHits: hits,
  };
}