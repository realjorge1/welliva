/**
 * health-os/privacy/consent.ts
 *
 * The consent model — types + PURE helpers (no storage, injectable `now`). This is the
 * companion-phase subset of the full M3 privacy domain (docs/architecture/09): it adds
 * the **per-integration consent categories** the Proactive Companion needs so that every
 * sense (calendar, weather/location, wearable, health records, photo, voice) and the
 * out-of-app reach (proactive notifications) is independently, explicitly user-governed.
 *
 * Privacy is an architectural property, not a screen: the raw data never leaves the
 * device, integrations are OFF by default, and turning one off makes its native reads a
 * no-op (the Signal adapters degrade to `unavailable`). These helpers are pure so the
 * boundary is testable. See docs/companion/00-proactive-companion-blueprint.md §6 and
 * docs/architecture/09-privacy-and-consent.md §2.
 */
import { localISONow } from "../platform/clock";

export type ConsentCategory =
  // ── core (architecture/09 §2) ──
  | "local_processing" // on-device compute — the app's baseline (explained, not optional)
  | "ai_cloud" // send MINIMIZED context to the Claude-Haiku backend
  // ── companion integrations (blueprint §6) — each its own sense/reach, OFF by default ──
  | "calendar" // read the device calendar → travel/event Life Context proposals
  | "location_weather" // coarse location → weather → indoor/outdoor coaching
  | "wearable" // HRV/sleep/steps → real recovery
  | "health_records" // meds/conditions from the platform health store
  | "photo" // meal-photo analysis
  // ("voice" — speak to log or chat — was deleted 2026-11-15 by the owner: it never
  // went past this switch. An old stored "voice" decision is simply never read.)
  | "proactive_notifications" // out-of-app briefings + anticipation alerts
  // ── coaching behaviours — how Gozlin acts on what it already sees; ON by default ──
  | "experience_followups" // ask how a new exercise went, remember the answer
  // ── the cycle log — its own boundary, OFF by default ──
  | "cycle_gozlin" // put her cycle day + today's cycle log in front of the coach
  // ── measurement: first-party, anonymous, ON by default (see below) ──
  | "product_analytics" // anonymous usage events to OUR Supabase, never a vendor
  | "crash_diagnostics" // the crash black box, uploaded so someone can read it
  // ── declared-but-not-implemented (honest, future-proof UI) ──
  | "cloud_backup";

export interface ConsentDecision {
  granted: boolean;
  /** Local-offset ISO timestamp of the decision (the auditable trail). */
  at: string;
}

export interface ConsentRecord {
  /** Bumped when the policy text materially changes → the user re-confirms. */
  version: number;
  decisions: Record<ConsentCategory, ConsentDecision>;
  updatedAt: string;
}

/**
 * Bump when the consent copy/policy changes materially → triggers re-consent.
 *
 * 2 (30 October 2026): added the `measurement` group — `product_analytics` and a
 * `crash_diagnostics` that now actually collects something, where before it was
 * declared and empty. Both default ON, which is why the privacy policy was
 * rewritten and LEGAL_VERSION went to 4 in the same change: that gate is wired to
 * a re-accept prompt, and it is the one the user actually sees.
 *
 * An explicit earlier decision survives this: `reconcile` only fills categories a
 * stored record is MISSING, so someone who had already switched crash reports off
 * stays off.
 */
export const CONSENT_VERSION = 2;

/**
 * "coaching" is neither a sense nor a way out: it is how Gozlin behaves with
 * what it can already see. It is the one group whose switch may default ON —
 * see experience_followups below.
 */
export type ConsentGroup =
  | "core"
  | "integration"
  | "coaching"
  | "future"
  | "cycle"
  | "measurement";

export interface ConsentCategoryMeta {
  label: string;
  /** Plain-language, calm — one sentence the user actually reads. */
  blurb: string;
  group: ConsentGroup;
  icon: string;
  /**
   * The default decision on a fresh install. Every sense and every way out is
   * off; only `local_processing` and the coaching behaviours are on.
   */
  defaultGranted: boolean;
  /** Native capability this gates (for the "what's connected" surface). */
  requiresNative?: boolean;
}

