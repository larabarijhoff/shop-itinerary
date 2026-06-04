"use client";

import Image from "next/image";
import { useCallback, useRef, useState } from "react";
import { Upload, Loader2, X, ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { extractFromScreenshot } from "@/app/actions";
import type {
  ExtractedScreenshot,
  ExtractedItem,
} from "@/ai/extract-product";
import { cn } from "@/lib/utils";

export interface ExtractedItemWithMatch extends ExtractedItem {
  matchedCategoryId: number | null;
}

export interface ExtractionResult {
  screenshotUrl: string;
  extracted: ExtractedScreenshot;
  matchedStoreId: number | null;
  itemsWithMatches: ExtractedItemWithMatch[];
}

interface Props {
  onExtracted: (result: ExtractionResult) => void;
  onClear?: () => void;
  currentScreenshotUrl?: string | null;
}

export function ScreenshotUploader({
  onExtracted,
  onClear,
  currentScreenshotUrl,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(
    currentScreenshotUrl ?? null
  );

  const handleFile = useCallback(
    async (file: File) => {
      setError(null);
      if (!file.type.startsWith("image/")) {
        setError("Tiene que ser una imagen");
        return;
      }
      const localUrl = URL.createObjectURL(file);
      setPreview(localUrl);
      setIsUploading(true);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const result = await extractFromScreenshot(fd);
        setPreview(result.screenshotUrl);
        onExtracted(result);
      } catch (err) {
        console.error(err);
        setError(
          err instanceof Error ? err.message : "Algo falló al extraer"
        );
        setPreview(null);
      } finally {
        setIsUploading(false);
      }
    },
    [onExtracted]
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            handleFile(file);
            return;
          }
        }
      }
    },
    [handleFile]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  return (
    <div className="space-y-2">
      <div
        onPaste={handlePaste}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => !preview && inputRef.current?.click()}
        tabIndex={0}
        className={cn(
          "relative rounded-lg border-2 border-dashed flex flex-col items-center justify-center text-sm text-muted-foreground transition-colors",
          "min-h-[160px]",
          dragOver && "border-primary bg-primary/5",
          !preview && "cursor-pointer hover:bg-muted/50",
          preview && "p-2"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
          }}
        />
        {preview ? (
          <div className="relative w-full">
            <Image
              src={preview}
              alt="screenshot"
              width={400}
              height={300}
              className="rounded w-full h-auto max-h-[280px] object-contain bg-muted"
              unoptimized={preview.startsWith("blob:")}
            />
            {!isUploading && (
              <Button
                type="button"
                variant="secondary"
                size="icon"
                className="absolute top-1 right-1 h-7 w-7"
                onClick={(e) => {
                  e.stopPropagation();
                  setPreview(null);
                  onClear?.();
                  if (inputRef.current) inputRef.current.value = "";
                }}
              >
                <X className="h-3 w-3" />
              </Button>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 p-6 text-center">
            <ImageIcon className="h-8 w-8 opacity-50" />
            <div className="space-y-1">
              <div className="font-medium text-foreground">
                Subí un screenshot
              </div>
              <div className="text-xs">
                pegá con <kbd className="rounded bg-muted px-1">Ctrl+V</kbd>,
                arrastrá, o tocá para elegir
              </div>
            </div>
          </div>
        )}
        {isUploading && (
          <div className="absolute inset-0 bg-background/80 rounded-lg flex flex-col items-center justify-center gap-2 backdrop-blur-sm">
            <Loader2 className="h-6 w-6 animate-spin" />
            <div className="text-xs">extrayendo datos del producto…</div>
          </div>
        )}
      </div>
      {error && <div className="text-xs text-destructive">{error}</div>}
      {!preview && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full"
          onClick={() => inputRef.current?.click()}
        >
          <Upload className="h-3 w-3 mr-2" />
          elegir archivo
        </Button>
      )}
    </div>
  );
}
