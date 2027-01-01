import dynamic from "next/dynamic";

/**
 * Shown under `next dev` and on a test site built with NEXT_PUBLIC_TEST_HELPERS=true (D-39). Null in every other build:
 * the bundler removes the import, so neither the buttons nor their server actions exist there.
 * Keep the condition written out wherever it is used; the bundler cannot remove the code otherwise.
 */
export const TestHelpers = process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_TEST_HELPERS === "true" ? dynamic(() => import("./test-helper-buttons")) : null;
