import storefront from "../../config/storefront.json";

export const storefrontName = storefront.brandName;

export function storefrontPageTitle(page: string) {
  return `${page} | ${storefrontName}`;
}
