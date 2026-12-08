import { defineMessages } from "react-intl";

export const catalogMessages = defineMessages({
  addProduct: { id: "productDraft.title", defaultMessage: "Add product" },
  productPhotos: { id: "photos.title", defaultMessage: "Product photos" },
  colour: { id: "catalog.colour", defaultMessage: "Colour" },
  importProducts: { id: "catalogImport.title", defaultMessage: "Import products" },
  sectionsUnavailable: {
    id: "catalog.sectionsUnavailable",
    defaultMessage: "Collections are temporarily unavailable.",
  },
  shop: { id: "catalog.shop", defaultMessage: "Shop" },
  sections: { id: "catalog.sections", defaultMessage: "Shop sections" },
  categories: { id: "catalog.categories", defaultMessage: "Categories" },
  all: { id: "catalog.all", defaultMessage: "All" },
  unavailableSection: { id: "catalog.sectionUnavailable", defaultMessage: "Section unavailable" },
  empty: { id: "catalog.empty", defaultMessage: "No products available here yet." },
  continueShopping: { id: "catalog.continueShopping", defaultMessage: "Continue shopping" },
  sample: { id: "catalog.sample", defaultMessage: "Preview sample" },
  productUnavailable: { id: "catalog.productUnavailable", defaultMessage: "Product unavailable" },
});
