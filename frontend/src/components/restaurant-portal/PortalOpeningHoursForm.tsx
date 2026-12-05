"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Save } from "lucide-react";
import { OpeningHoursEditor } from "@/components/shared/OpeningHoursEditor";
import type { RawOpeningHours } from "@/lib/opening-hours";

interface PortalOpeningHoursFormProps {
  initialOpeningHours: RawOpeningHours;
}

export function PortalOpeningHoursForm({ initialOpeningHours }: PortalOpeningHoursFormProps) {
  const [hours, setHours] = useState<RawOpeningHours>(initialOpeningHours);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/proxy/restaurant-portal/restaurant", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ openingHours: hours }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error ?? "Failed to update opening hours");
      }
      setSaved(true);
      router.refresh();
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save opening hours");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <OpeningHoursEditor value={hours} onChange={setHours} />
      {error && <p className="text-xs font-semibold text-destructive">{error}</p>}
      <div className="flex items-center gap-3">
        <Button onClick={handleSave} disabled={saving} size="sm" className="gap-1.5">
          <Save className="h-4 w-4" />
          {saving ? "Saving…" : "Save Opening Hours"}
        </Button>
        {saved && (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" /> Opening hours updated!
          </span>
        )}
      </div>
    </div>
  );
}
