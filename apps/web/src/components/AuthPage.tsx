import { NOT_CONFIGURED } from "../lib/errorMessages";
import { useAuthConfig } from "../api/auth";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { AuthCard } from "./auth/AuthCard";
import { ServiceButton } from "./auth/ServiceButton";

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
  const config = useAuthConfig();
  return (
    <AuthCard title={title}>
      {children}
      {/* Drawn now, working with the Google story (US5). */}
      <ServiceButton unavailable={config.data?.google ? "Google sign-in is not ready yet." : NOT_CONFIGURED.google}>
        Continue with Google
      </ServiceButton>
      <p className="text-body-sm text-text-muted">
        {prompt}{" "}
        <Link className={linkClass} to={link.to}>
          {link.label}
        </Link>
      </p>
    </AuthCard>
  );
}
