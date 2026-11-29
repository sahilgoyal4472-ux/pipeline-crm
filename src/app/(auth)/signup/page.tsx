import type { Metadata } from "next";
import { SignupForm } from "@/components/auth/signup-form";

export const metadata: Metadata = {
  title: "Create Account",
};

export default function SignupPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1
          id="signup-heading"
          className="text-2xl font-bold tracking-tight text-slate-900"
        >
          Create your account
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Start managing contacts, deals, and tasks in PipelineCRM.
        </p>
      </div>
      <SignupForm />
    </div>
  );
}
