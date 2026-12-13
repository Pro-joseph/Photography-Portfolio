export type CropPosition = { x: number; y: number };

export const CENTER_CROP_POSITION: CropPosition = { x: 50, y: 50 };

export function normalizeCropPosition(value: unknown): CropPosition {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ...CENTER_CROP_POSITION };
  }
  const position = value as Record<string, unknown>;
  const coordinate = (value: unknown) =>
    typeof value === "number" && Number.isFinite(value)
      ? Math.max(0, Math.min(100, Math.round(value)))
      : CENTER_CROP_POSITION.x;
  return { x: coordinate(position.x), y: coordinate(position.y) };
}

export function cropPositionStyle(position: CropPosition | null | undefined) {
  const normalized = normalizeCropPosition(position);
  return `${normalized.x}% ${normalized.y}%`;
}
