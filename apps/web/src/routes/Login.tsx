import { Link } from "react-router";
import { AuthForm } from "../components/AuthForm";
import { AuthPage, linkClass } from "../components/AuthPage";

export function Login() {
  return (
    <AuthPage title="Log in" prompt="No account?" link={{ to: "/signup", label: "Sign up" }}>
      <AuthForm mode="login" />
      <p className="text-body-sm">
        <Link className={linkClass} to="/forgot-password">
          Forgot password?
        </Link>
      </p>
    </AuthPage>
  );
}
