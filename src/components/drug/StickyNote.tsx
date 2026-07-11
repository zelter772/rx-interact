"use client";

import { useState, useRef, useEffect } from "react";
import { Check, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type NoteFont = "caveat" | "kalam" | "patrick";
type NoteStyle = "sticky" | "plain";

const FONT_CLASSES: Record<NoteFont, string> = {
  caveat: "font-hand-caveat",
  kalam: "font-hand-kalam",
  patrick: "font-hand-patrick",
};

const FONT_LABELS: Record<NoteFont, string> = {
  caveat: "Aa",
  kalam: "Aa",
  patrick: "Aa",
};

interface StickyNoteProps {
  savedItemId: string;
  initialNote: string | null;
  initialFont: NoteFont;
  initialStyle: NoteStyle;
  updatedAt: string | null;
  rotate: "left" | "right";
  onSave: (updates: {
    notes: string | null;
    note_font: NoteFont;
    note_style: NoteStyle;
    updated_at: string;
  }) => void;
}

export function StickyNote({
  savedItemId,
  initialNote,
  initialFont,
  initialStyle,
  updatedAt,
  rotate,
  onSave,
}: StickyNoteProps) {
  const supabase = createClient();
  const [note, setNote] = useState(initialNote ?? "");
  const [font, setFont] = useState<NoteFont>(initialFont);
  const [style, setStyle] = useState<NoteStyle>(initialStyle);
  const [showSaved, setShowSaved] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(updatedAt);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lastSavedNoteRef = useRef(initialNote ?? "");

  useEffect(() => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [note]);

  async function persist(updates: {
    notes?: string;
    note_font?: NoteFont;
    note_style?: NoteStyle;
  }) {
    const nowIso = new Date().toISOString();

    const { error } = await supabase
      .from("user_saved_items")
      .update({ ...updates, updated_at: nowIso })
      .eq("id", savedItemId);

    if (error) {
      console.error("Failed to save note:", error.message);
      return;
    }

    setLastUpdated(nowIso);
    setShowSaved(true);
    setTimeout(() => setShowSaved(false), 1400);

    onSave({
      notes: updates.notes ?? (note.trim() || null),
      note_font: updates.note_font ?? font,
      note_style: updates.note_style ?? style,
      updated_at: nowIso,
    });
  }

  function handleBlur() {
    if (note === lastSavedNoteRef.current) return;
    lastSavedNoteRef.current = note;
    persist({ notes: note.trim() });
  }

  function handleFontChange(next: NoteFont) {
    setFont(next);
    persist({ note_font: next });
  }

  function handleStyleChange(next: NoteStyle) {
    setStyle(next);
    persist({ note_style: next });
  }

  function handleDelete() {
    setNote("");
    lastSavedNoteRef.current = "";
    persist({ notes: "" });
  }

  const isSticky = style === "sticky";

  return (
    <div
      className={`relative mt-2 animate-sticky-pop px-4 pb-3 pt-3 ${
        isSticky
          ? "bg-gold-light shadow-md"
          : "border-2 border-ink/10 bg-surface"
      }`}
      style={
        isSticky
          ? ({
              "--sticky-rotate": rotate === "left" ? "-1deg" : "1deg",
              transform: "rotate(var(--sticky-rotate))",
            } as React.CSSProperties)
          : undefined
      }
    >
      {isSticky && (
        <div className="absolute -top-2 left-1/2 h-4 w-10 -translate-x-1/2 rotate-2 bg-gold/40" />
      )}

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {isSticky &&
            (Object.keys(FONT_LABELS) as NoteFont[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => handleFontChange(f)}
                title={f}
                className={`h-6 w-6 rounded-full text-xs transition-all ${
                  FONT_CLASSES[f]
                } ${
                  font === f
                    ? "bg-gold text-white"
                    : "text-gold-dark/50 hover:text-gold-dark"
                }`}
              >
                {FONT_LABELS[f]}
              </button>
            ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleStyleChange(isSticky ? "plain" : "sticky")}
            className={`font-sans text-[11px] underline-offset-2 hover:underline ${
              isSticky ? "text-gold-dark/60" : "text-ink/40"
            }`}
          >
            {isSticky ? "Switch to plain" : "Switch to sticky note"}
          </button>
          {note && (
            <button
              type="button"
              onClick={handleDelete}
              title="Delete note"
              className={`transition-colors ${
                isSticky
                  ? "text-gold-dark/40 hover:text-severity-major"
                  : "text-ink/30 hover:text-severity-major"
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <textarea
        ref={textareaRef}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        onBlur={handleBlur}
        placeholder="What do you want to remember about this one?"
        rows={2}
        className={`mt-2 w-full resize-none overflow-hidden bg-transparent text-sm leading-relaxed placeholder:text-ink/35 focus:outline-none ${
          isSticky
            ? `${FONT_CLASSES[font]} text-lg text-ink/80`
            : "font-sans text-ink/80"
        }`}
      />

      <div className="mt-1 flex items-center justify-between">
        <span
          className={`font-sans text-[11px] ${
            isSticky ? "text-gold-dark/40" : "text-ink/30"
          }`}
        >
          {lastUpdated
            ? `Edited ${new Date(lastUpdated).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
              })}`
            : "New note"}
        </span>

        {showSaved && (
          <div
            className={`animate-save-check flex items-center gap-1 text-xs ${
              isSticky ? "text-severity-minor" : "text-severity-minor"
            }`}
          >
            <Check className="h-3 w-3" />
            Saved
          </div>
        )}
      </div>
    </div>
  );
}
