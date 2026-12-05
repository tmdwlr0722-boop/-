import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // 예약·결제 서비스는 거의 모든 화면이 로그인 사용자별 실시간 데이터라서
  // Cache Components(정적 셸 우선) 대신 요청 시 렌더링 모델을 사용한다.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
