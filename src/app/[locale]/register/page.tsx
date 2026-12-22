import { Suspense } from "react";
import { RegisterForm } from "@/components/site/AuthForms";

export const metadata = { robots: { index: false } };

export default function RegisterPage() {
  return (
    <div className="container-x py-12">
      <Suspense>
        <RegisterForm />
      </Suspense>
    </div>
  );
}
