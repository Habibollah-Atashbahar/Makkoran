import { Suspense } from "react";
import { BusinessPayments } from "@/components/panel/BusinessPanel";

export const metadata = { robots: { index: false } };
export default function Page() {
  return (
    <Suspense>
      <BusinessPayments />
    </Suspense>
  );
}
