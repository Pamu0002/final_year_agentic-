import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminRestaurantDetail } from "@/types/admin";
import { normalizeOpeningHours } from "@/lib/opening-hours";

interface RestaurantDetailCardProps {
  restaurant: AdminRestaurantDetail;
}

export function RestaurantDetailCard({ restaurant }: RestaurantDetailCardProps) {
  const schedule = normalizeOpeningHours(restaurant.openingHours);

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Contact Info</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div>
            <span className="font-medium text-muted-foreground">Address:</span>{" "}
            {restaurant.address}
          </div>
          <div>
            <span className="font-medium text-muted-foreground">Area:</span>{" "}
            {restaurant.area}
          </div>
          {restaurant.phone && (
            <div>
              <span className="font-medium text-muted-foreground">Phone:</span>{" "}
              {restaurant.phone}
            </div>
          )}
          {restaurant.email && (
            <div>
              <span className="font-medium text-muted-foreground">Email:</span>{" "}
              {restaurant.email}
            </div>
          )}
          {restaurant.website && (
            <div>
              <span className="font-medium text-muted-foreground">Website:</span>{" "}
              <a
                href={/^https?:\/\//i.test(restaurant.website) ? restaurant.website : `https://${restaurant.website}`}
                className="text-blue-600 underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                {restaurant.website}
              </a>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Opening Hours</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {schedule.map((day) => (
            <div key={day.key} className="flex justify-between">
              <span className="font-medium text-muted-foreground">{day.label}</span>
              <span className={day.closed ? "text-muted-foreground" : "font-medium"}>
                {day.displayText}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="md:col-span-2">
        <CardHeader>
          <CardTitle className="text-base">Description</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-foreground">
          {restaurant.description ?? (
            <span className="text-muted-foreground">No description</span>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
