import { describe, expect, it } from "vitest";
import {
  developmentBranchId,
  developmentEndpointId,
  isConfirmedDevelopmentNeonTarget,
  mainBranchId,
  mainEndpointId
} from "@/tests/support/development-neon-target.mjs";

function makeEnvironment(host: string) {
  return {
    DATABASE_URL: `postgresql://test:unused@${host}/testdb`,
    WP04_CONFIRMED_DEVELOPMENT_DATABASE: "1",
    WP04_CONFIRMED_NEON_BRANCH_ID: developmentBranchId,
    WP04_CONFIRMED_NEON_ENDPOINT_ID: developmentEndpointId
  };
}

describe("WP-04 development Neon target guard", () => {
  it("accepts the confirmed development endpoint with or without the pooler suffix", () => {
    expect(isConfirmedDevelopmentNeonTarget(makeEnvironment(`${developmentEndpointId}.region.aws.neon.tech`))).toBe(true);
    expect(isConfirmedDevelopmentNeonTarget(makeEnvironment(`${developmentEndpointId}-pooler.region.aws.neon.tech`))).toBe(true);
  });

  it("rejects the main branch and endpoint even if the development flag is set", () => {
    expect(isConfirmedDevelopmentNeonTarget({
      ...makeEnvironment(`${mainEndpointId}.region.aws.neon.tech`),
      WP04_CONFIRMED_NEON_BRANCH_ID: mainBranchId,
      WP04_CONFIRMED_NEON_ENDPOINT_ID: mainEndpointId
    })).toBe(false);
  });

  it("fails closed when the target is unconfirmed or the URL cannot be parsed", () => {
    expect(isConfirmedDevelopmentNeonTarget({
      ...makeEnvironment(`${developmentEndpointId}.region.aws.neon.tech`),
      WP04_CONFIRMED_DEVELOPMENT_DATABASE: "0"
    })).toBe(false);
    expect(isConfirmedDevelopmentNeonTarget({
      ...makeEnvironment(`${developmentEndpointId}.region.aws.neon.tech`),
      DATABASE_URL: "not a connection URL"
    })).toBe(false);
  });
});
