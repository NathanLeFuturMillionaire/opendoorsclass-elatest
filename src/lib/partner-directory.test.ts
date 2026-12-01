import { describe, it, expect } from "vitest";
import {
  directoryFiltersSchema,
  safePartnerUrl,
  partnerPhone,
  distanceKm,
  partnerCoordinates,
  type PublicPartner,
} from "./partner-directory";
describe("Public partner directory", () => {
  it("bounds public pagination to nonnegative integer pages", () => {
    expect(directoryFiltersSchema.safeParse({ page: -1 }).success).toBe(false);
    expect(directoryFiltersSchema.safeParse({ page: 1.5 }).success).toBe(false);
    expect(directoryFiltersSchema.safeParse({ page: 0 }).success).toBe(true);
  });
  it("requires paired real coordinates within geographic bounds", () => {
    expect(directoryFiltersSchema.safeParse({ latitude: 0.4 }).success).toBe(false);
    expect(directoryFiltersSchema.safeParse({ latitude: 91, longitude: 9 }).success).toBe(false);
    expect(directoryFiltersSchema.safeParse({ latitude: 0, longitude: 0 }).success).toBe(true);
  });
  it("calculates distance from real coordinates instead of inventing positions", () => {
    expect(distanceKm({ lat: 0, lng: 0 }, { lat: 0, lng: 0 })).toBe(0);
    expect(distanceKm({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeCloseTo(111.195, 2);
  });
  it("rejects unsafe or credential-bearing external links", () => {
    expect(safePartnerUrl("javascript:alert(1)")).toBeNull();
    expect(safePartnerUrl("https://user:pass@example.org")).toBeNull();
    expect(safePartnerUrl("https://example.org")).toBe("https://example.org/");
  });
  it("does not invent phone or coordinates when missing", () => {
    expect(partnerPhone(null)).toBeNull();
    expect(partnerPhone("javascript:alert(1)")).toBeNull();
    expect(partnerPhone("+241 74 82 57 25")).toBe("+24174825725");
    const p = { details: { latitude: null, longitude: null } } as PublicPartner;
    expect(partnerCoordinates(p)).toBeNull();
    expect(partnerCoordinates({ details: { latitude: 0, longitude: 0 } } as PublicPartner)).toEqual(
      { lat: 0, lng: 0 },
    );
  });
  it("only accepts supported training mode filters", () => {
    expect(directoryFiltersSchema.parse({ mode: "at_home" }).mode).toBe("at_home");
    expect(directoryFiltersSchema.parse({ mode: "in_company" }).mode).toBe("in_company");
    expect(directoryFiltersSchema.safeParse({ mode: "online" }).success).toBe(true);
    expect(directoryFiltersSchema.safeParse({ mode: "in_person" }).success).toBe(true);
    expect(directoryFiltersSchema.safeParse({ mode: "internal_notes" }).success).toBe(false);
  });
});
