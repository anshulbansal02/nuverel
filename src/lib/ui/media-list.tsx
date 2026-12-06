import type { ReactNode } from "react";

export function MediaList({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-line border-y border-line">{children}</ul>;
}

export function MediaListItem({
  thumbnail,
  children,
}: {
  thumbnail: { src: string; alt: string };
  children: ReactNode;
}) {
  return (
    <li className="flex items-start gap-3 py-4 sm:gap-4">
      <img
        src={thumbnail.src}
        alt={thumbnail.alt}
        width={160}
        height={240}
        className="aspect-2/3 w-16 rounded-sm bg-media object-cover sm:w-20"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">{children}</div>
    </li>
  );
}
