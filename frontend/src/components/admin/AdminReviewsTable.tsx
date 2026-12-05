"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { AdminReviewFull } from "@/types/admin";

interface AdminReviewsTableProps {
  reviews: AdminReviewFull[];
}

export function AdminReviewsTable({ reviews }: AdminReviewsTableProps) {
  if (reviews.length === 0) {
    return (
      <div className="rounded-lg border bg-card py-16 text-center text-muted-foreground">
        No reviews found
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50">
            <TableHead>Customer</TableHead>
            <TableHead>Restaurant</TableHead>
            <TableHead>Rating</TableHead>
            <TableHead>Comment</TableHead>
            <TableHead>Visible</TableHead>
            <TableHead>Date</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {reviews.map((review) => (
            <TableRow key={review.id}>
              <TableCell>
                <div className="text-sm font-medium">
                  {review.user.name ?? review.user.email}
                </div>
                <div className="text-xs text-muted-foreground">
                  {review.user.email}
                </div>
              </TableCell>
              <TableCell className="text-sm font-medium">
                {review.restaurant.name}
              </TableCell>
              <TableCell>
                <Badge variant="secondary">{review.rating} / 5</Badge>
              </TableCell>
              <TableCell className="max-w-xs">
                <p className="truncate text-sm">
                  {review.comment ?? (
                    <span className="text-muted-foreground">—</span>
                  )}
                </p>
              </TableCell>
              <TableCell>
                <Badge variant={review.isVisible ? "default" : "secondary"}>
                  {review.isVisible ? "Visible" : "Hidden"}
                </Badge>
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {new Date(review.createdAt).toLocaleDateString("en-LK")}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
