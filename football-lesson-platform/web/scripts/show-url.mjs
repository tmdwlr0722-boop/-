// 실행 시 휴대폰 접속 주소와 QR코드를 보여준다.
import qrcode from "qrcode-terminal";
import { lanAddresses } from "./lan.mjs";

const port = process.env.PORT ?? "3000";
const ips = lanAddresses();
console.log("\n==============================================");
console.log(` PC에서 보기   : http://localhost:${port}`);
if (ips.length) {
  const url = `http://${ips[0]}:${port}`;
  console.log(` 휴대폰에서 보기: ${url}`);
  console.log(" (휴대폰이 PC와 같은 와이파이에 연결되어 있어야 합니다)");
  console.log(" 휴대폰 카메라로 아래 QR코드를 찍으세요:\n");
  qrcode.generate(url, { small: true });
  if (ips.length > 1) console.log(` 안 열리면 다른 주소도 시도해 보세요: ${ips.slice(1).map((i) => `http://${i}:${port}`).join(", ")}`);
} else {
  console.log(" 와이파이/네트워크 연결을 찾지 못해 휴대폰 주소를 만들 수 없습니다.");
}
console.log("==============================================\n");
