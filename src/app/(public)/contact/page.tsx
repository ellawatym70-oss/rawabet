import type { Metadata } from "next";
import { ContactScreen } from "@/components/public/StaticScreens";

export const metadata: Metadata = {
  title: "اتصل بنا",
  description:
    "إرشادات التواصل مع غرفة تحرير روابط لتقديم التصحيحات، حق الرد، أو مقترحات التحقيقات.",
};

export default function ContactPage() {
  return <ContactScreen />;
}
