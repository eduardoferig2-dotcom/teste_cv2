import { resumeResponse } from "@/cv/render";

export const dynamic = "force-static";

export function GET() {
  return resumeResponse("en", false);
}
