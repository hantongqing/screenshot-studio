/**
 * Service to extract colors from an image using AI
 */
export class ColorExtractionService {
  /**
   * Extract both solid colors and gradients from an image in a single request
   * @param imageFile - The image file to analyze
   * @returns An object containing colors and gradients
   */
  async extractAll(
    imageFile: File,
  ): Promise<{ colors: string[]; gradients: Array<{ start: string; end: string }> }> {
    const formData = new FormData();
    formData.append("image", imageFile);

    try {
      const response = await fetch(`/api/extract-colors`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to extract colors");
      }

      const data = await response.json();
      return {
        colors: data.colors || [],
        gradients: data.gradients || [],
      };
    } catch (error: any) {
      console.error(`Error extracting all colors:`, error);
      throw error;
    }
  }

  /**
   * Extract the main solid colors from an image
   * @param imageFile - The image file to analyze
   * @returns An array of color hex codes
   */
  async extractColors(imageFile: File): Promise<string[]> {
    const result = await this.extractAll(imageFile);
    return result.colors;
  }

  /**
   * Extract gradient color pairs from an image
   * @param imageFile - The image file to analyze
   * @returns An array of gradient color pairs
   */
  async extractGradients(imageFile: File): Promise<Array<{ start: string; end: string }>> {
    const result = await this.extractAll(imageFile);
    return result.gradients;
  }
}

export const usesLocalPalette = process.env.NEXT_PUBLIC_STATIC_DEMO === "1";

export async function extractImagePalette(image: HTMLImageElement, quality: number) {
  const canvas = document.createElement("canvas");
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  const scale = usesLocalPalette ? Math.min(1, 128 / Math.max(width, height)) : 1;
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not read screenshot pixels");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  if (!usesLocalPalette) {
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => (result ? resolve(result) : reject(new Error("Could not encode screenshot"))),
        "image/jpeg",
        quality,
      );
    });
    return new ColorExtractionService().extractAll(
      new File([blob], "image.jpg", { type: "image/jpeg" }),
    );
  }

  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const buckets = new Map<number, { red: number; green: number; blue: number; weight: number }>();
  for (let i = 0; i < data.length; i += 4) {
    const [red, green, blue, alpha] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
    if (alpha < 32) continue;
    // Group nearby colors in 32-level RGB buckets, then average each group.
    const key = ((red >> 5) << 6) | ((green >> 5) << 3) | (blue >> 5);
    const bucket = buckets.get(key) ?? { red: 0, green: 0, blue: 0, weight: 0 };
    bucket.red += red * alpha;
    bucket.green += green * alpha;
    bucket.blue += blue * alpha;
    bucket.weight += alpha;
    buckets.set(key, bucket);
  }
  const colors = [...buckets.values()]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 8)
    .map(({ red, green, blue, weight }) => {
      const hex = [red, green, blue]
        .map((channel) => Math.round(channel / weight).toString(16).padStart(2, "0"))
        .join("");
      return `#${hex}`;
    });
  const gradients = colors.slice(1, 5).map((end) => ({ start: colors[0], end }));
  if (colors.length === 1) gradients.push({ start: colors[0], end: "#ffffff" });
  return { colors, gradients };
}
