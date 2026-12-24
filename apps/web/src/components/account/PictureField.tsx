import { PICTURE_MAX_BYTES, PICTURE_MESSAGES, PICTURE_MIN_PX, PICTURE_TYPES } from "@pwr-bldr/shared";
import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icon";
import { Avatar } from "../ui/avatar";
import { Button } from "../ui/button";

/** Why this file cannot be the picture. The API checks again. */
async function problemWith(file: File): Promise<string | undefined> {
  if (!PICTURE_TYPES.includes(file.type)) return PICTURE_MESSAGES.type;
  if (file.size > PICTURE_MAX_BYTES) return PICTURE_MESSAGES.size;
  if (typeof createImageBitmap !== "function") return undefined;
  try {
    const image = await createImageBitmap(file);
    const small = Math.min(image.width, image.height) < PICTURE_MIN_PX;
    image.close();
    return small ? PICTURE_MESSAGES.dimensions : undefined;
  } catch {
    return PICTURE_MESSAGES.type;
  }
}

interface Props {
  handle: string;
  /** The stored picture's address. */
  saved: string | null;
  chosen: File | null;
  removed: boolean;
  error?: string;
  onChoose: (file: File) => void;
  onRemove: () => void;
  onError: (error: string | undefined) => void;
}

/** The picture with Upload and Remove (design "Avatar row"). Nothing is stored until Save changes. */
export function PictureField({ handle, saved, chosen, removed, error, onChoose, onRemove, onError }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string>();
  useEffect(() => {
    if (!chosen) return setPreview(undefined);
    const url = URL.createObjectURL?.(chosen);
    setPreview(url);
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [chosen]);

  const src = (chosen && preview) || (removed ? null : saved);
  const choose = async (file: File | undefined) => {
    if (!file) return;
    const problem = await problemWith(file);
    onError(problem);
    if (!problem) onChoose(file);
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar src={src} handle={handle} className="size-18 border border-border-color bg-secondary text-h2" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="text-body-strong text-text">Profile picture</p>
          <p className="text-body-sm text-text-muted">PNG or JPG, at least 256 × 256 px, up to 5 MB.</p>
        </div>
        <div className="flex gap-2 max-md:w-full max-md:*:flex-1">
          <Button variant="secondary" onClick={() => input.current?.click()}>
            <Icon.Upload />
            Upload
          </Button>
          <Button variant="ghost" disabled={!src && !chosen} onClick={onRemove}>
            Remove
          </Button>
        </div>
        <input
          ref={input}
          type="file"
          accept={PICTURE_TYPES.join(",")}
          aria-label="Profile picture file"
          tabIndex={-1}
          className="sr-only"
          onChange={(event) => {
            void choose(event.target.files?.[0]);
            // Lets the same file be chosen again.
            event.target.value = "";
          }}
        />
      </div>
      {error && (
        <p role="alert" className="text-body text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
