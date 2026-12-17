"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Dumbbell,
  Home as HomeIcon,
  Sparkles,
} from "lucide-react";
import type { Diet, ResidenceType } from "@/contracts/common";
import { UpdateProfileRequest, UserProfile } from "@/contracts/engine";
import {
  apiPatch,
  ApiError,
  getActivePersona,
  setApiData,
} from "@/lib/client/api";
import { useProfile } from "@/lib/client/hooks";
import { getMockResponse } from "@/lib/client/mocks";
import { Button, Card, Chip, cn, useToast } from "@/components/ui";
import { DIET_LABELS, RESIDENCE_LABELS } from "@/components/shell";

const RESIDENCE_OPTIONS: {
  value: ResidenceType;
  label: string;
  hint: string;
}[] = [
  { value: "hostel_no_mess", label: RESIDENCE_LABELS.hostel_no_mess, hint: "Best for Hostel Pass batches" },
  { value: "pg_no_meals", label: RESIDENCE_LABELS.pg_no_meals, hint: "Daily lunch & dinner sorted" },
  { value: "hostel_mess", label: RESIDENCE_LABELS.hostel_mess, hint: "Pools & late-night drops" },
  { value: "pg_meals", label: RESIDENCE_LABELS.pg_meals, hint: "Weekend & craving orders" },
  { value: "flat", label: RESIDENCE_LABELS.flat, hint: "Group carts & Drop Windows" },
  { value: "family", label: RESIDENCE_LABELS.family, hint: "Campus lunch & Squad Tables" },
];

const DIET_OPTIONS: Diet[] = ["veg", "nonveg", "jain", "egg", "vegan", "other"];
const YEAR_OPTIONS = [1, 2, 3, 4] as const;

const CONFETTI_PIECES = [
  { x: -72, y: -64, color: "bg-brand", delay: 0 },
  { x: 68, y: -70, color: "bg-fresh", delay: 0.04 },
  { x: -42, y: -88, color: "bg-blush", delay: 0.06 },
  { x: 38, y: -84, color: "bg-brand", delay: 0.08 },
  { x: -86, y: -24, color: "bg-fresh", delay: 0.05 },
  { x: 84, y: -26, color: "bg-blush", delay: 0.07 },
  { x: 0, y: -96, color: "bg-fresh", delay: 0.03 },
];

function ConfettiBurst() {
  const prefersReducedMotion = useReducedMotion();
  if (prefersReducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative flex h-0 w-full items-center justify-center overflow-visible"
    >
      {CONFETTI_PIECES.map((piece, idx) => (
        <motion.span
          key={idx}
          initial={{ opacity: 1, x: 0, y: 0, scale: 0.6 }}
          animate={{ opacity: 0, x: piece.x, y: piece.y, scale: 1.15, rotate: 140 }}
          transition={{ duration: 0.65, delay: piece.delay, ease: "easeOut" }}
          className={cn("absolute h-2.5 w-2.5 rounded-sm", piece.color)}
        />
      ))}
    </div>
  );
}

