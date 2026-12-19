import type { Metadata } from "next";
import { DashboardClient } from "@/components/DashboardClient";

export const metadata: Metadata = {
  title: "My Dashboard — KoloDraw",
  description: "Manage your KoloDraw tickets, KoloPass, wallet balance, and hosted raffles.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function DashboardPage() {
  return <DashboardClient />;
}
