import {
  Carousel,
  CarouselContent,
  CarouselIndicator,
  CarouselIndicatorGroup,
  CarouselItem,
  CarouselViewport,
} from "@ui-sdk/react/carousel";
import { useState } from "react";

import { PortraitImage } from "./image";

export type GalleryPhoto = {
  label: string;
  alt: string;
  src: string;
  srcSet: string;
  thumbnail: string;
};

export function ImageGallery({
  label,
  indicatorLabel,
  photos,
  sizes,
  width,
  height,
}: {
  label: string;
  indicatorLabel: string;
  photos: [GalleryPhoto, ...GalleryPhoto[]];
  sizes: string;
  width: number;
  height: number;
}) {
  const [page, setPage] = useState(1);
  const current = photos[page - 1] ?? photos[0];

  if (photos.length === 1) {
    return (
      <PortraitImage src={current.src} srcSet={current.srcSet} sizes={sizes} alt={current.alt} />
    );
  }

  return (
    <div className="@container min-w-0">
      <Carousel
        aria-label={label}
        onPageChange={setPage}
        className="flex flex-col gap-4 @lg:flex-row"
      >
        <div className="min-w-0 flex-1">
          <CarouselViewport className="rounded-sm bg-media scrollbar-none focus-visible:outline-2 focus-visible:outline-offset-2">
            <CarouselContent>
              {photos.map((photo, index) => (
                <CarouselItem
                  key={photo.src}
                  aria-label={photo.label}
                  className="min-w-0 basis-full"
                >
                  <img
                    src={photo.src}
                    srcSet={photo.srcSet}
                    sizes={sizes}
                    alt={photo.alt}
                    width={width}
                    height={height}
                    loading={index === 0 ? "eager" : "lazy"}
                    fetchPriority={index === 0 ? "high" : "low"}
                    className="block h-auto w-full"
                  />
                </CarouselItem>
              ))}
            </CarouselContent>
          </CarouselViewport>
          <p className="mt-2 flex justify-between text-sm text-subtle">
            <span>{current.label}</span>
            <span>
              {page} / {photos.length}
            </span>
          </p>
        </div>
        <CarouselIndicatorGroup
          aria-label={indicatorLabel}
          className="grid grid-cols-4 gap-2 @lg:order-first @lg:w-18 @lg:shrink-0 @lg:grid-cols-1 @lg:content-start"
        >
          {photos.map((photo, index) => (
            <CarouselIndicator
              key={photo.src}
              page={index + 1}
              aria-label={photo.label}
              className="w-full rounded-sm border border-line p-0.5 hover:border-disabled focus-visible:outline-2 focus-visible:outline-offset-2 data-selected:border-selected"
            >
              <img
                src={photo.thumbnail}
                alt=""
                width={width}
                height={height}
                loading="lazy"
                className="block h-auto w-full rounded-sm"
              />
            </CarouselIndicator>
          ))}
        </CarouselIndicatorGroup>
      </Carousel>
    </div>
  );
}
