import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Sign In",
};

interface LoginPageProps {
  searchParams: Promise<{ from?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { from } = await searchParams;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1
          id="login-heading"
          className="text-2xl font-bold tracking-tight text-slate-900"
        >
          Sign in to your workspace
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Enter your email and password to access PipelineCRM.
        </p>
      </div>
      <LoginForm redirectTo={from} />
    </div>
  );
}
