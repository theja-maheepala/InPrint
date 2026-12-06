"use client";

import {
  ChevronDownIcon,
  DownloadIcon,
  FileSpreadsheetIcon,
  UploadIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  importMaterialsFromCsv,
  type MaterialCsvImportResult,
} from "@/app/actions/inventory";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { buildMaterialCsvTemplate } from "@/lib/inventory-csv";

function downloadMaterialTemplate() {
  const csv = buildMaterialCsvTemplate();
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "inprint-materials-import-template.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

export function ImportMaterialsMenu() {
  const router = useRouter();
  const [uploadOpen, setUploadOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [result, setResult] = useState<MaterialCsvImportResult | null>(null);
  const [pending, startTransition] = useTransition();

  function resetUploadState() {
    setFile(null);
    setResult(null);
    setFileKey((value) => value + 1);
  }

  function onUploadOpenChange(open: boolean) {
    setUploadOpen(open);
    if (!open) resetUploadState();
  }

  function onImport() {
    if (!file) return;

    const formData = new FormData();
    formData.set("file", file);

    startTransition(async () => {
      const nextResult = await importMaterialsFromCsv(formData);
      setResult(nextResult);
      if (nextResult.created > 0) {
        router.refresh();
      }
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" />}>
          <FileSpreadsheetIcon data-icon="inline-start" />
          Import
          <ChevronDownIcon data-icon="inline-end" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-56">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => setUploadOpen(true)}>
              <UploadIcon />
              Upload CSV file
            </DropdownMenuItem>
            <DropdownMenuItem onClick={downloadMaterialTemplate}>
              <DownloadIcon />
              Download Excel template
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={uploadOpen} onOpenChange={onUploadOpenChange}>
        <DialogContent className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
          <DialogHeader className="shrink-0 p-4">
            <DialogTitle>Import materials from CSV</DialogTitle>
            <DialogDescription>
              Choose a CSV file from your device, OneDrive, Google Drive, or any
              connected location. Download the template first so columns match.
            </DialogDescription>
          </DialogHeader>
          <Separator />
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
            <Field>
              <FieldLabel htmlFor="materials-csv">CSV file</FieldLabel>
              <Input
                key={fileKey}
                id="materials-csv"
                type="file"
                accept=".csv,text/csv"
                onChange={(event) => {
                  setFile(event.target.files?.[0] ?? null);
                  setResult(null);
                }}
              />
              <FieldDescription>
                Required columns: sku, name, type, uom, supplier, barcode,
                warehouse_code, bin, owner, price, qty.
              </FieldDescription>
            </Field>

            {result?.error ? (
              <Alert variant="destructive">
                <AlertTitle>Import incomplete</AlertTitle>
                <AlertDescription>{result.error}</AlertDescription>
              </Alert>
            ) : null}

            {result && !result.error && result.created > 0 ? (
              <Alert>
                <AlertTitle>Import finished</AlertTitle>
                <AlertDescription>
                  Created {result.created} material
                  {result.created === 1 ? "" : "s"}
                  {result.skipped > 0
                    ? `, skipped ${result.skipped}.`
                    : "."}
                </AlertDescription>
              </Alert>
            ) : null}

            {result && result.errors.length > 0 ? (
              <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
                <p className="text-sm font-medium">Row issues</p>
                <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto text-xs text-muted-foreground">
                  {result.errors.map((item) => (
                    <li key={`${item.row}-${item.sku ?? "row"}-${item.message}`}>
                      Row {item.row}
                      {item.sku ? ` (${item.sku})` : ""}: {item.message}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>
              {result?.created ? "Close" : "Cancel"}
            </DialogClose>
            <Button
              type="button"
              onClick={onImport}
              disabled={pending || !file}
            >
              {pending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <UploadIcon data-icon="inline-start" />
              )}
              {pending ? "Importing…" : "Import materials"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
