"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Plus, KeyRound, Copy, Check, CheckCircle2 } from "lucide-react";
import { ImageUploader, MultiImageUploader } from "@/components/restaurant-portal/ImageUploader";
import { OpeningHoursEditor } from "@/components/shared/OpeningHoursEditor";
import { createDefaultOpeningHours } from "@/lib/opening-hours";

const EMPTY_FORM = {
  name: "",
  address: "",
  area: "",
  priceRange: "MODERATE" as "BUDGET" | "MODERATE" | "EXPENSIVE" | "FINE_DINING",
  cuisineTypes: "",
  phone: "",
  email: "",
  website: "",
  description: "",
  adminEmail: "",
  adminPassword: "",
};

function generateClientPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  let result = "";
  for (let i = 0; i < 10; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${result}!9A`;
}

export function CreateRestaurantDialog() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(null);
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(null);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [openingHours, setOpeningHours] = useState<Record<string, string>>(() => createDefaultOpeningHours());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdCreds, setCreatedCreds] = useState<{ restaurantName: string; email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const router = useRouter();

  const handle =
    (field: keyof typeof EMPTY_FORM) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((p) => ({ ...p, [field]: e.target.value }));

  const resetAll = () => {
    setForm(EMPTY_FORM);
    setProfileImageUrl(null);
    setCoverImageUrl(null);
    setImageUrls([]);
    setOpeningHours(createDefaultOpeningHours());
    setError(null);
    setCreatedCreds(null);
    setCopied(false);
  };

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) resetAll();
  };

  const copyCredentials = async () => {
    if (!createdCreds) return;
    await navigator.clipboard.writeText(
      `Restaurant: ${createdCreds.restaurantName}\nEmail: ${createdCreds.email}\nPassword: ${createdCreds.password}`,
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const body = {
        name: form.name,
        address: form.address,
        area: form.area,
        priceRange: form.priceRange,
        cuisineTypes: form.cuisineTypes
          ? form.cuisineTypes.split(",").map((s) => s.trim()).filter(Boolean)
          : [],
        openingHours,
        profileImageUrl,
        coverImageUrl,
        imageUrls,
        ...(form.phone ? { phone: form.phone } : {}),
        ...(form.email ? { email: form.email } : {}),
        ...(form.website ? { website: form.website } : {}),
        ...(form.description ? { description: form.description } : {}),
        ...(form.adminEmail.trim() ? { adminEmail: form.adminEmail.trim() } : {}),
        ...(form.adminEmail.trim() && form.adminPassword.trim()
          ? { adminPassword: form.adminPassword.trim() }
          : {}),
      };
      const res = await fetch("/api/proxy/admin/restaurants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error((data as { error?: string }).error ?? "Failed to create restaurant");
      }
      const created = await res.json() as {
        name: string;
        generatedCredentials?: { email: string; password: string };
      };
      router.refresh();
      if (created.generatedCredentials) {
        setCreatedCreds({
          restaurantName: created.name,
          email: created.generatedCredentials.email,
          password: created.generatedCredentials.password,
        });
      } else {
        handleOpenChange(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="mr-1 h-4 w-4" />
          Add Restaurant
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {createdCreds ? "Restaurant Created" : "Create Restaurant"}
          </DialogTitle>
        </DialogHeader>

        {createdCreds ? (
          <div className="space-y-4 pt-2">
            <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600" />
              <div className="space-y-1 text-sm">
                <p className="font-semibold text-foreground">
                  {createdCreds.restaurantName} is ready!
                </p>
                <p className="text-xs text-muted-foreground">
                  Share these restaurant owner login credentials so they can sign in and manage their venue.
                </p>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border bg-muted/30 p-4 font-mono text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Email:</span>
                <span className="font-semibold text-foreground">{createdCreds.email}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Password:</span>
                <span className="font-semibold text-foreground">{createdCreds.password}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={copyCredentials} className="gap-1.5">
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copied!" : "Copy Credentials"}
              </Button>
              <Button type="button" onClick={() => handleOpenChange(false)}>
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5 pt-2">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="cr-name">Name *</Label>
                <Input
                  id="cr-name"
                  value={form.name}
                  onChange={handle("name")}
                  required
                  placeholder="e.g. Ministry of Crab"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cr-area">Area *</Label>
                <Input
                  id="cr-area"
                  value={form.area}
                  onChange={handle("area")}
                  required
                  placeholder="e.g. Colombo 01"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="cr-address">Address *</Label>
                <Input
                  id="cr-address"
                  value={form.address}
                  onChange={handle("address")}
                  required
                  placeholder="Street address"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cr-price">Price Range *</Label>
                <Select
                  value={form.priceRange}
                  onValueChange={(v) =>
                    setForm((p) => ({
                      ...p,
                      priceRange: v as typeof form.priceRange,
                    }))
                  }
                >
                  <SelectTrigger id="cr-price">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BUDGET">Budget</SelectItem>
                    <SelectItem value="MODERATE">Moderate</SelectItem>
                    <SelectItem value="EXPENSIVE">Expensive</SelectItem>
                    <SelectItem value="FINE_DINING">Fine Dining</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="cr-cuisines">Cuisine Types</Label>
                <Input
                  id="cr-cuisines"
                  value={form.cuisineTypes}
                  onChange={handle("cuisineTypes")}
                  placeholder="Sri Lankan, Seafood (comma-separated)"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cr-phone">Phone</Label>
                <Input
                  id="cr-phone"
                  value={form.phone}
                  onChange={handle("phone")}
                  placeholder="+94 11 234 5678"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cr-email">Email</Label>
                <Input
                  id="cr-email"
                  type="email"
                  value={form.email}
                  onChange={handle("email")}
                  placeholder="restaurant@example.com"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="cr-website">Website</Label>
                <Input
                  id="cr-website"
                  value={form.website}
                  onChange={handle("website")}
                  placeholder="https://example.com"
                />
              </div>

              {/* Owner Account & Password Generator */}
              <div className="space-y-2">
                <Label htmlFor="cr-admin-email">Restaurant Admin Email</Label>
                <Input
                  id="cr-admin-email"
                  type="email"
                  value={form.adminEmail}
                  onChange={handle("adminEmail")}
                  placeholder="owner@restaurant.com"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cr-admin-password">Owner Password</Label>
                <div className="flex gap-2">
                  <Input
                    id="cr-admin-password"
                    type="text"
                    value={form.adminPassword}
                    onChange={handle("adminPassword")}
                    placeholder="Auto-generated if left blank"
                    disabled={!form.adminEmail.trim()}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!form.adminEmail.trim()}
                    onClick={() =>
                      setForm((p) => ({ ...p, adminPassword: generateClientPassword() }))
                    }
                    className="shrink-0 gap-1"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Generate
                  </Button>
                </div>
              </div>
              <p className="text-xs text-muted-foreground md:col-span-2 -mt-2">
                A Firebase + platform account will be created for this email with the generated password. Leave email blank to assign yourself.
              </p>

              {/* Description */}
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="cr-desc">Description</Label>
                <Textarea
                  id="cr-desc"
                  value={form.description}
                  onChange={handle("description")}
                  rows={3}
                  placeholder="Brief description of the restaurant…"
                />
              </div>

              {/* Images */}
              <div className="space-y-3 md:col-span-2 rounded-xl border border-border/80 bg-muted/20 p-4">
                <Label className="text-sm font-semibold">Restaurant Images</Label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Profile Logo</Label>
                    <ImageUploader
                      endpoint="restaurantImage"
                      value={profileImageUrl}
                      onChange={setProfileImageUrl}
                      label="Upload Logo"
                      aspectRatio="1/1"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Cover Banner</Label>
                    <ImageUploader
                      endpoint="restaurantImage"
                      value={coverImageUrl}
                      onChange={setCoverImageUrl}
                      label="Upload Cover"
                      aspectRatio="16/9"
                    />
                  </div>
                </div>
                <div className="space-y-1.5 pt-2">
                  <Label className="text-xs text-muted-foreground">Gallery Photos</Label>
                  <MultiImageUploader value={imageUrls} onChange={setImageUrls} />
                </div>
              </div>

              {/* Opening Hours */}
              <div className="space-y-2 md:col-span-2">
                <Label className="text-sm font-semibold">Opening Hours</Label>
                <OpeningHoursEditor value={openingHours} onChange={setOpeningHours} />
              </div>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Creating…" : "Create Restaurant"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
