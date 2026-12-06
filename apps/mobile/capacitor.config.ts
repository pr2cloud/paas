import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.pr2cloud.docs",
  appName: "SaaS-VPS Rehberi",
  webDir: "../docs/dist",
  server: {
    androidScheme: "https",
  },
};

export default config;