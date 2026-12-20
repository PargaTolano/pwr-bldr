import type { ReactNode } from "react";
import { Link } from "react-router";
import { TopBar } from "./TopBar";
import { Card } from "./ui/card";

interface Props {
  title: string;
  /** The sentence before the link to the other page. */
  prompt: string;
  link: { to: string; label: string };
  children: ReactNode;
}

/** Sign in and sign up, which have no frame: the top bar brand over a centred 400 px card. */
export function AuthPage({ title, prompt, link, children }: Props) {
  return (
    <>
      <TopBar />
      <main className="flex justify-center px-4 pt-16 pb-8">
        <Card kind="form" className="w-full max-w-100">
          <h1 className="text-h2 text-text">{title}</h1>
          {children}
          <p className="text-body-sm text-text-muted">
            {prompt}{" "}
            <Link
              className="rounded-sm text-primary outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-focus [@media(pointer:coarse)]:inline-block [@media(pointer:coarse)]:py-3.5"
              to={link.to}
            >
              {link.label}
            </Link>
          </p>
        </Card>
      </main>
    </>
  );
}
