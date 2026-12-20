import { useId } from "react";
import { Icon } from "./Icon";
import { IconButton } from "./ui/icon-button";

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_IMAGES = 5;
const MAX_BYTES = 5 * 1024 * 1024;
const fileSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const RULE = "Use up to 5 JPEG, PNG, WebP or GIF images of at most 5 MB each.";

interface Props {
  images: File[];
  onChange: (images: File[]) => void;
  error?: string;
  onError: (error: string | undefined) => void;
}

/** Picks the images of a new exercise, in the order they will be shown. */
export function ImageChooser({ images, onChange, error, onError }: Props) {
  const add = (chosen: File[]) => {
    const valid = chosen.filter((file) => TYPES.includes(file.type) && file.size <= MAX_BYTES);
    const next = [...images, ...valid].slice(0, MAX_IMAGES);
    onError(next.length < images.length + chosen.length ? RULE : undefined);
    onChange(next);
  };

  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-label text-text">
        Images
      </label>
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          add([...e.dataTransfer.files]);
        }}
        className="relative flex cursor-pointer flex-col items-center gap-2 rounded-md border border-dashed border-border-color bg-surface-sunken px-4 py-5 text-center hover:border-primary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-focus"
      >
        <Icon.Upload className="text-text" />
        <span className="text-body-strong text-text">Drop images here or browse</span>
        <span className="text-body-sm text-text-muted">JPG or PNG, up to 5 MB. Start and end position work best.</span>
        <input
          id={id}
          type="file"
          aria-label="Images"
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          className="sr-only"
          multiple
          accept={TYPES.join(",")}
          onChange={(e) => {
            add([...(e.target.files ?? [])]);
            // Lets the same file be chosen again after removing it.
            e.target.value = "";
          }}
        />
      </label>
      {images.length > 0 && (
        <ul className="flex flex-col gap-2">
          {images.map((image, i) => (
            <li key={i} className="flex h-11 items-center gap-3 rounded-md bg-surface-raised pr-2 pl-3">
              <Icon.Image className="shrink-0 text-text" />
              <span className="min-w-0 flex-1 truncate text-body-sm text-text">{image.name}</span>
              <span className="shrink-0 text-caption text-text-muted">{fileSize(image.size)}</span>
              <IconButton
                aria-label={`Remove image ${image.name}`}
                onClick={() => onChange(images.filter((_, other) => other !== i))}
              >
                <Icon.X />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p id={errorId} className="text-body text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
