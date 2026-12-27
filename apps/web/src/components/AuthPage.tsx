import type { ReactNode } from "react";
import { Link, useSearchParams } from "react-router";
import { googleProblem } from "../lib/errorMessages";
import { useNext, withNext } from "../lib/next";
import { AuthCard } from "./auth/AuthCard";
import { GoogleButton } from "./auth/GoogleButton";

interface Props {
  title: string;
  /** The sentence before the link to the other page. */
  prompt: string;
  link: { to: string; label: string };
  children: ReactNode;
}

export const linkClass =
  "rounded-sm text-primary outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-focus [@media(pointer:coarse)]:inline-block [@media(pointer:coarse)]:py-3.5";

/** Sign in and sign up: the card of the reset frames (contracts/ui.md). */
export function AuthPage({ title, prompt, link, children }: Props) {
  // Google sends the person back here when it did not sign them in.
  const [params] = useSearchParams();
  const problem = params.get("error");
  const next = useNext();
  return (
    <AuthCard title={title}>
      {children}
      {problem && (
        <p role="alert" className="text-body text-danger">
          {googleProblem(problem)}
        </p>
      )}
      <GoogleButton />
      <p className="text-body-sm text-text-muted">
        {prompt}{" "}
        <Link className={linkClass} to={withNext(link.to, next)}>
          {link.label}
        </Link>
      </p>
    </AuthCard>
  );
}
