"use client";

import { useRef, useState } from "react";
import { Check, ImagePlus, Link2, Loader2, UploadCloud } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const COVER_PRESETS = [
  {
    label: "Beach",
    url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80",
  },
  {
    label: "Mountains",
    url: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80",
  },
  {
    label: "Lake",
    url: "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=1200&q=80",
  },
  {
    label: "Valley",
    url: "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80",
  },
];

interface CoverImageUploaderProps {
  value: string;
  onChange: (url: string) => void;
  previewTitle?: string;
  previewDestination?: string;
}

export function CoverImageUploader({
  value,
  onChange,
  previewTitle,
  previewDestination,
}: CoverImageUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);

  async function uploadFile(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file (PNG, JPG, or WEBP)");
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/uploads/cover", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to upload cover image");
      }
      onChange(json.url);
      toast.success("Cover image uploaded!");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to upload cover image"
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label>Cover Image</Label>
        <button
          type="button"
          onClick={() => setShowUrlInput((s) => !s)}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline cursor-pointer"
        >
          <Link2 className="h-3.5 w-3.5" />
          {showUrlInput ? "Hide URL input" : "Paste image URL instead"}
        </button>
      </div>

      {/* Live Cover Preview */}
      <div className="relative h-44 w-full overflow-hidden rounded-2xl border border-border bg-surface-muted">
        {value ? (
          <img
            src={value}
            alt="Trip cover preview"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            <ImagePlus className="h-8 w-8" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        {(previewTitle || previewDestination) && (
          <div className="absolute bottom-3.5 left-4 right-4 text-white">
            <p className="text-base font-semibold truncate">
              {previewTitle || "Your Trip Name"}
            </p>
            {previewDestination && (
              <p className="text-xs text-white/85 truncate">
                {previewDestination}
              </p>
            )}
          </div>
        )}
        <div className="absolute top-3 right-3">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="bg-white/90 text-foreground hover:bg-white shadow-sm"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <UploadCloud className="h-3.5 w-3.5" />
            )}
            {uploading ? "Uploading..." : "Upload Photo"}
          </Button>
        </div>
      </div>

      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          const dropped = e.dataTransfer.files?.[0];
          if (dropped) uploadFile(dropped);
        }}
        onClick={() => fileInputRef.current?.click()}
        className={`flex items-center justify-center gap-2.5 rounded-xl border border-dashed px-4 py-3 text-xs transition-colors cursor-pointer ${
          dragActive
            ? "border-primary bg-primary/5 text-primary"
            : "border-border bg-surface-muted/40 text-muted-foreground hover:border-primary/50 hover:text-foreground"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            const selected = e.target.files?.[0];
            if (selected) uploadFile(selected);
            e.target.value = "";
          }}
        />
        <UploadCloud className="h-4 w-4 shrink-0 text-primary" />
        <span>
          <strong>Click to upload</strong> or drag and drop a cover photo (PNG,
          JPG, WEBP up to 10 MB)
        </span>
      </div>

      {/* Curated Presets */}
      <div>
        <p className="text-xs text-muted-foreground mb-2">
          Or pick a curated destination cover
        </p>
        <div className="grid grid-cols-4 gap-2">
          {COVER_PRESETS.map((preset) => {
            const active = value === preset.url;
            return (
              <button
                key={preset.url}
                type="button"
                onClick={() => onChange(preset.url)}
                className={`group relative h-16 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                  active
                    ? "border-primary ring-2 ring-primary/20"
                    : "border-transparent hover:border-border"
                }`}
              >
                <img
                  src={preset.url}
                  alt={preset.label}
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-black/25 flex items-end p-1.5">
                  <span className="text-[10px] font-medium text-white">
                    {preset.label}
                  </span>
                </div>
                {active && (
                  <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-white">
                    <Check className="h-2.5 w-2.5" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {showUrlInput && (
        <div className="space-y-1">
          <Input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="https://images.unsplash.com/..."
          />
        </div>
      )}
    </div>
  );
}
