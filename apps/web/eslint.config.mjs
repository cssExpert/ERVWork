import base from "@ervwork/config/eslint";
import next from "eslint-config-next/core-web-vitals";

const config = [...next, ...base, { rules: { "@next/next/no-img-element": "error" } }];

export default config;
