"use client";

import { useState } from "react";
import Image from "next/image";
import { Minus, Plus, ShoppingCart, CalendarDays, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BookTableDialog, type CartItem } from "@/components/customer/BookTableDialog";

export interface RestaurantMenuCardItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  category: string;
  imageUrl: string | null;
  isAvailable: boolean;
}

interface RestaurantMenuCartProps {
  restaurantId: string;
  restaurantName: string;
  totalSeats: number | null;
  isActive: boolean;
  reservationDeposit: number;
  initialDate: string;
  menuItems: RestaurantMenuCardItem[];
  menuDiscounts: Record<string, number>;
}

export function RestaurantMenuCart({
  restaurantId,
  restaurantName,
  totalSeats,
  isActive,
  reservationDeposit,
  initialDate,
  menuItems,
  menuDiscounts,
}: RestaurantMenuCartProps) {
  const [cart, setCart] = useState<Map<string, CartItem>>(new Map());
  const [selectedItem, setSelectedItem] = useState<RestaurantMenuCardItem | null>(null);
  const [bookingOpen, setBookingOpen] = useState(false);

  const byCategory = menuItems.reduce<Record<string, RestaurantMenuCardItem[]>>((acc, item) => {
    if (!acc[item.category]) acc[item.category] = [];
    acc[item.category].push(item);
    return acc;
  }, {});

  const getEffectivePrice = (item: RestaurantMenuCardItem) => {
    const discount = menuDiscounts[item.id];
    return discount ? Math.round(item.price * (1 - discount / 100)) : item.price;
  };

  const setQty = (item: RestaurantMenuCardItem, qty: number) => {
    if (!item.isAvailable) return;
    setCart((prev) => {
      const next = new Map(prev);
      if (qty <= 0) {
        next.delete(item.id);
      } else {
        next.set(item.id, {
          menuItemId: item.id,
          name: item.name,
          price: getEffectivePrice(item),
          quantity: qty,
          category: item.category,
        });
      }
      return next;
    });
  };

  const cartItems = Array.from(cart.values());
  const totalCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  if (Object.keys(byCategory).length === 0) return null;

  return (
    <section>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-heading text-2xl text-foreground">Menu</h2>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground font-medium">
            {menuItems.length}
          </span>
        </div>
        {totalCount > 0 && (
          <Button
            size="sm"
            onClick={() => setBookingOpen(true)}
            disabled={!isActive}
            className="gap-2 rounded-full"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>
              {totalCount} {totalCount === 1 ? "item" : "items"} · LKR {subtotal.toLocaleString()}
            </span>
          </Button>
        )}
      </div>

      <p className="mt-1 text-xs text-muted-foreground">
        Click any menu item to inspect it and add it to your table pre-order cart.
      </p>

      <div className="mt-4 space-y-6">
        {Object.entries(byCategory).map(([category, items]) => (
          <div key={category}>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                {category}
              </span>
              <div className="flex-1 h-px bg-border" />
              <span className="text-xs text-muted-foreground">{items.length} items</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {items.map((item) => {
                const discountPercent = menuDiscounts[item.id];
                const discountedPrice = discountPercent
                  ? Math.round(item.price * (1 - discountPercent / 100))
                  : null;
                const qty = cart.get(item.id)?.quantity ?? 0;

                return (
                  <div
                    key={item.id}
                    onClick={() => item.isAvailable && setSelectedItem(item)}
                    role={item.isAvailable ? "button" : undefined}
                    tabIndex={item.isAvailable ? 0 : undefined}
                    onKeyDown={(e) => {
                      if (item.isAvailable && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        setSelectedItem(item);
                      }
                    }}
                    className={`group relative flex flex-col rounded-xl border bg-card overflow-hidden transition-all ${
                      item.isAvailable
                        ? "cursor-pointer hover:border-primary/50 hover:shadow-md"
                        : "opacity-60"
                    } ${qty > 0 ? "border-primary ring-1 ring-primary/30" : ""}`}
                  >
                    <div className="relative h-36 w-full bg-muted overflow-hidden shrink-0">
                      {item.imageUrl ? (
                        <Image
                          src={item.imageUrl}
                          alt={item.name}
                          fill
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                          unoptimized
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-4xl opacity-20 select-none">
                          🍽️
                        </div>
                      )}
                      {!item.isAvailable && (
                        <div className="absolute inset-0 flex items-center justify-center bg-background/70">
                          <span className="rounded-full bg-destructive/90 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                            Unavailable
                          </span>
                        </div>
                      )}
                      {discountPercent && item.isAvailable && (
                        <span className="absolute left-2.5 top-2.5 rounded-full bg-terracotta px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-md">
                          {discountPercent}% off
                        </span>
                      )}
                      {qty > 0 && (
                        <span className="absolute right-2.5 top-2.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground shadow">
                          {qty}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-col flex-1 p-3 gap-1">
                      <p className="text-sm font-semibold text-foreground leading-tight line-clamp-1">
                        {item.name}
                      </p>
                      {item.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed flex-1">
                          {item.description}
                        </p>
                      )}
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-baseline gap-1.5">
                          {discountedPrice != null ? (
                            <>
                              <span className="text-[11px] text-muted-foreground line-through">
                                LKR {item.price.toLocaleString()}
                              </span>
                              <span className="text-sm font-bold text-primary">
                                LKR {discountedPrice.toLocaleString()}
                              </span>
                            </>
                          ) : (
                            <span className="text-sm font-bold text-primary">
                              LKR {item.price.toLocaleString()}
                            </span>
                          )}
                        </div>
                        {item.isAvailable && (
                          <div
                            className="flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {qty > 0 ? (
                              <>
                                <button
                                  type="button"
                                  aria-label={`Remove one ${item.name}`}
                                  onClick={() => setQty(item, qty - 1)}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-background text-foreground hover:border-primary/50"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="w-5 text-center text-xs font-bold tabular-nums">
                                  {qty}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Add one ${item.name}`}
                                  onClick={() => setQty(item, qty + 1)}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                aria-label={`Add ${item.name} to cart`}
                                onClick={() => setQty(item, 1)}
                                className="inline-flex items-center gap-1 rounded-lg border border-primary/30 bg-primary/10 px-2 py-1 text-[11px] font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground"
                              >
                                <Plus className="h-3 w-3" /> Add
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Inline Cart Summary Bar */}
      {totalCount > 0 && (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <ShoppingCart className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">
                Pre-order cart · {totalCount} {totalCount === 1 ? "item" : "items"}
              </p>
              <p className="text-xs text-muted-foreground">
                Food subtotal: LKR {subtotal.toLocaleString()} (+ deposit LKR {reservationDeposit.toLocaleString()})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setCart(new Map())}
              className="text-xs text-muted-foreground"
            >
              <X className="mr-1 h-3.5 w-3.5" /> Clear
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!isActive}
              onClick={() => setBookingOpen(true)}
              className="gap-1.5"
            >
              <CalendarDays className="h-4 w-4" />
              Book Table with Cart
            </Button>
          </div>
        </div>
      )}

      {/* Item Detail & Add-to-Cart Modal */}
      <Dialog open={!!selectedItem} onOpenChange={(v) => !v && setSelectedItem(null)}>
        <DialogContent className="sm:max-w-md overflow-hidden p-0">
          {selectedItem && (() => {
            const discountPercent = menuDiscounts[selectedItem.id];
            const effectivePrice = getEffectivePrice(selectedItem);
            const qty = cart.get(selectedItem.id)?.quantity ?? 0;
            return (
              <div>
                <div className="relative h-52 w-full bg-muted">
                  {selectedItem.imageUrl ? (
                    <Image
                      src={selectedItem.imageUrl}
                      alt={selectedItem.name}
                      fill
                      className="object-cover"
                      unoptimized
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-5xl opacity-25">🍽️</div>
                  )}
                  {discountPercent && (
                    <span className="absolute left-3 top-3 rounded-full bg-terracotta px-3 py-1 text-xs font-bold uppercase text-white shadow">
                      {discountPercent}% off
                    </span>
                  )}
                </div>
                <div className="p-6 space-y-4">
                  <DialogHeader>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-primary">
                      {selectedItem.category}
                    </p>
                    <DialogTitle className="font-heading text-2xl">{selectedItem.name}</DialogTitle>
                    {selectedItem.description && (
                      <DialogDescription className="text-sm leading-relaxed">
                        {selectedItem.description}
                      </DialogDescription>
                    )}
                  </DialogHeader>

                  <div className="flex items-baseline gap-2">
                    {discountPercent ? (
                      <>
                        <span className="text-sm text-muted-foreground line-through">
                          LKR {selectedItem.price.toLocaleString()}
                        </span>
                        <span className="text-xl font-bold text-primary">
                          LKR {effectivePrice.toLocaleString()}
                        </span>
                      </>
                    ) : (
                      <span className="text-xl font-bold text-primary">
                        LKR {effectivePrice.toLocaleString()}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2">
                    {qty > 0 ? (
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => setQty(selectedItem, qty - 1)}
                        >
                          <Minus className="h-4 w-4" />
                        </Button>
                        <span className="min-w-8 text-center text-base font-bold tabular-nums">{qty}</span>
                        <Button
                          type="button"
                          size="icon"
                          onClick={() => setQty(selectedItem, qty + 1)}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        onClick={() => setQty(selectedItem, 1)}
                        className="flex-1 gap-2"
                      >
                        <ShoppingCart className="h-4 w-4" />
                        Add to Cart · LKR {effectivePrice.toLocaleString()}
                      </Button>
                    )}

                    {qty > 0 && (
                      <Button
                        type="button"
                        onClick={() => {
                          setSelectedItem(null);
                          setBookingOpen(true);
                        }}
                        disabled={!isActive}
                        className="flex-1 gap-2"
                      >
                        <CalendarDays className="h-4 w-4" />
                        Reserve Table ({totalCount})
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Pre-order connected Booking Dialog */}
      <BookTableDialog
        restaurantId={restaurantId}
        restaurantName={restaurantName}
        totalSeats={totalSeats}
        isActive={isActive}
        reservationDeposit={reservationDeposit}
        initialDate={initialDate}
        open={bookingOpen}
        onOpenChange={setBookingOpen}
        initialCart={cartItems}
        onCartCleared={() => setCart(new Map())}
        hideTrigger
      />
    </section>
  );
}
