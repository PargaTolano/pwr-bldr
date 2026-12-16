import { zodResolver } from "@hookform/resolvers/zod";
import { loginInput, registerInput } from "@pwr-bldr/shared";
import { useForm } from "react-hook-form";
import { useLogin, useRegister } from "../api/auth";
import { friendlyMessage } from "../lib/errorMessages";
import { Button } from "./ui/button";
import { Field } from "./Field";
import { Input } from "./ui/input";

export function AuthForm({ mode, onSuccess }: { mode: "login" | "signup"; onSuccess?: () => void }) {
  const login = useLogin();
  const register = useRegister();
  const submit = mode === "login" ? login : register;
  const action = mode === "login" ? "log in" : "create your account";
  const form = useForm({
    resolver: zodResolver(mode === "login" ? loginInput : registerInput),
    defaultValues: { email: "", password: "" },
  });
  const { errors } = form.formState;

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((values) => submit.mutate(values, { onSuccess }))}
    >
      <Field label="Email" error={errors.email?.message}>
        {(props) => (
          <Input {...props} type="email" autoComplete="email" {...form.register("email")} />
        )}
      </Field>
      <Field label="Password" error={errors.password?.message}>
        {(props) => (
          <Input
            {...props}
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            {...form.register("password")}
          />
        )}
      </Field>
      {submit.error && (
        <p role="alert" className="text-sm text-destructive">
          {friendlyMessage(submit.error, action)}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={submit.isPending}>
        {mode === "login" ? "Log in" : "Sign up"}
      </Button>
    </form>
  );
}
