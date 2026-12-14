import { ImageResponse } from "next/og";
import sharp from "sharp";
import { SITE_BRAND_MARK } from "@/lib/site-brand";
import { getSiteAppearance } from "@/lib/site-appearance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default async function Icon() {
  const iconUrl = (await getSiteAppearance()).images.siteIcon;
  if (!iconUrl) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 14,
            background: "#11110f",
            color: "#c1a477",
            fontFamily: "serif",
            fontSize: 19,
            letterSpacing: "-2px",
          }}
        >
          {SITE_BRAND_MARK}
        </div>
      ),
      size,
    );
  }

  const response = await fetch(iconUrl, { cache: "no-store" });
  if (!response.ok) {
    console.error("Could not retrieve the configured site icon.", response.status);
    throw new Error("The site icon is temporarily unavailable.");
  }

  let png: Buffer;
  try {
    png = await sharp(Buffer.from(await response.arrayBuffer()), {
      limitInputPixels: 80_000_000,
    })
      .resize(size.width, size.height, {
        fit: "contain",
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .png()
      .toBuffer();
  } catch (error) {
    console.error("Could not prepare the configured site icon.", error);
    throw new Error("The site icon is temporarily unavailable.");
  }

  return new Response(new Uint8Array(png), {
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": contentType,
    },
  });
}
