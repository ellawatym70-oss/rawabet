import type { Metadata } from "next";
import { AboutScreen } from "@/components/public/StaticScreens";

export const metadata: Metadata = {
  title: "عن روابط",
  description:
    "تعريف برسالة روابط في الصحافة العربية الهادئة حول إدمان الشاشات واقتصاد الانتباه، وقصة الشعار وهيئة التحرير.",
};

export default function AboutPage() {
  return <AboutScreen />;
}
