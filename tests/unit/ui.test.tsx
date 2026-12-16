import React, { useState } from "react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BottomSheet, Button, Chip, Modal, Timer } from "@/components/ui";

describe("Button", () => {
  it("disables interaction and sets aria-busy when loading", () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Placing order
      </Button>,
    );

    const btn = screen.getByRole("button", { name: /placing order/i });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("respects disabled prop", () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Disabled
      </Button>,
    );

    const btn = screen.getByRole("button", { name: /disabled/i });
    expect(btn).toBeDisabled();
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("Chip", () => {
  it("toggles selection state when clicked", () => {
    function Harness() {
      const [selected, setSelected] = useState(false);
      return (
        <Chip
          diet="veg"
          selected={selected}
          onClick={() => setSelected((prev) => !prev)}
        >
          Veg only
        </Chip>
      );
    }

    render(<Harness />);
    const chip = screen.getByRole("button", { name: /veg only/i });
    expect(chip).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(chip);
    expect(chip).toHaveAttribute("aria-pressed", "false");
  });
});

describe("Timer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-16T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("counts down in mm:ss and turns urgent under 2 minutes", () => {
    const onExpire = vi.fn();
    render(<Timer seconds={122} onExpire={onExpire} />);

    const timer = screen.getByRole("timer");
    expect(timer).toHaveTextContent("02:02");
    expect(timer).toHaveAttribute("data-urgent", "false");

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(timer).toHaveTextContent("01:59");
    expect(timer).toHaveAttribute("data-urgent", "true");

    act(() => {
      vi.advanceTimersByTime(119000);
    });

    expect(timer).toHaveTextContent("00:00");
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it("calls inline onExpire only once even when parent re-renders", () => {
    const expireSpy = vi.fn();
    function Harness() {
      const [ticks, setTicks] = useState(0);
      return (
        <div>
          <button type="button" onClick={() => setTicks((t) => t + 1)}>
            Rerender {ticks}
          </button>
          <Timer
            seconds={2}
            onExpire={() => {
              expireSpy();
              setTicks((t) => t + 1);
            }}
          />
        </div>
      );
    }

    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: /rerender/i }));

    act(() => {
      vi.advanceTimersByTime(3000);
    });

    expect(expireSpy).toHaveBeenCalledTimes(1);
  });

  it("stays accurate against Date.now() after background sleep", () => {
    render(<Timer seconds={180} />);
    const timer = screen.getByRole("timer");
    expect(timer).toHaveTextContent("03:00");

    // Simulate 75s elapsed while phone was locked / tab backgrounded
    act(() => {
      vi.setSystemTime(Date.now() + 75_000);
      document.dispatchEvent(new Event("visibilitychange"));
    });

    expect(timer).toHaveTextContent("01:45");
    expect(timer).toHaveAttribute("data-urgent", "true");
  });
});

describe("BottomSheet", () => {
  it("opens and closes via close button, backdrop, and Escape", () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <BottomSheet open={false} onClose={onClose} title="Pool details">
        <p>Sheet content</p>
      </BottomSheet>,
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    rerender(
      <BottomSheet open={true} onClose={onClose} title="Pool details">
        <p>Sheet content</p>
      </BottomSheet>,
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("Sheet content")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /close sheet/i }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId("bottom-sheet-backdrop"));
    expect(onClose).toHaveBeenCalledTimes(2);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("moves focus inside, traps Tab, locks body scroll, and restores focus on close", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open sheet
          </button>
          <button type="button">Outside button</button>
          <BottomSheet open={open} onClose={() => setOpen(false)} title="Sheet">
            <button type="button">First action</button>
            <button type="button" onClick={() => setOpen(false)}>
              Last action
            </button>
          </BottomSheet>
        </div>
      );
    }

    render(<Harness />);
    const trigger = screen.getByRole("button", { name: /open sheet/i });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog");
    expect(document.body.style.overflow).toBe("hidden");
    expect(dialog.contains(document.activeElement)).toBe(true);

    const closeBtn = screen.getByRole("button", { name: /close sheet/i });
    const lastAction = screen.getByRole("button", { name: /last action/i });

    expect(document.activeElement).toBe(closeBtn);

    // Shift+Tab from first focusable wraps to last focusable inside dialog
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(lastAction);

    // Tab from last focusable wraps to first focusable inside dialog
    fireEvent.keyDown(window, { key: "Tab" });
    expect(document.activeElement).toBe(closeBtn);

    fireEvent.click(lastAction);
    expect(document.body.style.overflow).toBe("");
    expect(document.activeElement).toBe(trigger);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});

describe("Modal", () => {
  it("moves focus inside, traps Tab, locks body scroll, and restores focus on close", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open modal
          </button>
          <Modal
            open={open}
            onClose={() => setOpen(false)}
            title="Confirm skip"
            footer={
              <button type="button" onClick={() => setOpen(false)}>
                Confirm
              </button>
            }
          >
            <p>Are you sure?</p>
          </Modal>
        </div>
      );
    }

    render(<Harness />);
    const trigger = screen.getByRole("button", { name: /open modal/i });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog");
    expect(document.body.style.overflow).toBe("hidden");
    expect(dialog.contains(document.activeElement)).toBe(true);

    const closeBtn = screen.getByRole("button", { name: /close modal/i });
    const confirmBtn = screen.getByRole("button", { name: /confirm$/i });

    expect(document.activeElement).toBe(closeBtn);
    fireEvent.keyDown(window, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(confirmBtn);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(document.body.style.overflow).toBe("");
    expect(document.activeElement).toBe(trigger);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });
});
