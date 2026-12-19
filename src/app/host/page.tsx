import type { Metadata } from "next";
import { HostRaffleForm } from "@/components/HostRaffleForm";

export const metadata: Metadata = {
  title: "Host a Raffle Draw — KoloDraw",
  description:
    "List your phone, gadget, or item on KoloDraw, set your ticket price in Naira and countdown window, and let buyers enter to win.",
};

export default function HostPage() {
  return <HostRaffleForm />;
}
