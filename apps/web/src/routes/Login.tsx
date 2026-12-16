import { Link } from "react-router";
import { AuthForm } from "../components/AuthForm";

export function Login() {
  return (
    <main className="mx-auto max-w-sm space-y-6 p-6 pt-20">
      <h1 className="text-2xl font-semibold">Log in</h1>
      <AuthForm mode="login" />
      <p className="text-sm text-muted-foreground">
        No account?{" "}
        <Link className="underline" to="/signup">
          Sign up
        </Link>
      </p>
    </main>
  );
}
