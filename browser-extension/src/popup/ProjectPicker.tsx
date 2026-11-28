import { useCallback, useEffect, useState } from "react";
import type { BackgroundRequest, BackgroundResponse } from "../background/messages";
import type { BridgeProjectItem } from "../transport/localHttpTransport";
import { loadSelectedProjectId } from "../transport/capturePreferences";

type ProjectPickerProps = {
  connected: boolean;
};

function sendBackground<T extends BackgroundResponse>(request: BackgroundRequest): Promise<T> {
  return chrome.runtime.sendMessage(request);
}

export function ProjectPicker({ connected }: ProjectPickerProps) {
  const [projects, setProjects] = useState<BridgeProjectItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadProjects = useCallback(async () => {
    if (!connected) {
      setProjects([]);
      setLoadFailed(false);
      return;
    }
    setLoading(true);
    const savedId = await loadSelectedProjectId();
    setSelectedId(savedId);
    const response = await sendBackground<Extract<BackgroundResponse, { type: "PROJECTS_RESULT" }>>({
      type: "GET_PROJECTS",
    });
    setLoading(false);
    if (response.result.ok) {
      setProjects(response.result.projects);
      setLoadFailed(false);
      if (savedId && !response.result.projects.some((p) => p.id === savedId)) {
        setSelectedId(null);
        await sendBackground({ type: "SET_CAPTURE_PROJECT", projectId: null });
      }
      return;
    }
    setProjects([]);
    setLoadFailed(true);
  }, [connected]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  if (!connected) {
    return null;
  }

  const handleChange = async (raw: string) => {
    const projectId = raw ? Number(raw) : null;
    const nextId = projectId && Number.isInteger(projectId) && projectId > 0 ? projectId : null;
    setSelectedId(nextId);
    await sendBackground({ type: "SET_CAPTURE_PROJECT", projectId: nextId });
  };

  return (
    <section className="popup__project-picker" aria-label="Save destination">
      <label className="popup__project-label">
        <span>Save to</span>
        <select
          className="popup__project-select"
          value={selectedId ?? ""}
          disabled={loading || loadFailed}
          onChange={(event) => void handleChange(event.target.value)}
        >
          <option value="">No project</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
      </label>
      {loadFailed ? (
        <p className="popup__hint popup__project-unavailable">
          Projects unavailable. Captures will still be saved to your workspace.
        </p>
      ) : null}
    </section>
  );
}
