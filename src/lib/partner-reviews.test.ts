import { describe, expect, it } from "vitest";
import { partnerReviewSchema, reviewPhotoType, reviewCodeSchema, REVIEW_PHOTO_MAX_BYTES } from "./partner-reviews";
const valid = {
  code: "012345abcdef", id: "9ec80359-833d-4eef-800b-ded1e725bb33", visitor: "9ec80359-833d-4eef-800b-ded1e725bb34",
  display_name: "Apprenant", rating: 5, comment: "Une expérience positive.", would_recommend: true, consent: true,
};
describe("Partner learner reviews", () => {
  it("accepts exactly one to five whole stars", () => {
    for (const rating of [1, 2, 3, 4, 5]) expect(partnerReviewSchema.parse({ ...valid, rating }).rating).toBe(rating);
    for (const rating of [0, 6, 2.5]) expect(partnerReviewSchema.safeParse({ ...valid, rating }).success).toBe(false);
  });
  it("requires a written comment", () => {
    expect(partnerReviewSchema.safeParse({ ...valid, comment: "" }).success).toBe(false);
    expect(partnerReviewSchema.parse(valid).comment).toBe(valid.comment);
  });
  it("requires an explicit recommendation, including no", () => {
    expect(partnerReviewSchema.parse({ ...valid, would_recommend: false }).would_recommend).toBe(false);
    expect(partnerReviewSchema.safeParse({ ...valid, would_recommend: undefined }).success).toBe(false);
  });
  it("requires public photo and review consent", () => {
    expect(partnerReviewSchema.safeParse({ ...valid, consent: false }).success).toBe(false);
  });
  it("accepts a short centre code and rejects other paths", () => {
    expect(reviewCodeSchema.parse(valid.code)).toHaveLength(12);
    expect(reviewCodeSchema.safeParse("../centre").success).toBe(false);
  });
  it("requires a supported photo, never an empty file or SVG", () => {
    expect(reviewPhotoType(new Uint8Array())).toBeNull();
    expect(reviewPhotoType(new TextEncoder().encode("<svg onload='alert(1)'></svg>"))).toBeNull();
    expect(reviewPhotoType(new Uint8Array([255, 216, 255, 1, 2, 3, 4, 5, 6, 7, 8, 9]))).toBe("image/jpeg");
    expect(reviewPhotoType(new Uint8Array(REVIEW_PHOTO_MAX_BYTES + 1))).toBeNull();
  });
});