import { Link } from "react-router";
import { AuthForm } from "../components/AuthForm";

export function Signup() {
  return (
    <main className="mx-auto max-w-sm space-y-6 p-6 pt-20">
      <h1 className="text-2xl font-semibold">Sign up</h1>
      <AuthForm mode="signup" />
      <p className="text-sm text-muted-foreground">
        Already registered?{" "}
        <Link className="underline" to="/login">
          Log in
        </Link>
      </p>
    </main>
  );
}
