import type { NextConfig } from "next";
import { lanAddresses } from "./scripts/lan.mjs";

const nextConfig: NextConfig = {
  // 예약·결제 서비스는 거의 모든 화면이 로그인 사용자별 실시간 데이터라서
  // Cache Components(정적 셸 우선) 대신 요청 시 렌더링 모델을 사용한다.
  cacheComponents: false,
  // 같은 와이파이의 휴대폰에서 PC 개발 서버(http://192.168.x.x:3000)로 접속할 수 있도록 허용
  // 특이한 네트워크라면 .env 에 DEV_ORIGINS="주소1,주소2" 로 추가할 수 있다.
  allowedDevOrigins: [...lanAddresses(), ...(process.env.DEV_ORIGINS ?? "").split(",").filter(Boolean)],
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
