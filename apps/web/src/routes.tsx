import { Navigate, type RouteObject } from "react-router";
import { Login } from "./routes/Login";
import { ProgramDetail } from "./routes/ProgramDetail";
import { ProgramList } from "./routes/ProgramList";
import { PublicOnly } from "./routes/PublicOnly";
import { RequireAuth } from "./routes/RequireAuth";
import { Signup } from "./routes/Signup";

export const routes: RouteObject[] = [
  {
    element: <PublicOnly />,
    children: [
      { path: "/login", element: <Login /> },
      { path: "/signup", element: <Signup /> },
    ],
  },
  {
    element: <RequireAuth />,
    children: [
      { path: "/programs", element: <ProgramList /> },
      { path: "/programs/:id", element: <ProgramDetail /> },
      // Unknown paths: RequireAuth sends visitors to login first.
      { path: "*", element: <Navigate to="/programs" replace /> },
    ],
  },
];
