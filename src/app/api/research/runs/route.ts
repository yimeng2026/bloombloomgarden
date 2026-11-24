import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  const data = await prisma.collaborationRun.findMany({
    where: id ? { id } : {},
    include: { steps: true },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  return Response.json({ success: true, data });
}
