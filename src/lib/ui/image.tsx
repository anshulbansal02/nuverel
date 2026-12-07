import type { ComponentProps } from "react";

export function PortraitImage({
  alt,
  ...props
}: Pick<ComponentProps<"img">, "src" | "srcSet" | "sizes" | "loading"> & { alt: string }) {
  return (
    <img
      {...props}
      alt={alt}
      width={640}
      height={960}
      decoding="async"
      className="block aspect-2/3 w-full rounded-sm bg-media object-cover"
    />
  );
}
