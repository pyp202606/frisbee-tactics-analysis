/**
 * 视频源解析与抽帧（占位骨架）。
 *
 * 真实接入方向：
 * - YouTube 链接：不可直接下载受保护流，需通过合规的视频源 / 用户本地上传文件；
 * - 直接视频文件：用 ffmpeg 按固定间隔抽帧（如 1 fps），保留时间戳；
 * - 输出帧数组供检测模块使用：{ t: 秒数, image: 帧数据/路径 }。
 */

export async function resolveSource(videoUrl) {
  if (!videoUrl) return { type: 'none', frames: [] };
  const isUrl = /^https?:\/\//.test(videoUrl);
  return {
    type: isUrl ? 'remote-url' : 'local-file',
    url: videoUrl,
    frames: [],
  };
}

export async function extractFrames(/* source */) {
  // TODO: 替换为 ffmpeg / 视频解码抽帧，返回带时间戳的帧序列。
  return [];
}
