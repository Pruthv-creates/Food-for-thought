"use client";

import React, { useState } from "react";
import {
  Flame,
  Moon,
  Search,
  ShoppingBag,
  Sparkles,
  Sun,
  Users,
  Wallet,
} from "lucide-react";
import {
  AvatarStack,
  BottomSheet,
  Button,
  Card,
  Chip,
  EmptyState,
  Input,
  ListItem,
  Modal,
  NumberStepper,
  OTPDisplay,
  PriceTag,
  ProgressRing,
  SavingsBadge,
  SegmentedControl,
  Skeleton,
  StatTile,
  Stepper,
  Tabs,
  Timer,
  ToastProvider,
  useToast,
} from "@/components/ui";

const ORDER_STEPS = [
  { id: "1", label: "Batch locked", description: "12 Hostel Pass meals", timestamp: "12:15 PM" },
  { id: "2", label: "Kitchen prepping", description: "Bowl Theory · TSEC Gate", timestamp: "12:35 PM" },
  { id: "3", label: "Rider en route", description: "12 bags in slot run", timestamp: "12:52 PM" },
  { id: "4", label: "On shelf", description: "Collect with OTP", timestamp: "1:02 PM" },
];

const POOL_MEMBERS = [
  { id: "1", name: "Riya Shah" },
  { id: "2", name: "Kabir Mehta" },
  { id: "3", name: "Meera Joshi" },
  { id: "4", name: "Aayush K" },
  { id: "5", name: "Arpita R" },
  { id: "6", name: "Shreyas P" },
];

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-[18px] font-extrabold tracking-tight text-ink">
          {title}
        </h2>
        {subtitle && <p className="text-[13px] text-muted">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

function GalleryContent() {
  const { toast } = useToast();
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [frameWidth, setFrameWidth] = useState<"phone" | "fluid">("phone");

  const [selectedDiet, setSelectedDiet] = useState<string>("veg");
  const [selectedFilters, setSelectedFilters] = useState<string[]>(["high-protein"]);
  const [activeTab, setActiveTab] = useState("pass");
  const [segment, setSegment] = useState("lunch");
  const [qty, setQty] = useState(2);
  const [budget, setBudget] = useState("500");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const toggleFilter = (key: string) => {
    setSelectedFilters((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  };

  return (
    <div
      data-theme={theme}
      className="min-h-screen bg-canvas text-ink transition-colors duration-200"
    >
      {/* Top sticky bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-brand text-[16px] font-extrabold text-on-brand shadow-card">
              SC
            </span>
            <div>
              <p className="text-[17px] font-extrabold leading-none tracking-tight text-ink">
                Swiggy Campus
              </p>
              <p className="mt-0.5 text-[12px] font-semibold text-muted">
                UI Gallery · Tokens &amp; Components
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <SegmentedControl
              ariaLabel="Preview width"
              value={frameWidth}
              onChange={(v) => setFrameWidth(v as "phone" | "fluid")}
              options={[
                { value: "phone", label: "390px" },
                { value: "fluid", label: "Full" },
              ]}
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
              leftIcon={
                theme === "light" ? (
                  <Moon size={20} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Sun size={20} strokeWidth={1.75} aria-hidden="true" />
                )
              }
            >
              {theme === "light" ? "Dark" : "Light"}
            </Button>
          </div>
        </div>
      </header>

      <main
        className={
          frameWidth === "phone"
            ? "mx-auto w-full max-w-[390px] space-y-8 px-4 py-6"
            : "mx-auto w-full max-w-4xl space-y-8 px-4 py-6"
        }
      >
        {/* 1. Palette & Tokens */}
        <Section
          title="1. Colour & Surface Tokens"
          subtitle="PRD §6 palette + semantic tokens in light & dark mode."
        >
          <div className="grid grid-cols-3 gap-2.5">
            <Card padding="sm" className="space-y-1.5">
              <div className="h-10 rounded-sm bg-brand" />
              <p className="text-[12px] font-extrabold">Brand</p>
              <p className="text-[11px] text-muted tnum">--brand</p>
            </Card>
            <Card padding="sm" className="space-y-1.5">
              <div className="h-10 rounded-sm bg-fresh" />
              <p className="text-[12px] font-extrabold">Fresh</p>
              <p className="text-[11px] text-muted tnum">--fresh</p>
            </Card>
            <Card padding="sm" className="space-y-1.5">
              <div className="h-10 rounded-sm bg-blush" />
              <p className="text-[12px] font-extrabold">Blush</p>
              <p className="text-[11px] text-muted tnum">--blush</p>
            </Card>
          </div>
        </Section>

        {/* 2. Buttons */}
        <Section
          title="2. Button"
          subtitle="Primary, secondary, ghost, danger, sizes, loading & disabled."
        >
          <Card className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Button variant="primary">Order now</Button>
              <Button variant="secondary">Skip meal</Button>
              <Button variant="ghost">View menu</Button>
              <Button variant="danger">Cancel pool</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" leftIcon={<Sparkles size={20} strokeWidth={1.75} aria-hidden="true" />}>
                Small
              </Button>
              <Button size="md" loading>
                Placing order
              </Button>
              <Button size="md" disabled>
                Disabled
              </Button>
            </div>
            <Button variant="primary" size="lg" fullWidth>
              Subscribe to Hostel Pass · ₹1,999
            </Button>
          </Card>
        </Section>

        {/* 3. Chips & Diet badges */}
        <Section
          title="3. Chip & Diet Variants"
          subtitle="Veg, non-veg, Jain, egg, vegan + selectable filter chips."
        >
          <Card className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {(["veg", "nonveg", "jain", "egg", "vegan"] as const).map((diet) => (
                <Chip
                  key={diet}
                  diet={diet}
                  selected={selectedDiet === diet}
                  onClick={() => setSelectedDiet(diet)}
                >
                  {diet === "nonveg" ? "Non-veg" : diet.charAt(0).toUpperCase() + diet.slice(1)}
                </Chip>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Chip
                icon={<Flame size={16} strokeWidth={1.75} aria-hidden="true" />}
                selected={selectedFilters.includes("high-protein")}
                onClick={() => toggleFilter("high-protein")}
              >
                High Protein
              </Chip>
              <Chip
                icon={<Wallet size={16} strokeWidth={1.75} aria-hidden="true" />}
                selected={selectedFilters.includes("under-150")}
                onClick={() => toggleFilter("under-150")}
              >
                Under ₹150
              </Chip>
            </div>
          </Card>
        </Section>

        {/* 4. Pricing & Savings */}
        <Section
          title="4. PriceTag & SavingsBadge"
          subtitle="Integer paise formatted with tabular numbers (.tnum)."
        >
          <Card variant="tint" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <PriceTag finalPaise={11900} mrpPaise={18500} size="lg" />
              <SavingsBadge amountPaise={6600} />
            </div>
            <div className="flex items-center justify-between">
              <PriceTag finalPaise={8900} mrpPaise={12000} size="sm" />
              <SavingsBadge label="100% skip credit" />
            </div>
          </Card>
        </Section>

        {/* 5. Navigation: Tabs & SegmentedControl */}
        <Section
          title="5. Tabs & SegmentedControl"
          subtitle="Keyboard accessible tablist and pill switch."
        >
          <Card className="space-y-4">
            <Tabs
              value={activeTab}
              onChange={setActiveTab}
              tabs={[
                { id: "pass", label: "Hostel Pass", badge: 5 },
                { id: "pool", label: "Pool", badge: 2 },
                { id: "squad", label: "Squad" },
              ]}
            />
            <SegmentedControl
              fullWidth
              ariaLabel="Meal slot"
              value={segment}
              onChange={setSegment}
              options={[
                { value: "lunch", label: "1 PM Lunch" },
                { value: "dinner", label: "8 PM Dinner" },
              ]}
            />
          </Card>
        </Section>

        {/* 6. Form controls: Input & NumberStepper */}
        <Section
          title="6. Input & NumberStepper"
          subtitle="₹ currency prefix, search icon, error state, and 44px steppers."
        >
          <Card className="space-y-4">
            <Input
              label="Group budget"
              variant="currency"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              hint="Includes delivery fees & taxes"
            />
            <Input
              label="Search campus dishes"
              placeholder="Paneer bowl, biryani..."
              leftIcon={<Search size={20} strokeWidth={1.75} aria-hidden="true" />}
            />
            <Input
              label="Invalid example"
              defaultValue="40"
              error="Minimum pool order is ₹150"
            />
            <div className="flex items-center justify-between">
              <span className="text-[14px] font-semibold text-ink">Portions</span>
              <NumberStepper value={qty} onChange={setQty} min={1} max={10} />
            </div>
          </Card>
        </Section>

        {/* 7. Status: Stepper, Timer, OTPDisplay */}
        <Section
          title="7. Stepper, Timer & OTPDisplay"
          subtitle="Live batch tracking, mm:ss urgency shift under 2 min, and shelf OTP."
        >
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Timer seconds={420} label="Pool closes" />
              <Timer seconds={85} label="Urgent" />
            </div>
            <OTPDisplay code="4821" />
            <Card>
              <Stepper steps={ORDER_STEPS} currentStep={2} />
            </Card>
          </div>
        </Section>

        {/* 8. Metrics: ProgressRing, AvatarStack, StatTile */}
        <Section
          title="8. ProgressRing, AvatarStack & StatTile"
          subtitle="Milestones, pool members, and unit economics tiles."
        >
          <div className="grid grid-cols-2 gap-3">
            <StatTile
              label="Contribution / order"
              value="+₹16.1"
              delta="+₹23 vs solo"
              deltaTone="positive"
              caption="Drop Window batch"
            />
            <StatTile
              label="Skip rate"
              value="8.4%"
              delta="-1.2%"
              deltaTone="negative"
              caption="Last 7 days"
            />
          </div>
          <Card className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <ProgressRing value={72} tone="fresh" sublabel="Protein" />
              <div>
                <p className="text-[14px] font-extrabold text-ink">Hostel Pool #14</p>
                <p className="text-[12px] text-muted">6 students joined · Tier 2</p>
              </div>
            </div>
            <AvatarStack members={POOL_MEMBERS} max={4} />
          </Card>
        </Section>

        {/* 9. ListItem, Skeleton, EmptyState */}
        <Section
          title="9. ListItem, Skeleton & EmptyState"
          subtitle="Menu rows, loading placeholders, and empty fallback."
        >
          <Card padding="none">
            <ListItem
              divider
              showChevron
              onClick={() =>
                toast({
                  title: "Opened Bowl Theory",
                  description: "14g protein per ₹100 · Jain options available",
                  variant: "success",
                })
              }
              leading={
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-soft text-brand">
                  <ShoppingBag size={20} strokeWidth={1.75} aria-hidden="true" />
                </span>
              }
              title="High-Protein Paneer Bowl"
              subtitle="Bowl Theory · 34g protein · 25 mins"
              trailing={<PriceTag finalPaise={13900} size="sm" showSavings={false} />}
            />
            <ListItem
              showChevron
              onClick={() =>
                toast({
                  title: "Joined TSEC Hostel Pool",
                  description: "You saved ₹38 on delivery",
                  variant: "info",
                })
              }
              leading={
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-blush-soft text-blush">
                  <Users size={20} strokeWidth={1.75} aria-hidden="true" />
                </span>
              }
              title="TSEC Hostel Pool · 8 PM"
              subtitle="4/6 seats filled · ₹120 saved"
            />
          </Card>

          <Card className="space-y-2.5">
            <div className="flex items-center gap-3">
              <Skeleton variant="circle" />
              <div className="flex-1 space-y-2">
                <Skeleton variant="text" className="w-2/3" />
                <Skeleton variant="text" className="w-1/2" />
              </div>
            </div>
            <Skeleton variant="rect" />
          </Card>

          <EmptyState
            title="No open pools right now"
            description="Start a 15-minute Hostel Pool and split delivery with friends."
            action={
              <Button variant="primary" size="sm" onClick={() => setSheetOpen(true)}>
                Start a pool
              </Button>
            }
          />
        </Section>

        {/* 10. Overlays: BottomSheet, Modal, Toast */}
        <Section
          title="10. BottomSheet, Modal & Toast"
          subtitle="Interactive overlay triggers with Escape & drag-to-dismiss."
        >
          <Card className="flex flex-wrap gap-2">
            <Button variant="primary" size="sm" onClick={() => setSheetOpen(true)}>
              Open BottomSheet
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(true)}>
              Open Modal
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                toast({
                  title: "₹110 skip credit added",
                  description: "Valid for 60 days on Food or Dineout.",
                  variant: "success",
                })
              }
            >
              Trigger Toast
            </Button>
          </Card>
        </Section>
      </main>

      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Confirm Hostel Pool"
        description="Drag down or tap outside to dismiss"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[14px] text-muted">Your share</span>
            <PriceTag finalPaise={12900} mrpPaise={16900} />
          </div>
          <Button
            variant="primary"
            fullWidth
            onClick={() => {
              setSheetOpen(false);
              toast({ title: "Pool created!", variant: "success" });
            }}
          >
            Lock pool seat
          </Button>
        </div>
      </BottomSheet>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Skip Friday Lunch?"
        description="Skipping ≥12h before the 1:00 PM slot credits 100% back to your Swiggy Campus wallet."
        footer={
          <>
            <Button variant="ghost" size="sm" onClick={() => setModalOpen(false)}>
              Keep meal
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setModalOpen(false);
                toast({ title: "Meal skipped · +₹110 credit", variant: "success" });
              }}
            >
              Confirm skip
            </Button>
          </>
        }
      >
        <SavingsBadge label="Instant +₹110 wallet credit" />
      </Modal>
    </div>
  );
}

export default function UiGalleryPage() {
  return (
    <ToastProvider>
      <GalleryContent />
    </ToastProvider>
  );
}

