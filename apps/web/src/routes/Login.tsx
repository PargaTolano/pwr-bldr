import { AuthForm } from "../components/AuthForm";
import { AuthPage } from "../components/AuthPage";

export function Login() {
  return (
    <AuthPage title="Log in" prompt="No account?" link={{ to: "/signup", label: "Sign up" }}>
      <AuthForm mode="login" />
    </AuthPage>
  );
}
