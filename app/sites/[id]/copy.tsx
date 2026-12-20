"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function Copy({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button type="button" variant="outline" className="h-auto min-h-8 whitespace-normal"
      aria-live="polite" onClick={() => navigator.clipboard.writeText(text).then(() => setDone(true))}>
      {done ? "Copied" : label}
    </Button>
  );
}
