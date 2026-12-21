import { ProgressDashboard } from "../components/progress/ProgressDashboard";

/** The signed-in user's own progress across every program they train in (007 US1). */
export function Progress() {
  return <ProgressDashboard title={<h1 className="text-h1 text-text">Progress</h1>} />;
}
