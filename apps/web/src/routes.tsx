import { Navigate, type RouteObject } from "react-router";
import { CheckEmail } from "./routes/CheckEmail";
import { ConfirmEmail } from "./routes/ConfirmEmail";
import { Login } from "./routes/Login";
import { ProgramDetail } from "./routes/ProgramDetail";
import { ProgramList } from "./routes/ProgramList";
import { Progress } from "./routes/Progress";
import { PublicOnly } from "./routes/PublicOnly";
import { RequireAuth } from "./routes/RequireAuth";
import { Signup } from "./routes/Signup";
import { TraineeList } from "./routes/TraineeList";
import { TraineeProgress } from "./routes/TraineeProgress";

export const routes: RouteObject[] = [
  {
    element: <PublicOnly />,
    children: [
      { path: "/login", element: <Login /> },
      { path: "/signup", element: <Signup /> },
      { path: "/check-email", element: <CheckEmail /> },
    ],
  },
  // The emailed link works whether or not someone is signed in here.
  { path: "/confirm-email", element: <ConfirmEmail /> },
  {
    element: <RequireAuth />,
    children: [
      { path: "/programs", element: <ProgramList /> },
      { path: "/programs/:id", element: <ProgramDetail /> },
      { path: "/progress", element: <Progress /> },
      { path: "/trainees", element: <TraineeList /> },
      { path: "/trainees/:traineeId", element: <TraineeProgress /> },
      // Unknown paths: RequireAuth sends visitors to login first.
      { path: "*", element: <Navigate to="/programs" replace /> },
    ],
  },
];
