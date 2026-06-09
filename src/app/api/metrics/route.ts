import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const startTime = Date.now();

export async function GET() {
  const mem = process.memoryUsage();
  const uptime = Math.floor((Date.now() - startTime) / 1000);

  const metrics = [
    `# HELP depvion_uptime_seconds Application uptime`,
    `# TYPE depvion_uptime_seconds gauge`,
    `depvion_uptime_seconds ${uptime}`,
    ``,
    `# HELP depvion_memory_heap_bytes Heap memory usage`,
    `# TYPE depvion_memory_heap_bytes gauge`,
    `depvion_memory_heap_bytes ${mem.heapUsed}`,
    ``,
    `# HELP depvion_memory_rss_bytes RSS memory usage`,
    `# TYPE depvion_memory_rss_bytes gauge`,
    `depvion_memory_rss_bytes ${mem.rss}`,
    ``,
    `# HELP depvion_node_info Node.js version info`,
    `# TYPE depvion_node_info gauge`,
    `depvion_node_info{version="${process.version}"} 1`,
  ].join("\n");

  return new NextResponse(metrics, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}
