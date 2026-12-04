import type { Metadata } from "next";
import { EditorialPolicyScreen } from "@/components/public/StaticScreens";

export const metadata: Metadata = {
  title: "السياسة التحريرية والمصادر",
  description:
    "معايير التحقق العلمي، إسناد المصادر، حق الرد، سجل التصحيحات العلني، والتزام الخصوصية في منصة روابط.",
};

export default function EditorialPolicyPage() {
  return <EditorialPolicyScreen />;
}