export default function OnboardingPage() {
  const router = useRouter();
  const { toast } = useToast();
  const prefersReducedMotion = useReducedMotion();

  const [step, setStep] = useState<0 | 1 | 2>(0);
  // Starts from the saved profile: otherwise "Finish" would turn a Jain student's diet back to Veg.
  const { data: profile } = useProfile();
  const [changes, setChanges] = useState<{ residenceType?: ResidenceType; diet?: Diet; proteinGoal?: boolean; year?: number }>({});
  const residenceType = changes.residenceType ?? profile?.residenceType ?? "pg_no_meals";
  const diet = changes.diet ?? profile?.diet ?? "veg";
  const proteinGoal = changes.proteinGoal ?? profile?.proteinGoal ?? true;
  const year = changes.year ?? profile?.year ?? 2;
  const change = (next: typeof changes) => setChanges((c) => ({ ...c, ...next }));
  const [saving, setSaving] = useState(false);
  const [celebrating, setCelebrating] = useState(false);

  const handleSkip = () => {
    const persona = getActivePersona();
    try {
      window.localStorage.setItem(`onboarding_skipped:${persona}`, "true");
    } catch {
      // Ignore storage errors
    }
    router.push("/home");
  };

  const handleFinish = async () => {
    setSaving(true);
    const payload = UpdateProfileRequest.parse({
      residenceType,
      diet,
      proteinGoal,
      year,
      onboarded: true,
    });

    try {
      let saved: UserProfile;
      try {
        saved = await apiPatch("/api/me", UserProfile, payload);
      } catch (err) {
        if (
          err instanceof ApiError &&
          err.status === 404 &&
          process.env.NEXT_PUBLIC_USE_MOCKS !== "false"
        ) {
          saved = UserProfile.parse(getMockResponse("PATCH", "/api/me", getActivePersona(), payload)?.data);
        } else {
          throw err;
        }
      }

      // The shell reads this too. With the old profile it would send a new student straight back here.
      setApiData("me", saved);
      setCelebrating(true);
      toast({
        title: "You're all set!",
        description: "Feed personalised for your campus routine.",
        variant: "success",
      });

      setTimeout(
        () => router.push("/home"),
        prefersReducedMotion ? 150 : 650,
      );
    } catch (err) {
      toast({
        title: "Couldn't save preferences",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "error",
      });
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100dvh-7rem)] flex-col justify-between gap-6 py-2">
      <div className="space-y-5">
        {/* Progress & Skip */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" aria-label={`Step ${step + 1} of 3`}>
            {[0, 1, 2].map((idx) => (
              <span
                key={idx}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-200",
                  idx === step
                    ? "w-7 bg-brand"
                    : idx < step
                      ? "w-4 bg-fresh"
                      : "w-4 bg-border-strong",
                )}
              />
            ))}
          </div>
          <Button variant="ghost" size="sm" onClick={handleSkip}>
            Skip
          </Button>
        </div>

        {/* Step 1: Residence */}
        {step === 0 && (
          <section className="space-y-4">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-brand-soft px-2.5 py-1 text-[12px] font-bold text-brand-text">
                <Building2 size={14} strokeWidth={2} aria-hidden="true" />
                Step 1 of 3
              </span>
              <h1 className="text-[24px] font-extrabold leading-tight tracking-tight text-ink">
                Where do you stay?
              </h1>
              <p className="text-[14px] text-muted">
                We’ll tailor Hostel Pass batches and drop-points around you.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {RESIDENCE_OPTIONS.map((opt) => {
                const selected = residenceType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => change({ residenceType: opt.value })}
                    className={cn(
                      "flex min-h-[56px] items-center justify-between gap-3 rounded-lg border p-3.5 text-left transition-colors cursor-pointer",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                      selected
                        ? "border-brand bg-brand-soft/60"
                        : "border-border bg-surface hover:border-brand/50",
                    )}
                  >
                    <div>
                      <p className="text-[15px] font-bold text-ink">{opt.label}</p>
                      <p className="text-[12px] text-muted">{opt.hint}</p>
                    </div>
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border",
                        selected
                          ? "border-brand bg-brand text-on-brand"
                          : "border-border-strong bg-surface",
                      )}
                    >
                      {selected && <Check size={14} strokeWidth={2.5} aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Step 2: Diet */}
        {step === 1 && (
          <section className="space-y-4">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-fresh-soft px-2.5 py-1 text-[12px] font-bold text-fresh-text">
                <HomeIcon size={14} strokeWidth={2} aria-hidden="true" />
                Step 2 of 3
              </span>
              <h1 className="text-[24px] font-extrabold leading-tight tracking-tight text-ink">
                What’s your diet?
              </h1>
              <p className="text-[14px] text-muted">
                Concierge, Reel to Order, and your weekly plan will never break this.
              </p>
            </div>

            <Card className="flex flex-wrap gap-2.5">
              {DIET_OPTIONS.map((item) => (
                <Chip
                  key={item}
                  diet={item === "other" ? undefined : item}
                  selected={diet === item}
                  onClick={() => change({ diet: item })}
                >
                  {DIET_LABELS[item]}
                </Chip>
              ))}
            </Card>
          </section>
        )}

        {/* Step 3: Protein goal + Year */}
        {step === 2 && (
          <section className="space-y-5">
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-blush-soft px-2.5 py-1 text-[12px] font-bold text-blush-text">
                <Sparkles size={14} strokeWidth={2} aria-hidden="true" />
                Step 3 of 3
              </span>
              <h1 className="text-[24px] font-extrabold leading-tight tracking-tight text-ink">
                Protein &amp; college year
              </h1>
              <p className="text-[14px] text-muted">
                Helps us highlight high protein-per-₹ meals on your home feed.
              </p>
            </div>

            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-fresh-soft text-fresh-text">
                    <Dumbbell size={18} strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-[15px] font-bold text-ink">Track protein goal</p>
                    <p className="text-[12px] text-muted">
                      Show protein-per-₹ rankings first
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={proteinGoal}
                  aria-label="Track protein goal"
                  onClick={() => change({ proteinGoal: !proteinGoal })}
                  className={cn(
                    "relative inline-flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors cursor-pointer",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                    proteinGoal ? "bg-fresh" : "bg-border-strong",
                  )}
                >
                  <span
                    className={cn(
                      "inline-block h-6 w-6 rounded-full bg-surface shadow-card transition-transform",
                      proteinGoal ? "translate-x-6" : "translate-x-0",
                    )}
                  />
                </button>
              </div>
            </Card>

            <Card className="space-y-2.5">
              <p className="text-[14px] font-bold text-ink">Which year are you in?</p>
              <div className="grid grid-cols-4 gap-2">
                {YEAR_OPTIONS.map((yr) => {
                  const selected = year === yr;
                  return (
                    <button
                      key={yr}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => change({ year: yr })}
                      className={cn(
                        "min-h-[44px] rounded-md border text-[14px] font-extrabold transition-colors cursor-pointer tnum",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
                        selected
                          ? "border-brand bg-brand-soft text-brand-text"
                          : "border-border-strong bg-surface text-ink hover:border-brand/60",
                      )}
                    >
                      Year {yr}
                    </button>
                  );
                })}
              </div>
            </Card>

            {celebrating && <ConfettiBurst />}
          </section>
        )}
      </div>

      {/* Footer navigation */}
      <div className="flex items-center gap-2.5 pt-2">
        {step > 0 && (
          <Button
            variant="secondary"
            onClick={() => setStep((s) => (s - 1) as 0 | 1 | 2)}
            leftIcon={<ArrowLeft size={20} strokeWidth={1.75} aria-hidden="true" />}
          >
            Back
          </Button>
        )}

        {step < 2 ? (
          <Button
            variant="primary"
            fullWidth
            onClick={() => setStep((s) => (s + 1) as 0 | 1 | 2)}
            rightIcon={<ArrowRight size={20} strokeWidth={1.75} aria-hidden="true" />}
          >
            Continue
          </Button>
        ) : (
          <Button
            variant="primary"
            fullWidth
            loading={saving}
            onClick={handleFinish}
            rightIcon={<Sparkles size={20} strokeWidth={1.75} aria-hidden="true" />}
          >
            Finish setup
          </Button>
        )}
      </div>
    </div>
  );
}
