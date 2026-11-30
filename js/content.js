/* Spark Run — editable content.
   Every word players read lives here, so marketing and legal can change copy
   without touching game code. All contrast lines are DRAFTS pending legal review.
   Rules: never name a competitor, no ROI or savings numbers, green-tier claims only. */
window.SPARK_CONTENT = {
  // Where "Book a Demo" goes. Replace with the real demo page.
  demoUrl: "https://www.casaperks.com/",
  // Date shown on every Field Guide comparison.
  asOf: "November 2026",
  title: "Spark Run",
  tagline: "Life rewarded. Not just spending.",

  // The lease year starts at August move-in.
  months: ["August", "September", "October", "November", "December", "January",
           "February", "March", "April", "May", "June", "July"],

  // One line under each month banner: every month has its own.
  monthIntro: {
    1: "Move-In. The Party Flock is out. Shoot free-weeks tags to turn them into points.",
    2: "Walled Gardens hold the ground. Their gate only opens on rent day's beat.",
    3: "Confetti Drops burst into flecks. Grab them, or go for bigger rewards.",
    4: "The Survey Swarm. Their speech bubbles slow you down.",
    5: "The Velvet Rope arrives. Only the gold chip takes damage, and only while it glows.",
    6: "Velvet Ropes everywhere now, with escorts that dive.",
    7: "Renewal letters go out. Every rival wants your residents.",
    8: "Spring leasing season. Everything moves faster.",
    9: "Three months to Renewal Day. The rivals double up.",
    10: "Graduation season. Swarms come thick and fast.",
    11: "Summer turnover. Hold the line.",
    12: "Last month before Renewal Day. Hold on."
  },
  monthGeneric: "Every rival is in the mix. Keep the community growing.",
  endlessIntro: [
    "Endless mode. Every rival, faster.",
    "Another lease year. The rivals have regrouped.",
    "Renewal season rolls on. Keep the windows lit.",
    "They're back, and quicker. Stay sharp."
  ],
  bossIntro: "The Gatekeeper only opens one gap at a time. Shoot through it.",

  // Offers printed on the drifting concession tags.
  tagLabels: ["6 WEEKS FREE", "1 MONTH FREE", "$500 OFF", "2 MONTHS FREE", "$0 DEPOSIT", "LOOK & LEASE", "FEES WAIVED"],

  // Contrast pop-ups: [their model, CasaPerks]. Resident mode shows only the second half.
  lines: {
    tag: [
      ["Free weeks, gone at move-out", "Points that buy outcomes, in a ledger you can audit"],
      ["Concessions buy a signature", "Rewards build a habit"],
      ["A discount, then nothing", "Rewards for every month they stay"]
    ],
    wall: [
      ["Rewards for rent day", "Rewards for every day you live there"],
      ["Free points, built into the software", "Keep your free rent points. We add what they don't"],
      ["One action: paying rent", "Reviews, referrals, events, renewals and more"]
    ],
    flock: [
      ["Engagement counts RSVPs", "Activation rewards what comes next: reviews, referrals, renewals"],
      ["A calendar full of events", "A community that keeps showing up"],
      ["Engagement is a headcount", "Activation is a habit"]
    ],
    confetti: [
      ["Rewards as an afterthought", "Rewards residents actually use, from 200+ brands"],
      ["One size for every renter", "Your residents are 19. Reward the life they're living"],
      ["Points that pile up unused", "Rewards worth reaching for"]
    ],
    survey: [
      ["One review, one reward", "Reviews, referrals, events, content and surveys. One program"],
      ["Asks for a rating", "Rewards the whole resident journey"],
      ["Feedback in, nothing back", "Every action earns something real"]
    ],
    velvet: [
      ["Rewards your spending", "Rewards your living"],
      ["Best value after a credit check", "Life rewarded. No credit check required"],
      ["Spend more to earn more", "You don't have to spend more to be rewarded more"],
      ["Cardholders first", "Everyone's in"]
    ],
    boss: [
      [null, "Rewards for the whole building. Life rewarded"]
    ]
  },

  // Field Guide cards (pause menu and title screen). Dated by asOf above.
  guide: [
    { key: "tag", name: "Concession Drift", model: "Free weeks and rent specials",
      text: "Concessions buy a signature, then disappear. Shoot the tags to turn that budget into points with a ledger behind every one." },
    { key: "wall", name: "The Walled Garden", model: "Rewards bundled free inside rental software",
      text: "Free points that reward one thing: paying rent. CasaPerks sits on top and rewards everything else residents do." },
    { key: "flock", name: "The Party Flock", model: "Event-led engagement apps",
      text: "Events fill a calendar. Activation rewards what happens next: the review, the referral, the renewal." },
    { key: "confetti", name: "The Confetti Drop", model: "Generic low-value rewards",
      text: "Lots of little flecks, not much worth keeping. CasaPerks rewards come from 200+ brands residents actually use." },
    { key: "survey", name: "The Survey Swarm", model: "Review and survey platforms",
      text: "A review is one action. CasaPerks rewards reviews, referrals, events, content and surveys in one program." },
    { key: "velvet", name: "The Velvet Rope", model: "Credit-card-led rent rewards",
      text: "The best value sits behind a card and a credit check. CasaPerks rewards how residents live, with no credit check required." }
  ],

  // End-of-run copy.
  winTitle: "Lease renewed. Life rewarded.",
  loseTitle: "Move-out notice",
  endlessTitle: "Renewal season ends",
  ledgerTitle: "What your points bought"
};