export const CONSENT_CATEGORY_META: Record<ConsentCategory, ConsentCategoryMeta> = {
  local_processing: {
    label: "On-device processing",
    blurb: "welliva works entirely on your phone. Your raw history never leaves the device.",
    group: "core",
    icon: "phone-portrait",
    defaultGranted: true,
  },
  ai_cloud: {
    label: "Cloud AI (Gozlin)",
    blurb: "Let Gozlin use the cloud for richer chat — it only ever sees a short summary, never your full history.",
    group: "core",
    icon: "cloud",
    defaultGranted: false,
  },
  calendar: {
    label: "Calendar",
    blurb: "Read upcoming events to spot trips and big days, so I can plan around them. Read on-device. Adding your workouts or cycle to the calendar is a separate switch.",
    group: "integration",
    icon: "calendar",
    defaultGranted: false,
    requiresNative: true,
  },
  location_weather: {
    label: "Weather",
    blurb: "Use coarse location for today's forecast so I can move sessions indoors when needed. Rounded to ~1 km.",
    group: "integration",
    icon: "partly-sunny",
    defaultGranted: false,
    requiresNative: true,
  },
  wearable: {
    label: "Wearable & health metrics",
    blurb:
      "On Android, welliva reads only sleep sessions from Health Connect to show sleep duration and adjust recovery. When you chat, Gozlin may receive your sleep duration and recovery score.",
    group: "integration",
    icon: "watch",
    defaultGranted: false,
    requiresNative: true,
  },
  health_records: {
    label: "Health records",
    blurb: "Read medications and conditions from your phone's health store to keep coaching safe.",
    group: "integration",
    icon: "medkit",
    defaultGranted: false,
    requiresNative: true,
  },
  photo: {
    label: "Meal photos",
    blurb: "Analyse a photo of a meal to draft a log you confirm. Nothing is logged without your okay.",
    group: "integration",
    icon: "camera",
    defaultGranted: false,
    requiresNative: true,
  },
  proactive_notifications: {
    label: "Proactive notifications",
    blurb: "Let Gozlin reach out — a daily briefing and timely nudges, within your quiet hours and a gentle daily limit.",
    group: "integration",
    icon: "notifications",
    defaultGranted: false,
    requiresNative: true,
  },
  experience_followups: {
    label: "Follow-ups on new things",
    blurb:
      "When you try an exercise for the first time, I may ask the next day how it went, and remember what you say. You can read or forget any of it in Memory.",
    group: "coaching",
    icon: "chatbubble-ellipses",
    // ON by default — the owner's call (docs/gozlin/11, D1). It reads nothing
    // new: only sessions the person already logged, and it leaves the phone
    // only as one line of a chat they are already having.
    defaultGranted: true,
  },
  cycle_gozlin: {
    label: "Cycle in Gozlin chats",
    blurb:
      "When you chat, I can see your cycle day, when your next period is likely, what you logged today, whether you use hormonal contraception, what you said helped a symptom, and what your logs show around your cycle: what changed when a period is late, your weight before a period, a hungrier-week plan, and a period that falls during a trip — nothing else. Off until you switch it on.",
    // Its own group: the Trust screen shows it only to someone who tracks a
    // cycle, inside Reach, because it is data leaving the phone.
    group: "cycle",
    icon: "water",
    defaultGranted: false,
  },
  cloud_backup: {
    label: "Encrypted backup",
    blurb: "Not built yet — declared here so this screen stays honest about the future.",
    group: "future",
    icon: "save",
    defaultGranted: false,
  },

  /* ── measurement ───────────────────────────────────────────────────────────
   * THE ONLY TWO CATEGORIES IN THIS FILE THAT SEND DATA AND DEFAULT TO ON.
   *
   * Every sense and every reach above is off until asked, and that is the right
   * default for a sense: reading someone's calendar or their cycle without being
   * asked is a different act from counting that a meal was logged. These two send
   * no health data at all — an event NAME and a stack trace, keyed to a random id
   * that is not the device id and not the ad id (services/telemetry/events.ts is
   * the closed list, and sanitize() is the second lock).
   *
   * They default on because the alternative is not "more privacy", it is "no
   * measurement": opt-in analytics is answered by a self-selected minority, which
   * means a product shaped by whoever enjoys toggles. Shipping a health app whose
   * crash rate and drop-off nobody can see is its own harm to the people using it.
   *
   * What makes that defensible rather than a helpful story: the policy says so
   * plainly (LEGAL_VERSION 4 bumped for exactly this disclosure, so everyone
   * re-accepts), both switches are in Trust under their own heading, and turning
   * one off drops the queue rather than merely stopping new sends.
   * ──────────────────────────────────────────────────────────────────────────── */
  product_analytics: {
    label: "Usage analytics",
    blurb:
      "Count which features get used, so we can fix what people abandon. Event names only — never a weight, a meal, a mood or a cycle date — and it goes to our own server, never a tracking company.",
    group: "measurement",
    icon: "stats-chart",
    defaultGranted: true,
  },
  crash_diagnostics: {
    label: "Crash reports",
    blurb:
      "When a screen breaks, send what broke and where so it can be fixed. The error and the code path, nothing you typed or logged.",
    group: "measurement",
    icon: "bug",
    defaultGranted: true,
  },
};

