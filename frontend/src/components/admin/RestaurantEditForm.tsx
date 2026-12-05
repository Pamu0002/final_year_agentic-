"use client";

import { useState } from "react";
import { AdminRestaurantDetail } from "@/types/admin";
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
import { useRouter } from "next/navigation";
import { OpeningHoursEditor } from "@/components/shared/OpeningHoursEditor";
import { ImageUploader, MultiImageUploader } from "@/components/restaurant-portal/ImageUploader";

interface RestaurantEditFormProps {
  restaurant: AdminRestaurantDetail;
}

export function RestaurantEditForm({ restaurant }: RestaurantEditFormProps) {
  const [form, setForm] = useState({
    name: restaurant.name,
    description: restaurant.description ?? "",
    address: restaurant.address,
    area: restaurant.area,
    phone: restaurant.phone ?? "",
    email: restaurant.email ?? "",
    website: restaurant.website ?? "",
    priceRange: restaurant.priceRange,
  });
  const [openingHours, setOpeningHours] = useState<Record<string, string>>(
    restaurant.openingHours ?? {},
  );
  const [profileImageUrl, setProfileImageUrl] = useState<string | null>(
    restaurant.profileImageUrl ?? null,
  );
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(
    restaurant.coverImageUrl ?? null,
  );
  const [imageUrls, setImageUrls] = useState<string[]>(
    Array.isArray(restaurant.imageUrls) ? restaurant.imageUrls : [],
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleChange =
    (field: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((prev) => ({ ...prev, [field]: e.target.value }));
    };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/proxy/admin/restaurants/${restaurant.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...form,
            openingHours,
            profileImageUrl,
            coverImageUrl,
            imageUrls,
          }),
        },
      );
      if (res.ok) {
        setSaved(true);
        router.refresh();
        setTimeout(() => setSaved(false), 3000);
      } else {
        const data = await res.json().catch(() => ({})) as { error?: string };
        setError(data.error ?? "Could not save changes.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" value={form.name} onChange={handleChange("name")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="area">Area</Label>
          <Input id="area" value={form.area} onChange={handleChange("area")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="address">Address</Label>
          <Input id="address" value={form.address} onChange={handleChange("address")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="priceRange">Price Range</Label>
          <Select
            value={form.priceRange}
            onValueChange={(v) =>
              setForm((p) => ({ ...p, priceRange: v as typeof form.priceRange }))
            }
          >
            <SelectTrigger id="priceRange">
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
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" value={form.phone} onChange={handleChange("phone")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" value={form.email} onChange={handleChange("email")} />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="website">Website</Label>
          <Input id="website" value={form.website} onChange={handleChange("website")} />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="description">Description</Label>
          <Textarea
            id="description"
            value={form.description}
            onChange={handleChange("description")}
            rows={4}
          />
        </div>

        {/* Opening Hours Editor */}
        <div className="space-y-2 md:col-span-2">
          <Label className="text-sm font-semibold">Opening Hours</Label>
          <OpeningHoursEditor value={openingHours} onChange={setOpeningHours} />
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
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save Changes"}
        </Button>
        {saved && <span className="text-sm text-green-600">Changes saved!</span>}
      </div>
    </form>
  );
}
