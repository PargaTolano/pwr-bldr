import { Link } from "react-router";
import { AuthForm } from "../components/AuthForm";

export function Login() {
  return (
    <main className="mx-auto max-w-sm space-y-6 p-6 pt-20">
      <h1 className="text-2xl font-semibold">Log in</h1>
      <AuthForm mode="login" />
      <p className="text-body text-text-muted">
        No account?{" "}
        <Link className="underline [@media(pointer:coarse)]:inline-block [@media(pointer:coarse)]:py-3" to="/signup">
          Sign up
        </Link>
      </p>
    </main>
  );
}