export const CONSENT_CATEGORIES = Object.keys(
  CONSENT_CATEGORY_META,
) as ConsentCategory[];

/** A fresh consent record: every category at its documented default. */
export function defaultConsent(now: Date = new Date()): ConsentRecord {
  const at = localISONow(now);
  const decisions = {} as Record<ConsentCategory, ConsentDecision>;
  for (const cat of CONSENT_CATEGORIES) {
    decisions[cat] = { granted: CONSENT_CATEGORY_META[cat].defaultGranted, at };
  }
  return { version: CONSENT_VERSION, decisions, updatedAt: at };
}

/**
 * Normalize a possibly-stale stored record: fill in any category added since it was
 * written (forward-compat), so reads never crash on a missing key. Does NOT change the
 * version — `needsReconsent` decides that.
 */
export function reconcile(record: ConsentRecord, now: Date = new Date()): ConsentRecord {
  const at = localISONow(now);
  const decisions = { ...record.decisions } as Record<ConsentCategory, ConsentDecision>;
  let changed = false;
  for (const cat of CONSENT_CATEGORIES) {
    if (!decisions[cat]) {
      decisions[cat] = { granted: CONSENT_CATEGORY_META[cat].defaultGranted, at };
      changed = true;
    }
  }
  return changed ? { ...record, decisions, updatedAt: at } : record;
}

/** Is a category granted in this record? `local_processing` is always effectively on. */
export function isGrantedIn(record: ConsentRecord, cat: ConsentCategory): boolean {
  if (cat === "local_processing") return true;
  // A record written before this category existed has no decision for it. Read
  // that as the category's own default, never as a blanket "no": a default-on
  // behaviour must not switch itself off for everyone who installed earlier.
  return record.decisions[cat]?.granted ?? CONSENT_CATEGORY_META[cat]?.defaultGranted ?? false;
}

/** A new record with one decision flipped (pure — no mutation). */
export function withDecision(
  record: ConsentRecord,
  cat: ConsentCategory,
  granted: boolean,
  now: Date = new Date(),
): ConsentRecord {
  const at = localISONow(now);
  return {
    ...record,
    decisions: { ...record.decisions, [cat]: { granted, at } },
    updatedAt: at,
  };
}

/** True when the stored policy version is behind the app's → prompt for re-consent. */
export function needsReconsent(record: ConsentRecord): boolean {
  return record.version < CONSENT_VERSION;
}

/** The integrations the user has switched on (for the Trust screen's live view). */
export function grantedIntegrations(record: ConsentRecord): ConsentCategory[] {
  return CONSENT_CATEGORIES.filter(
    (c) =>
      CONSENT_CATEGORY_META[c].group === "integration" && isGrantedIn(record, c),
  );
}
