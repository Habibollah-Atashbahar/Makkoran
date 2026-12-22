import { Suspense } from "react";
import { LoginForm } from "@/components/site/AuthForms";

export const metadata = { robots: { index: false } };

export default function LoginPage() {
  return (
    <div className="container-x py-12">
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
