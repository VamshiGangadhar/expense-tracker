/** @type {import('next').NextConfig} */
const nextConfig = process.env.EXPENSE_TRACKER_MOBILE === "1"
  ? { output: "export" }
  : {};

export default nextConfig;
