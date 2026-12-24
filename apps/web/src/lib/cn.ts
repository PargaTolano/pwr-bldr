import { createCn } from "cn/config";

/**
 * `cn` that knows the type styles of index.css are font sizes. Without this, `text-h3 text-text`
 * is read as two text colors and the type style is dropped.
 */
export const cn = createCn({
  extend: {
    classGroups: {
      "font-size": [
        { text: ["display", "h1", "h2", "h3", "body-lg", "body", "body-strong", "body-sm", "label", "caption", "code", "code-lg"] },
      ],
    },
  },
});
