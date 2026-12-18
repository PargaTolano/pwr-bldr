import { Icon } from "./Icon";
import { Field } from "./Field";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_IMAGES = 5;
const MAX_BYTES = 5 * 1024 * 1024;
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

  return (
    <div className="space-y-2">
      <Field label="Images" error={error}>
        {(props) => (
          <Input
            {...props}
            type="file"
            multiple
            accept={TYPES.join(",")}
            onChange={(e) => {
              add([...(e.target.files ?? [])]);
              // Lets the same file be chosen again after removing it.
              e.target.value = "";
            }}
          />
        )}
      </Field>
      <ul className="space-y-1">
        {images.map((image, i) => (
          <li key={i} className="flex items-center justify-between gap-2 text-body">
            <span className="truncate">{image.name}</span>
            <Button type="button" size="sm" variant="ghost" aria-label={`Remove image ${image.name}`} onClick={() => onChange(images.filter((_, other) => other !== i))}>
              <Icon.X />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
