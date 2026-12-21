import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { ApiError } from "../api/client";
import { useProgressExercises } from "../api/progress";
import { ProgressDashboard } from "../components/progress/ProgressDashboard";
import { TraineeDeletedNotice } from "../components/TraineeDeletedNotice";
import { Icon } from "../components/Icon";
import { Button } from "../components/ui/button";

/** A coach's view of one trainee's dashboard (007 US6), limited to the programs they coach. */
export function TraineeProgress() {
  const { traineeId = "" } = useParams();
  const navigate = useNavigate();
  const [trainee, setTrainee] = useState<{ handle: string; deleted: boolean }>();
  const check = useProgressExercises(traineeId);

  if (check.error instanceof ApiError && check.error.status === 404) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-h1 text-text">Trainee not found.</h1>
        <div>
          <Button variant="secondary" onClick={() => navigate("/trainees")}>
            All trainees
          </Button>
        </div>
      </div>
    );
  }
  const info = trainee ?? check.data?.trainee;
  const handle = info?.handle;
  return (
    <div className="flex flex-col gap-4 md:gap-6">
      {info?.deleted && <TraineeDeletedNotice trainee={info.handle} what="their progress" />}
      <ProgressDashboard
        traineeId={traineeId}
        onTrainee={setTrainee}
        title={<h1 className="text-h1 text-text">{handle ?? "Trainee"}</h1>}
        back={
          <div className="self-start">
            <Button variant="ghost" className="text-primary" onClick={() => navigate("/trainees")}>
              <Icon.ChevronRight className="rotate-180 text-text" />
              All trainees
            </Button>
          </div>
        }
      />
    </div>
  );
}
