import type { Metadata } from "next";
import { DesignScreen } from "@/components/public/StaticScreens";

export const metadata: Metadata = {
  title: "نظام التصميم والمكونات",
  description:
    "المرجع الحي لتوكنز التصميم والطباعة العربية والمكونات الذرية لمنصة روابط.",
};

export default function DesignPage() {
  return <DesignScreen />;
}
