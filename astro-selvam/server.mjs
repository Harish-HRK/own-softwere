import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  LIBRARY_INFO,
  computeChart,
  computeCompatibility,
  computeHora,
  computePanchang,
  computeTransits,
} from "./lib/astro-calc.mjs";

const rootDir = resolve(fileURLToPath(new URL(".", import.meta.url)));
const publicDir = join(rootDir, "public");
const port = Number(process.env.PORT || 4173);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const PLACES = [
  { id: 1683, label: "Chennai, Tamil Nadu, India", place_name: "Chennai", latitude: 13.0827, longitude: 80.2707, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1684, label: "Madurai, Tamil Nadu, India", place_name: "Madurai", latitude: 9.9252, longitude: 78.1198, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1685, label: "Coimbatore, Tamil Nadu, India", place_name: "Coimbatore", latitude: 11.0168, longitude: 76.9558, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1686, label: "Tiruchirappalli (Trichy), Tamil Nadu, India", place_name: "Tiruchirappalli", latitude: 10.7905, longitude: 78.7047, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1687, label: "Salem, Tamil Nadu, India", place_name: "Salem", latitude: 11.6643, longitude: 78.146, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1688, label: "Tirunelveli, Tamil Nadu, India", place_name: "Tirunelveli", latitude: 8.7139, longitude: 77.7567, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1689, label: "Erode, Tamil Nadu, India", place_name: "Erode", latitude: 11.341, longitude: 77.7172, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1690, label: "Vellore, Tamil Nadu, India", place_name: "Vellore", latitude: 12.9165, longitude: 79.1325, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1691, label: "Tiruppur, Tamil Nadu, India", place_name: "Tiruppur", latitude: 11.1085, longitude: 77.3411, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1692, label: "Thoothukudi, Tamil Nadu, India", place_name: "Thoothukudi", latitude: 8.7642, longitude: 78.1348, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1693, label: "Thanjavur, Tamil Nadu, India", place_name: "Thanjavur", latitude: 10.787, longitude: 79.1378, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1694, label: "Nagercoil, Tamil Nadu, India", place_name: "Nagercoil", latitude: 8.1833, longitude: 77.4119, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1695, label: "Kumbakonam, Tamil Nadu, India", place_name: "Kumbakonam", latitude: 10.9602, longitude: 79.3845, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1696, label: "Dindigul, Tamil Nadu, India", place_name: "Dindigul", latitude: 10.3624, longitude: 77.9695, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1697, label: "Kanchipuram, Tamil Nadu, India", place_name: "Kanchipuram", latitude: 12.8342, longitude: 79.7036, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1698, label: "Hosur, Tamil Nadu, India", place_name: "Hosur", latitude: 12.7409, longitude: 77.8253, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1699, label: "Karur, Tamil Nadu, India", place_name: "Karur", latitude: 10.9601, longitude: 78.0766, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1700, label: "Cuddalore, Tamil Nadu, India", place_name: "Cuddalore", latitude: 11.748, longitude: 79.7714, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1701, label: "Pollachi, Tamil Nadu, India", place_name: "Pollachi", latitude: 10.6609, longitude: 77.0048, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1702, label: "Namakkal, Tamil Nadu, India", place_name: "Namakkal", latitude: 11.2189, longitude: 78.1677, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1703, label: "Sivakasi, Tamil Nadu, India", place_name: "Sivakasi", latitude: 9.4533, longitude: 77.8024, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1704, label: "Virudhunagar, Tamil Nadu, India", place_name: "Virudhunagar", latitude: 9.568, longitude: 77.9624, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1705, label: "Tiruvannamalai, Tamil Nadu, India", place_name: "Tiruvannamalai", latitude: 12.2253, longitude: 79.0747, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1706, label: "Villupuram, Tamil Nadu, India", place_name: "Villupuram", latitude: 11.9401, longitude: 79.4861, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1707, label: "Nagapattinam, Tamil Nadu, India", place_name: "Nagapattinam", latitude: 10.7672, longitude: 79.8449, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1708, label: "Ooty (Udhagamandalam), Tamil Nadu, India", place_name: "Ooty", latitude: 11.4102, longitude: 76.695, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1709, label: "Pudukkottai, Tamil Nadu, India", place_name: "Pudukkottai", latitude: 10.3797, longitude: 78.8208, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1710, label: "Karaikudi, Tamil Nadu, India", place_name: "Karaikudi", latitude: 10.0735, longitude: 78.7732, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1711, label: "Theni, Tamil Nadu, India", place_name: "Theni", latitude: 10.0104, longitude: 77.4768, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1712, label: "Dharmapuri, Tamil Nadu, India", place_name: "Dharmapuri", latitude: 12.1211, longitude: 78.1582, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1713, label: "Krishnagiri, Tamil Nadu, India", place_name: "Krishnagiri", latitude: 12.5186, longitude: 78.2137, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1714, label: "Chidambaram, Tamil Nadu, India", place_name: "Chidambaram", latitude: 11.3982, longitude: 79.6954, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1715, label: "Rameswaram, Tamil Nadu, India", place_name: "Rameswaram", latitude: 9.2876, longitude: 79.3129, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1716, label: "Kanyakumari, Tamil Nadu, India", place_name: "Kanyakumari", latitude: 8.0883, longitude: 77.5385, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 1717, label: "Puducherry, India", place_name: "Puducherry", latitude: 11.9416, longitude: 79.8083, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2001, label: "Bengaluru, Karnataka, India", place_name: "Bengaluru", latitude: 12.9716, longitude: 77.5946, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2002, label: "Mumbai, Maharashtra, India", place_name: "Mumbai", latitude: 19.076, longitude: 72.8777, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2003, label: "New Delhi, Delhi, India", place_name: "New Delhi", latitude: 28.6139, longitude: 77.209, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2004, label: "Hyderabad, Telangana, India", place_name: "Hyderabad", latitude: 17.385, longitude: 78.4867, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2005, label: "Kochi, Kerala, India", place_name: "Kochi", latitude: 9.9312, longitude: 76.2673, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2006, label: "Thiruvananthapuram, Kerala, India", place_name: "Thiruvananthapuram", latitude: 8.5241, longitude: 76.9366, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2007, label: "Kolkata, West Bengal, India", place_name: "Kolkata", latitude: 22.5726, longitude: 88.3639, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2008, label: "Pune, Maharashtra, India", place_name: "Pune", latitude: 18.5204, longitude: 73.8567, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2009, label: "Ahmedabad, Gujarat, India", place_name: "Ahmedabad", latitude: 23.0225, longitude: 72.5714, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2010, label: "Jaipur, Rajasthan, India", place_name: "Jaipur", latitude: 26.9124, longitude: 75.7873, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2011, label: "Varanasi, Uttar Pradesh, India", place_name: "Varanasi", latitude: 25.3176, longitude: 82.9739, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2012, label: "Mysuru, Karnataka, India", place_name: "Mysuru", latitude: 12.2958, longitude: 76.6394, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2013, label: "Vijayawada, Andhra Pradesh, India", place_name: "Vijayawada", latitude: 16.5062, longitude: 80.648, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2014, label: "Visakhapatnam, Andhra Pradesh, India", place_name: "Visakhapatnam", latitude: 17.6868, longitude: 83.2185, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2015, label: "Tirupati, Andhra Pradesh, India", place_name: "Tirupati", latitude: 13.6288, longitude: 79.4192, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2016, label: "Kozhikode, Kerala, India", place_name: "Kozhikode", latitude: 11.2588, longitude: 75.7804, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2017, label: "Thrissur, Kerala, India", place_name: "Thrissur", latitude: 10.5276, longitude: 76.2144, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2018, label: "Lucknow, Uttar Pradesh, India", place_name: "Lucknow", latitude: 26.8467, longitude: 80.9462, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2019, label: "Surat, Gujarat, India", place_name: "Surat", latitude: 21.1702, longitude: 72.8311, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 2020, label: "Nagpur, Maharashtra, India", place_name: "Nagpur", latitude: 21.1458, longitude: 79.0882, timezone: 5.5, timezone_name: "Asia/Kolkata" },
  { id: 3001, label: "Singapore, Singapore", place_name: "Singapore", latitude: 1.3521, longitude: 103.8198, timezone: 8, timezone_name: "Asia/Singapore" },
  { id: 3002, label: "Kuala Lumpur, Malaysia", place_name: "Kuala Lumpur", latitude: 3.139, longitude: 101.6869, timezone: 8, timezone_name: "Asia/Kuala_Lumpur" },
  { id: 3003, label: "Colombo, Sri Lanka", place_name: "Colombo", latitude: 6.9271, longitude: 79.8612, timezone: 5.5, timezone_name: "Asia/Colombo" },
  { id: 3004, label: "Dubai, United Arab Emirates", place_name: "Dubai", latitude: 25.2048, longitude: 55.2708, timezone: 4, timezone_name: "Asia/Dubai" },
  { id: 3005, label: "London, United Kingdom", place_name: "London", latitude: 51.5072, longitude: -0.1276, timezone: 0, timezone_name: "Europe/London" },
  { id: 3006, label: "New York, NY, United States", place_name: "New York", latitude: 40.7128, longitude: -74.006, timezone: -5, timezone_name: "America/New_York" },
  { id: 3007, label: "Toronto, ON, Canada", place_name: "Toronto", latitude: 43.6532, longitude: -79.3832, timezone: -5, timezone_name: "America/Toronto" },
  { id: 3008, label: "Sydney, NSW, Australia", place_name: "Sydney", latitude: -33.8688, longitude: 151.2093, timezone: 10, timezone_name: "Australia/Sydney" },
];

