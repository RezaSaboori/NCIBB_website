import { useFrameSession } from "../shared/useFrameSession";

import { openAtlasSession } from "./atlasApi";

export function useAtlasSession() {
  return useFrameSession(openAtlasSession);
}
