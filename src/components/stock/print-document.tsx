"use client";
import { Button } from "@/components/ui/button";
export function PrintInventoryDocument() {
  return (
    <Button className="print:hidden" onClick={() => window.print()}>
      Print label / save PDF
    </Button>
  );
}
