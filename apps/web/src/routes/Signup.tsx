import { AuthForm } from "../components/AuthForm";
import { AuthPage } from "../components/AuthPage";

export function Signup() {
  return (
    <AuthPage title="Sign up" prompt="Already registered?" link={{ to: "/login", label: "Log in" }}>
      <AuthForm mode="signup" />
    </AuthPage>
  );
}
