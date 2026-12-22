import { dispatch } from "@/server/router";

// One function serves the whole API: fewer cold starts and one database pool.
export const runtime = "nodejs";
export const maxDuration = 60;

const handler = async (req: Request, { params }: { params: Promise<{ path?: string[] }> }) => dispatch(req, (await params).path ?? []);
export { handler as GET, handler as POST, handler as PUT, handler as DELETE };
