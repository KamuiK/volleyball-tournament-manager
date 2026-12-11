export const developmentBranchId = "br-small-glade-bcthjk5b";
export const developmentEndpointId = "ep-shy-butterfly-bc1g9dh1";
export const mainBranchId = "br-lively-scene-bcxeiawe";
export const mainEndpointId = "ep-flat-brook-bc15v3bg";

export function isConfirmedDevelopmentNeonTarget(environment) {
  if (
    environment.WP04_CONFIRMED_DEVELOPMENT_DATABASE !== "1" ||
    environment.WP04_CONFIRMED_NEON_BRANCH_ID !== developmentBranchId ||
    environment.WP04_CONFIRMED_NEON_ENDPOINT_ID !== developmentEndpointId ||
    environment.WP04_CONFIRMED_NEON_BRANCH_ID === mainBranchId ||
    environment.WP04_CONFIRMED_NEON_ENDPOINT_ID === mainEndpointId ||
    typeof environment.DATABASE_URL !== "string"
  ) {
    return false;
  }

  try {
    const connectionHost = new URL(environment.DATABASE_URL).hostname;
    const endpointHost = connectionHost.replace(/-pooler(?=\.)/, "");
    const endpointId = endpointHost.split(".", 1)[0];
    return endpointId === developmentEndpointId;
  } catch {
    return false;
  }
}
