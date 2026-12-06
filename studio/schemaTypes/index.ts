import { defineArrayMember, defineField, defineType } from "sanity";

const labelField = defineField({
  name: "label",
  title: "Name",
  type: "string",
  validation: (rule) => rule.required().max(60).regex(/\S/, "content"),
});

export const schemaTypes = [
  defineType({
    name: "catalogNavigation",
    title: "Collections",
    type: "document",
    fields: [
      defineField({
        name: "sections",
        title: "Shop sections",
        type: "array",
        validation: (rule) => rule.required().min(1),
        options: { disableActions: ["add", "duplicate", "remove"] },
        of: [
          defineArrayMember({
            name: "shopSection",
            type: "object",
            fields: [
              defineField({ name: "slug", type: "string", readOnly: true, hidden: true }),
              labelField,
              defineField({
                name: "categories",
                title: "Categories",
                type: "array",
                validation: (rule) => rule.required().min(1),
                options: { disableActions: ["add", "duplicate", "remove"] },
                of: [
                  defineArrayMember({
                    name: "category",
                    type: "object",
                    fields: [
                      defineField({ name: "id", type: "string", readOnly: true, hidden: true }),
                      labelField,
                    ],
                    preview: { select: { title: "label" } },
                  }),
                ],
              }),
            ],
            preview: { select: { title: "label" } },
          }),
        ],
      }),
    ],
  }),
];
