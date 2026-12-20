import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Fallacy Sparring Partner",
    short_name: "Nib",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f0e4",
    theme_color: "#f6f0e4",
    icons: [192, 512].map((size) => ({
      src: `/nib-${size}.png`,
      sizes: `${size}x${size}`,
      type: "image/png",
    })),
  };
}
