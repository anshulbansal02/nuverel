import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import storefront from "../config/storefront.json";
import { api } from "./project";
import { schemaTypes } from "./schemaTypes";

export default defineConfig({
  name: "default",
  title: storefront.brandName,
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