const json = (res, status, data) => {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
};

const readBody = (req) => new Promise((resolveBody, reject) => {
  let raw = "";
  req.on("data", (chunk) => {
    raw += chunk;
    if (raw.length > 1024 * 256) {
      reject(new Error("Payload too large"));
      req.destroy();
    }
  });
  req.on("end", () => resolveBody(raw));
  req.on("error", reject);
});

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || "/", `http://${req.headers.host || "127.0.0.1"}`);
    const pathname = decodeURIComponent(reqUrl.pathname);

    if (req.method === "GET" && pathname === "/api/meta") {
      return json(res, 200, { ok: true, library: LIBRARY_INFO, placeCount: PLACES.length });
    }

    if (req.method === "GET" && pathname === "/api/places") {
      const rawQ = (reqUrl.searchParams.get("q") || "").trim();
      const q = rawQ.toLowerCase();
      if (!q) return json(res, 200, { ok: true, places: PLACES.slice(0, 12), exact: true });
      const matches = PLACES.filter((p) =>
        p.label.toLowerCase().includes(q) || p.place_name.toLowerCase().includes(q),
      ).slice(0, 15);
      return json(res, 200, { ok: true, places: matches, exact: matches.length > 0 });
    }

    if (req.method === "POST" && pathname === "/api/chart") {
      let payload;
      try {
        payload = JSON.parse((await readBody(req)) || "{}");
      } catch {
        return json(res, 400, { ok: false, errorCode: "INVALID_JSON" });
      }
      const result = computeChart(payload);
      return json(res, result.ok ? 200 : 400, result);
    }

    if (req.method === "GET" && pathname === "/api/panchang") {
      const result = computePanchang({
        date: reqUrl.searchParams.get("date") || "",
        latitude: reqUrl.searchParams.get("lat") || "13.0827",
        longitude: reqUrl.searchParams.get("lon") || "80.2707",
        timezone: reqUrl.searchParams.get("tz") || "5.5",
        timezoneName: reqUrl.searchParams.get("tzName") || "Asia/Kolkata",
        cityName: reqUrl.searchParams.get("city") || "Chennai, Tamil Nadu, India",
      });
      return json(res, result.ok ? 200 : 400, result);
    }

    if (req.method === "GET" && pathname === "/api/hora") {
      const result = computeHora({
        date: reqUrl.searchParams.get("date") || "",
        latitude: reqUrl.searchParams.get("lat") || "13.0827",
        longitude: reqUrl.searchParams.get("lon") || "80.2707",
        timezone: reqUrl.searchParams.get("tz") || "5.5",
        timezoneName: reqUrl.searchParams.get("tzName") || "Asia/Kolkata",
        cityName: reqUrl.searchParams.get("city") || "Chennai, Tamil Nadu, India",
      });
      return json(res, result.ok ? 200 : 400, result);
    }

    if (req.method === "POST" && pathname === "/api/compatibility") {
      let payload;
      try {
        payload = JSON.parse((await readBody(req)) || "{}");
      } catch {
        return json(res, 400, { ok: false, errorCode: "INVALID_JSON" });
      }
      const result = computeCompatibility(payload);
      return json(res, result.ok ? 200 : 400, result);
    }

    if (req.method === "POST" && pathname === "/api/transits") {
      let payload;
      try {
        payload = JSON.parse((await readBody(req)) || "{}");
      } catch {
        return json(res, 400, { ok: false, errorCode: "INVALID_JSON" });
      }
      const result = computeTransits({
        natalChart: payload.natalChart || null,
        targetDateStr: payload.targetDate || "",
        tzHours: payload.timezone ?? 5.5,
        ayanamsaMode: payload.ayanamsaMode || "lahiri",
      });
      return json(res, result.ok ? 200 : 400, result);
    }

    if (pathname === "/favicon.ico") {
      const icon = await readFile(join(publicDir, "assets", "images", "brand", "astro-selvam-logo.jpg"));
      res.writeHead(200, { "Content-Type": MIME_TYPES[".jpg"] });
      res.end(icon);
      return;
    }

    if (pathname === "/" || pathname === "/index.html") {
      const html = await readFile(join(publicDir, "index.html"), "utf8");
      res.writeHead(200, { "Content-Type": MIME_TYPES[".html"] });
      res.end(html);
      return;
    }

    const safePath = resolve(publicDir, pathname.replace(/^\/+/, ""));
    if (!safePath.startsWith(publicDir)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }

    const info = await stat(safePath);
    if (!info.isFile()) {
      res.writeHead(404);
      res.end("Not Found");
      return;
    }

    const content = await readFile(safePath);
    const mime = MIME_TYPES[extname(safePath).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": mime });
    res.end(content);
  } catch (err) {
    if (err && err.code === "ENOENT") {
      res.writeHead(404);
      res.end("Not Found");
      return;
    }
    res.writeHead(500);
    res.end("Internal Server Error");
  }
});

export default server;

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(port, "0.0.0.0", () => {
    console.log(`Astro Selvam server listening at http://127.0.0.1:${port}/`);
  });
}
