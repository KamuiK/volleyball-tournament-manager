import dynamic from "next/dynamic";

/** Null in production builds: the bundler removes the import, so neither the buttons nor their server actions exist there. */
export const TestHelpers = process.env.NODE_ENV === "development" ? dynamic(() => import("./test-helper-buttons")) : null;
