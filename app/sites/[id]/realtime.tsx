"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Realtime } from "../../../lib/stats.ts";

export function RealtimeCard({ siteId }: { siteId: string }) {
  const [data, setData] = useState<Realtime>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let request: AbortController | undefined;
    let timer: number | undefined;

    async function refresh() {
      if (document.visibilityState !== "visible") return;
      const current = new AbortController();
      request = current;
      try {
        const response = await fetch(`/api/sites/${encodeURIComponent(siteId)}/realtime`, { signal: current.signal });
        if (!response.ok) throw new Error("Realtime request failed");
        const result: Realtime = await response.json();
        if (!current.signal.aborted) {
          setData(result);
          setFailed(false);
        }
      } catch {
        if (!current.signal.aborted) setFailed(true);
      } finally {
        if (!current.signal.aborted && document.visibilityState === "visible") {
          timer = window.setTimeout(refresh, 30_000);
        }
      }
    }

    function syncVisibility() {
      window.clearTimeout(timer);
      request?.abort();
      void refresh();
    }

    document.addEventListener("visibilitychange", syncVisibility);
    void refresh();
    return () => {
      document.removeEventListener("visibilitychange", syncVisibility);
      window.clearTimeout(timer);
      request?.abort();
    };
  }, [siteId]);

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          <h2>{data ? `${data.visitors} ${data.visitors === 1 ? "visitor" : "visitors"} online now` : "Visitors online now"}</h2>
        </CardTitle>
        <CardDescription>{failed ? "Could not refresh live activity." : data ? "Active in the last 5 minutes" : "Loading live activity…"}</CardDescription>
      </CardHeader>
      {Boolean(data?.pages.length) && (
        <CardContent>
          <Table aria-label="Current visitor pages">
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Page</TableHead>
                <TableHead scope="col" className="text-right">Visitors</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.pages.map(({ path, n }) => (
                <TableRow key={path}>
                  <TableCell className="whitespace-normal wrap-anywhere">{path}</TableCell>
                  <TableCell className="text-right tabular-nums">{n}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      )}
    </Card>
  );
}
