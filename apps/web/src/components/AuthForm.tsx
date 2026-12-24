import { zodResolver } from "@hookform/resolvers/zod";
import { loginInput, type RegisterInput, registerInput } from "@pwr-bldr/shared";
import { type ReactNode, useId, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useNavigate } from "react-router";
import { useLogin, useRegister, useResendConfirmation } from "../api/auth";
import { ApiError } from "../api/client";
import { friendlyMessage } from "../lib/errorMessages";
import { PasswordFields } from "./auth/PasswordFields";
import { Field } from "./Field";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

interface Props {
  mode: "login" | "signup";
  onSuccess?: () => void;
  /** Places the submit button apart from the fields, such as in a dialog footer. */
  layout?: (form: ReactNode, submit: ReactNode) => ReactNode;
}

export function AuthForm({ mode, onSuccess, layout }: Props) {
  const formId = useId();
  const navigate = useNavigate();
  const login = useLogin();
  const register = useRegister();
  const resend = useResendConfirmation();
  const [secondStep, setSecondStep] = useState(false);
  const submit = mode === "login" ? login : register;
  const action = mode === "login" ? "log in" : "create your account";
  const form = useForm<RegisterInput>({
    // Login takes any old password; only a new one has rules.
    resolver: zodResolver(mode === "login" ? loginInput : registerInput),
    defaultValues: { email: "", password: "" },
  });
  const { errors } = form.formState;
  const password = useWatch({ control: form.control, name: "password" });
  const unconfirmed = login.error instanceof ApiError && login.error.code === "email_not_confirmed";

  const send = form.handleSubmit((values) => {
    setSecondStep(false);
    if (mode === "login") {
      login.mutate(values, {
        onSuccess: (response) => ("user" in response ? onSuccess?.() : setSecondStep(true)),
      });
    } else {
      register.mutate(values, {
        onSuccess: (pending) => void navigate("/check-email", { state: pending }),
        onError: (error) => {
          for (const [field, messages] of Object.entries((error as ApiError).fieldErrors ?? {})) {
            form.setError(field as keyof RegisterInput, { message: messages.join(" ") });
          }
        },
      });
    }
  });

  const button = (
    <Button type="submit" form={formId} className={layout ? undefined : "w-full"} disabled={submit.isPending}>
      {mode === "login" ? "Log in" : "Sign up"}
    </Button>
  );
  const fields = (
    <form id={formId} noValidate className="flex flex-col gap-4" onSubmit={send}>
      <Field label="Email" error={errors.email?.message}>
        {(props) => (
          <Input {...props} type="email" autoComplete="email" {...form.register("email")} />
        )}
      </Field>
      {mode === "login" ? (
        <Field label="Password" error={errors.password?.message}>
          {(props) => (
            <Input {...props} type="password" autoComplete="current-password" {...form.register("password")} />
          )}
        </Field>
      ) : (
        <PasswordFields
          label="Password"
          value={password}
          input={form.register("password")}
          error={errors.password?.message}
        />
      )}
      {submit.error && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(submit.error, action)}
        </p>
      )}
      {unconfirmed && (
        <>
          <Button
            variant="secondary"
            disabled={resend.isPending || resend.isSuccess}
            onClick={() => resend.mutate(form.getValues("email"))}
          >
            Send a new link
          </Button>
          <p role="status" className="text-body-sm text-text-muted">
            {resend.isSuccess ? "A new link is on its way to your email." : ""}
          </p>
        </>
      )}
      {secondStep && (
        <p role="alert" className="text-body text-danger">
          Finish signing in with your second step.
        </p>
      )}
      {!layout && button}
    </form>
  );
  return layout ? layout(fields, button) : fields;
}
