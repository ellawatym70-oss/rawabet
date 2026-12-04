import { Suspense } from "react";
import { FrontpageView } from "@/components/public/FrontpageView";
import { PublicViewLoading } from "@/components/public/PublicView";

export default function FrontpagePage() {
  return (
    <Suspense fallback={<PublicViewLoading />}>
      <FrontpageView />
    </Suspense>
  );
}
