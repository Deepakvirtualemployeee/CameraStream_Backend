const ffmpeg = require("fluent-ffmpeg");
const fs = require("fs");
const path = require("path");
const axios = require("axios");

ffmpeg.setFfmpegPath("C:\\ffmpeg\\bin\\ffmpeg.exe");

const HLS_ROOT_DIR = path.join(process.cwd(), "public", "hls");

if (!fs.existsSync(HLS_ROOT_DIR)) {
  fs.mkdirSync(HLS_ROOT_DIR, { recursive: true });
}

const buildPublicBaseUrl = (req) => {
  return process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get("host")}`;
};

const sanitizeVideoId = (value) => {
  return String(value || "")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .trim();
};

const buildMp4Url = (fileServerHost, resWebPath) => {
  if (!fileServerHost || !resWebPath) return null;

  const host = String(fileServerHost).replace(/\/+$/, "");
  let webPath = String(resWebPath).startsWith("/")
    ? String(resWebPath)
    : `/${resWebPath}`;

  if (!webPath.startsWith("/vssFiles")) {
    webPath = `/vssFiles${webPath}`;
  }

  return `${host}${webPath}`;
};

const getHlsUrl = (req, videoId) => {
  const safeVideoId = sanitizeVideoId(videoId);
  return `${buildPublicBaseUrl(req)}/hls/${safeVideoId}/index.m3u8`;
};

const getVssHeaders = () => ({
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
  Accept: "video/mp4,video/*,*/*;q=0.9",
  Connection: "keep-alive",
});

const waitForMp4Ready = async (mp4Url, retries = 5, delay = 2000) => {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await axios.head(mp4Url, {
        proxy: false,
        headers: getVssHeaders(),
        timeout: 10000,
        validateStatus: (status) => status >= 200 && status < 400,
      });

      if (res.status === 200) {
        console.log("MP4 is ready ✅");
        return true;
      }
    } catch (err) {
      console.log(`MP4 not ready... retry ${i + 1}`);
    }

    await new Promise((r) => setTimeout(r, delay));
  }

  throw new Error("MP4 not ready after multiple retries");
};

const convertMp4UrlToHls = async (mp4Url, videoId) => {
  if (!mp4Url) {
    throw new Error("MP4 URL is required.");
  }

  const safeVideoId = sanitizeVideoId(videoId);
  const outputDir = path.join(HLS_ROOT_DIR, safeVideoId);
  const playlistPath = path.join(outputDir, "index.m3u8");

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  if (fs.existsSync(playlistPath)) {
    return {
      playlistPath,
      alreadyExists: true,
    };
  }

  await waitForMp4Ready (mp4Url);

  const response = await axios.get(mp4Url, {
    proxy: false,
    headers: getVssHeaders(),
    responseType: "stream",
    timeout: 30000,
    maxRedirects: 5,
    validateStatus: (status) => status >= 200 && status < 400,
  });

  return new Promise((resolve, reject) => {
    ffmpeg(response.data)
      .outputOptions([
        "-c:v libx264",
        "-c:a aac",
        "-preset veryfast",
        "-f hls",
        "-hls_time 4",
        "-hls_playlist_type vod",
        `-hls_segment_filename ${path.join(outputDir, "segment_%03d.ts")}`,
      ])
      .output(playlistPath)
      .on("end", () => {
        resolve({
          playlistPath,
          alreadyExists: false,
        });
      })
      .on("error", (error) => {
        reject(
          new Error(
            `HLS conversion failed. MP4 URL: ${mp4Url}. Error: ${error.message}`
          )
        );
      })
      .run();
  });
};

module.exports = {
  buildMp4Url,
  getHlsUrl,
  convertMp4UrlToHls,
  sanitizeVideoId,
};
