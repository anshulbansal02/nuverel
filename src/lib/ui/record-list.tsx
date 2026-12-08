import type { ReactNode } from "react";

export function RecordList({ children }: { children: ReactNode }) {
  return <ol className="@container divide-y divide-line border-y border-line">{children}</ol>;
}

export function RecordListItem({
  title,
  fields,
}: {
  title: ReactNode;
  fields: { label: string; value: ReactNode }[];
}) {
  return (
    <li className="grid min-w-0 gap-3 py-4 @2xl:grid-cols-3 @2xl:gap-x-8">
      <h2 className="font-semibold wrap-anywhere">{title}</h2>
      <dl className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-2 @lg:grid-cols-3 @2xl:col-span-2">
        {fields.map(({ label, value }) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}
