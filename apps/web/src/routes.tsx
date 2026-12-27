import { Navigate, type RouteObject } from "react-router";
import { AuthPopup } from "./routes/AuthPopup";
import { CheckEmail } from "./routes/CheckEmail";
import { ConfirmEmail } from "./routes/ConfirmEmail";
import { ForgotPassword } from "./routes/ForgotPassword";
import { Hub } from "./routes/Hub";
import { Login } from "./routes/Login";
import { ProgramDetail } from "./routes/ProgramDetail";
import { ProfileSettings } from "./routes/ProfileSettings";
import { ProgramList } from "./routes/ProgramList";
import { PublicProfile } from "./routes/PublicProfile";
import { Progress } from "./routes/Progress";
import { PublicOnly } from "./routes/PublicOnly";
import { RequireAuth } from "./routes/RequireAuth";
import { SecuritySettings } from "./routes/SecuritySettings";
import { ResetPassword } from "./routes/ResetPassword";
import { ResetPasswordCode } from "./routes/ResetPasswordCode";
import { ResetPasswordDone } from "./routes/ResetPasswordDone";
import { SecondStep } from "./routes/SecondStep";
import { Signup } from "./routes/Signup";
import { TraineeList } from "./routes/TraineeList";
import { TraineeProgress } from "./routes/TraineeProgress";
import { TwoFactorRemoval } from "./routes/TwoFactorRemoval";

export const routes: RouteObject[] = [
  {
    element: <PublicOnly />,
    children: [
      { path: "/login", element: <Login /> },
      { path: "/signup", element: <Signup /> },
      { path: "/check-email", element: <CheckEmail /> },
      { path: "/forgot-password", element: <ForgotPassword /> },
    ],
  },
  { path: "/auth/popup", element: <AuthPopup /> },
  // A half session is neither signed in nor out.
  { path: "/second-step", element: <SecondStep /> },
  { path: "/two-factor-removal", element: <TwoFactorRemoval kind="confirm" /> },
  { path: "/two-factor-removal/cancel", element: <TwoFactorRemoval kind="cancel" /> },
  // The emailed link works whether or not someone is signed in here.
  { path: "/confirm-email", element: <ConfirmEmail /> },
  { path: "/reset-password", element: <ResetPassword /> },
  // Outside PublicOnly: setting the password signs the person in while the screen is still open.
  { path: "/reset-password/code", element: <ResetPasswordCode /> },
  { path: "/reset-password/done", element: <ResetPasswordDone /> },
  {
    element: <RequireAuth />,
    children: [
      { path: "/programs", element: <ProgramList /> },
      { path: "/programs/:id", element: <ProgramDetail /> },
      { path: "/hub", element: <Hub /> },
      { path: "/progress", element: <Progress /> },
      { path: "/trainees", element: <TraineeList /> },
      { path: "/trainees/:traineeId", element: <TraineeProgress /> },
      { path: "/account", element: <Navigate to="/account/profile" replace /> },
      { path: "/account/profile", element: <ProfileSettings /> },
      { path: "/account/security", element: <SecuritySettings /> },
      // Profiles, "/@handle". Any other single part goes to the programs (009 research R13).
      { path: "/:handle", element: <PublicProfile /> },
      // Unknown paths: RequireAuth sends visitors to login first.
      { path: "*", element: <Navigate to="/programs" replace /> },
    ],
  },
];
