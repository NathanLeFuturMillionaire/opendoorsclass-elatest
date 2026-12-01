import { describe, it, expect } from "vitest";
import {
  emptyPartner,
  isPartnerPublic,
  isPartnerVerified,
  partnerSchema,
  partnerStaffAccess,
} from "./partners";
const id = "9ec80359-833d-4eef-800b-ded1e725bb33";
const valid = () => ({ ...emptyPartner(id), name: "Centre exemple", slug: "centre-exemple" });
describe("Partner Network rules", () => {
  it("saves home training independently of existing training modes", () => {
    const p = valid();
    const saved = partnerSchema.parse({ ...p, details: { ...p.details, at_home: true } });
    expect(saved.details.at_home).toBe(true);
    expect(saved.details.in_company).toBe(false);
    expect(saved.details.in_person).toBe(false);
  });
  it("saves company training together with home training", () => {
    const p = valid();
    const saved = partnerSchema.parse({ ...p, details: { ...p.details, at_home: true, in_company: true } });
    expect(saved.details.in_company).toBe(true);
    expect(saved.details.at_home).toBe(true);
  });
  it("restricts staff access to existing owner and admin roles", () => {
    expect(partnerStaffAccess(["owner"])).toBe(true);
    expect(partnerStaffAccess(["admin"])).toBe(true);
    expect(partnerStaffAccess(["moderator", "user", "partner", "manager"])).toBe(false);
  });
  it("requires active status and visibility without archiving for public access", () => {
    const p = valid();
    expect(isPartnerPublic({ ...p, status: "active", public_visible: true })).toBe(true);
    for (const status of ["draft", "approved", "suspended", "rejected", "terminated"] as const)
      expect(isPartnerPublic({ ...p, status, public_visible: true })).toBe(false);
    expect(isPartnerPublic({ ...p, status: "active", public_visible: false })).toBe(false);
    expect(
      isPartnerPublic({
        ...p,
        status: "active",
        public_visible: true,
        archived_at: "2026-12-01T00:00:00Z",
      }),
    ).toBe(false);
  });
  it("requires all five real checks for the verified badge", () => {
    const v = {
      ...valid().verification,
      identity: true,
      contact: true,
      address: true,
      website: true,
      documents: true,
    };
    expect(isPartnerVerified(v)).toBe(true);
    for (const k of ["identity", "contact", "address", "website", "documents"] as const)
      expect(isPartnerVerified({ ...v, [k]: false })).toBe(false);
    expect(partnerSchema.safeParse({ ...valid(), verified: true }).success).toBe(false);
  });
  it("rejects unsafe contact URLs", () => {
    for (const website of [
      "javascript:alert(1)",
      "data:text/html,a",
      "https://user:pass@example.org",
    ])
      expect(
        partnerSchema.safeParse({ ...valid(), details: { ...valid().details, website } }).success,
      ).toBe(false);
    expect(
      partnerSchema.safeParse({
        ...valid(),
        details: { ...valid().details, website: "https://example.org" },
      }).success,
    ).toBe(true);
  });
  it("keeps images in their own partner folder", () => {
    expect(partnerSchema.safeParse({ ...valid(), logo_path: `${id}/logo.png` }).success).toBe(true);
    expect(partnerSchema.safeParse({ ...valid(), logo_path: "other/logo.png" }).success).toBe(
      false,
    );
  });
  it("requires real paired coordinates in geographical bounds", () => {
    expect(
      partnerSchema.safeParse({ ...valid(), details: { ...valid().details, latitude: 0.4 } })
        .success,
    ).toBe(false);
    expect(
      partnerSchema.safeParse({
        ...valid(),
        details: { ...valid().details, latitude: 91, longitude: 9 },
      }).success,
    ).toBe(false);
    expect(
      partnerSchema.safeParse({
        ...valid(),
        details: { ...valid().details, latitude: 0.4, longitude: 9.4 },
      }).success,
    ).toBe(true);
  });
  it("does not feature a hidden partner", () => {
    expect(partnerSchema.safeParse({ ...valid(), featured: true }).success).toBe(false);
    expect(
      partnerSchema.safeParse({
        ...valid(),
        status: "active",
        public_visible: true,
        featured: true,
      }).success,
    ).toBe(true);
  });
  it("limits gallery to twelve images belonging to the partner", () => {
    const p = valid();
    expect(
      partnerSchema.safeParse({
        ...p,
        details: {
          ...p.details,
          gallery_paths: Array.from({ length: 12 }, (_, i) => `${id}/${i}.png`),
        },
      }).success,
    ).toBe(true);
    expect(
      partnerSchema.safeParse({
        ...p,
        details: {
          ...p.details,
          gallery_paths: Array.from({ length: 13 }, (_, i) => `${id}/${i}.png`),
        },
      }).success,
    ).toBe(false);
    expect(
      partnerSchema.safeParse({
        ...p,
        details: { ...p.details, gallery_paths: ["other/photo.png"] },
      }).success,
    ).toBe(false);
  });
});
