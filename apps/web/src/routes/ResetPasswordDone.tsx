import { Link, Navigate } from "react-router";
import { useMe } from "../api/auth";
import { AuthCard } from "../components/auth/AuthCard";
import { Icon } from "../components/Icon";
import { Button } from "../components/ui/button";

export function ResetPasswordDone() {
  const me = useMe();
  if (me.isPending) return null;
  if (!me.data) return <Navigate to="/login" replace />;
  return (
    <AuthCard
      badge={<Icon.Check size={24} />}
      title="Password updated"
      summary={`You're signed in. We signed you out of your other devices and emailed a confirmation to ${me.data.email}.`}
    >
      <div data-slot="auth-actions" className="flex w-full flex-col gap-2 [@media(pointer:coarse)]:gap-3">
        <Button asChild className="w-full">
          <Link to="/programs">Continue to pwr-bldr</Link>
        </Button>
        <Button asChild variant="ghost" className="w-full">
          <Link to="/account/security">
            <Icon.Shield />
            Review security settings
          </Link>
        </Button>
      </div>
    </AuthCard>
  );
}
