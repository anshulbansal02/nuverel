import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { api } from "./project";
import { schemaTypes } from "./schemaTypes";

export default defineConfig({
  name: "default",
  title: "Nuverel",
  ...api,
  plugins: [
    structureTool({
      structure: (S) =>
        S.list()
          .title("Storefront")
          .items([
            S.listItem()
              .title("Collections")
              .child(S.document().schemaType("catalogNavigation").documentId("catalogNavigation")),
          ]),
    }),
  ],
  document: {
    actions: (actions) =>
      actions.filter(
        ({ action }) => action === "publish" || action === "discardChanges" || action === "restore",
      ),
  },
  schema: { types: schemaTypes },
});
